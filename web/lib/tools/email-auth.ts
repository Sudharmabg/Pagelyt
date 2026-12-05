import { dkimSelectors, registrable, unquote } from "@/lib/scan/extras";

/* SPF and DMARC checker (two tool pages, one engine). The parsers are pure; the network side asks Cloudflare's
   DNS over HTTPS, so every lookup is one subrequest to cloudflare-dns.com and no other site is contacted.
   A lookup that fails or times out counts as "unknown", never as a missing record. */

export type Level = "error" | "warn" | "info";
export type Issue = { level: Level; text: string; fix?: string };

/* ---------------- Input ---------------- */

/** A domain from what someone types: a domain, an email address or a URL. Subdomains are kept. */
export function mailDomain(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/^.*@/, "").replace(/^[a-z]+:\/\//, "").replace(/[/?#:].*$/, "").replace(/\.$/, "");
  if (!/^[a-z0-9_-]+(\.[a-z0-9-]+)+$/.test(s) || s.length > 253) return null;
  if (/\.(localhost|local|internal|lan)$/.test(s) || /^\d+(\.\d+){3}$/.test(s)) return null;
  return s;
}

/* ---------------- SPF ---------------- */

export type SpfTerm = { raw: string; q: "+" | "-" | "~" | "?"; kind: string; value: string; lookup: boolean };
export type SpfNode = { domain: string; record: string | null; terms: SpfTerm[]; own: number; total: number; children: SpfNode[]; error?: string };
export type SpfReport = {
  domain: string;
  records: string[];
  tree: SpfNode | null;
  lookups: number;
  issues: Issue[];
  verdict: "ok" | "warn" | "bad";
  suggested: string | null;
  unknown: boolean;
};

const MECHS = new Set(["all", "include", "a", "mx", "ptr", "ip4", "ip6", "exists"]);
const LOOKUP = new Set(["include", "a", "mx", "ptr", "exists", "redirect"]);
const IP4 = /^(\d{1,3})(\.\d{1,3}){3}(\/\d{1,2})?$/;
export const SPF_LIMIT = 10;

