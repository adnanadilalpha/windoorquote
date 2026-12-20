import type { HomeAbout } from "@/lib/content/types";

/** Existing about kicker already used on the site About section. */
const PROCESS_KICKER = "From first quote to ship date";

export default function V2About({ about }: { about: HomeAbout }) {
  const steps = about.process ?? [];

  return (
    <section id="aboutus" className="v2-section">
      <div className="v2-about">
        <aside>
          <p className="v2-kicker">{PROCESS_KICKER}</p>
          <ol className="v2-process" aria-label="How WDQ works">
            {steps.map((step, i) => {
              const last = i === steps.length - 1;
              return (
                <li key={`${step}-${i}`} className="v2-process-item">
                  <div className="v2-process-rail">
                    <span className="v2-process-node" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {!last ? (
                      <span className="v2-process-line" aria-hidden="true" />
                    ) : null}
                  </div>
                  <span className="v2-process-label">{step}</span>
                </li>
              );
            })}
          </ol>
        </aside>

        <div className="v2-about-copy">
          {about.location.trim() ? (
            <p className="v2-about-location">{about.location}</p>
          ) : null}
          <h2>{about.title}</h2>
          <p className="v2-about-text">
            <strong>
              <em>{about.mission_lead}</em>
            </strong>
            {about.body}
          </p>
        </div>
      </div>
    </section>
  );
}
