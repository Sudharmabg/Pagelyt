import type { Metadata } from "next";
import { PageHero } from "../../page-shell";
import { SiteFooter, SiteNav } from "../../site-chrome";
import { Consent } from "./consent";

export const metadata: Metadata = {
  title: "Connect an app",
  robots: { index: false, follow: false },
};

// The OAuth consent screen for MCP connectors (Claude.ai, ChatGPT…). The request is read in the browser (consent.tsx).
export default function AuthorizePage() {
  return (
    <>
      <SiteNav />
      <main>
        <PageHero h1="Connect an app to Pagelyt." lead="An AI app is asking to use your Pagelyt account. Check it's one you trust before you allow it." />
        <section className="sec auth-sec" aria-label="Connect an app">
          <div className="container">
            <Consent />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
