import { SignInHost } from "./sign-in-modal";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import "./globals.css";
import { ScrollTop } from "./scroll-top";
import { RevealHost } from "./reveal-host";
import { Toaster } from "./toast";
import { TooltipHost } from "./tooltip";
import { CardFx } from "./card-fx";
import { CookieConsent } from "./cookie-consent";
import { SkipLink } from "./skip-link";
import { HireNudge } from "./hire-nudge";
import { SITE_NAME, SITE_URL } from "./site-config";

const display = Archivo({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["wdth"],
});

const body = Inter({
  variable: "--font-body",
  subsets: ["latin"],
});

const TITLE = "Free SEO, GEO & WCAG Audit + Google Ranking & Data";
const DESCRIPTION =
  "Free AI website audit: SEO, GEO, speed and WCAG accessibility, Google ranking checks, plus Search Console, GA4 and Ads data on every fix.";

/* Home share image: a plain file in public/ (sent with Content-Length from the CDN), because X showed an empty card for
   the generated /opengraph-image route. Rename the file when the picture changes, so apps fetch the new one. */
const SHARE_IMAGE = {
  url: "/og-home-v2.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "Pagelyt: free SEO, GEO and WCAG audit with Google ranking checks and Google data on every fix",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: ${TITLE}`, template: `%s | ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME}: ${TITLE}`,
    description: DESCRIPTION,
    url: "/",
    images: [SHARE_IMAGE],
  },
  twitter: { card: "summary_large_image", title: `${SITE_NAME}: ${TITLE}`, description: DESCRIPTION, images: [SHARE_IMAGE] },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <SkipLink />
        <Suspense fallback={null}>
          <ScrollTop />
        </Suspense>
        {children}
        <SignInHost />
        <RevealHost />
        <TooltipHost />
        <CardFx />
        <Toaster />
        <CookieConsent />
        <HireNudge />
      </body>
    </html>
  );
}