/** Split an SPF record into terms and report what's wrong with the record itself (not its includes). */
export function parseSpf(record: string): { terms: SpfTerm[]; issues: Issue[] } {
  const issues: Issue[] = [];
  const parts = record.trim().split(/\s+/);
  if (!/^v=spf1$/i.test(parts[0] ?? "")) issues.push({ level: "error", text: "The record doesn't start with v=spf1.", fix: "Begin the TXT record with exactly v=spf1." });
  const terms: SpfTerm[] = [];
  for (const raw of parts.slice(1)) {
    const m = raw.match(/^([+\-~?]?)([a-z0-9]+)(?:[:=/](.*))?$/i);
    if (!m) {
      issues.push({ level: "error", text: `"${raw}" isn't valid SPF.`, fix: "Remove it or correct the spelling." });
      continue;
    }
    const kind = m[2].toLowerCase();
    const sep = raw.slice(m[1].length + m[2].length, m[1].length + m[2].length + 1);
    const value = (sep === "/" ? "/" : "") + (m[3] ?? "");
    const isMod = sep === "=";
    if (isMod && kind !== "redirect" && kind !== "exp") {
      issues.push({ level: "info", text: `Unknown modifier "${kind}" is ignored.` });
      continue;
    }
    if (!isMod && !MECHS.has(kind)) {
      issues.push({ level: "error", text: `"${raw}" isn't an SPF mechanism.`, fix: kind === "ip" ? "Use ip4: or ip6:." : "Check the spelling: include, a, mx, ip4, ip6, exists or all." });
      continue;
    }
    const q = (m[1] || "+") as SpfTerm["q"];
    if ((kind === "include" || kind === "exists" || kind === "redirect") && !m[3]) issues.push({ level: "error", text: `${kind} needs a domain after it.`, fix: `Write it as ${kind}${kind === "redirect" ? "=" : ":"}example.com.` });
    if (kind === "ip4" && !IP4.test(m[3] ?? "")) issues.push({ level: "error", text: `"${raw}" isn't a valid IPv4 address.` });
    if (kind === "ip6" && !(m[3] ?? "").includes(":")) issues.push({ level: "error", text: `"${raw}" isn't a valid IPv6 address.` });
    if (kind === "ptr") issues.push({ level: "warn", text: "The ptr mechanism is deprecated and some receivers ignore it.", fix: "Replace it with ip4:, ip6: or include: entries." });
    terms.push({ raw, q, kind, value, lookup: LOOKUP.has(kind) });
  }
  const alls = terms.filter((t) => t.kind === "all");
  const all = alls[0];
  const redirect = terms.find((t) => t.kind === "redirect");
  if (alls.length > 1) issues.push({ level: "warn", text: "The record has more than one all.", fix: "Keep a single all, at the end." });
  if (all) {
    if (all.q === "+") issues.push({ level: "error", text: "+all lets any server in the world send mail as you.", fix: "End the record with ~all (soft fail) or -all (fail)." });
    else if (all.q === "?") issues.push({ level: "warn", text: "?all (neutral) gives receivers no guidance, so spoofed mail isn't flagged.", fix: "End the record with ~all, then -all once you're confident." });
    const after = terms.slice(terms.indexOf(all) + 1).filter((t) => t.kind !== "exp" && t.kind !== "redirect");
    if (after.length) issues.push({ level: "warn", text: `Everything after all is ignored (${after.map((t) => t.raw).join(" ")}).`, fix: "Move all to the very end." });
    if (redirect) issues.push({ level: "info", text: "redirect= is ignored because the record has an all mechanism." });
  } else if (!redirect) {
    issues.push({ level: "warn", text: "The record has no all at the end, so other servers get a neutral result.", fix: "Add ~all (or -all) as the last term." });
  }
  if (record.length > 450) issues.push({ level: "info", text: `The record is ${record.length} characters long. Very long records can fail on some resolvers.`, fix: "Remove services you no longer use." });
  return { terms, issues };
}

/** One DNS lookup: the TXT strings, [] when there are none, or null when we couldn't tell. */
export type TxtLookup = (name: string) => Promise<string[] | null>;

/** Follows include: and redirect= (in parallel at each level) and counts DNS lookups the way receivers do. */
export async function resolveSpf(domain: string, lookup: TxtLookup, budget = { left: 16 }, depth = 0, seen = new Set<string>()): Promise<SpfNode> {
  const node: SpfNode = { domain, record: null, terms: [], own: 0, total: 0, children: [] };
  if (seen.has(domain)) return { ...node, error: "Loops back to a domain already included." };
  seen.add(domain);
  if (budget.left <= 0) return { ...node, error: "Not followed: too many lookups to read them all." };
  budget.left--;
  const rows = await lookup(domain);
  if (rows === null) return { ...node, error: "DNS didn't answer in time." };
  const spf = rows.filter((r) => /^v=spf1(\s|$)/i.test(r));
  if (!spf.length) return { ...node, error: "No SPF record here." };
  if (spf.length > 1) node.error = "More than one SPF record here.";
  node.record = spf[0];
  const { terms } = parseSpf(spf[0]);
  node.terms = terms;
  node.own = terms.filter((t) => t.lookup).length;
  const hasAll = terms.some((t) => t.kind === "all");
  const follow = terms.filter((t) => (t.kind === "include" || (t.kind === "redirect" && !hasAll)) && t.value && !t.value.includes("%"));
  if (depth < SPF_LIMIT) node.children = await Promise.all(follow.map((t) => resolveSpf(t.value.toLowerCase().replace(/\.$/, ""), lookup, budget, depth + 1, seen)));
  node.total = node.own + node.children.reduce((n, c) => n + c.total, 0);
  return node;
}

