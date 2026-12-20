"use client";

import { usePathname } from "next/navigation";
import type { FooterSettings } from "@/lib/content/types";
import { ANALYTICS_EVENTS } from "@/lib/analytics/event-types";
import { TrackedLink } from "@/components/analytics/TrackedLink";
import {
  MFG_CONTROL_PATH,
  MFG_VARIANT_PATH,
} from "@/lib/ab/mfg-experiment-shared";

const HOME_CRO_PATH = "/v2";

export default function Footer({ footer }: { footer: FooterSettings }) {
  const pathname = usePathname();
  const onHomeB = pathname === HOME_CRO_PATH;
  const onMfgB = pathname === MFG_VARIANT_PATH;
  const onCroB = onHomeB || onMfgB;

  const brandHref =
    onCroB && (footer.brand_href === "/" || footer.brand_href === "")
      ? HOME_CRO_PATH
      : footer.brand_href;

  const manufacturingHref =
    onCroB &&
    (footer.manufacturing_href === MFG_CONTROL_PATH ||
      footer.manufacturing_href.endsWith(MFG_CONTROL_PATH))
      ? MFG_VARIANT_PATH
      : footer.manufacturing_href;

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <p>
          Copyright © {footer.copyright_year} -{" "}
          <TrackedLink
            href={brandHref}
            fallbackHref="/"
            eventName={ANALYTICS_EVENTS.NAV_CLICK}
            label={footer.brand_name}
          >
            {footer.brand_name}
          </TrackedLink>{" "}
          -{" "}
          <TrackedLink
            href={manufacturingHref}
            eventName={ANALYTICS_EVENTS.NAV_CLICK}
            label={footer.manufacturing_label}
          >
            {footer.manufacturing_label}
          </TrackedLink>
        </p>
        <div className="footer-links">
          <TrackedLink
            href={footer.privacy_href}
            fallbackHref="/privacy-policy"
            eventName={ANALYTICS_EVENTS.NAV_CLICK}
            label={footer.privacy_label}
          >
            {footer.privacy_label}
          </TrackedLink>
        </div>
      </div>
    </footer>
  );
}
