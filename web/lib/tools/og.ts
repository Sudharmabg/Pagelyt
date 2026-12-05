import type { Issue } from "./email-auth";

/* Open Graph checker: pure grading of a page's social tags (runs in the browser, so it can add the og:image's real
   pixel size once the image loads there). The server side, which fetches the page and the image, is og-page.ts. */

export type SocialTags = {
  /** The page's final address (after redirects). */
  url: string;
  title: string | null;
  description: string | null;
  canonical: string | null;
  icon: string | null;
  /** og:* values in page order; a key can repeat (several og:image). Blank values are dropped. */
  og: Record<string, string[]>;
  twitter: Record<string, string>;
  /** og:* tags written as name= instead of property=. */
  byName: string[];
  /** Every social tag as written, for the table. */
  tags: { key: string; value: string }[];
};

/** The og:image as our server saw it. status 0: no answer, or an address we won't fetch. */
export type ImageCheck = { url: string; status: number; type: string; bytes: number | null };
export type ImageSize = { w: number; h: number };

export type OgPreview = { title: string | null; description: string | null; image: string | null; site: string; domain: string; card: "summary_large_image" | "summary" };
export type OgReport = { preview: OgPreview; issues: Issue[]; verdict: "ok" | "warn" | "bad"; size: ImageSize | null };

export const OG_TITLE_MAX = 70;
export const OG_DESC_MAX = 200;
const MB = 1024 * 1024;

