import Home from "./home";
import { POSTS } from "./blog-data";
import { PLANS } from "./content";
import { JsonLd, founderLd } from "./json-ld";
import { CONTACT_EMAIL, FOUNDER_ID, ORG_ID, SITE_ALT_NAMES, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL, SOCIAL_PROFILES, WEBSITE_ID } from "./site-config";

export default function Page() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": ORG_ID,
              name: SITE_NAME,
              alternateName: SITE_ALT_NAMES,
              url: SITE_URL,
              description: SITE_DESCRIPTION,
              sameAs: SOCIAL_PROFILES,
              slogan: SITE_TAGLINE,
              logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
              founder: { "@id": FOUNDER_ID },
              contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: CONTACT_EMAIL, url: `${SITE_URL}/contact` },
            },
            { "@type": "WebSite", "@id": WEBSITE_ID, name: SITE_NAME, alternateName: SITE_ALT_NAMES, url: SITE_URL, publisher: { "@id": ORG_ID }, inLanguage: "en" },
            founderLd(),
            {
              "@type": "SoftwareApplication",
              name: SITE_NAME,
              publisher: { "@id": ORG_ID },
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              description: SITE_DESCRIPTION,
              featureList: [
                "Technical SEO audit",
                "GEO: readiness for AI search and answer engines",
                "Page speed and Core Web Vitals",
                "Accessibility checks (WCAG)",
                "Security headers, SSL and domain checks",
                "Google Search Console clicks and impressions on every issue",
                "Google Analytics 4 visitors and engagement on every issue",
                "Google Ads spend on pages with issues",
                "AI insights and prioritised fixes",
                "Scheduled monitoring and PDF reports",
              ],
              url: SITE_URL,
              offers: PLANS.map((p) => ({
                "@type": "Offer",
                name: p.name[0] + p.name.slice(1).toLowerCase(),
                price: p.price.replace(/[^0-9]/g, ""),
                priceCurrency: "INR",
              })),
            },
          ],
        }}
      />
      <Home guides={POSTS.map(({ slug, tag, h1, lead }) => ({ slug, tag, h1, lead }))} />
    </>
  );
}