const PROVIDERS: [RegExp, string, string][] = [
  [/google\.com$|googlemail\.com$/, "_spf.google.com", "Google Workspace"],
  [/outlook\.com$|office365|microsoft/, "spf.protection.outlook.com", "Microsoft 365"],
  [/zoho\.(com|in|eu)$/, "zoho.com", "Zoho Mail"],
  [/mailgun\.org$/, "mailgun.org", "Mailgun"],
  [/secureserver\.net$/, "secureserver.net", "GoDaddy"],
  [/protonmail\.ch$/, "_spf.protonmail.ch", "Proton Mail"],
  [/titan\.email$/, "spf.titan.email", "Titan"],
  [/hostinger\.com$/, "_spf.mail.hostinger.com", "Hostinger"],
];

/** The include for the mail provider an MX host belongs to, if we know it. */
export function providerInclude(mx: string[]): { include: string; name: string } | null {
  for (const host of mx) for (const [re, include, name] of PROVIDERS) if (re.test(host)) return { include, name };
  return null;
}

/** Everything wrong with the domain's SPF, from the records found and the followed tree. */
export function spfReport(domain: string, records: string[] | null, tree: SpfNode | null, mx: string[]): SpfReport {
  const issues: Issue[] = [];
  const base = { domain, records: records ?? [], tree, lookups: tree?.total ?? 0 };
  const prov = providerInclude(mx);
  if (records === null) return { ...base, issues: [{ level: "warn", text: "DNS didn't answer in time, so we couldn't read the record. Try again in a minute." }], verdict: "warn", suggested: null, unknown: true };
  if (!records.length) {
    issues.push(mx.length
      ? { level: "error", text: "No SPF record. Receivers can't tell which servers may send mail for this domain.", fix: "Publish one TXT record starting with v=spf1 that lists every service that sends your mail." }
      : { level: "warn", text: "No SPF record and no mail servers (MX). If this domain never sends email, publish v=spf1 -all so nobody can send as it." });
    return { ...base, issues, verdict: mx.length ? "bad" : "warn", suggested: mx.length ? `v=spf1 ${prov ? `include:${prov.include} ` : ""}~all` : "v=spf1 -all", unknown: false };
  }
  if (records.length > 1) issues.push({ level: "error", text: `${records.length} SPF records found. A domain can only have one, so receivers treat this as an error and SPF fails.`, fix: "Merge them into a single record." });
  issues.push(...parseSpf(records[0]).issues);
  const lookups = tree?.total ?? 0;
  if (lookups > SPF_LIMIT) issues.push({ level: "error", text: `${lookups} DNS lookups. The limit is ${SPF_LIMIT}; past it SPF fails with a permanent error.`, fix: "Remove services you no longer use, or replace include: with the ip4:/ip6: ranges they cover." });
  else if (lookups >= 9) issues.push({ level: "warn", text: `${lookups} of ${SPF_LIMIT} DNS lookups used. One more service will push you over.` });
  const broken: string[] = [];
  const walk = (n: SpfNode, top: boolean) => {
    if (!top && n.error && !n.record) broken.push(`${n.domain} (${n.error.replace(/\.$/, "").toLowerCase()})`);
    n.children.forEach((c) => walk(c, false));
  };
  if (tree) walk(tree, true);
  if (broken.length) issues.push({ level: broken.some((b) => b.includes("no spf")) ? "error" : "warn", text: `Included record${broken.length > 1 ? "s" : ""} with a problem: ${broken.join(", ")}.`, fix: "Check the spelling against your provider's help page, or remove the include." });
  if (prov && !JSON.stringify(tree ?? {}).includes(prov.include)) issues.push({ level: "warn", text: `Your mail is handled by ${prov.name}, but its SPF include (${prov.include}) isn't in the record.`, fix: `Add include:${prov.include}.` });
  let suggested: string | null = null;
  const t = parseSpf(records[0]).terms;
  const allQ = t.find((x) => x.kind === "all")?.q;
  if (records.length === 1 && (allQ === "+" || allQ === "?" || (!allQ && !t.some((x) => x.kind === "redirect")))) {
    suggested = ["v=spf1", ...t.filter((x) => x.kind !== "all").map((x) => x.raw), "~all"].join(" ");
  }
  const verdict = issues.some((i) => i.level === "error") ? "bad" : issues.some((i) => i.level === "warn") ? "warn" : "ok";
  return { ...base, lookups, issues, verdict, suggested, unknown: false };
}

