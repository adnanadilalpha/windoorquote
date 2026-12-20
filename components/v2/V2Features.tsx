import Image from "next/image";
import type { Feature, HomeSectionLabels } from "@/lib/content/types";
import { mediaUrl } from "@/lib/content/media";

type Props = {
  features: Feature[];
  labels: Pick<HomeSectionLabels, "features_kicker" | "features_title">;
};

/** Dense capability list — same CMS features, less page weight. */
export default function V2Features({ features, labels }: Props) {
  if (!features.length) return null;

  return (
    <section id="features" className="v2-section v2-features">
      <header className="v2-section-head">
        {labels.features_kicker.trim() ? (
          <p className="v2-kicker">{labels.features_kicker}</p>
        ) : null}
        <h2>{labels.features_title}</h2>
      </header>

      <ul className="v2-feature-list">
        {features.map((feature) => (
          <li key={feature.id} className="v2-feature-row">
            <span className="v2-feature-icon">
              <Image
                src={mediaUrl(feature.image_path)}
                alt=""
                width={48}
                height={48}
                unoptimized
              />
            </span>
            <div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
