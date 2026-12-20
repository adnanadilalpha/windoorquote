"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { HeaderSettings, NavLink } from "@/lib/content/types";
import { mediaUrl } from "@/lib/content/media";
import { ANALYTICS_EVENTS } from "@/lib/analytics/event-types";
import { trackAnalyticsEvent } from "@/lib/analytics/track-client";
import { safeHref } from "@/lib/security/safe-url";
import {
  MFG_CONTROL_PATH,
  MFG_VARIANT_PATH,
} from "@/lib/ab/mfg-experiment-shared";

type Props = {
  navLinks: NavLink[];
  header: HeaderSettings;
};

/** Anchors that exist on CRO B pages (no videos/team). */
const HOME_CRO_NAV_HASHES = new Set([
  "#features",
  "#testimonials",
  "#aboutus",
  "#contactus",
]);

const MFG_CRO_NAV_HASHES = new Set([
  "#features",
  "#testimonials",
  "#contactus",
]);

const HOME_CRO_PATH = "/v2";

function remapCroHref(href: string, isCroB: boolean): string {
  if (!isCroB) return href;
  if (href.includes("#")) return `#${href.split("#").pop()}`;
  if (href === "/" || href === "") return HOME_CRO_PATH;
  if (href === MFG_CONTROL_PATH || href.endsWith(MFG_CONTROL_PATH)) {
    return MFG_VARIANT_PATH;
  }
  return href;
}

export default function Header({ navLinks, header }: Props) {
  const pathname = usePathname();
  const isHomeCro = pathname === HOME_CRO_PATH;
  const isMfgCro = pathname === MFG_VARIANT_PATH;
  const isCroB = isHomeCro || isMfgCro;
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const allowedHashes = isMfgCro
    ? MFG_CRO_NAV_HASHES
    : isHomeCro
      ? HOME_CRO_NAV_HASHES
      : null;

  const links = allowedHashes
    ? navLinks.filter((link) => {
        const href = safeHref(link.href);
        const hash = href.includes("#") ? `#${href.split("#").pop()}` : "";
        return allowedHashes.has(hash);
      })
    : navLinks;

  const rawCta = safeHref(header.cta_href);
  const ctaHref =
    isCroB &&
    (rawCta.endsWith("#contactus") ||
      rawCta === "/#contact" ||
      rawCta === "#contactus")
      ? "#contactus"
      : remapCroHref(rawCta, isCroB);

  const logoHref = isCroB ? HOME_CRO_PATH : "/";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  function trackNav(label: string, href: string) {
    void trackAnalyticsEvent(ANALYTICS_EVENTS.NAV_CLICK, {
      label,
      metadata: { href },
    });
  }

  function trackCta(label: string, href: string) {
    void trackAnalyticsEvent(ANALYTICS_EVENTS.CTA_CLICK, {
      label,
      metadata: { href, placement: "header" },
    });
  }

  return (
    <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
      <div className="header-inner">
        <Link
          href={logoHref}
          className="logo-link"
          onClick={() => {
            setOpen(false);
            trackNav("Logo", logoHref);
          }}
        >
          <Image
            src={mediaUrl(header.logo_path) || "/images/logo.png"}
            alt={header.logo_alt || "WinDoor Quote"}
            width={174}
            height={44}
            priority
            style={{ width: "auto", height: "auto" }}
          />
        </Link>

        <button
          type="button"
          className={`mobile-toggle${open ? " is-open" : ""}`}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>

        <div
          className={`nav-backdrop${open ? " is-open" : ""}`}
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />

        <nav className={`main-nav${open ? " is-open" : ""}`}>
          <ul>
            {links.map((link) => {
              const croHref = remapCroHref(safeHref(link.href), isCroB);
              return (
                <li key={link.id}>
                  <a
                    href={croHref}
                    onClick={() => {
                      setOpen(false);
                      trackNav(link.label, croHref);
                    }}
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
          <a
            href={ctaHref}
            className="header-cta"
            onClick={() => {
              setOpen(false);
              trackCta(header.cta_label, ctaHref);
            }}
          >
            {header.cta_label}
          </a>
        </nav>
      </div>
    </header>
  );
}