/* ---------------- DMARC ---------------- */

export type DmarcTag = { tag: string; value: string; meaning: string };
export type DmarcReport = {
  domain: string;
  /** Where the record was found: the domain itself, or its main domain when the subdomain has none. */
  from: string | null;
  record: string | null;
  policy: "none" | "quarantine" | "reject" | null;
  tags: DmarcTag[];
  rua: string[];
  issues: Issue[];
  verdict: "ok" | "warn" | "bad";
  unknown: boolean;
};

const POLICY = new Set(["none", "quarantine", "reject"]);
const TAG_MEANING: Record<string, (v: string) => string> = {
  v: () => "Version: marks this as a DMARC record.",
  p: (v) => (v === "reject" ? "Policy: mail that fails is refused." : v === "quarantine" ? "Policy: mail that fails goes to spam." : "Policy: monitoring only. Failing mail is still delivered."),
  sp: (v) => `Subdomain policy: ${v} for mail from subdomains.`,
  pct: (v) => `Applies the policy to ${v}% of failing mail.`,
  rua: () => "Where daily summary (aggregate) reports are sent.",
  ruf: () => "Where failure (forensic) reports are sent. Few providers send these.",
  adkim: (v) => (v === "s" ? "DKIM alignment: strict (exact domain)." : "DKIM alignment: relaxed (subdomains count)."),
  aspf: (v) => (v === "s" ? "SPF alignment: strict (exact domain)." : "SPF alignment: relaxed (subdomains count)."),
  fo: () => "When failure reports are generated.",
  ri: (v) => `Report interval: every ${Math.round(Number(v) / 3600) || v} hours.`,
  rf: () => "Failure report format.",
  np: (v) => `Policy for subdomains that don't exist: ${v}.`,
  t: () => "Testing flag (DMARCbis).",
  psd: () => "Public suffix domain flag (DMARCbis).",
};

