// Writes app/sitemap-dates.ts: the real "last changed" date of each kind of page, taken from the git history of the
// files that hold its content. The sitemap used to say every page changed "now", which makes Google ignore lastmod.
// Run `npm run sitemap:dates` before a deploy when content has changed, and commit the result.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const today = new Date().toISOString().slice(0, 10);
const day = (files) => {
  let best = "";
  for (const f of files) {
    try {
      // A file with uncommitted changes counts as changed today.
      if (execFileSync("git", ["status", "--porcelain", "--", f], { encoding: "utf8" }).trim()) {
        best = today;
        continue;
      }
      const d = execFileSync("git", ["log", "-1", "--format=%cs", "--", f], { encoding: "utf8" }).trim();
      if (d > best) best = d;
    } catch {
      /* not a git checkout */
    }
  }
  return best;
};

const page = (route) => `app${route}/page.tsx`;
const statics = ["/features", "/how-it-works", "/pricing", "/use-cases", "/tools", "/fix", "/blog", "/consultation", "/faq", "/about", "/contact", "/bot", "/privacy", "/terms"];
const groups = {
  "/fix/": ["lib/scan/guides.ts", "lib/scan/guides-extra.ts", "app/fix/[id]/page.tsx", "app/fix/guide-browser.tsx"],
  "/features/": ["app/features-data.ts", "app/features/[slug]/page.tsx"],
  "/blog/": ["app/blog-data.ts", "app/blog-posts-google.ts", "app/blog-posts-more.ts", "app/blog/[slug]/page.tsx"],
  "/tools/": ["app/tools/catalog.ts", "app/tools/[slug]/page.tsx"],
};

const out = { "": day(["app/page.tsx", "app/home-parts.tsx", "app/content.ts"]) };
for (const r of statics) out[r] = day([page(r)]);
for (const [k, files] of Object.entries(groups)) out[k] = day(files);
/* Each blog post gets its own dates: published = the first commit that added its slug, updated = the newest line in
   its block (git blame, so uncommitted edits count as today). They feed the post's byline, BlogPosting schema and
   its sitemap lastmod. */
const POST_FILES = ["app/blog-data.ts", "app/blog-posts-more.ts", "app/blog-posts-google.ts"];
const postDates = {};
const git = (args) => {
  try {
    return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 << 20 });
  } catch {
    return "";
  }
};
for (const file of POST_FILES) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const starts = [];
  lines.forEach((l, i) => {
    const m = /^\s{4}slug: "([^"]+)"/.exec(l);
    if (m) starts.push([m[1], i + 1]);
  });
  starts.forEach(([slug, from], k) => {
    const to = k + 1 < starts.length ? starts[k + 1][1] - 1 : lines.length;
    const times = [...git(["blame", "--line-porcelain", "-L", `${from},${to}`, "--", file]).matchAll(/^committer-time (\d+)$/gm)].map((m) => +m[1]);
    const updated = times.length ? new Date(Math.max(...times) * 1000).toISOString().slice(0, 10) : today;
    const first = git(["log", "--reverse", "--format=%cs", "-S", `slug: "${slug}"`, "--", ...POST_FILES]).trim().split("\n")[0];
    const published = first || today;
    postDates[slug] = { published, updated: updated < published ? published : updated };
    out[`/blog/${slug}`] = postDates[slug].updated;
  });
}

/* Each fix guide gets its own dates the same way: its block in guides.ts (the steps) and in guides-extra.ts (time,
   mistakes, FAQ). published = the first commit that added its key to guides.ts, updated = the newest line in either
   block. They feed the guide's "Updated" line, TechArticle schema, Open Graph times and sitemap lastmod. */
const GUIDE_FILES = ["lib/scan/guides.ts", "lib/scan/guides-extra.ts"];
const guideDates = {};
const guideUpdated = {};
for (const file of GUIDE_FILES) {
  // CRLF too: with git's autocrlf on, Windows checkouts have \r\n line endings
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const starts = [];
  lines.forEach((l, i) => {
    const m = /^ {2}"?([a-z0-9-]+)"?: \{$/.exec(l);
    if (m) starts.push([m[1], i + 1]);
  });
  // a block ends at the next key, or at the "};" that closes the record
  const close = lines.findIndex((l, i) => i + 1 > (starts.at(-1)?.[1] ?? 0) && l.startsWith("};")) + 1 || lines.length;
  starts.forEach(([id, from], k) => {
    const to = k + 1 < starts.length ? starts[k + 1][1] - 1 : close;
    const times = [...git(["blame", "--line-porcelain", "-L", `${from},${to}`, "--", file]).matchAll(/^committer-time (\d+)$/gm)].map((m) => +m[1]);
    const d = times.length ? new Date(Math.max(...times) * 1000).toISOString().slice(0, 10) : today;
    if (!guideUpdated[id] || d > guideUpdated[id]) guideUpdated[id] = d;
  });
}
for (const [id, updated] of Object.entries(guideUpdated)) {
  const key = /^[a-z]+$/.test(id) ? `  ${id}: {` : `  "${id}": {`;
  const first = git(["log", "--reverse", "--format=%cs", "-S", key, "--", "lib/scan/guides.ts"]).trim().split("\n")[0];
  const published = first || today;
  guideDates[id] = { published, updated: updated < published ? published : updated };
  out[`/fix/${id}`] = guideDates[id].updated;
}

const fallback = day(["."]) || new Date().toISOString().slice(0, 10);

const rows = Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v || fallback)},`).join("\n");
writeFileSync(
  "app/sitemap-dates.ts",
  `// Generated by scripts/sitemap-dates.mjs from git history. Do not edit by hand; run \`npm run sitemap:dates\`.
// A key ending in "/" covers every page under it (for example "/blog/" for each post).
export const SITEMAP_DATES: Record<string, string> = {
${rows}
};
export const SITEMAP_DEFAULT_DATE = ${JSON.stringify(fallback)};
/** Per blog post: first published and last updated (YYYY-MM-DD). */
export const POST_DATES: Record<string, { published: string; updated: string }> = ${JSON.stringify(postDates, null, 2)};
/** Per fix guide: first published and last updated (YYYY-MM-DD). */
export const GUIDE_DATES: Record<string, { published: string; updated: string }> = ${JSON.stringify(guideDates, null, 2)};
`
);
console.log(`wrote app/sitemap-dates.ts (${Object.keys(out).length} entries)`);
