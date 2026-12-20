"use client";

import type { HomeFaq } from "@/lib/content/types";
import { ANALYTICS_EVENTS } from "@/lib/analytics/event-types";
import { trackAnalyticsEvent } from "@/lib/analytics/track-client";
import { safeHref } from "@/lib/security/safe-url";

export default function V2Faq({ faq }: { faq: HomeFaq }) {
  const items = faq.items.filter(
    (item) => item.question.trim() && item.answer.trim(),
  );
  if (items.length === 0) return null;

  const rawCta = safeHref(faq.cta_href, "#contactus");
  const ctaHref =
    rawCta === "/#contactus" || rawCta.endsWith("#contactus")
      ? "#contactus"
      : rawCta;

  return (
    <section id="faq" className="v2-section" aria-labelledby="v2-faq-heading">
      <header className="v2-section-head">
        {faq.kicker.trim() ? <p className="v2-kicker">{faq.kicker}</p> : null}
        <h2 id="v2-faq-heading">{faq.title}</h2>
        {faq.lead.trim() ? <p>{faq.lead}</p> : null}
      </header>

      <div className="v2-faq-list">
        {items.map((item) => (
          <details key={item.question} className="v2-faq-item">
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>

      {faq.cta_label.trim() ? (
        <a
          href={ctaHref}
          className="v2-faq-cta"
          onClick={() => {
            void trackAnalyticsEvent(ANALYTICS_EVENTS.CTA_CLICK, {
              label: faq.cta_label,
              metadata: { href: ctaHref, placement: "v2-faq" },
            });
          }}
        >
          {faq.cta_label}
        </a>
      ) : null}
    </section>
  );
}
