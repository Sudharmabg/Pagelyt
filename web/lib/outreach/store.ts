import { rest } from "../scan/store";

/* Outreach storage (migration 0030), Supabase REST with the service key. Admin only; callers check `live()`. */

export type Source = "local" | "launches";
export type Stage = "found" | "contact" | "scanning" | "scanned" | "pitched" | "sent" | "skipped" | "dropped" | "failed";
export type Kind = "agency" | "business" | "saas";
export type Rank = { keyword: string; pos: number; url: string };

export type Run = {
  id: string;
  source: Source;
  niche: string | null;
  city: string | null;
  country: string;
  days: number | null;
  max: number;
  keywords: string[];
  status: string;
  created_at: string;
};

export type Contact = {
  id: string;
  run_id: string;
  domain: string;
  url: string;
  name: string | null;
  kind: Kind | null;
  source_ref: string | null;
  ranks: Rank[];
  email: string | null;
  stage: Stage;
  note: string | null;
  scan_id: string | null;
  site_score: number | null;
  lead_score: number | null;
  subject: string | null;
  body: string | null;
  sent_to: string | null;
  sent_at: string | null;
  created_at: string;
};

export type Suppression = { value: string; reason: string; created_at: string };

const q = encodeURIComponent;
const DAY = 86_400_000;
/** Contacted in this many days: not found again. */
export const RECONTACT_DAYS = 90;

export const normDomain = (d: string) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/?#].*$/, "");

export async function createRun(r: Omit<Run, "id" | "created_at" | "status">, by: string): Promise<Run> {
  const rows = await rest<Run[]>("outreach_runs", { method: "POST", body: JSON.stringify({ ...r, created_by: by, status: "running" }), prefer: "return=representation" });
  return rows[0];
}

export const getRun = async (id: string) => (await rest<Run[]>(`outreach_runs?id=eq.${q(id)}&select=*&limit=1`))[0] ?? null;
export const listRuns = (limit = 20) => rest<Run[]>(`outreach_runs?select=*&order=created_at.desc&limit=${limit}`);
export const patchRun = (id: string, p: Partial<Run>) => rest(`outreach_runs?id=eq.${q(id)}`, { method: "PATCH", body: JSON.stringify(p), prefer: "return=minimal" });

export const runContacts = (runId: string) => rest<Contact[]>(`outreach_contacts?run_id=eq.${q(runId)}&select=*&order=created_at.asc`);
export const getContact = async (id: string) => (await rest<Contact[]>(`outreach_contacts?id=eq.${q(id)}&select=*&limit=1`))[0] ?? null;
export const patchContact = (id: string, p: Partial<Contact>) => rest(`outreach_contacts?id=eq.${q(id)}`, { method: "PATCH", body: JSON.stringify(p), prefer: "return=minimal" });

/** Every email that went out, newest first (the Log sub-tab). */
/** Every draft waiting for review, from all runs, newest first (the tab sorts by lead score). */
export const pendingDrafts = (limit = 200) => rest<Contact[]>(`outreach_contacts?stage=eq.pitched&select=*&order=created_at.desc&limit=${limit}`);
export const draftCount = async () => (await rest<{ id: string }[]>("outreach_contacts?stage=eq.pitched&select=id&limit=1000")).length;
export const runsByIds = (ids: string[]) => (ids.length ? rest<Run[]>(`outreach_runs?id=in.(${ids.map(q).join(",")})&select=*`) : Promise.resolve([] as Run[]));
export const sentLog = (limit = 200) => rest<Contact[]>(`outreach_contacts?sent_at=not.is.null&select=*&order=sent_at.desc&limit=${limit}`);

/** Adds prospects to a run, skipping domains already in it. Returns the rows that were added. */
export async function addContacts(runId: string, rows: Pick<Contact, "domain" | "url" | "name" | "kind" | "source_ref" | "ranks">[]): Promise<Contact[]> {
  if (!rows.length) return [];
  return rest<Contact[]>("outreach_contacts?on_conflict=run_id,domain", { method: "POST", body: JSON.stringify(rows.map((r) => ({ ...r, run_id: runId, stage: "found" }))), prefer: "resolution=ignore-duplicates,return=representation" });
}

/* ---------- who not to contact ---------- */

export const listSuppressions = () => rest<Suppression[]>("outreach_suppressions?select=*&order=created_at.desc&limit=500");

export async function suppress(value: string, reason: string) {
  const v = value.trim().toLowerCase();
  if (!v) return;
  await rest("outreach_suppressions?on_conflict=value", { method: "POST", body: JSON.stringify({ value: v, reason }), prefer: "resolution=merge-duplicates,return=minimal" });
}
export const unsuppress = (value: string) => rest(`outreach_suppressions?value=eq.${q(value.trim().toLowerCase())}`, { method: "DELETE", prefer: "return=minimal" });

/** True when this email address or its domain (or the website's domain) is on the do-not-contact list. */
export async function isSuppressed(email: string | null, domain: string): Promise<boolean> {
  const vals = [normDomain(domain), ...(email ? [email.trim().toLowerCase(), email.split("@")[1]?.toLowerCase() ?? ""] : [])].filter(Boolean);
  const list = vals.map((v) => `"${v.replace(/"/g, "")}"`).join(",");
  const hit = await rest<Suppression[]>(`outreach_suppressions?value=in.(${q(list)})&select=value&limit=1`);
  return hit.length > 0;
}

/** Domains to leave out of a new run: emailed in the last 90 days, or on the do-not-contact list. */
export async function blockedDomains(): Promise<Set<string>> {
  const since = new Date(Date.now() - RECONTACT_DAYS * DAY).toISOString();
  const [sent, sup] = await Promise.all([
    rest<{ domain: string }[]>(`outreach_contacts?sent_at=gte.${q(since)}&select=domain&limit=5000`).catch(() => []),
    rest<{ value: string }[]>("outreach_suppressions?select=value&limit=5000").catch(() => []),
  ]);
  return new Set([...sent.map((r) => r.domain), ...sup.map((r) => r.value)]);
}
