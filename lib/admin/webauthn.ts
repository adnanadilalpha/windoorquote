export function supportsPasskeys(): boolean {
  if (typeof window === "undefined") return false;
  return (
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials?.create === "function" &&
    typeof navigator.credentials?.get === "function"
  );
}

export function formatWebAuthnError(error: unknown): string {
  if (!error || typeof error !== "object") {
    return "Passkey failed. Try again or use email and password.";
  }
  const err = error as {
    name?: string;
    message?: string;
    code?: string;
    error_code?: string;
  };
  const message = err.message ?? "";
  const name = err.name ?? "";
  const code = err.code ?? err.error_code ?? "";

  if (
    name === "NotAllowedError" ||
    /cancel|abort|denied/i.test(message) ||
    code === "ERROR_CEREMONY_ABORTED"
  ) {
    return "Passkey prompt was cancelled.";
  }
  if (/passkey_disabled/i.test(message) || code === "passkey_disabled") {
    return "Enable Passkeys in Supabase: Authentication → Passkeys (set RP ID + origins).";
  }
  if (/webauthn_challenge_expired/i.test(message) || code === "webauthn_challenge_expired") {
    return "Passkey prompt timed out. Try Sign in with Face ID / Passkey again.";
  }
  if (message) return message;
  return "Passkey failed. Try again or use email and password.";
}
