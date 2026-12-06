import { OG_SIZE, ogCard } from "./og-card";

/* Home page share image. Pages that set their own `openGraph` metadata replace this one, so they don't inherit it. */

export const alt = "Pagelyt: free SEO, GEO, speed and accessibility audit";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    kind: "Free website audit",
    title: "SEO, GEO, speed & accessibility in one scan",
    sub: "With Search Console, GA4 and Google Ads data on every fix.",
  });
}
