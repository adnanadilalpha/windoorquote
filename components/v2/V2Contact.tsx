"use client";

import ContactForm from "@/components/home/ContactForm";
import type { HomeContact } from "@/lib/content/types";

export default function V2Contact({ contact }: { contact: HomeContact }) {
  return (
    <section id="contactus" className="v2-contact">
      <div className="v2-contact-inner">
        <div className="v2-contact-copy">
          {contact.kicker.trim() ? (
            <p className="v2-kicker">{contact.kicker}</p>
          ) : null}
          <h2>{contact.title}</h2>
          <p>{contact.body}</p>
          <ul className="v2-contact-points" aria-hidden="true">
            {contact.points.map((point) => (
              <li key={point}>
                <span />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="v2-contact-form-wrap">
          <p>{contact.form_heading}</p>
          <ContactForm
            submitLabel={contact.submit_label}
            hint={contact.hint}
            successMessage={contact.success_message}
            showHint
            sourcePage="/v2"
          />
        </div>
      </div>
    </section>
  );
}
