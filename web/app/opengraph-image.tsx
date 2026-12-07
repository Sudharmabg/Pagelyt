import { OG_SIZE, ogCard } from "./og-card";

/* Home page share image. Pages that set their own `openGraph` metadata replace this one, so they don't inherit it. */

export const alt = "Pagelyt: free AI website audit for SEO, GEO, speed, accessibility and security";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    kind: "Free AI website audit",
    title: "Find and fix what holds your website back",
    sub: "SEO, GEO, speed, accessibility and security, with Google data on every fix.",
  });
}
