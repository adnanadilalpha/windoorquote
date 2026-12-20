"use client";

import { FormEvent, useCallback, useEffect, useState, useTransition } from "react";
import posthog from "posthog-js";
import { createClient } from "@/lib/supabase/client";
import {
  formatWebAuthnError,
  supportsPasskeys,
} from "@/lib/admin/webauthn";

type TotpFactor = {
  id: string;
  friendly_name?: string | null;
  status: string;
};

type PasskeyRow = {
  id: string;
  friendly_name?: string;
  created_at: string;
  last_used_at?: string;
};

type EnrollDraft = {
  factorId: string;
  qr: string;
  secret: string;
};

export default function MfaSetup() {
  const [totpFactors, setTotpFactors] = useState<TotpFactor[]>([]);
  const [passkeys, setPasskeys] = useState<PasskeyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enroll, setEnroll] = useState<EnrollDraft | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [passkeysOk, setPasskeysOk] = useState(false);
  const [pending, startTransition] = useTransition();

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const [factorsRes, passkeysRes] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.passkey.list(),
    ]);

    if (factorsRes.error) {
      setError(factorsRes.error.message);
      setTotpFactors([]);
    } else {
      setTotpFactors(factorsRes.data.totp ?? []);
    }

    if (passkeysRes.error) {
      setError(passkeysRes.error.message);
      setPasskeys([]);
    } else {
      setPasskeys(passkeysRes.data ?? []);
    }

    if (!factorsRes.error && !passkeysRes.error) setError(null);
  }, []);

  useEffect(() => {
    setPasskeysOk(supportsPasskeys());
    let cancelled = false;
    (async () => {
      setLoading(true);
      await refresh();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  async function registerPasskey() {
    setError(null);
    setMessage(null);

    if (!supportsPasskeys()) {
      setError("This browser doesn’t support passkeys.");
      return;
    }

    const supabase = createClient();
    const { data, error: registerError } = await supabase.auth.registerPasskey();

    if (registerError || !data) {
      setError(formatWebAuthnError(registerError));
      return;
    }

    posthog.capture("passkey_registered");
    setMessage(
      "Passkey saved. Next time you can open the CMS with Face ID / Touch ID / Windows Hello.",
    );
    await refresh();
  }

  async function removePasskey(passkeyId: string) {
    setError(null);
    setMessage(null);
    const supabase = createClient();
    const { error: deleteError } = await supabase.auth.passkey.delete({
      passkeyId,
    });
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setMessage("Passkey removed.");
    await refresh();
  }

  async function startTotpEnrollment() {
    setError(null);
    setMessage(null);
    setVerifyCode("");

    const supabase = createClient();
    const { data: all } = await supabase.auth.mfa.listFactors();
    for (const factor of all?.all ?? []) {
      if (factor.status === "unverified") {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
    }

    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Authenticator app",
    });

    if (enrollError || !data || data.type !== "totp") {
      setError(enrollError?.message ?? "Unable to start authenticator setup.");
      return;
    }

    setEnroll({
      factorId: data.id,
      qr: data.totp.qr_code,
      secret: data.totp.secret,
    });
  }

  async function confirmTotpEnrollment(e: FormEvent) {
    e.preventDefault();
    if (!enroll) return;

    setError(null);
    setMessage(null);

    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enroll.factorId,
      code: verifyCode.replace(/\s+/g, ""),
    });

    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    posthog.capture("totp_enabled");
    setEnroll(null);
    setVerifyCode("");
    setMessage(
      "Authenticator app is on. Used as backup when you sign in with email and password.",
    );
    await refresh();
  }

  async function cancelTotpEnrollment() {
    if (!enroll) return;
    const supabase = createClient();
    await supabase.auth.mfa.unenroll({ factorId: enroll.factorId });
    setEnroll(null);
    setVerifyCode("");
    setError(null);
  }

  async function removeTotp(factorId: string) {
    setError(null);
    setMessage(null);
    const supabase = createClient();
    const { error: unenrollError } = await supabase.auth.mfa.unenroll({
      factorId,
    });
    if (unenrollError) {
      setError(unenrollError.message);
      return;
    }
    setMessage("Authenticator removed.");
    await refresh();
  }

  if (loading) {
    return <p className="text-sm text-body-muted">Loading security methods…</p>;
  }

  return (
    <div className="space-y-5">
      {message ? (
        <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="admin-card space-y-3">
        <div>
          <h2 className="mb-1!">Passkey (recommended)</h2>
          <p className="text-sm text-body-muted">
            Sign into the CMS with Face ID, Touch ID, Windows Hello, or a
            security key — no code to type. Uses Supabase Passkeys.
          </p>
        </div>

        {!passkeysOk ? (
          <p className="text-sm text-amber-800">
            This browser doesn’t support passkeys. Use password + authenticator
            below, or try Chrome/Safari/Edge on a device with biometrics.
          </p>
        ) : null}

        {passkeys.length > 0 ? (
          <ul className="space-y-3">
            {passkeys.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-navy-800/10 bg-paper-50 px-3 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    {item.friendly_name || "Passkey"}
                  </p>
                  <p className="text-xs text-body-muted">
                    Added {new Date(item.created_at).toLocaleString()}
                    {item.last_used_at
                      ? ` · Last used ${new Date(item.last_used_at).toLocaleString()}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(() => void removePasskey(item.id))
                  }
                  className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-white px-3 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <button
          type="button"
          disabled={pending || !passkeysOk}
          onClick={() => startTransition(() => void registerPasskey())}
          className="inline-flex h-10 items-center rounded-lg bg-[#12689b] px-4 text-sm font-semibold text-white transition hover:bg-[#0f5a86] disabled:opacity-60"
        >
          {passkeys.length ? "Add another passkey" : "Add passkey"}
        </button>
      </div>

      <div className="admin-card space-y-3">
        <div>
          <h2 className="mb-1!">Authenticator app (backup)</h2>
          <p className="text-sm text-body-muted">
            Optional. Used when you sign in with email and password instead of a
            passkey.
          </p>
        </div>

        {totpFactors.length === 0 && !enroll ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => void startTotpEnrollment())}
            className="inline-flex h-10 items-center rounded-lg border border-navy-800/12 bg-white px-4 text-sm font-semibold text-navy-800 transition hover:bg-paper-50 disabled:opacity-60"
          >
            Set up authenticator
          </button>
        ) : null}

        {totpFactors.length > 0 && !enroll ? (
          <ul className="space-y-3">
            {totpFactors.map((factor) => (
              <li
                key={factor.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-navy-800/10 bg-paper-50 px-3 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    {factor.friendly_name || "Authenticator app"}
                  </p>
                  <p className="text-xs text-body-muted capitalize">
                    Status: {factor.status}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(() => void removeTotp(factor.id))
                  }
                  className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-white px-3 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                >
                  Remove
                </button>
              </li>
            ))}
            <button
              type="button"
              disabled={pending}
              onClick={() => startTransition(() => void startTotpEnrollment())}
              className="inline-flex h-10 items-center rounded-lg border border-navy-800/12 bg-white px-4 text-sm font-semibold text-navy-800 transition hover:bg-paper-50 disabled:opacity-60"
            >
              Add another authenticator
            </button>
          </ul>
        ) : null}

        {enroll ? (
          <form className="space-y-4" onSubmit={confirmTotpEnrollment}>
            <p className="text-sm text-navy-800">
              Scan this QR code with your authenticator app, then enter the
              6-digit code to confirm.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enroll.qr}
              alt="Authenticator QR code"
              className="mx-auto size-48 rounded-lg border border-navy-800/10 bg-white p-2"
            />
            <p className="break-all text-center text-xs text-body-muted">
              Can’t scan? Enter this secret manually:{" "}
              <span className="font-mono text-navy-800">{enroll.secret}</span>
            </p>
            <label className="admin-field block">
              <span>Authentication code</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]{6,8}"
                minLength={6}
                maxLength={8}
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.trim())}
                placeholder="123456"
                className="tracking-[0.2em]"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={pending}
                className="inline-flex h-10 items-center rounded-lg bg-[#12689b] px-4 text-sm font-semibold text-white transition hover:bg-[#0f5a86] disabled:opacity-60"
              >
                Enable authenticator
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  startTransition(() => void cancelTotpEnrollment())
                }
                className="inline-flex h-10 items-center rounded-lg border border-navy-800/12 bg-white px-4 text-sm font-semibold text-navy-800 transition hover:bg-paper-50 disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}
