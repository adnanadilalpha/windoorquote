export const SITE_URL = "https://www.windoorquote.com" as const;
export const SITE_NAME = "WinDoor Quote";
export const SITE_LEGAL_NAME = "WinDoor Quote";

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "" : normalized}`;
}

const CONTACT_URL = absoluteUrl("/#contactus");
const MFG_URL = absoluteUrl("/window-and-door-manufacturing-software");

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "ProfessionalService"],
    "@id": `${SITE_URL}/#organization`,
    name: SITE_LEGAL_NAME,
    alternateName: ["WDQ", "WinDoorQuote", "WinDoor Quote WDQ"],
    url: SITE_URL,
    logo: absoluteUrl("/images/logo.png"),
    image: absoluteUrl("/images/hero.jpg"),
    description:
      "WDQ (WinDoor Quote) provides cloud-based window and door quoting software and ERP for fenestration manufacturers.",
    foundingLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Omaha",
        addressRegion: "NE",
        addressCountry: "US",
      },
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Omaha",
      addressRegion: "NE",
      addressCountry: "US",
    },
    areaServed: [
      { "@type": "Country", name: "United States" },
      { "@type": "Country", name: "Canada" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "sales",
      url: CONTACT_URL,
      availableLanguage: ["English"],
    },
    knowsAbout: [
      "Window and door quoting software",
      "WDQ",
      "Window manufacturing software",
      "Door manufacturing software",
      "Cloud ERP quoting",
      "CNC integration",
      "Dealer quoting portals",
      "Fenestration ERP",
    ],
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: ["WDQ", "WinDoor Quote"],
    url: SITE_URL,
    description:
      "Official site for WDQ — window and door quoting software for manufacturers.",
    publisher: { "@id": `${SITE_URL}/#organization` },
    inLanguage: "en-US",
    potentialAction: {
      "@type": "CommunicateAction",
      name: "Contact WinDoor Quote",
      target: CONTACT_URL,
    },
  };
}

export function softwareApplicationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${MFG_URL}#software`,
    name: "WinDoor Quote",
    alternateName: ["WDQ", "WinDoor Quote WDQ"],
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Window and door quoting software",
    operatingSystem: "Web",
    url: SITE_URL,
    description:
      "WDQ is cloud-based window and door quoting software and ERP for window, door, screen, and partition manufacturers — including CNC integration, inventory, production scheduling, and dealer quoting.",
    featureList: [
      "Cloud based quoting",
      "CNC integration",
      "Inventory management",
      "Production scheduling",
      "Barcode tracking",
      "Dealer portals",
      "QuickBooks integration",
      "Integrated payments",
    ],
    offers: {
      "@type": "Offer",
      availability: "https://schema.org/InStock",
      url: CONTACT_URL,
    },
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

export function faqJsonLd(
  items: Array<{ question: string; answer: string }>,
) {
  const questions = items.filter(
    (item) => item.question.trim() && item.answer.trim(),
  );
  if (questions.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((item) => ({
      "@type": "Question",
      name: item.question.trim(),
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer.trim(),
      },
    })),
  };
}
