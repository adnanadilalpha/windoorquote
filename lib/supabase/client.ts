import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        // Required for Supabase Passkeys (registerPasskey / signInWithPasskey).
        experimental: { passkey: true },
      },
    },
  );
}
