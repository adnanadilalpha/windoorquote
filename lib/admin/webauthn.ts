export function supportsPasskeys(): boolean {
  if (typeof window === "undefined") return false;
  return (
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials?.create === "function" &&
    typeof navigator.credentials?.get === "function"
  );
}

export function webauthnRpConfig() {
  return {
    rpId: window.location.hostname,
    rpOrigins: [window.location.origin],
  };
}

export function formatWebAuthnError(error: unknown): string {
  if (!error || typeof error !== "object") {
    return "Passkey failed. Try again or use your authenticator code.";
  }
  const err = error as { name?: string; message?: string; code?: string };
  const message = err.message ?? "";
  const name = err.name ?? "";
  const code = err.code ?? "";

  if (
    name === "NotAllowedError" ||
    /cancel|abort|denied/i.test(message) ||
    code === "ERROR_CEREMONY_ABORTED"
  ) {
    return "Passkey prompt was cancelled.";
  }
  if (
    /passkey_disabled|not enabled/i.test(message) ||
    code === "passkey_disabled"
  ) {
    return "Passkeys are not enabled for this project yet. Enable WebAuthn / Passkeys in Supabase Auth settings.";
  }
  if (message) return message;
  return "Passkey failed. Try again or use your authenticator code.";
}
