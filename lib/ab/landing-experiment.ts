import { NextResponse, type NextRequest } from "next/server";
import { isBotUserAgent } from "@/lib/analytics/bot";
import { isSearchEngineCrawler } from "@/lib/seo/crawler";
import {
  LANDING_EXPERIMENT_COOKIE,
  type LandingVariant,
} from "@/lib/ab/landing-experiment-shared";

export {
  LANDING_EXPERIMENT_COOKIE,
  LANDING_EXPERIMENT_FLAG,
  type LandingVariant,
} from "@/lib/ab/landing-experiment-shared";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

/** Opt-in: unset or anything other than "1" keeps everyone on control (/). */
export function landingExperimentEnabled(): boolean {
  return process.env.LANDING_V2_EXPERIMENT === "1";
}

function cookieOptions(maxAge = COOKIE_MAX_AGE) {
  return {
    path: "/",
    maxAge,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    httpOnly: false, // readable by PostHog beacon on the client
  };
}

function parseForce(request: NextRequest): LandingVariant | null {
  const raw = request.nextUrl.searchParams.get("ab");
  if (raw === "control" || raw === "a") return "control";
  if (raw === "variant" || raw === "b" || raw === "v2") return "variant";
  return null;
}

function readVariant(request: NextRequest): LandingVariant | null {
  const value = request.cookies.get(LANDING_EXPERIMENT_COOKIE)?.value;
  if (value === "control" || value === "variant") return value;
  return null;
}

function assignVariant(): LandingVariant {
  return Math.random() < 0.5 ? "control" : "variant";
}

function setVariantCookie(response: NextResponse, variant: LandingVariant) {
  response.cookies.set(
    LANDING_EXPERIMENT_COOKIE,
    variant,
    cookieOptions(),
  );
}

/**
 * Sticky 50/50 split: control stays on `/`, variant redirects to `/v2`.
 * Skips bots/crawlers. Direct `/v2` always allowed (preview + assigned).
 * Opt out with LANDING_V2_EXPERIMENT=0.
 * Force with ?ab=control | ?ab=variant.
 */
export async function applyLandingExperiment(
  request: NextRequest,
  passthrough: NextResponse,
): Promise<NextResponse> {
  if (!landingExperimentEnabled()) return passthrough;

  const path = request.nextUrl.pathname;
  if (path !== "/" && path !== "/v2") return passthrough;

  const ua = request.headers.get("user-agent");
  if (isBotUserAgent(ua)) return passthrough;
  if (await isSearchEngineCrawler(request)) return passthrough;

  const forced = parseForce(request);
  let variant = forced ?? readVariant(request);

  // In development, do not auto-assign on `/` so local work stays predictable.
  // Direct `/v2` and force params still work.
  if (!variant) {
    if (process.env.NODE_ENV !== "production" && path === "/" && !forced) {
      return passthrough;
    }
    variant = path === "/v2" ? "variant" : assignVariant();
  }

  if (path === "/v2") {
    setVariantCookie(passthrough, "variant");
    passthrough.headers.set("X-Robots-Tag", "noindex, nofollow");
    return passthrough;
  }

  // path === "/"
  if (variant === "variant") {
    const url = request.nextUrl.clone();
    url.pathname = "/v2";
    // Drop force param after assignment so the URL stays clean.
    url.searchParams.delete("ab");
    const redirect = NextResponse.redirect(url);
    passthrough.cookies.getAll().forEach((cookie) => {
      redirect.cookies.set(cookie.name, cookie.value);
    });
    setVariantCookie(redirect, "variant");
    redirect.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirect;
  }

  setVariantCookie(passthrough, "control");
  return passthrough;
}
