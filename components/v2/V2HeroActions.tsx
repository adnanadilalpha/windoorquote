"use client";

import { ANALYTICS_EVENTS } from "@/lib/analytics/event-types";
import { trackAnalyticsEvent } from "@/lib/analytics/track-client";

type Props = {
  ctaLabel: string;
  ctaHref: string;
  hint?: string;
};

/** Single primary CTA — CRO: no competing secondary action in the hero. */
export default function V2HeroActions({ ctaLabel, ctaHref, hint }: Props) {
  return (
    <div className="v2-hero-actions">
      <a
        href={ctaHref}
        className="v2-hero-cta"
        onClick={() => {
          void trackAnalyticsEvent(ANALYTICS_EVENTS.CTA_CLICK, {
            label: ctaLabel,
            metadata: { href: ctaHref, placement: "v2-hero" },
          });
        }}
      >
        {ctaLabel}
      </a>
      {hint?.trim() ? <p className="v2-hero-hint">{hint}</p> : null}
    </div>
  );
}
