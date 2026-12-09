/* Blog ideas: the shape (client-safe) and the ready-to-paste tags for one idea. */

export type BlogIdea = {
  title: string;
  /** What makes this post better than what ranks now. */
  angle: string;
  /** The main search it targets. */
  keyword: string;
  intent: "learn" | "compare" | "buy" | "local";
  metaDescription: string;
  slug: string;
  outline: { h2: string; points: string[] }[];
  faq: { q: string; a: string }[];
};

export type BlogIdeas = { ideas: BlogIdea[]; model: string; mock?: boolean };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 70);

/** Title and meta tags, Article (BlogPosting) and FAQPage JSON-LD for the post, to paste into its <head>. */
export function ideaTags(idea: BlogIdea, site: { origin: string; name: string }): string {
  const url = `${site.origin.replace(/\/$/, "")}/blog/${idea.slug || slugify(idea.title)}`;
  const article = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: idea.title,
    description: idea.metaDescription,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: { "@type": "Organization", name: site.name, url: site.origin },
    publisher: { "@type": "Organization", name: site.name, url: site.origin },
    datePublished: "YYYY-MM-DD",
    dateModified: "YYYY-MM-DD",
    image: `${site.origin.replace(/\/$/, "")}/images/your-cover-image.jpg`,
    about: idea.keyword,
  };
  const lines = [
    `<title>${esc(idea.title)}</title>`,
    `<meta name="description" content="${esc(idea.metaDescription)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<script type="application/ld+json">`,
    ld(article),
    `</script>`,
  ];
  if (idea.faq.length) {
    const faq = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: idea.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    };
    lines.push(`<script type="application/ld+json">`, ld(faq), `</script>`);
  }
  return lines.join("\n");
}

/** JSON for inside a <script> tag: "<" escaped so a title can never close the tag early. */
const ld = (o: object) => JSON.stringify(o, null, 2).replace(/</g, "\\u003c");

/** The outline as Markdown, to paste into a writing tool. */
export function ideaMarkdown(idea: BlogIdea): string {
  const out = [`# ${idea.title}`, "", `> ${idea.metaDescription}`, "", `Target search: ${idea.keyword}`, ""];
  for (const s of idea.outline) {
    out.push(`## ${s.h2}`, ...s.points.map((p) => `- ${p}`), "");
  }
  if (idea.faq.length) {
    out.push("## Frequently asked questions", "");
    for (const f of idea.faq) out.push(`### ${f.q}`, f.a, "");
  }
  return out.join("\n").trim() + "\n";
}

export { slugify };
