"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ADMIN_IDLE_COOKIE,
  adminIdleCookieOptions,
} from "@/lib/admin/session-timeout";
import {
  formatWebAuthnError,
  supportsPasskeys,
  webauthnRpConfig,
} from "@/lib/admin/webauthn";
import { createClient } from "@/lib/supabase/client";
import { safeAdminNextPath } from "@/lib/security/safe-url";

function markAdminActive() {
  const opts = adminIdleCookieOptions();
  const secure = opts.secure ? "; Secure" : "";
  document.cookie = `${ADMIN_IDLE_COOKIE}=${Date.now()}; Path=${opts.path}; Max-Age=${opts.maxAge}; SameSite=${opts.sameSite}${secure}`;
}

type Step = "credentials" | "mfa" | "checking";

type MfaOptions = {
  passkeyFactorId: string | null;
  totpFactorId: string | null;
};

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
      return "Complete two-factor authentication to continue.";
    }
    return null;
  });
  const [loading, setLoading] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [mfa, setMfa] = useState<MfaOptions>({
    passkeyFactorId: null,
    totpFactorId: null,
  });

  async function loadMfaOptions(): Promise<MfaOptions | null> {
    const supabase = createClient();
    const { data: factors, error: factorsError } =
      await supabase.auth.mfa.listFactors();
    if (factorsError) {
      setError(factorsError.message);
      return null;
    }
    const options = {
      passkeyFactorId: factors.webauthn[0]?.id ?? null,
      totpFactorId: factors.totp[0]?.id ?? null,
    };
    if (!options.passkeyFactorId && !options.totpFactorId) {
      setError(
        "Two-factor authentication is required but no method is set up.",
      );
      return null;
    }
    setMfa(options);
    return options;
  }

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

      if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
        const options = await loadMfaOptions();
        if (cancelled) return;
        if (!options) {
          setStep("credentials");
          return;
        }
        setStep("mfa");
        return;
      }

      markAdminActive();
      router.replace(nextPath);
      router.refresh();
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextPath, router]);

  async function finishLogin() {
    markAdminActive();
    router.push(nextPath);
    router.refresh();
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

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Unable to verify session.");
      setLoading(false);
      return;
    }

    const { data: admin } = await supabase
      .from("admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!admin) {
      await supabase.auth.signOut();
      setError("This account is not an admin. Add it in Supabase first.");
      setLoading(false);
      return;
    }

    const { data: aal, error: aalError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (aalError) {
      setError(aalError.message);
      setLoading(false);
      return;
    }

    if (aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      const options = await loadMfaOptions();
      if (!options) {
        setLoading(false);
        return;
      }
      setMfaCode("");
      setStep("mfa");
      setLoading(false);
      return;
    }

    await finishLogin();
  }

  async function verifyWithPasskey() {
    if (!mfa.passkeyFactorId) {
      setError("No passkey is enrolled for this account.");
      return;
    }
    if (!supportsPasskeys()) {
      setError("This browser doesn’t support passkeys. Use an authenticator code.");
      return;
    }

    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: authError } = await supabase.auth.mfa.webauthn.authenticate({
      factorId: mfa.passkeyFactorId,
      webauthn: webauthnRpConfig(),
    });

    if (authError) {
      setError(formatWebAuthnError(authError));
      setLoading(false);
      return;
    }

    await finishLogin();
  }

  async function onTotpSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!mfa.totpFactorId) {
      setError("No authenticator app is enrolled for this account.");
      return;
    }

    setLoading(true);
    setError(null);

    const code = mfaCode.replace(/\s+/g, "");
    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: mfa.totpFactorId,
      code,
    });

    if (verifyError) {
      setError(verifyError.message);
      setLoading(false);
      return;
    }

    await finishLogin();
  }

  async function backToCredentials() {
    setLoading(true);
    setError(null);
    const supabase = createClient();
    await supabase.auth.signOut();
    setMfa({ passkeyFactorId: null, totpFactorId: null });
    setMfaCode("");
    setStep("credentials");
    setLoading(false);
  }

  if (step === "checking") {
    return <p className="text-sm text-body-muted">Checking session…</p>;
  }

  if (step === "mfa") {
    const hasPasskey = Boolean(mfa.passkeyFactorId);
    const hasTotp = Boolean(mfa.totpFactorId);

    return (
      <div className="flex flex-col gap-4">
        {error ? (
          <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {hasPasskey ? (
          <div className="space-y-2">
            <p className="text-sm text-body-muted">
              Use your passkey — Face ID, Touch ID, Windows Hello, or a security
              key.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() => void verifyWithPasskey()}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-deep disabled:opacity-60"
            >
              {loading ? "Waiting for passkey…" : "Continue with passkey"}
            </button>
          </div>
        ) : null}

        {hasPasskey && hasTotp ? (
          <p className="text-center text-xs font-medium uppercase tracking-[0.08em] text-body-muted">
            or use authenticator code
          </p>
        ) : null}

        {hasTotp ? (
          <form className="flex flex-col gap-4" onSubmit={onTotpSubmit}>
            {!hasPasskey ? (
              <p className="text-sm text-body-muted">
                Enter the 6-digit code from your authenticator app.
              </p>
            ) : null}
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
                autoFocus={!hasPasskey}
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className={`inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition disabled:opacity-60 ${
                hasPasskey
                  ? "border border-navy-800/12 bg-white text-navy-800 hover:bg-paper-50"
                  : "bg-brand text-white hover:bg-brand-deep"
              }`}
            >
              {loading ? "Verifying…" : "Verify code"}
            </button>
          </form>
        ) : null}

        <button
          type="button"
          disabled={loading}
          onClick={() => void backToCredentials()}
          className="text-sm font-medium text-body-muted transition hover:text-navy-800 disabled:opacity-60"
        >
          Use a different account
        </button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onCredentialsSubmit}>
      {error ? (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-navy-800/80">Email</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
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
        className="mt-1 inline-flex h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-deep disabled:opacity-60"
      >
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
