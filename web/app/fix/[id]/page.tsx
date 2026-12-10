import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Arrow } from "../../arrow";
import { AreaIcon } from "../../dashboard/icons";
import { JsonLd, founderLd, orgRef } from "../../json-ld";
import { CtaBand, PageHero } from "../../page-shell";
import { SiteFooter, SiteNav } from "../../site-chrome";
import { FOUNDER, SITE_NAME, SITE_URL } from "../../site-config";
import { GUIDE_DATES, SITEMAP_DEFAULT_DATE } from "../../sitemap-dates";
import { fitTitle } from "../../counts";
import { GUIDES, GUIDE_ORDER } from "@/lib/scan/guides";
import { GUIDE_EXTRA } from "@/lib/scan/guides-extra";
import { GUIDE_SEARCH } from "@/lib/scan/guides-search";
import { MODULE_NAMES } from "@/lib/scan/types";
import { CopyCode } from "../copy-code";
import { QuickAnswer, TopicLinks } from "../../seo-bits";
import { PlatformTabs } from "../platform-tabs";
import { topicsForGuide } from "../../topics";

export const generateStaticParams = () => Object.keys(GUIDES).map((id) => ({ id }));

/** Published and last-updated dates (from git, see scripts/sitemap-dates.mjs). */
const datesFor = (id: string) => GUIDE_DATES[id] ?? { published: SITEMAP_DEFAULT_DATE, updated: SITEMAP_DEFAULT_DATE };
const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The guide's "How long it takes" text as an ISO 8601 duration, from its first number and unit ("About 10 minutes…" → PT10M). */
function isoDuration(time?: string) {
  const m = time && /(\d+)(?:\s*(?:to|-|–)\s*\d+)?\s*(minute|hour|day|week)/i.exec(time);
  if (!m) return undefined;
  const n = m[1];
  return { minute: `PT${n}M`, hour: `PT${n}H`, day: `P${n}D`, week: `P${n}W` }[m[2].toLowerCase() as "minute"];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const g = GUIDES[id];
  if (!g) return {};
  const search = GUIDE_SEARCH[id];
  // The search title is the problem as people type it; guides without one keep "<title>: <area> fix guide".
  const title = search?.searchTitle ?? `${g.title}: ${MODULE_NAMES[g.module]} fix guide`;
  const shareTitle = search?.searchTitle ?? g.title;
  const dates = datesFor(id);
  const image = `/fix/${id}/opengraph-image`;
  // openGraph and twitter are set in full here: Next merges metadata shallowly, so leaving either out would show the
  // home page's title, description and image when a guide is shared.
  return {
    title: fitTitle(title),
    description: g.summary,
    authors: [{ name: FOUNDER.name, url: `${SITE_URL}/about#founder` }],
    alternates: { canonical: `/fix/${id}` },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      title: shareTitle,
      description: g.summary,
      url: `/fix/${id}`,
      section: MODULE_NAMES[g.module],
      authors: [`${SITE_URL}/about#founder`],
      publishedTime: dates.published,
      modifiedTime: dates.updated,
    },
    twitter: { card: "summary_large_image", title: shareTitle, description: g.summary, images: [image] },
  };
}

