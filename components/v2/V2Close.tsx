import ContactForm from "@/components/home/ContactForm";
import type { HomeContact, HomeFaq } from "@/lib/content/types";

type Props = {
  faq: HomeFaq;
  contact: HomeContact;
  sourcePage?: string;
};

/** Contact first (convert), FAQ beside it (objections) — form is the primary. */
export default function V2Close({
  faq,
  contact,
  sourcePage = "/v2",
}: Props) {
  const items = faq.items.filter(
    (item) => item.question.trim() && item.answer.trim(),
  );

  return (
    <section id="contactus" className="v2-close">
      <div className="v2-close-inner">
        <div id="contact-form" className="v2-close-form">
          {contact.kicker.trim() ? (
            <p className="v2-kicker">{contact.kicker}</p>
          ) : null}
          <h2>{contact.title}</h2>
          <p className="v2-close-lead">{contact.body}</p>
          <ul className="v2-close-points">
            {contact.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <div className="v2-form-shell">
            <p className="v2-form-heading">{contact.form_heading}</p>
            <ContactForm
              submitLabel={contact.submit_label}
              hint={contact.hint}
              successMessage={contact.success_message}
              showHint
              sourcePage={sourcePage}
            />
          </div>
        </div>

        <div className="v2-close-faq">
          {faq.kicker.trim() ? <p className="v2-kicker">{faq.kicker}</p> : null}
          <h2 id="v2-faq-heading">{faq.title}</h2>
          {faq.lead.trim() ? <p className="v2-close-lead">{faq.lead}</p> : null}

          {items.length > 0 ? (
            <div className="v2-faq-list">
              {items.map((item) => (
                <details key={item.question} className="v2-faq-item">
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