/** Read a DMARC record's tags and report syntax problems and weak settings. */
export function parseDmarc(record: string): { tags: DmarcTag[]; policy: DmarcReport["policy"]; rua: string[]; issues: Issue[] } {
  const issues: Issue[] = [];
  const pairs = record.split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
    const i = s.indexOf("=");
    return i < 0 ? { tag: s.toLowerCase(), value: "" } : { tag: s.slice(0, i).trim().toLowerCase(), value: s.slice(i + 1).trim() };
  });
  if (pairs[0]?.tag !== "v" || pairs[0].value !== "DMARC1") issues.push({ level: "error", text: "The record must start with v=DMARC1.", fix: "Begin the TXT record with v=DMARC1; then the policy." });
  const seen = new Set<string>();
  const tags: DmarcTag[] = [];
  for (const { tag, value } of pairs) {
    if (seen.has(tag)) issues.push({ level: "warn", text: `The ${tag} tag appears twice; receivers may use either.` });
    seen.add(tag);
    const meaning = TAG_MEANING[tag];
    if (!meaning) issues.push({ level: "warn", text: `Unknown tag "${tag}" is ignored.`, fix: "Check the spelling." });
    tags.push({ tag, value, meaning: meaning ? meaning(value.toLowerCase()) : "Not a DMARC tag." });
  }
  const get = (t: string) => pairs.find((p) => p.tag === t)?.value;
  const p = get("p")?.toLowerCase();
  let policy: DmarcReport["policy"] = null;
  if (p === undefined) issues.push({ level: "error", text: "No policy (p=) tag. The record is invalid without it.", fix: "Add p=none to start monitoring." });
  else if (!POLICY.has(p)) issues.push({ level: "error", text: `p=${p} isn't a valid policy.`, fix: "Use none, quarantine or reject." });
  else policy = p as DmarcReport["policy"];
  if (pairs.findIndex((x) => x.tag === "p") > 1) issues.push({ level: "warn", text: "p= should come straight after v=DMARC1.", fix: "Reorder the tags: v=DMARC1; p=…" });
  const sp = get("sp")?.toLowerCase();
  if (sp && !POLICY.has(sp)) issues.push({ level: "error", text: `sp=${sp} isn't a valid policy.`, fix: "Use none, quarantine or reject." });
  const pct = get("pct");
  if (pct !== undefined && !(/^\d{1,3}$/.test(pct) && Number(pct) <= 100)) issues.push({ level: "error", text: `pct=${pct} must be a whole number from 0 to 100.` });
  else if (pct !== undefined && Number(pct) < 100 && policy !== "none") issues.push({ level: "info", text: `The policy applies to only ${pct}% of failing mail. Raise it to 100 once reports look clean.` });
  for (const t of ["adkim", "aspf"]) {
    const v = get(t)?.toLowerCase();
    if (v && v !== "r" && v !== "s") issues.push({ level: "error", text: `${t}=${v} must be r (relaxed) or s (strict).` });
  }
  const uris = (t: string) => (get(t) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  for (const t of ["rua", "ruf"]) for (const u of uris(t)) if (u.length > 320 || !/^mailto:[^@\s]+@[^@\s]+\.[^@\s!]+(!\d+[kmgt]?)?$/i.test(u)) issues.push({ level: "error", text: `${t} address "${u}" isn't a valid mailto: address.`, fix: `Write it as ${t}=mailto:dmarc@yourdomain.com.` });
  const rua = uris("rua").filter((u) => /^mailto:/i.test(u)).map((u) => u.replace(/^mailto:/i, "").replace(/!.*$/, ""));
  if (!rua.length) issues.push({ level: "warn", text: "No rua address, so you get no reports and can't see who sends mail as you.", fix: "Add rua=mailto:dmarc@yourdomain.com (or a free DMARC report service's address)." });
  if (policy === "none") issues.push({ level: "warn", text: "p=none only monitors. Spoofed mail using your domain is still delivered.", fix: "When reports show your own services pass, move to p=quarantine, then p=reject." });
  else if (policy === "quarantine") issues.push({ level: "info", text: "p=quarantine sends failing mail to spam. p=reject is the strongest setting, once you're sure nothing legitimate fails." });
  return { tags, policy, rua, issues };
}

/** Assemble the DMARC report. `own` is the subdomain's record lookup; `org` the main domain's when they differ. */
export function dmarcReport(domain: string, own: string[] | null, org: { domain: string; rows: string[] | null } | null, unauthorised: string[]): DmarcReport {
  const empty = { domain, from: null, record: null, policy: null, tags: [], rua: [] } as const;
  const pick = (rows: string[]) => rows.filter((r) => /^v=DMARC1(\s*;|$)/i.test(r));
  if (own === null) return { ...empty, tags: [], rua: [], issues: [{ level: "warn", text: "DNS didn't answer in time. Try again in a minute." }], verdict: "warn", unknown: true };
  let recs = pick(own);
  let from = domain;
  let inherited = false;
  if (!recs.length && org && org.rows) {
    recs = pick(org.rows);
    from = org.domain;
    inherited = recs.length > 0;
  }
  if (!recs.length) {
    return { ...empty, tags: [], rua: [], issues: [{ level: "error", text: `No DMARC record at _dmarc.${domain}. Anyone can send mail that appears to come from this domain.`, fix: `Publish a TXT record named _dmarc with v=DMARC1; p=none; rua=mailto:dmarc@${org?.domain ?? domain}` }], verdict: "bad", unknown: false };
  }
  const issues: Issue[] = [];
  if (recs.length > 1) issues.push({ level: "error", text: `${recs.length} DMARC records found. With more than one, receivers ignore DMARC entirely.`, fix: "Delete all but one." });
  const parsed = parseDmarc(recs[0]);
  issues.push(...parsed.issues);
  let policy = parsed.policy;
  if (inherited) {
    const sp = parsed.tags.find((t) => t.tag === "sp")?.value.toLowerCase();
    if (sp && POLICY.has(sp)) policy = sp as DmarcReport["policy"];
    issues.unshift({ level: "info", text: `${domain} has no record of its own, so the main domain's record (_dmarc.${from}) applies${sp ? `, with its subdomain policy sp=${sp}` : ""}.` });
  }
  for (const d of unauthorised) issues.push({ level: "warn", text: `Reports go to ${d}, which hasn't published permission to receive them, so many providers won't send them.`, fix: `Ask ${d} to publish a TXT record at ${from}._report._dmarc.${d} with v=DMARC1, or use an address at your own domain.` });
  const verdict = issues.some((i) => i.level === "error") ? "bad" : issues.some((i) => i.level === "warn") ? "warn" : "ok";
  return { domain, from, record: recs[0], policy, tags: parsed.tags, rua: parsed.rua, issues, verdict, unknown: false };
}

