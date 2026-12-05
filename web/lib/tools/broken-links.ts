/* Broken link checker: pure helpers shared by the browser (which drives the crawl) and the server
   (broken-crawl.ts fetches pages and reads their links). The browser crawls the site's own pages in batches,
   then checks every address those pages link to (internal and external, links and images) in batches,
   up to the plan's caps in limits.ts. */

export type FoundLink = { href: string; text: string; kind: "link" | "image" };
/** One crawled page. status 0: no answer. `final`: where it redirected to. */
export type LinkPage = { url: string; status: number; final?: string; html: boolean; links: FoundLink[] };
/** A checked address (from the link-check batches). */
export type CheckedLink = { status: number; final?: string; blocked?: boolean };

/** ok · redirect (works, but moved) · broken · blocked (the site refused our checker, check by hand) · unchecked (over the cap). */
export type LinkState = "ok" | "redirect" | "broken" | "blocked" | "unchecked";
export type LinkRow = { url: string; status: number; final?: string; state: LinkState; internal: boolean; kind: FoundLink["kind"]; sources: { page: string; text: string }[] };

/** Status codes from sites that turn away automated checkers rather than missing pages. */
const REFUSED = new Set([401, 403, 405, 406, 429, 999]);
const FILE = /\.(pdf|jpe?g|png|gif|webp|avif|svg|ico|zip|rar|gz|mp4|mp3|mov|webm|docx?|xlsx?|pptx?|csv|txt|xml|json|js|css|woff2?|ttf|exe|dmg|apk)$/i;

export const linkKey = (u: string) => u.replace(/#.*$/, "");
export const bareHost = (h: string) => h.replace(/^www\./, "").toLowerCase();

export function isInternal(u: string, host: string): boolean {
  try {
    return bareHost(new URL(u).hostname) === bareHost(host);
  } catch {
    return false;
  }
}

/** Should the crawler open this address as a page of the site? (Same site, not a file.) */
export function crawlable(u: string, host: string): boolean {
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) && bareHost(x.hostname) === bareHost(host) && !FILE.test(x.pathname);
  } catch {
    return false;
  }
}

export function linkState(c: CheckedLink | undefined, url?: string): LinkState {
  if (!c) return "unchecked";
  if (c.blocked) return "blocked";
  if (REFUSED.has(c.status)) return "blocked";
  if (c.status === 0 || c.status >= 400) return "broken";
  if (c.final && url && linkKey(c.final) !== linkKey(url)) return "redirect";
  return "ok";
}

/** Every address the crawled pages link to, with where it was found and how it answered. Crawled pages count
    as checked (their own status), so they aren't fetched twice. */
export function linkRows(pages: LinkPage[], checked: Map<string, CheckedLink>, host: string): LinkRow[] {
  const crawled = new Map(pages.map((p) => [linkKey(p.url), { status: p.status, final: p.final }]));
  const rows = new Map<string, LinkRow>();
  for (const p of pages) {
    for (const l of p.links) {
      const k = linkKey(l.href);
      let r = rows.get(k);
      if (!r) {
        const c = crawled.get(k) ?? checked.get(k);
        r = { url: k, status: c?.status ?? 0, final: c?.final, state: linkState(c, k), internal: isInternal(k, host), kind: l.kind, sources: [] };
        rows.set(k, r);
      }
      if (r.sources.length < 50 && !r.sources.some((s) => s.page === p.url)) r.sources.push({ page: p.url, text: l.text });
    }
  }
  return [...rows.values()];
}

/** Addresses still to check: linked from a crawled page, not crawled and not checked yet. */
export function toCheck(pages: LinkPage[], checked: Map<string, CheckedLink>): string[] {
  const crawled = new Set(pages.map((p) => linkKey(p.url)));
  const out = new Set<string>();
  for (const p of pages) for (const l of p.links) {
    const k = linkKey(l.href);
    if (!crawled.has(k) && !checked.has(k)) out.add(k);
  }
  return [...out];
}

const csvCell = (s: string | number) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));

/** One line per broken link per page it appears on. */
export function brokenCsv(rows: LinkRow[]): string {
  const lines = [["Broken address", "Status", "Type", "Found on page", "Link text"].join(",")];
  for (const r of rows) if (r.state === "broken") for (const s of r.sources) lines.push([r.url, r.status || "No answer", r.kind, s.page, s.text].map(csvCell).join(","));
  return lines.join("\n");
}