export default async function FixPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = GUIDES[id];
  if (!g) notFound();
  const area = MODULE_NAMES[g.module];
  const at = GUIDE_ORDER.indexOf(id);
  const prev = at > 0 ? GUIDE_ORDER[at - 1] : null;
  const next = at < GUIDE_ORDER.length - 1 ? GUIDE_ORDER[at + 1] : null;
  const extra = GUIDE_EXTRA[id];
  const search = GUIDE_SEARCH[id];
  // hand-picked guides first (across areas), then same-area ones, minus the previous and next cards
  const picked = (extra?.related ?? []).filter((x) => GUIDES[x] && x !== id);
  const related = [...new Set([...picked, ...GUIDE_ORDER.filter((x) => x !== id && GUIDES[x].module === g.module)])].filter((x) => x !== prev && x !== next).slice(0, 5);
  const topics = topicsForGuide(id, g.module, g.tool?.href);
  const url = `${SITE_URL}/fix/${id}`;
  const dates = datesFor(id);
  const totalTime = isoDuration(extra?.time);
  /* One linked graph: the guide is a TechArticle (author, publisher, dates) whose parts are the HowTo steps and the
     FAQ. Google no longer shows HowTo or FAQ rich results, but search engines and AI tools still read both to
     understand the page, and the @id links tell them it is all one guide. */
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          ["Home", "/"],
          ["Fix guides", "/fix"],
          [g.title, `/fix/${id}`],
        ].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
      },
      {
        "@type": "TechArticle",
        "@id": `${url}#article`,
        headline: search?.searchTitle ?? g.title,
        ...(search ? { alternativeHeadline: g.title, abstract: search.whatIs, keywords: search.seenAs.join(", ") } : {}),
        description: g.summary,
        url,
        mainEntityOfPage: url,
        image: `${url}/opengraph-image`,
        inLanguage: "en",
        isAccessibleForFree: true,
        articleSection: area,
        about: { "@type": "Thing", name: area },
        proficiencyLevel: g.dev ? "Beginner to intermediate" : "Beginner",
        ...(totalTime ? { timeRequired: totalTime } : {}),
        datePublished: dates.published,
        dateModified: dates.updated,
        author: founderLd(),
        publisher: orgRef(),
        isPartOf: { "@type": "CollectionPage", "@id": `${SITE_URL}/fix#collection`, name: "Website fix guides", url: `${SITE_URL}/fix` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        hasPart: [{ "@id": `${url}#howto` }, ...(extra ? [{ "@id": `${url}#faq` }] : [])],
        ...(g.tool ? { mentions: [{ "@type": "WebApplication", name: g.tool.label, url: `${SITE_URL}${g.tool.href}` }] } : {}),
        relatedLink: related.map((r) => `${SITE_URL}/fix/${r}`),
      },
      {
        "@type": "HowTo",
        "@id": `${url}#howto`,
        name: g.title,
        description: g.summary,
        url,
        ...(totalTime ? { totalTime } : {}),
        ...(g.tool ? { tool: [{ "@type": "HowToTool", name: g.tool.label }] } : {}),
        step: [
          ...g.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, text: s, url: `${url}#step-${i + 1}` })),
          { "@type": "HowToStep", position: g.steps.length + 1, name: "Check it worked", text: g.verify, url: `${url}#verify` },
        ],
      },
      ...(extra
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              mainEntity: extra.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
            },
          ]
        : []),
    ],
  };

  return (
    <>
      <JsonLd data={graph} />
      <SiteNav />
      <main>
        <PageHero h1={g.title} lead={g.summary}>
          <p className="post-byline">
            <span className="post-tag">Fix guide</span> By <Link href="/about#founder">{FOUNDER.name}</Link> ·{" "}
            {dates.updated > dates.published ? "Updated " : ""}
            <time dateTime={dates.updated}>{longDate(dates.updated)}</time>
          </p>
          <QuickAnswer text={search?.whatIs} />
        </PageHero>
        <section className="sec" aria-label="Guide">
          <div className={`container guide ga-${g.module}`}>
            <nav className="guide-crumbs" aria-label="Breadcrumb">
              <Link href="/fix">Fix guides</Link>
              <span aria-hidden="true">/</span>
              <Link href={`/fix?area=${g.module}`} className="guide-tag">
                <AreaIcon k={g.module} size={15} /> {area}
              </Link>
            </nav>

            {search && search.seenAs.length > 0 && (
              <div className="guide-seen">
                <h2>You may have seen this as</h2>
                <ul>
                  {search.seenAs.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="guide-why">
              <h2>Why it matters</h2>
              <p>{g.why}</p>
            </div>

            {extra && <p className="guide-time"><b>How long it takes:</b> {extra.time}</p>}

            <h2>Steps</h2>
            <ol className="guide-steps">
              {g.steps.map((s, i) => (
                <li key={s} id={`step-${i + 1}`}>{s}</li>
              ))}
            </ol>

            {search?.platforms ? (
              <section className="guide-platforms" aria-labelledby="platforms-h">
                <h2 id="platforms-h">Copy the fix for your setup</h2>
                <PlatformTabs platforms={search.platforms} />
              </section>
            ) : g.dev && (
              <>
                <h3>For your developer</h3>
                <CopyCode code={g.dev} />
              </>
            )}

            <div className="guide-verify" id="verify">
              <h2>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                Check it worked
              </h2>
              <p>{g.verify}</p>
            </div>

            {extra && (
              <>
                <section className="guide-mistakes" aria-labelledby="mistakes-h">
                  <h2 id="mistakes-h">Common mistakes</h2>
                  <ul>{extra.mistakes.map((m) => <li key={m}>{m}</li>)}</ul>
                </section>
                <section className="guide-faq" aria-labelledby="gfaq-h">
                  <h2 id="gfaq-h">Questions people ask</h2>
                  {extra.faq.map(([q, a]) => (
                    <div key={q}>
                      <h3>{q}</h3>
                      <p>{a}</p>
                    </div>
                  ))}
                </section>
              </>
            )}

            {g.tool && (
              <Link className="btn" href={g.tool.href}>
                {g.tool.label} <Arrow />
              </Link>
            )}

            <nav className="guide-pn" aria-label="Previous and next guide">
              {prev ? <PnCard id={prev} dir="prev" /> : <span />}
              {next ? <PnCard id={next} dir="next" /> : <span />}
            </nav>

            {related.length > 0 && (
              <section className="guide-related" aria-labelledby="related-h">
                <h2 id="related-h">Related guides</h2>
                <ul>
                  {related.map((r) => (
                    <li key={r}>
                      <Link href={`/fix/${r}`}>
                        <span className="gr-ic" aria-hidden="true"><AreaIcon k={g.module} size={18} /></span>
                        <span className="gr-tx">
                          <b>{GUIDES[r].title}</b>
                          <span>{GUIDES[r].summary}</span>
                        </span>
                        <span className="gr-go" aria-hidden="true"><Arrow /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <Link href={`/fix?area=${g.module}`} className="guide-all">
              See all {GUIDE_ORDER.length} fix guides <Arrow />
            </Link>
          </div>
        </section>
        <TopicLinks {...topics} title={`More on ${area}`} lead="Read the topic in depth, check it with a free tool, or see what Pagelyt checks in this area." />
        <CtaBand title="Not sure if this affects your site?" text="Run a free scan to see exactly which of these your website needs." />
      </main>
      <SiteFooter />
    </>
  );
}

/** One previous/next card: direction, the guide's area and its title. The whole card is the link. */
function PnCard({ id, dir }: { id: string; dir: "prev" | "next" }) {
  const g = GUIDES[id];
  return (
    <Link href={`/fix/${id}`} rel={dir} className={`pn-card ${dir} ga-${g.module}`}>
      <span className="pn-arrow" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d={dir === "prev" ? "M19 12H5m6-6-6 6 6 6" : "M5 12h14m-6-6 6 6-6 6"} />
        </svg>
      </span>
      <span className="pn-tx">
        <small>{dir === "prev" ? "Previous" : "Next"} · {MODULE_NAMES[g.module]}</small>
        <b>{g.title}</b>
      </span>
    </Link>
  );
}
