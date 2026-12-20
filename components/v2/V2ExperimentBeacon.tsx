"use client";

import { useEffect } from "react";
import posthog from "posthog-js";
import {
  LANDING_EXPERIMENT_COOKIE,
  LANDING_EXPERIMENT_FLAG,
  type LandingVariant,
} from "@/lib/ab/landing-experiment-shared";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

/** Registers sticky experiment membership with PostHog for analysis. */
export default function V2ExperimentBeacon({
  variant,
}: {
  variant: LandingVariant;
}) {
  useEffect(() => {
    const fromCookie = readCookie(LANDING_EXPERIMENT_COOKIE);
    const resolved =
      fromCookie === "control" || fromCookie === "variant"
        ? fromCookie
        : variant;

    try {
      posthog.register({
        [LANDING_EXPERIMENT_FLAG]: resolved,
        landing_variant: resolved,
      });
      posthog.capture("$feature_flag_called", {
        $feature_flag: LANDING_EXPERIMENT_FLAG,
        $feature_flag_response: resolved,
      });
    } catch {
      // PostHog may be uninitialized when the token is missing.
    }
  }, [variant]);

  return null;
}
