import MfaSetup from "@/components/admin/MfaSetup";

export default function TwoFactorPage() {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="admin-page-title">Two-factor authentication</h1>
        <p className="admin-page-desc">
          Prefer a passkey for faster, phishing-resistant sign-in. Keep an
          authenticator app as backup. Both are free — no SMS.
        </p>
      </header>
      <MfaSetup />
    </div>
  );
}
