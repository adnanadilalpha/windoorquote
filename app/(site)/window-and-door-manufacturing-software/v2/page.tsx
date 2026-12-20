import type { Metadata } from "next";
import "@/components/v2/v2.css";
import "@/components/mfg-v2/mfg-v2.css";
import MfgExperimentBeacon from "@/components/mfg-v2/MfgExperimentBeacon";
import MfgV2Blocks from "@/components/mfg-v2/MfgV2Blocks";
import MfgV2Hero from "@/components/mfg-v2/MfgV2Hero";
import V2Close from "@/components/v2/V2Close";
import V2Features from "@/components/v2/V2Features";
import V2Testimonials from "@/components/v2/V2Testimonials";
import JsonLd from "@/components/JsonLd";
import {
  fallbacks,
  getFeatures,
  getManufacturingCards,
  getManufacturingPartners,
  getSetting,
  getTestimonials,
} from "@/lib/content/queries";
import { absoluteUrl, faqJsonLd, SITE_NAME, softwareApplicationJsonLd } from "@/lib/seo";
import { buildPageMetadata } from "@/lib/seo/page-metadata";
import {
  MFG_CONTROL_PATH,
  MFG_VARIANT_PATH,
} from "@/lib/ab/mfg-experiment-shared";
import type {
  HomeContact,
  HomeFaq,
  HomeSectionLabels,
  ManufacturingCtas,
  ManufacturingHero,
  ManufacturingSection,
  SiteMeta,
} from "@/lib/content/types";

export const revalidate = 300;

/** Intentional: A/B variant stays out of the index; canonical points at control. */
const VARIANT_ROBOTS = {
  index: false,
  follow: false,
  googleBot: {
    index: false,
    follow: false,
  },
} satisfies NonNullable<Metadata["robots"]>;

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getSetting<SiteMeta>(
    "manufacturing_meta",
    fallbacks.manufacturingMeta,
  );
  const base = buildPageMetadata({
    title: meta.title,
    description: meta.description,
    path: MFG_VARIANT_PATH,
  });
  const ogImage = absoluteUrl("/images/hero.jpg");

  return {
    ...base,
    robots: VARIANT_ROBOTS,
    alternates: {
      ...base.alternates,
      canonical: MFG_CONTROL_PATH,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: absoluteUrl(MFG_CONTROL_PATH),
      siteName: SITE_NAME,
      title: meta.title,
      description: meta.description,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: "WinDoor Quote manufacturing software",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.description,
      images: [ogImage],
    },
  };
}

export default async function ManufacturingSoftwareV2Page() {
  const [
    hero,
    oneApp,
    cutOnce,
    ctas,
    partners,
    oneAppCards,
    cutOnceCards,
    features,
    testimonials,
    labels,
    faq,
    contact,
  ] = await Promise.all([
    getSetting<ManufacturingHero>(
      "manufacturing_hero",
      fallbacks.manufacturingHero,
    ),
    getSetting<ManufacturingSection>(
      "manufacturing_one_app",
      fallbacks.manufacturingOneApp,
    ),
    getSetting<ManufacturingSection>(
      "manufacturing_cut_once",
      fallbacks.manufacturingCutOnce,
    ),
    getSetting<ManufacturingCtas>(
      "manufacturing_ctas",
      fallbacks.manufacturingCtas,
    ),
    getManufacturingPartners(),
    getManufacturingCards("one_app"),
    getManufacturingCards("cut_once"),
    getFeatures(),
    getTestimonials(),
    getSetting<HomeSectionLabels>(
      "home_section_labels",
      fallbacks.homeSectionLabels,
    ),
    getSetting<HomeFaq>("home_faq", fallbacks.homeFaq),
    getSetting<HomeContact>("home_contact", fallbacks.homeContact),
  ]);

  return (
    <main className="v2-page mfg-v2-page">
      <MfgExperimentBeacon variant="variant" />
      <JsonLd data={[softwareApplicationJsonLd(), faqJsonLd(faq.items)]} />

      <MfgV2Hero
        hero={hero}
        partners={partners}
        primaryCtaLabel={ctas.contact.cta}
        primaryCtaHref="#contactus"
        hint={contact.hint}
        title={<h1 className="v2-hero-title">{hero.title}</h1>}
      />

      <MfgV2Blocks
        oneApp={oneApp}
        cutOnce={cutOnce}
        oneAppCards={oneAppCards}
        cutOnceCards={cutOnceCards}
      />

      <V2Features features={features} labels={labels} />
      <V2Testimonials testimonials={testimonials} labels={labels} />
      <V2Close
        faq={faq}
        contact={contact}
        sourcePage={MFG_VARIANT_PATH}
      />
    </main>
  );
}
