export const SITE_NAME = "Pagelyt";
/** Official profiles, listed as `sameAs` in the Organization schema so search and AI tools tie them to Pagelyt. */
export const SOCIAL_PROFILES = ["https://www.linkedin.com/company/pagelyt", "https://www.instagram.com/pagelyt.dev/"];
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://pagelyt.dev").replace(/\/$/, "");
/** Other spellings people (and Google) may use for the brand; listed as `alternateName` so the name is read as one brand. */
export const SITE_ALT_NAMES = ["Pagelyt.dev", "PageLyt", "Page Lyt"];
/** Stable schema.org ids: every page's structured data points at the same Organization, WebSite and founder. */
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const FOUNDER_ID = `${SITE_URL}/about#founder`;
/** The founder and blog author, shown on /about#founder and linked from every post byline. */
export const FOUNDER = {
  name: "Sudharma",
  fullName: "Sudharma BG",
  role: "Founder of Pagelyt",
  title: "Full Stack & AI Engineer",
  location: "Bengaluru, India",
  linkedin: "https://www.linkedin.com/in/sudharmabg",
  portfolio: "https://sudharmabg.vercel.app",
  profiles: ["https://peerlist.io/sudharmabg", "https://www.linkedin.com/in/sudharmabg", "https://sudharmabg.vercel.app"],
};
export const SITE_TAGLINE = "Illuminate Your Website.";
export const SITE_DESCRIPTION =
  "Pagelyt is a website analysis and monitoring platform. Enter a URL for a scored report on website health, speed and Core Web Vitals, technical SEO, AI search readiness (GEO), security headers and accessibility, with prioritised fixes in plain English. Works with Google Search Console, Google Analytics 4 and Google Ads to show real traffic on every fix.";
/** Pricing is hidden for now: off removes every link to it and sends /pricing to the home page. Flip to true to bring it back. */
export const PRICING_ON = false;
export const CONTACT_EMAIL = "customer_care@pagelyt.dev";