/* ---------------- Network ---------------- */

type DohJson = { Status?: number; Answer?: { type: number; data: string }[] };
const TYPES = { TXT: 16, MX: 15 } as const;

/** One DoH query. [] for no records (or NXDOMAIN), null when DNS failed or timed out. */
async function dns(name: string, type: keyof typeof TYPES): Promise<string[] | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 3500);
  try {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, { headers: { accept: "application/dns-json" }, signal: ctl.signal });
    if (!r.ok) return null;
    const j = (await r.json()) as DohJson;
    if (j.Status !== 0 && j.Status !== 3) return null;
    return (j.Answer ?? []).filter((a) => a.type === TYPES[type]).map((a) => a.data);
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
const txt: TxtLookup = async (name) => (await dns(name, "TXT"))?.map(unquote) ?? null;

export type EmailAuthReport = { domain: string; org: string; mx: string[]; spf: SpfReport; dmarc: DmarcReport; dkim: string[] | null };

/** Both records for one domain, so each page can show the other in its side panel. About 15 to 30 DNS lookups. */
export async function checkEmailAuth(domain: string): Promise<EmailAuthReport> {
  const org = registrable(domain);
  const [mxRows, spfRows, dmarcOwn, dmarcOrg] = await Promise.all([
    dns(domain, "MX"),
    txt(domain),
    txt(`_dmarc.${domain}`),
    org !== domain ? txt(`_dmarc.${org}`) : Promise.resolve(null),
  ]);
  const mx = (mxRows ?? []).map((d) => d.split(" ")[1]?.replace(/\.$/, "").toLowerCase() ?? "").filter(Boolean);
  const records = spfRows === null ? null : spfRows.filter((r) => /^v=spf1(\s|$)/i.test(r));
  const [tree, dkim] = await Promise.all([
    records?.length ? resolveSpf(domain, txt) : Promise.resolve(null),
    mx.length ? dkimSelectors(org) : Promise.resolve(null),
  ]);
  // Report addresses at another domain need that domain's permission record (RFC 7489 7.1). At most three.
  const pre = dmarcReport(domain, dmarcOwn, org !== domain ? { domain: org, rows: dmarcOrg } : null, []);
  const outside = [...new Set(pre.rua.map((a) => a.split("@")[1]?.toLowerCase()).filter((d): d is string => !!d && registrable(d) !== registrable(pre.from ?? org)))].slice(0, 3);
  const unauthorised = (
    await Promise.all(outside.map(async (d) => ((await txt(`${pre.from ?? org}._report._dmarc.${d}`)) ?? ["v=DMARC1"]).some((r) => /^v=DMARC1/i.test(r)) ? null : d))
  ).filter((d): d is string => !!d);
  return {
    domain,
    org,
    mx,
    spf: spfReport(domain, records, tree, mx),
    dmarc: unauthorised.length ? dmarcReport(domain, dmarcOwn, org !== domain ? { domain: org, rows: dmarcOrg } : null, unauthorised) : pre,
    dkim,
  };
}
