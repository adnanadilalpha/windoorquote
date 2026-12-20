import Image from "next/image";
import type { HomeSectionLabels, Testimonial } from "@/lib/content/types";
import { mediaUrl } from "@/lib/content/media";

type Props = {
  testimonials: Testimonial[];
  labels: Pick<
    HomeSectionLabels,
    "testimonials_kicker" | "testimonials_title"
  >;
};

export default function V2Testimonials({ testimonials, labels }: Props) {
  if (!testimonials.length) return null;

  return (
    <section id="testimonials" className="v2-section v2-proof">
      <header className="v2-section-head">
        {labels.testimonials_kicker.trim() ? (
          <p className="v2-kicker">{labels.testimonials_kicker}</p>
        ) : null}
        <h2>{labels.testimonials_title}</h2>
      </header>

      <div className="v2-proof-grid">
        {testimonials.map((item) => (
          <blockquote key={item.id} className="v2-proof-card">
            <p>“{item.quote}”</p>
            <footer>
              <div>
                <strong>{item.author}</strong>
                <span>{item.role}</span>
              </div>
              {item.logo_path ? (
                <span className="v2-proof-logo">
                  <Image
                    src={mediaUrl(item.logo_path)}
                    alt=""
                    fill
                    sizes="72px"
                  />
                </span>
              ) : null}
            </footer>
          </blockquote>
        ))}
      </div>
    </section>
  );
}
