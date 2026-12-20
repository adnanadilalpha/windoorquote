"use client";

import { useEffect } from "react";
import posthog from "posthog-js";
import {
  MFG_EXPERIMENT_COOKIE,
  MFG_EXPERIMENT_FLAG,
  type MfgVariant,
} from "@/lib/ab/mfg-experiment-shared";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

/** Registers manufacturing A/B membership with PostHog. */
export default function MfgExperimentBeacon({
  variant,
}: {
  variant: MfgVariant;
}) {
  useEffect(() => {
    const fromCookie = readCookie(MFG_EXPERIMENT_COOKIE);
    const resolved =
      fromCookie === "control" || fromCookie === "variant"
        ? fromCookie
        : variant;

    try {
      posthog.register({
        [MFG_EXPERIMENT_FLAG]: resolved,
        mfg_variant: resolved,
      });
      posthog.capture("$feature_flag_called", {
        $feature_flag: MFG_EXPERIMENT_FLAG,
        $feature_flag_response: resolved,
      });
    } catch {
      // PostHog may be uninitialized when the token is missing.
    }
  }, [variant]);

  return null;
}
