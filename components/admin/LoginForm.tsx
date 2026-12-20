"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { sessionMeetsAdminAuth } from "@/lib/admin/auth-strength";
import {
  ADMIN_IDLE_COOKIE,
  adminIdleCookieOptions,
} from "@/lib/admin/session-timeout";
import {
  formatWebAuthnError,
  supportsPasskeys,
} from "@/lib/admin/webauthn";
import { createClient } from "@/lib/supabase/client";
import { safeAdminNextPath } from "@/lib/security/safe-url";

function markAdminActive() {
  const opts = adminIdleCookieOptions();
  const secure = opts.secure ? "; Secure" : "";
  document.cookie = `${ADMIN_IDLE_COOKIE}=${Date.now()}; Path=${opts.path}; Max-Age=${opts.maxAge}; SameSite=${opts.sameSite}${secure}`;
}

/** Attach the stable Supabase user id (not the email) as the PostHog distinct id. */
function identifyAdmin(user: { id: string; email?: string | null }) {
  posthog.identify(user.id, user.email ? { email: user.email } : undefined);
}

type Step = "credentials" | "mfa" | "checking";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeAdminNextPath(searchParams.get("next"));

  const [step, setStep] = useState<Step>("checking");
  const [error, setError] = useState<string | null>(() => {
    const code = searchParams.get("error");
    if (code === "not_admin") return "This account is not an admin.";
    if (code === "session_expired") {
      return "Your session expired after 30 minutes of inactivity. Please sign in again.";
    }
    if (code === "mfa_required") {
      return "Enter the code from your authenticator app to continue.";
    }
    return null;
  });
  const [loading, setLoading] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [totpFactorId, setTotpFactorId] = useState<string | null>(null);
  const [passkeysOk, setPasskeysOk] = useState(false);

  useEffect(() => {
    setPasskeysOk(supportsPasskeys());
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (!user) {
        setStep("credentials");
        return;
      }

      const { data: aal } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (cancelled) return;

      if (!sessionMeetsAdminAuth(aal)) {
        const { data: factors, error: factorsError } =
          await supabase.auth.mfa.listFactors();
        if (cancelled) return;
        if (factorsError || !factors?.totp[0]) {
          setError(
            factorsError?.message ??
              "Authenticator code required, but none is set up.",
          );
          setStep("credentials");
          return;
        }
        setTotpFactorId(factors.totp[0].id);
        setStep("mfa");
        return;
      }

      identifyAdmin(user);
      markAdminActive();
      router.replace(nextPath);
      router.refresh();
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [nextPath, router]);

  async function ensureAdminUser() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Unable to verify session.");
      return null;
    }

    const { data: admin } = await supabase
      .from("admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!admin) {
      await supabase.auth.signOut();
      setError("This account is not an admin. Add it in Supabase first.");
      return null;
    }

    return user;
  }

  async function finishLogin(method: "password" | "passkey" | "totp") {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) identifyAdmin(user);
    posthog.capture("admin_signed_in", { method });
    markAdminActive();
    router.push(nextPath);
    router.refresh();
  }

  async function maybeChallengeTotpThenFinish(method: "password" | "passkey") {
    const supabase = createClient();
    const { data: aal, error: aalError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalError) {
      setError(aalError.message);
      return;
    }

    if (!sessionMeetsAdminAuth(aal)) {
      const { data: factors, error: factorsError } =
        await supabase.auth.mfa.listFactors();
      if (factorsError || !factors?.totp[0]) {
        setError(
          factorsError?.message ??
            "Authenticator code required, but none is set up.",
        );
        return;
      }
      setTotpFactorId(factors.totp[0].id);
      setMfaCode("");
      setStep("mfa");
      return;
    }

    await finishLogin(method);
  }

  async function onPasskeySignIn() {
    setLoading(true);
    setError(null);

    if (!supportsPasskeys()) {
      setError("This browser doesn’t support passkeys.");
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const { data, error: passkeyError } = await supabase.auth.signInWithPasskey();

    if (passkeyError || !data?.user) {
      setError(formatWebAuthnError(passkeyError));
      setLoading(false);
      return;
    }

    const admin = await ensureAdminUser();
    if (!admin) {
      setLoading(false);
      return;
    }

    await maybeChallengeTotpThenFinish("passkey");
    setLoading(false);
  }

  async function onCredentialsSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");

    const supabase = createClient();
    const { error: signError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signError) {
      setError(signError.message);
      setLoading(false);
      return;
    }

    const admin = await ensureAdminUser();
    if (!admin) {
      setLoading(false);
      return;
    }

    await maybeChallengeTotpThenFinish("password");
    setLoading(false);
  }

  async function onTotpSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!totpFactorId) {
      setError("Missing authenticator. Sign in again.");
      setStep("credentials");
      return;
    }

    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: totpFactorId,
      code: mfaCode.replace(/\s+/g, ""),
    });

    if (verifyError) {
      setError(verifyError.message);
      setLoading(false);
      return;
    }

    await finishLogin("totp");
  }

  async function backToCredentials() {
    setLoading(true);
    setError(null);
    const supabase = createClient();
    await supabase.auth.signOut();
    posthog.reset();
    setTotpFactorId(null);
    setMfaCode("");
    setStep("credentials");
    setLoading(false);
  }

  if (step === "checking") {
    return <p className="text-sm text-body-muted">Checking session…</p>;
  }

  if (step === "mfa") {
    return (
      <form className="flex flex-col gap-4" onSubmit={onTotpSubmit}>
        {error ? (
          <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        <p className="text-sm text-body-muted">
          Enter the 6-digit code from your authenticator app.
        </p>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-navy-800/80">Authentication code</span>
          <input
            name="mfa_code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,8}"
            minLength={6}
            maxLength={8}
            required
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value.trim())}
            placeholder="123456"
            className="h-11 rounded-lg border border-navy-800/12 bg-white px-4 text-sm tracking-[0.2em] text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            autoFocus
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="mt-1 inline-flex h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-deep disabled:opacity-60"
        >
          {loading ? "Verifying…" : "Verify and continue"}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => void backToCredentials()}
          className="text-sm font-medium text-body-muted transition hover:text-navy-800 disabled:opacity-60"
        >
          Use a different account
        </button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {passkeysOk ? (
        <button
          type="button"
          disabled={loading}
          onClick={() => void onPasskeySignIn()}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-deep disabled:opacity-60"
        >
          {loading ? "Waiting for passkey…" : "Sign in with Face ID / Passkey"}
        </button>
      ) : null}

      {passkeysOk ? (
        <p className="text-center text-xs font-medium uppercase tracking-[0.08em] text-body-muted">
          or email and password
        </p>
      ) : null}

      <form className="flex flex-col gap-4" onSubmit={onCredentialsSubmit}>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-navy-800/80">Email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="username webauthn"
            placeholder="you@windoorquote.com"
            className="h-11 rounded-lg border border-navy-800/12 bg-white px-4 text-sm text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-navy-800/80">Password</span>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="h-11 rounded-lg border border-navy-800/12 bg-white px-4 text-sm text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className={`inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition disabled:opacity-60 ${
            passkeysOk
              ? "border border-navy-800/12 bg-white text-navy-800 hover:bg-paper-50"
              : "bg-brand text-white hover:bg-brand-deep"
          }`}
        >
          {loading ? "Signing in…" : "Sign in with password"}
        </button>
      </form>
    </div>
  );
}
