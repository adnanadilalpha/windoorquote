import type { HomeAbout } from "@/lib/content/types";

const PROCESS_KICKER = "From first quote to ship date";

type Props = {
  about: HomeAbout;
  part: "process" | "about";
};

/** Process sits under the hero. About comes after proof, so the bio does not interrupt the offer. */
export default function V2Story({ about, part }: Props) {
  if (part === "process") {
    const steps = about.process ?? [];
    if (!steps.length) return null;

    return (
      <section className="v2-process" aria-label="How WDQ works">
        <div className="v2-process-inner">
          <p className="v2-kicker">{PROCESS_KICKER}</p>
          <ol className="v2-steps">
            {steps.map((step, i) => (
              <li key={`${step}-${i}`} className="v2-step">
                <span className="v2-step-num" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="v2-step-label">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section id="aboutus" className="v2-section v2-about">
      <div className="v2-about-copy">
        {about.location.trim() ? (
          <p className="v2-kicker">{about.location}</p>
        ) : null}
        <h2>{about.title}</h2>
        <p>
          <strong>
            <em>{about.mission_lead}</em>
          </strong>
          {about.body}
        </p>
      </div>
    </section>
  );
}
