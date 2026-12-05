import type { Metadata } from "next";
import { AUTHOR, BLOG_TOPICS, POSTS, readMins } from "../blog-data";
import { JsonLd, crumbLd } from "../json-ld";
import { CtaBand, PageHero } from "../page-shell";
import { SiteFooter, SiteNav } from "../site-chrome";
import { SITE_URL } from "../site-config";
import { TopicLinks } from "../seo-bits";
import { BlogBrowser } from "./blog-browser";

/** "Start here": the posts people search for most. Hand-picked; swap them when Search Console shows what gets impressions. */
const START_HERE = ["why-is-my-website-not-showing-on-google", "what-is-llms-txt", "robots-txt-for-ai-crawlers", "technical-seo-checklist"];

export const metadata: Metadata = {
  title: "Pagelyt Blog: Website Speed, SEO, GEO, Security and Accessibility Guides",
  description:
    "Plain-English guides to website speed, Core Web Vitals, technical SEO, GEO and AI search, website security and accessibility, by the team behind Pagelyt.",
  alternates: { canonical: "/blog" },
  openGraph: { title: "Pagelyt Blog", url: "/blog" },
};

export default function BlogIndex() {
  // Topic order first, newest-first inside each topic (POSTS order). A tag missing from BLOG_TOPICS is a bug: fail the build.
  const missing = POSTS.filter((p) => !BLOG_TOPICS.some((t) => t.tag === p.tag));
  if (missing.length) throw new Error(`Blog posts with no BLOG_TOPICS entry: ${missing.map((p) => `${p.slug} (${p.tag})`).join(", ")}`);
  const ordered = BLOG_TOPICS.flatMap((t) => POSTS.filter((p) => p.tag === t.tag));
  return (
    <>
      <JsonLd data={crumbLd([["Home", "/"], ["Blog", "/blog"]])} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Pagelyt Blog",
          url: `${SITE_URL}/blog`,
          description: metadata.description,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: ordered.length,
            itemListElement: ordered.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.h1, url: `${SITE_URL}/blog/${p.slug}` })),
          },
          author: { "@type": "Person", name: AUTHOR },
        }}
      />
      <SiteNav />
      <main>
        <PageHero
          h1="The Pagelyt blog."
          lead="Plain-English guides to making your website faster, easier to find in search and AI answers, safer and more accessible."
        />
        <TopicLinks id="start-h" posts={START_HERE} title="Start here" lead="The questions we hear most: why a site isn't on Google, and how to get found by AI assistants." />
        <section className="sec" aria-label="Posts by topic">
          <div className="container">
            <BlogBrowser posts={ordered.map((p) => ({ slug: p.slug, tag: p.tag, title: p.h1, lead: p.lead, mins: readMins(p) }))} topics={BLOG_TOPICS} />
          </div>
        </section>
        <CtaBand />
      </main>
      <SiteFooter />
    </>
  );
}
