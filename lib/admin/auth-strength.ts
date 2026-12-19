type AalSnapshot = {
  currentLevel: string | null;
  nextLevel: string | null;
  currentAuthenticationMethods?: Array<string | { method: string }>;
} | null | undefined;

function methodName(entry: string | { method: string }): string {
  return typeof entry === "string" ? entry : entry.method;
}

/** True when passkey (or completed MFA) already proved identity for this session. */
export function sessionMeetsAdminAuth(aal: AalSnapshot): boolean {
  if (!aal) return true;
  if (aal.currentLevel === "aal2") return true;
  // No verified MFA factors → password / passkey alone is enough.
  if (aal.nextLevel !== "aal2") return true;
  // Passwordless passkey sign-in counts as strong enough — don't also force TOTP.
  return (aal.currentAuthenticationMethods ?? []).some((entry) =>
    /passkey|webauthn/i.test(methodName(entry)),
  );
}
