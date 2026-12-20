import Image from "next/image";
import type {
  ManufacturingCard,
  ManufacturingSection,
} from "@/lib/content/types";
import { mediaUrl } from "@/lib/content/media";

const pairIcons = {
  layers: (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="10" y="14" width="28" height="20" rx="2" stroke="currentColor" strokeWidth="2.5" />
      <path d="M16 20h16M16 26h10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),
  spark: (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M24 8c1.2 7 8 13.8 16 16-8 2.2-14.8 9-16 16-1.2-7-8-13.8-16-16 8-2.2 14.8-9 16-16Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  ),
  sliders: (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 12v24M12 24h24M16 16l16 16M32 16 16 32" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="2.5" />
      <path d="M24 16v10M20 30h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),
} as const;

type IconKey = keyof typeof pairIcons;

type Props = {
  oneApp: ManufacturingSection;
  cutOnce: ManufacturingSection;
  oneAppCards: ManufacturingCard[];
  cutOnceCards: ManufacturingCard[];
};

function iconFor(raw: string, fallback: IconKey) {
  return pairIcons[(raw as IconKey) in pairIcons ? (raw as IconKey) : fallback];
}

/** One-app + cut-once in CRO order — product story before feature dump. */
export default function MfgV2Blocks({
  oneApp,
  cutOnce,
  oneAppCards,
  cutOnceCards,
}: Props) {
  return (
    <>
      <section id="one-app" className="v2-section mfg-v2-block">
        <div className="mfg-v2-block-grid">
          <div className="mfg-v2-block-art">
            <Image
              src={mediaUrl(oneApp.image)}
              alt=""
              width={520}
              height={420}
              className="mfg-v2-illustration"
            />
          </div>
          <div className="mfg-v2-block-copy">
            <h2>{oneApp.title}</h2>
            <p>{oneApp.body}</p>
            <div className="mfg-v2-mini-grid">
              {oneAppCards.map((card) => (
                <article key={card.id} className="mfg-v2-mini">
                  <span className="mfg-v2-mini-icon">{iconFor(card.icon, "layers")}</span>
                  <div>
                    <h3>{card.title}</h3>
                    <p>{card.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="v2-section mfg-v2-block mfg-v2-block--tint">
        <div className="mfg-v2-block-grid mfg-v2-block-grid--reverse">
          <div className="mfg-v2-block-copy">
            <h2>{cutOnce.title}</h2>
            <p>{cutOnce.body}</p>
            <div className="mfg-v2-mini-grid">
              {cutOnceCards.map((card) => (
                <article key={card.id} className="mfg-v2-mini">
                  <span className="mfg-v2-mini-icon">{iconFor(card.icon, "check")}</span>
                  <div>
                    <h3>{card.title}</h3>
                    <p>{card.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
          <div className="mfg-v2-block-art">
            <Image
              src={mediaUrl(cutOnce.image)}
              alt=""
              width={520}
              height={420}
              className="mfg-v2-illustration"
            />
          </div>
        </div>
      </section>
    </>
  );
}
