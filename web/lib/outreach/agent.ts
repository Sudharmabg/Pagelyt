import { askJson } from "../google/ga4-ai";
import { safeFetch } from "../scan/fetcher";
import type { ScanResult } from "../scan/types";
import type { Prospect } from "./sources";
import type { Contact, Kind, Run } from "./store";

/* The agent's thinking steps, each one structured OpenAI call (askJson: strict JSON schema, the chat model).
   Local development without OPENAI_API_KEY gets the fake OpenAI in scripts/mock-supabase.mjs. */

const strArr = { type: "array", items: { type: "string" } };

/* ---------- 1. searches to check (local source) ---------- */

const KEYWORDS_RULES = `You pick Google searches that a customer types when looking for a kind of business in a city.
Return 6 short searches (2 to 6 words) a real buyer would use: the main service + the city, a few specific services + the city, and 1 or 2 with a well-known neighbourhood of that city.
No brand names, no questions, no duplicates, lower case.`;

export async function pickKeywords(niche: string, city: string): Promise<string[]> {
  const { json } = await askJson(KEYWORDS_RULES, `OUTREACH KEYWORDS\nBusiness type: ${niche}\nCity: ${city}`, "outreach_keywords", { type: "object", additionalProperties: false, required: ["keywords"], properties: { keywords: strArr } });
  const list = ((json as { keywords?: unknown }).keywords ?? []) as unknown[];
  const seen = new Set<string>();
  return list
    .filter((k): k is string => typeof k === "string")
    .map((k) => k.trim().toLowerCase().replace(/["']/g, "").slice(0, 80))
    .filter((k) => k.length >= 3 && !seen.has(k) && !!seen.add(k))
    .slice(0, 6);
}

/* ---------- 2. keep real businesses (local source) ---------- */

const FILTER_RULES = `You check search results that may be prospects for a website-audit service.
Keep a result only when it is the website of ONE independent business that sells the service itself (a clinic, a shop, a studio, an agency, a consultant).
Drop: directories and listing sites, marketplaces, review and comparison sites, news, blogs and articles, government and education sites, job boards, big national chains and franchise pages, and pages that are not a business.
For each kept one give its business name (short, from the title) and kind: "agency" when it sells web design, development, SEO or marketing services to other businesses, otherwise "business".`;

const FILTER_SCHEMA = {
  type: "object", additionalProperties: false, required: ["results"],
  properties: { results: { type: "array", items: { type: "object", additionalProperties: false, required: ["domain", "keep", "name", "kind"], properties: { domain: { type: "string" }, keep: { type: "boolean" }, name: { type: "string" }, kind: { type: "string", enum: ["agency", "business"] } } } } },
};

/** The prospects worth contacting, with a name and kind filled in. At most `max`. */
export async function keepBusinesses(list: Prospect[], niche: string, max: number): Promise<Prospect[]> {
  if (!list.length) return [];
  const input = `OUTREACH FILTER\nWe searched for: ${niche}\n${list.map((p) => `${p.domain} | ${p.title ?? ""} | ${(p.snippet ?? "").slice(0, 160)}`).join("\n")}`;
  const { json } = await askJson(FILTER_RULES, input, "outreach_filter", FILTER_SCHEMA);
  const verdicts = new Map((((json as { results?: unknown }).results ?? []) as { domain: string; keep: boolean; name: string; kind: Kind }[]).map((v) => [String(v.domain).toLowerCase(), v]));
  return list
    .filter((p) => verdicts.get(p.domain)?.keep)
    .slice(0, max)
    .map((p) => {
      const v = verdicts.get(p.domain)!;
      return { ...p, name: v.name?.slice(0, 120) || p.domain, kind: v.kind === "agency" ? "agency" : "business" };
    });
}

/* ---------- 3. an address to write to ---------- */

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}/gi;
const BAD_EMAIL = /\.(png|jpe?g|gif|webp|svg|css|js)$|example\.|sentry|wixpress|domain\.com|email\.com|yourcompany|@2x/i;
const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|rediffmail|outlook|hotmail|live|icloud|me|aol|proton|protonmail|zoho|zohomail)\.[a-z.]{2,8}$/;
const PREFER = ["hello", "contact", "info", "hi", "team", "support", "sales", "enquiry", "enquiries", "office", "admin"];

/** Pulls email addresses from a page's HTML (mailto links and plain text), best first: on the site's own domain, then a
    general inbox such as hello@ or info@. */
export function emailsIn(html: string, domain: string): string[] {
  const found = new Set<string>();
  for (const m of html.replace(/&#64;|&commat;|\[at\]|\(at\)/gi, "@").matchAll(EMAIL_RE)) {
    const e = m[0].toLowerCase().replace(/^mailto:/, "").replace(/\.$/, "");
    if (!BAD_EMAIL.test(e) && e.length <= 80) found.add(e);
  }
  const own = (e: string) => (e.split("@")[1] === domain || e.split("@")[1]?.endsWith(`.${domain}`) ? 0 : 1);
  // Only the site's own domain or a personal mailbox (small businesses often use Gmail). An address on any other
  // domain is usually the web agency, a widget or a partner, not the business itself.
  for (const e of found) if (own(e) && !FREE_MAIL.test(e.split("@")[1] ?? "")) found.delete(e);
  const general = (e: string) => {
    const i = PREFER.indexOf(e.split("@")[0]);
    return i < 0 ? PREFER.length : i;
  };
  return [...found].sort((a, b) => own(a) - own(b) || general(a) - general(b));
}

/** Looks for a contact address on the homepage, then the usual contact pages. Null when there is none. */
export async function findEmail(url: string, domain: string): Promise<string | null> {
  for (const path of ["/", "/contact", "/contact-us", "/about", "/about-us"]) {
    try {
      const r = await safeFetch(new URL(path, url));
      if (r.status >= 400) continue;
      const hit = emailsIn(r.body, domain)[0];
      if (hit) return hit;
    } catch {
      /* try the next page */
    }
  }
  return null;
}

/* ---------- 4. score the lead and write the email ---------- */

const PITCH_RULES = `You write a short, honest first email from Sudharma, founder of Pagelyt, to a business whose website we scanned.
Pagelyt is a free website checker (SEO, speed, accessibility, security, Google visibility). It is free to use; Sudharma also offers paid consultations to fix things.
Rules:
- Subject: under 60 characters, specific to them, no clickbait, no emojis.
- Body: 70 to 120 words, plain text, no greeting line (the email template adds "Hello"), no sign-off (the template adds it), no links (the template adds the report button).
- Open with ONE real fact from the data: a search they rank just off page one for (say the search and the position), or for a new launch, that you saw their launch.
- Name at most 3 fixes from the findings, in plain words, each one line starting with "• ".
- Close by inviting them to open the free report and, if they want help, to reply to book a consultation. For kind "agency", suggest they could use Pagelyt free for their clients' sites too.
- Never invent numbers, never claim results, never pretend to be a customer.
Also score the lead from 1 to 10: higher when the site has clear, fixable problems, ranks near page one, and looks like a real, active business that could pay for help.`;

const PITCH_SCHEMA = { type: "object", additionalProperties: false, required: ["subject", "body", "lead_score", "why"], properties: { subject: { type: "string" }, body: { type: "string" }, lead_score: { type: "integer" }, why: { type: "string" } } };

const SEV = { high: 0, medium: 1, low: 2 } as const;

export async function writePitch(c: Contact, run: Run, scan: ScanResult | null): Promise<{ subject: string; body: string; lead_score: number; why: string }> {
  const findings = scan ? [...scan.findings].sort((a, b) => SEV[a.severity] - SEV[b.severity]).slice(0, 8) : [];
  const input = [
    "OUTREACH PITCH",
    `Business: ${c.name || c.domain} (${c.domain})`,
    `Kind: ${c.kind || "business"}`,
    run.source === "local" ? `We searched for: ${run.niche} in ${run.city}` : `Found via: ${c.source_ref?.includes("ycombinator") ? "Show HN" : "Product Hunt"} launch in the last ${run.days} days`,
    `Searches near page one: ${c.ranks.length ? c.ranks.map((r) => `"${r.keyword}" at #${r.pos}`).join(", ") : "none"}`,
    `Overall score: ${scan ? `${scan.overall}/100` : "not scanned"}`,
    scan ? `Area scores: ${scan.modules.filter((m) => !m.unmeasured).map((m) => `${m.name} ${m.score}`).join(", ")}` : "",
    "Findings (most severe first):",
    ...(findings.length ? findings.map((f) => `- [${f.severity}] ${f.title}: ${f.why.slice(0, 160)}`) : ["- none"]),
  ].filter(Boolean).join("\n");
  const { json } = await askJson(PITCH_RULES, input, "outreach_pitch", PITCH_SCHEMA);
  const j = json as { subject?: string; body?: string; lead_score?: number; why?: string };
  return {
    subject: String(j.subject ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 120) || `A few quick wins for ${c.domain}`,
    body: String(j.body ?? "").trim().slice(0, 1500),
    lead_score: Math.min(10, Math.max(1, Math.round(Number(j.lead_score) || 5))),
    why: String(j.why ?? "").trim().slice(0, 300),
  };
}