const first = (t: SocialTags, k: string) => t.og[k]?.[0] ?? null;
const abs = (u: string | null, base: string) => {
  if (!u) return null;
  try {
    return new URL(u, base).href;
  } catch {
    return null;
  }
};
const same = (a: string, b: string) => a.replace(/[#?].*$/, "").replace(/\/$/, "").toLowerCase() === b.replace(/[#?].*$/, "").replace(/\/$/, "").toLowerCase();

/** The og:image address as written (og:image, og:image:url or og:image:secure_url), else twitter:image. */
export function rawImage(t: SocialTags): string | null {
  return first(t, "og:image") ?? first(t, "og:image:url") ?? first(t, "og:image:secure_url") ?? t.twitter["twitter:image"] ?? t.twitter["twitter:image:src"] ?? null;
}

export function imageUrl(t: SocialTags): string | null {
  return abs(rawImage(t), t.url);
}

/** Size from og:image:width / height, used when the image itself can't be loaded in the browser. */
export function declaredSize(t: SocialTags): ImageSize | null {
  const w = Number(first(t, "og:image:width")), h = Number(first(t, "og:image:height"));
  return w > 0 && h > 0 ? { w, h } : null;
}

export function ogReport(t: SocialTags, img: ImageCheck | null, loaded: ImageSize | null): OgReport {
  const issues: Issue[] = [];
  const add = (level: Issue["level"], text: string, fix?: string) => issues.push({ level, text, fix });
  const domain = new URL(t.url).hostname.replace(/^www\./, "");

  const ogTitle = first(t, "og:title");
  const ogDesc = first(t, "og:description");
  const raw = rawImage(t);
  const image = imageUrl(t);
  const card = t.twitter["twitter:card"]?.trim().toLowerCase();
  const title = ogTitle ?? t.twitter["twitter:title"] ?? t.title;
  const description = ogDesc ?? t.twitter["twitter:description"] ?? t.description;
  const size = loaded ?? declaredSize(t);

  if (!Object.keys(t.og).length) add("error", "The page has no Open Graph tags, so each app guesses the title, text and picture.", "Add og:title, og:description, og:image and og:url to the page head (the suggested tags below are a starting point).");

  /* Title and description */
  if (!ogTitle) add(title ? "warn" : "error", title ? "No og:title. Apps fall back to the page's <title>, which is often written for Google, not for sharing." : "No og:title and no <title>, so shares show the bare address.", "Add <meta property=\"og:title\" content=\"…\">, a headline written for people scrolling a feed.");
  else if (ogTitle.length > OG_TITLE_MAX) add("warn", `og:title is ${ogTitle.length} characters. Over ${OG_TITLE_MAX}, most apps cut it off.`, "Keep the share title under 60 characters, with the point at the start.");
  if ((t.og["og:title"]?.length ?? 0) > 1) add("warn", `${t.og["og:title"].length} og:title tags. Apps pick one, not always the first.`, "Keep a single og:title (a theme or plugin often adds a second).");
  if (!ogDesc) add("warn", description ? "No og:description. Apps fall back to the meta description, or show no text." : "No og:description and no meta description, so shares show no text under the title.", "Add <meta property=\"og:description\" content=\"…\"> with one or two sentences.");
  else if (ogDesc.length > OG_DESC_MAX) add("info", `og:description is ${ogDesc.length} characters. Only the first line or two show in most previews.`, "Put the key point in the first 100 characters.");
  if ((t.og["og:description"]?.length ?? 0) > 1) add("warn", `${t.og["og:description"].length} og:description tags.`, "Keep a single og:description.");

  /* Image */
  if (!raw) add("error", "No og:image, so shares show no picture, or one the app picks from the page.", "Add <meta property=\"og:image\" content=\"https://…\"> pointing to a 1200 × 630 image.");
  else if (!image) add("error", `og:image isn't a valid address: ${raw.slice(0, 120)}`, "Use a full https:// address to the image file.");
  else {
    if (!/^https?:\/\//i.test(raw)) add("warn", "og:image is a relative address. Facebook, LinkedIn and others need a full address and may show no picture.", `Write it in full: ${image}`);
    else if (image.startsWith("http://")) add("warn", "og:image uses http://. Some apps only load https:// images.", "Serve the image over https://.");
    if (img) {
      const type = img.type.split(";")[0].trim().toLowerCase();
      if (img.status === 0) add("error", "Our server couldn't load the og:image, so apps probably can't either.", "Open the image address in a private window; it should load without a login.");
      else if (img.status >= 400) add("error", `The og:image returns HTTP ${img.status}, so shares show no picture.`, "Fix the address, or upload the image again.");
      else if (type && !type.startsWith("image/")) add("error", `The og:image address returns ${type}, not an image.`, "Point og:image at the image file itself, not a page.");
      else if (type === "image/svg+xml") add("error", "The og:image is an SVG. Facebook, LinkedIn and X don't show SVG images.", "Export a 1200 × 630 JPG or PNG.");
      if (img.bytes != null) {
        if (img.bytes > 8 * MB) add("error", `The og:image is ${(img.bytes / MB).toFixed(1)} MB. Facebook's limit is 8 MB and X's is 5 MB.`, "Compress it; a 1200 × 630 JPG is usually 100–300 KB.");
        else if (img.bytes > 5 * MB) add("warn", `The og:image is ${(img.bytes / MB).toFixed(1)} MB, over X's 5 MB limit.`, "Compress it to under 1 MB.");
        else if (img.bytes > MB) add("info", `The og:image is ${(img.bytes / MB).toFixed(1)} MB. Chat apps such as WhatsApp may skip large images.`, "Aim for under 300 KB.");
      }
    }
    if (size) {
      const r = size.w / size.h;
      if (size.w < 200 || size.h < 200) add("error", `The og:image is ${size.w} × ${size.h} pixels. Facebook needs at least 200 × 200, and most apps skip tiny images.`, "Use a 1200 × 630 image.");
      else if (size.w < 600) add("warn", `The og:image is only ${size.w} pixels wide, so it shows as a small thumbnail instead of a large card.`, "Use at least 1200 × 630 for a large preview.");
      else if (r < 1.5 || r > 2.3) add("info", `The og:image is ${size.w} × ${size.h} (${r.toFixed(2)}:1). Facebook, LinkedIn and X crop large previews to about 1.91:1, so its edges will be cut.`, "Use 1200 × 630, with the important part in the middle.");
    }
    if (!first(t, "og:image:alt")) add("info", "No og:image:alt. Screen readers on some apps have nothing to read for the picture.", "Add <meta property=\"og:image:alt\" content=\"…\"> describing the image.");
  }

  /* Address, type, site name */
  const ogUrl = first(t, "og:url");
  if (!ogUrl) add("info", "No og:url. Likes and shares may be counted against several versions of the address.", "Add <meta property=\"og:url\" content=\"…\"> with the page's canonical address.");
  else if (t.canonical && !same(abs(ogUrl, t.url) ?? ogUrl, t.canonical)) add("warn", `og:url (${ogUrl.slice(0, 100)}) differs from the canonical (${t.canonical.slice(0, 100)}).`, "Make og:url match the canonical address.");
  if (!first(t, "og:type")) add("info", "No og:type. Apps treat the page as a website, which is fine for most pages.", "Add og:type: website for the home page, article for blog posts.");
  if (!first(t, "og:site_name")) add("info", "No og:site_name, so some apps show the bare domain instead of your brand.", "Add <meta property=\"og:site_name\" content=\"Your brand\">.");

  /* X (Twitter) */
  if (!card) add("warn", "No twitter:card. X may show a small card or a plain link.", "Add <meta name=\"twitter:card\" content=\"summary_large_image\"> for a large picture on X.");
  else if (!["summary", "summary_large_image", "app", "player"].includes(card)) add("warn", `twitter:card is "${card}", which X doesn't recognise.`, "Use summary_large_image (or summary for a small square picture).");

  if (t.byName.length) add("warn", `${t.byName.length} Open Graph tag${t.byName.length === 1 ? " uses" : "s use"} name= instead of property= (${t.byName.slice(0, 3).join(", ")}). Facebook and LinkedIn read property=.`, "Write them as <meta property=\"og:…\" content=\"…\">.");

  const verdict = issues.some((i) => i.level === "error") ? "bad" : issues.some((i) => i.level === "warn") ? "warn" : "ok";
  const site = first(t, "og:site_name") ?? domain;
  return { preview: { title, description, image, site, domain, card: card === "summary" ? "summary" : "summary_large_image" }, issues, verdict, size };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** A complete tag block to paste, keeping what the page already has and filling the gaps with placeholders. */
export function suggestTags(t: SocialTags, size: ImageSize | null): string {
  const p = ogReport(t, null, size).preview;
  const img = p.image ?? "https://example.com/share-image.jpg";
  const lines: [string, string, string][] = [
    ["property", "og:type", first(t, "og:type") ?? "website"],
    ["property", "og:url", first(t, "og:url") ?? t.canonical ?? t.url],
    ["property", "og:site_name", first(t, "og:site_name") ?? "Your brand"],
    ["property", "og:title", (p.title ?? "Your page title").slice(0, 90)],
    ["property", "og:description", (p.description ?? "One or two sentences on what this page offers.").slice(0, 300)],
    ["property", "og:image", img],
    ["property", "og:image:width", String(size?.w ?? 1200)],
    ["property", "og:image:height", String(size?.h ?? 630)],
    ["property", "og:image:alt", first(t, "og:image:alt") ?? "Describe the image"],
    ["name", "twitter:card", t.twitter["twitter:card"] ?? "summary_large_image"],
  ];
  return lines.map(([a, k, v]) => `<meta ${a}="${k}" content="${esc(v)}">`).join("\n");
}
