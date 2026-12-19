import MfaSetup from "@/components/admin/MfaSetup";

export default function TwoFactorPage() {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="admin-page-title">Two-factor authentication</h1>
        <p className="admin-page-desc">
          Add a passkey so you can open the CMS with Face ID / Touch ID. Keep an
          authenticator app as backup for password sign-in.
        </p>
      </header>
      <MfaSetup />
    </div>
  );
}
