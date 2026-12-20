import type { Metadata } from "next";
import "@/components/v2/v2.css";
import V2Close from "@/components/v2/V2Close";
import V2ExperimentBeacon from "@/components/v2/V2ExperimentBeacon";
import V2Features from "@/components/v2/V2Features";
import V2Hero from "@/components/v2/V2Hero";
import V2Story from "@/components/v2/V2Story";
import V2Testimonials from "@/components/v2/V2Testimonials";
import JsonLd from "@/components/JsonLd";
import {
  fallbacks,
  getClients,
  getFeatures,
  getSetting,
  getTestimonials,
} from "@/lib/content/queries";
import { absoluteUrl, faqJsonLd, SITE_NAME, softwareApplicationJsonLd } from "@/lib/seo";
import { buildPageMetadata } from "@/lib/seo/page-metadata";
import type {
  HomeAbout,
  HomeContact,
  HomeFaq,
  HomeHero,
  HomeSectionLabels,
  SiteMeta,
} from "@/lib/content/types";

export const revalidate = 300;

/** Intentional: A/B variant stays out of the index; canonical points at /. */
const VARIANT_ROBOTS = {
  index: false,
  follow: false,
  googleBot: {
    index: false,
    follow: false,
  },
} satisfies NonNullable<Metadata["robots"]>;

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getSetting<SiteMeta>("site_meta", fallbacks.siteMeta);
  const base = buildPageMetadata({
    title: meta.title,
    description: meta.description,
    path: "/v2",
  });
  const ogImage = absoluteUrl("/images/hero.jpg");

  return {
    ...base,
    robots: VARIANT_ROBOTS,
    alternates: {
      ...base.alternates,
      canonical: "/",
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: absoluteUrl("/"),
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

export default async function LandingV2Page() {
  const [hero, about, faq, contact, labels, features, clients, testimonials] =
    await Promise.all([
      getSetting<HomeHero>("home_hero", fallbacks.homeHero),
      getSetting<HomeAbout>("home_about", fallbacks.homeAbout),
      getSetting<HomeFaq>("home_faq", fallbacks.homeFaq),
      getSetting<HomeContact>("home_contact", fallbacks.homeContact),
      getSetting<HomeSectionLabels>(
        "home_section_labels",
        fallbacks.homeSectionLabels,
      ),
      getFeatures(),
      getClients(),
      getTestimonials(),
    ]);

  return (
    <main className="v2-page">
      <V2ExperimentBeacon variant="variant" />
      <JsonLd data={[softwareApplicationJsonLd(), faqJsonLd(faq.items)]} />

      {/* 1. Decide */}
      <V2Hero
        hero={hero}
        clients={clients}
        clientsLabel={labels.clients_title}
        ctaHint={contact.hint}
        points={contact.points}
        title={<h1 className="v2-hero-title">{hero.title}</h1>}
      />

      <V2Story about={about} part="process" />
      <V2Features features={features} labels={labels} />
      <V2Testimonials testimonials={testimonials} labels={labels} />
      <V2Story about={about} part="about" />
      <V2Close faq={faq} contact={contact} />
    </main>
  );
}
