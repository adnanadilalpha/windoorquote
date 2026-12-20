"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import type { ManufacturingHero, ManufacturingPartner } from "@/lib/content/types";
import { mediaUrl } from "@/lib/content/media";
import { ANALYTICS_EVENTS } from "@/lib/analytics/event-types";
import { trackAnalyticsEvent } from "@/lib/analytics/track-client";
import { safeHref } from "@/lib/security/safe-url";

type Props = {
  hero: ManufacturingHero;
  partners: ManufacturingPartner[];
  primaryCtaLabel: string;
  primaryCtaHref?: string;
  hint?: string;
  title: ReactNode;
};

export default function MfgV2Hero({
  hero,
  partners,
  primaryCtaLabel,
  primaryCtaHref = "#contactus",
  hint,
  title,
}: Props) {
  const ctaHref = safeHref(primaryCtaHref, "#contactus");

  return (
    <section className="v2-hero mfg-v2-hero" aria-label="Introduction">
      <div className="v2-hero-stage">
        <div className="v2-hero-copy">
          {title}
          <p className="v2-hero-lead">{hero.body}</p>
          <div className="v2-hero-actions">
            <a
              href={ctaHref}
              className="v2-hero-cta"
              onClick={() => {
                void trackAnalyticsEvent(ANALYTICS_EVENTS.CTA_CLICK, {
                  label: primaryCtaLabel,
                  metadata: { href: ctaHref, placement: "mfg-v2-hero" },
                });
              }}
            >
              {primaryCtaLabel}
            </a>
            {hint?.trim() ? <p className="v2-hero-hint">{hint}</p> : null}
            {hero.cta.trim() ? (
              <a
                href="#one-app"
                className="mfg-v2-secondary"
                onClick={() => {
                  void trackAnalyticsEvent(ANALYTICS_EVENTS.CTA_CLICK, {
                    label: hero.cta,
                    metadata: { href: "#one-app", placement: "mfg-v2-hero-secondary" },
                  });
                }}
              >
                {hero.cta}
              </a>
            ) : null}
          </div>
        </div>

        <div className="v2-hero-visual">
          <div className="mfg-v2-art">
            <Image
              src={mediaUrl(hero.image)}
              alt="WinDoor Quote window and door manufacturing software"
              width={560}
              height={420}
              priority
              className="mfg-v2-illustration"
            />
          </div>
        </div>
      </div>

      {partners.length > 0 ? (
        <div className="v2-hero-proof">
          <div className="v2-hero-proof-inner">
            <p className="v2-hero-proof-label">Partners</p>
            <div className="v2-hero-logos" aria-label="Partners">
              {partners.map((partner) => (
                <span key={partner.id} className="v2-hero-logo" title={partner.name}>
                  <Image
                    src={mediaUrl(partner.logo_path)}
                    alt={partner.name}
                    width={140}
                    height={40}
                  />
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
