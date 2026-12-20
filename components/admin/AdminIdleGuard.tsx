"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { createClient } from "@/lib/supabase/client";
import {
  ADMIN_IDLE_COOKIE,
  ADMIN_IDLE_TIMEOUT_MS,
  adminIdleCookieOptions,
} from "@/lib/admin/session-timeout";

const ACTIVITY_EVENTS = [
  "pointerdown",
  "keydown",
  "mousemove",
  "scroll",
  "touchstart",
  "wheel",
] as const;

/** Throttle cookie/timer refreshes so mousemove doesn't spam. */
const TOUCH_THROTTLE_MS = 15_000;

function writeActivityCookie(now: number) {
  const opts = adminIdleCookieOptions();
  const secure = opts.secure ? "; Secure" : "";
  document.cookie = `${ADMIN_IDLE_COOKIE}=${now}; Path=${opts.path}; Max-Age=${opts.maxAge}; SameSite=${opts.sameSite}${secure}`;
}

function clearActivityCookie() {
  document.cookie = `${ADMIN_IDLE_COOKIE}=; Path=/admin; Max-Age=0; SameSite=Lax`;
}

/**
 * Signs the admin out after 30 minutes of no interaction,
 * and keeps the idle cookie fresh while they are active.
 */
export default function AdminIdleGuard() {
  const router = useRouter();
  const lastTouchRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let signedOut = false;

    async function expireSession() {
      if (signedOut) return;
      signedOut = true;
      clearActivityCookie();
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Still send them to login.
      }
      posthog.reset();
      router.replace("/admin/login?error=session_expired");
      router.refresh();
    }

    function armTimer() {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void expireSession();
      }, ADMIN_IDLE_TIMEOUT_MS);
    }

    function onActivity() {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - lastTouchRef.current < TOUCH_THROTTLE_MS) {
        return;
      }
      lastTouchRef.current = now;
      writeActivityCookie(now);
      armTimer();
    }

    // Start clock immediately on mount (covers open-and-walk-away).
    writeActivityCookie(Date.now());
    armTimer();

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, onActivity, { passive: true });
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, onActivity);
      }
    };
  }, [router]);

  return null;
}
