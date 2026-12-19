/** Admin CMS idle logout — 30 minutes without activity. */
export const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export const ADMIN_IDLE_COOKIE = "wdq_admin_last_active";

/** Cookie can outlive the idle window; expiry is based on the timestamp value. */
const ADMIN_IDLE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export function isAdminIdleExpired(
  lastActiveRaw: string | undefined,
  now = Date.now(),
) {
  // No cookie yet (fresh login / first deploy) — start the clock on touch.
  if (!lastActiveRaw) return false;
  const last = Number(lastActiveRaw);
  if (!Number.isFinite(last) || last <= 0) return true;
  return now - last > ADMIN_IDLE_TIMEOUT_MS;
}

export function adminIdleCookieOptions(
  maxAgeSeconds = ADMIN_IDLE_COOKIE_MAX_AGE_SECONDS,
) {
  return {
    path: "/admin",
    maxAge: Math.floor(maxAgeSeconds),
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    httpOnly: false, // client idle guard refreshes this on activity
  };
}
