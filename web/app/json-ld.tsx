import { FOUNDER, FOUNDER_ID, ORG_ID, SITE_NAME, SITE_URL, WEBSITE_ID } from "./site-config";

/** The one Pagelyt Organization, by id plus the basics, so any page's structured data names the same brand. */
export const orgRef = () => ({
  "@type": "Organization",
  "@id": ORG_ID,
  name: SITE_NAME,
  url: SITE_URL,
  logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
});

/** The Pagelyt WebSite, by id. */
export const siteRef = () => ({ "@type": "WebSite", "@id": WEBSITE_ID, name: SITE_NAME, url: SITE_URL });

/** The founder and blog author. */
export const founderLd = () => ({
  "@type": "Person",
  "@id": FOUNDER_ID,
  name: FOUNDER.name,
  jobTitle: FOUNDER.role,
  url: `${SITE_URL}/about#founder`,
  sameAs: FOUNDER.profiles,
  worksFor: { "@id": ORG_ID },
  knowsAbout: ["Website performance", "Technical SEO", "Web accessibility", "Full stack development", "AI engineering"],
});

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export const crumbLd = (items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: `${SITE_URL}${path}`,
  })),
});

export const faqLd = (faq: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map(([q, a]) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});
