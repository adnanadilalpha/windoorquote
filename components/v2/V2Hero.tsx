import Image from "next/image";
import type { ReactNode } from "react";
import type { Client, HomeHero } from "@/lib/content/types";
import { mediaUrl } from "@/lib/content/media";
import { safeHref } from "@/lib/security/safe-url";
import V2HeroActions from "@/components/v2/V2HeroActions";

type Props = {
  hero: HomeHero;
  clients: Client[];
  clientsLabel?: string;
  ctaHint?: string;
  points?: string[];
  title: ReactNode;
};

export default function V2Hero({
  hero,
  clients,
  clientsLabel,
  ctaHint,
  points,
  title,
}: Props) {
  const rawCta = safeHref(hero.cta_href, "/#contactus");
  const ctaHref =
    rawCta === "/#contactus" ||
    rawCta === "/#contact" ||
    rawCta.endsWith("#contactus")
      ? "#contactus"
      : rawCta;
  const logos = clients.slice(0, 8);
  const chips = (points ?? []).map((point) => point.trim()).filter(Boolean);

  return (
    <section className="v2-hero" aria-label="Introduction">
      <div className="v2-hero-stage">
        <div className="v2-hero-copy">
          {title}
          <p className="v2-hero-lead">{hero.lead}</p>
          {chips.length > 0 ? (
            <ul className="v2-hero-points">
              {chips.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          ) : null}
          <V2HeroActions
            ctaLabel={hero.cta_label}
            ctaHref={ctaHref}
            hint={ctaHint}
          />
        </div>

        <div className="v2-hero-visual">
          <div className="v2-hero-shot">
            <Image
              src={mediaUrl(hero.image) || "/images/hero.jpg"}
              alt="WinDoor Quote on the manufacturing floor"
              fill
              priority
              sizes="(max-width: 960px) 100vw, 560px"
              className="v2-hero-product"
            />
          </div>
        </div>
      </div>

      {logos.length > 0 ? (
        <div className="v2-hero-proof">
          <div className="v2-hero-proof-inner">
            {clientsLabel?.trim() ? (
              <p className="v2-hero-proof-label">{clientsLabel}</p>
            ) : null}
            <div className="v2-hero-logos" aria-label={clientsLabel || "Clients"}>
              {logos.map((client) => (
                <a
                  key={client.id}
                  href={safeHref(client.href)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="v2-hero-logo"
                  title={client.name}
                >
                  <Image
                    src={mediaUrl(client.logo_path)}
                    alt={client.name}
                    width={140}
                    height={40}
                  />
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
