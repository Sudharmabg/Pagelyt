import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, crumbLd } from "../json-ld";
import { PageHero } from "../page-shell";
import { SiteFooter, SiteNav } from "../site-chrome";
import { PORTFOLIO } from "../hire-modal";
import { HireFormBox } from "./hire-form-box";

/* "Hire a developer": the freelance offer as a page, so it is always one click away from the menus instead of only
   in the corner pill (hire-nudge.tsx). The form is the pop-up's own (`HireForm`), shown inline. */

export const metadata: Metadata = {
  title: "Hire a Web Developer: Build, Fix or Join Your Project",
  description:
    "Work with Sudharma, the full stack and AI engineer who built Pagelyt: new websites, speed, SEO and accessibility fixes, or a hand on your existing project. Reply within 24 hours.",
  alternates: { canonical: "/hire-a-developer" },
};

const HOW: [string, string][] = [
  ["Tell me what you need.", "Pick a service and add a line or two. Your website or latest Pagelyt report helps."],
  ["Get a reply within 24 hours.", "I read every request myself and email you with questions or a plan."],
  ["Agree the scope.", "A clear list of what gets done, when, and the price, before any work starts."],
];

export default function HireADeveloperPage() {
  return (
    <>
      <JsonLd
        data={crumbLd([
          ["Home", "/"],
          ["Hire a developer", "/hire-a-developer"],
        ])}
      />
      <SiteNav />
      <main>
        <PageHero
          h1="Need a developer for your website?"
          lead="I'm Sudharma, the full stack and AI engineer who built Pagelyt. I take on freelance work: new builds, fixes for what your report found, and joining existing projects."
        />

        <section className="sec" aria-label="Send a request">
          <div className="container hire-grid">
            <div className="copy">
              <h2 className="title">How it works.</h2>
              <ol className="cons-how hire-how">
                {HOW.map(([t, d], i) => (
                  <li key={t}>
                    <span className="cons-n" aria-hidden="true">{i + 1}</span>
                    <b>{t}</b>
                    <p>{d}</p>
                  </li>
                ))}
              </ol>
              <p className="hire-more">
                6 years shipping production web apps. <a href={PORTFOLIO} target="_blank" rel="noopener">See sample work ↗</a>
                <br />
                Prefer to talk first? <Link href="/consultation">Book a consultation</Link>.
              </p>
            </div>
            <HireFormBox />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
