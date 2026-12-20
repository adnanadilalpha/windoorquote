"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  defaultContactEmailSettings,
  sendContactNotification,
  sendTestContactEmail,
} from "@/lib/email/contact-notify";
import type { ContactEmailSettings, SiteSecuritySettings } from "@/lib/content/types";
import {
  clearSiteSecuritySettingsCache,
} from "@/lib/security/load-settings";
import {
  normalizeSiteSecuritySettings,
  SITE_SECURITY_KEY,
} from "@/lib/security/settings";
import { evaluateContactSpam, isIpRateLimited } from "@/lib/security/spam";
import { getClientIp } from "@/lib/security/request-country";
import {
  isCmsRowTable,
  isCmsSettingKey,
} from "@/lib/content/cms-tables";
import { headers } from "next/headers";
import { after } from "next/server";
import { flushPostHogLogs, logToPostHog } from "@/lib/logging/posthog-logs";

const CONTACT_LIMITS = {
  name: 200,
  company: 200,
  email: 254,
  phone: 50,
  message: 5000,
  source_page: 200,
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: admin } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!admin) throw new Error("Not an admin");
  return supabase;
}

function revalidateSite() {
  revalidatePath("/", "layout");
  revalidatePath("/privacy-policy");
  revalidatePath("/window-and-door-manufacturing-software");
  revalidateTag("cms", "max");
}

function normalizeEmailSettings(
  row: Partial<ContactEmailSettings> | null | undefined,
): ContactEmailSettings {
  return {
    ...defaultContactEmailSettings,
    ...row,
    provider: "smtp",
    smtp_port: Number(row?.smtp_port ?? defaultContactEmailSettings.smtp_port),
    enabled: Boolean(row?.enabled),
    smtp_secure: Boolean(row?.smtp_secure),
    reply_to_submitter:
      row?.reply_to_submitter === undefined
        ? true
        : Boolean(row.reply_to_submitter),
    smtp_user: String(row?.smtp_user || row?.from_email || ""),
    resend_api_key: "",
  };
}

export async function upsertSetting(key: string, value: unknown) {
  if (!isCmsSettingKey(key)) {
    return { error: "Unknown settings key." };
  }
  const supabase = await requireAdmin();
  const { error } = await supabase.from("site_settings").upsert({
    key,
    value,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: error.message };
  revalidateSite();
  return { success: true };
}

export async function createRow(
  table: string,
  row: Record<string, unknown>,
) {
  if (!isCmsRowTable(table)) {
    return { error: "Unknown table." };
  }
  const supabase = await requireAdmin();
  const { data, error } = await supabase.from(table).insert(row).select().single();
  if (error) return { error: error.message };
  revalidateSite();
  return { data };
}

export async function updateRow(
  table: string,
  id: string,
  row: Record<string, unknown>,
) {
  if (!isCmsRowTable(table)) {
    return { error: "Unknown table." };
  }
  const supabase = await requireAdmin();
  const { error } = await supabase.from(table).update(row).eq("id", id);
  if (error) return { error: error.message };
  revalidateSite();
  return { success: true };
}

export async function deleteRow(table: string, id: string) {
  if (!isCmsRowTable(table)) {
    return { error: "Unknown table." };
  }
  const supabase = await requireAdmin();
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateSite();
  return { success: true };
}

export async function reorderRows(
  table: string,
  orderedIds: string[],
) {
  if (!isCmsRowTable(table)) {
    return { error: "Unknown table." };
  }
  const supabase = await requireAdmin();
  for (let i = 0; i < orderedIds.length; i++) {
    const { error } = await supabase
      .from(table)
      .update({ sort_order: i })
      .eq("id", orderedIds[i]);
    if (error) return { error: error.message };
  }
  revalidateSite();
  return { success: true };
}

export async function markContactRead(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase
    .from("contact_submissions")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/contact-inbox");
  return { success: true };
}

export async function deleteContact(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase
    .from("contact_submissions")
    .delete()
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/contact-inbox");
  return { success: true };
}

export async function submitContactForm(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const source_page = String(formData.get("source_page") ?? "/").trim();
  const honeypot = String(
    formData.get("website") ?? formData.get("company_url") ?? "",
  );
  const formStartedAt = String(formData.get("form_started_at") ?? "");

  if (!name || !email || !message) {
    return { error: "Name, email, and message are required." };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: "Please enter a valid email address." };
  }
  if (
    name.length > CONTACT_LIMITS.name ||
    company.length > CONTACT_LIMITS.company ||
    email.length > CONTACT_LIMITS.email ||
    phone.length > CONTACT_LIMITS.phone ||
    message.length > CONTACT_LIMITS.message ||
    source_page.length > CONTACT_LIMITS.source_page
  ) {
    return { error: "One or more fields are too long." };
  }
  if (/[\r\n]/.test(email) || /[\r\n]/.test(name)) {
    return { error: "Invalid characters in name or email." };
  }

  const adminClient = createAdminClient();

  const { data: securityRow } = await adminClient
    .from("site_settings")
    .select("value")
    .eq("key", SITE_SECURITY_KEY)
    .maybeSingle();

  const security = normalizeSiteSecuritySettings(
    (securityRow?.value as Partial<SiteSecuritySettings> | null) ?? null,
  );

  const spam = evaluateContactSpam({
    settings: security,
    message,
    honeypot,
    formStartedAt,
  });

  if (spam.blocked) {
    logToPostHog("warn", "contact form submission blocked as spam", {
      silent: Boolean(spam.silent),
    });
    after(flushPostHogLogs);
    if (spam.silent) {
      return { success: true };
    }
    return { error: spam.reason || "Unable to send your message." };
  }

  const headerStore = await headers();
  const clientIp = getClientIp(headerStore);
  if (isIpRateLimited(clientIp, security)) {
    logToPostHog("warn", "contact form submission rate limited");
    after(flushPostHogLogs);
    return {
      error:
        "You've sent too many messages recently. Please try again later.",
    };
  }

  const payload = {
    name,
    company,
    email,
    phone,
    message,
    source_page,
  };

  // Service role: insert + optional email notify (settings table is admin-only).
  const { data: inserted, error } = await adminClient
    .from("contact_submissions")
    .insert(payload)
    .select("id")
    .single();

  if (error) {
    logToPostHog("error", "contact form submission could not be stored", {
      "error.code": error.code ?? "unknown",
    });
    after(flushPostHogLogs);
    return { error: error.message };
  }

  const { data: settingsRow } = await adminClient
    .from("contact_email_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  const settings = normalizeEmailSettings(
    settingsRow as ContactEmailSettings | null,
  );
  const delivery = await sendContactNotification(settings, payload);

  if (inserted?.id) {
    await adminClient
      .from("contact_submissions")
      .update({
        email_status: delivery.status,
        email_error: delivery.error ?? null,
      })
      .eq("id", inserted.id);
  }

  logToPostHog(
    delivery.status === "failed" ? "warn" : "info",
    "contact form submission stored",
    { email_status: String(delivery.status) },
  );
  after(flushPostHogLogs);

  revalidatePath("/admin/contact-inbox");
  return { success: true };
}

