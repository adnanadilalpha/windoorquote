import { NextResponse, type NextRequest } from "next/server";
import { isBotUserAgent } from "@/lib/analytics/bot";
import { isSearchEngineCrawler } from "@/lib/seo/crawler";
import {
  MFG_CONTROL_PATH,
  MFG_EXPERIMENT_COOKIE,
  MFG_VARIANT_PATH,
  type MfgVariant,
} from "@/lib/ab/mfg-experiment-shared";

export {
  MFG_CONTROL_PATH,
  MFG_EXPERIMENT_COOKIE,
  MFG_EXPERIMENT_FLAG,
  MFG_VARIANT_PATH,
  type MfgVariant,
} from "@/lib/ab/mfg-experiment-shared";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

/** Opt-in: unset or anything other than "1" keeps everyone on control. */
export function mfgExperimentEnabled(): boolean {
  return process.env.MFG_V2_EXPERIMENT === "1";
}

function cookieOptions(maxAge = COOKIE_MAX_AGE) {
  return {
    path: "/",
    maxAge,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  };
}

function parseForce(request: NextRequest): MfgVariant | null {
  const raw = request.nextUrl.searchParams.get("ab");
  if (raw === "control" || raw === "a") return "control";
  if (raw === "variant" || raw === "b" || raw === "v2") return "variant";
  return null;
}

function readVariant(request: NextRequest): MfgVariant | null {
  const value = request.cookies.get(MFG_EXPERIMENT_COOKIE)?.value;
  if (value === "control" || value === "variant") return value;
  return null;
}

function assignVariant(): MfgVariant {
  return Math.random() < 0.5 ? "control" : "variant";
}

function setVariantCookie(response: NextResponse, variant: MfgVariant) {
  response.cookies.set(MFG_EXPERIMENT_COOKIE, variant, cookieOptions());
}

/**
 * Sticky 50/50 split for the manufacturing page.
 * Control stays on MFG_CONTROL_PATH; variant redirects to MFG_VARIANT_PATH.
 * Opt out with MFG_V2_EXPERIMENT=0. Force with ?ab=control | ?ab=variant.
 */
export async function applyMfgExperiment(
  request: NextRequest,
  passthrough: NextResponse,
): Promise<NextResponse> {
  if (!mfgExperimentEnabled()) return passthrough;

  const path = request.nextUrl.pathname;
  if (path !== MFG_CONTROL_PATH && path !== MFG_VARIANT_PATH) {
    return passthrough;
  }

  const ua = request.headers.get("user-agent");
  if (isBotUserAgent(ua)) return passthrough;
  if (await isSearchEngineCrawler(request)) return passthrough;

  const forced = parseForce(request);
  let variant = forced ?? readVariant(request);

  if (!variant) {
    if (
      process.env.NODE_ENV !== "production" &&
      path === MFG_CONTROL_PATH &&
      !forced
    ) {
      return passthrough;
    }
    variant = path === MFG_VARIANT_PATH ? "variant" : assignVariant();
  }

  if (path === MFG_VARIANT_PATH) {
    setVariantCookie(passthrough, "variant");
    passthrough.headers.set("X-Robots-Tag", "noindex, nofollow");
    return passthrough;
  }

  if (variant === "variant") {
    const url = request.nextUrl.clone();
    url.pathname = MFG_VARIANT_PATH;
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