export async function saveSiteSecuritySettings(input: SiteSecuritySettings) {
  try {
    await requireAdmin();
  } catch {
    return { error: "Not authorized." };
  }

  const next = normalizeSiteSecuritySettings(input);
  const adminClient = createAdminClient();
  const { error } = await adminClient.from("site_settings").upsert({
    key: SITE_SECURITY_KEY,
    value: next,
    updated_at: new Date().toISOString(),
  });

  if (error) return { error: error.message };

  clearSiteSecuritySettingsCache();
  revalidatePath("/admin/security");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function saveContactEmailSettings(
  input: ContactEmailSettings,
  options?: { keepExistingPassword?: boolean },
) {
  try {
    await requireAdmin();
  } catch {
    return { error: "Not authorized." };
  }

  const adminClient = createAdminClient();
  const next = normalizeEmailSettings(input);

  const { data: existing } = await adminClient
    .from("contact_email_settings")
    .select("smtp_pass")
    .eq("id", 1)
    .maybeSingle();

  if (
    (options?.keepExistingPassword || !next.smtp_pass.trim()) &&
    existing?.smtp_pass
  ) {
    next.smtp_pass = existing.smtp_pass;
  }

  if (next.enabled) {
    if (!next.from_email.trim()) {
      return { error: "Enter your email address." };
    }
    if (!next.to_email.trim()) {
      return { error: "Enter where contact messages should be delivered." };
    }
    if (!next.smtp_host.trim()) {
      return { error: "Choose an email provider (Gmail, Outlook, Yahoo, or Other)." };
    }
    if (!next.smtp_pass.trim()) {
      return {
        error:
          "Enter your email password (for Gmail/Yahoo use an App Password).",
      };
    }
  }

  next.smtp_user = next.smtp_user.trim() || next.from_email.trim();
  next.provider = "smtp";
  next.resend_api_key = "";

  const { error } = await adminClient.from("contact_email_settings").upsert({
    id: 1,
    ...next,
    updated_at: new Date().toISOString(),
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/email");
  return { success: true };
}

export async function testContactEmailSettings(
  input: ContactEmailSettings,
  options?: { keepExistingPassword?: boolean },
) {
  try {
    await requireAdmin();
  } catch {
    return { error: "Not authorized." };
  }

  const adminClient = createAdminClient();
  let settings = normalizeEmailSettings({ ...input, enabled: true });

  const { data: existing } = await adminClient
    .from("contact_email_settings")
    .select("smtp_pass")
    .eq("id", 1)
    .maybeSingle();

  if (
    (options?.keepExistingPassword || !settings.smtp_pass.trim()) &&
    existing?.smtp_pass
  ) {
    settings = { ...settings, smtp_pass: existing.smtp_pass };
  }

  settings.smtp_user =
    settings.smtp_user.trim() || settings.from_email.trim();

  return sendTestContactEmail(settings);
}
