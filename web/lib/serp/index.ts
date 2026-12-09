import { sendEmail } from "../email";
import { live, rest } from "../scan/store";
import { mockPage, PROVIDERS, type Provider } from "./providers";
import type { Engine, SerpPage, SerpRequest } from "./types";

/* One page of live search results, from the shared cache or a provider's free allowance.

   - Cache: 7 days per search + country + language + page, shared by every user (table serp_cache).
   - Providers are tried in order (Bright Data, SerpApi, Brave); each is counted against its free monthly allowance
     (serp_use) and skipped once it is used up, so we are never billed. The admin gets one email per provider and
     month when it passes 80%.
   - Everything used up: the last saved results are returned, marked stale with their date; with none saved,
     QuotaOut says when searches come back (the 1st of next month, UTC).
   - Local development without Supabase and without keys: made-up results (mockPage). */

export const FRESH_MS = 7 * 86_400_000;

export class QuotaOut extends Error {
  backOn: string;
  constructor(backOn: string) {
    super("Free search checks for this month are used up.");
    this.backOn = backOn;
  }
}
export class NotSetUp extends Error {
  constructor() {
    super("Live search results aren't switched on here yet.");
  }
}

export type PageResult = { page: SerpPage; stale: boolean };

const month = (d = new Date()) => d.toISOString().slice(0, 7);
/** The 1st of next month (UTC), as YYYY-MM-DD. */
export const nextMonth = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);

export const cacheKey = (engine: Engine, r: SerpRequest) => [engine, r.country, r.lang, r.page, r.q.trim().toLowerCase().replace(/\s+/g, " ")].join("|");

/* ---------- storage (Supabase, or memory in local development) ---------- */
type Row<T = SerpPage> = { key: string; data: T; fetched_at: string };
const g = globalThis as unknown as { __serpMem?: { cache: Map<string, Row<unknown>>; used: Map<string, number> } };
const mem = () => (g.__serpMem ??= { cache: new Map(), used: new Map() });
const q = encodeURIComponent;

/** A saved entry from the shared cache (search pages, autocomplete lists), whatever its age. */
export async function cacheGet<T>(key: string): Promise<Row<T> | null> {
  if (!live()) return (mem().cache.get(key) as Row<T> | undefined) ?? null;
  try {
    return (await rest<Row<T>[]>(`serp_cache?key=eq.${q(key)}&select=key,data,fetched_at&limit=1`))[0] ?? null;
  } catch {
    return null; // a cache problem must not stop the check
  }
}

export async function cachePut(key: string, data: unknown, fetchedAt = new Date().toISOString()) {
  const row: Row<unknown> = { key, data, fetched_at: fetchedAt };
  if (!live()) return void mem().cache.set(key, row);
  await rest("serp_cache?on_conflict=key", { method: "POST", body: JSON.stringify(row), prefer: "resolution=merge-duplicates,return=minimal" }).catch(() => {});
}

export const isFresh = (row: { fetched_at: string } | null) => !!row && Date.now() - Date.parse(row.fetched_at) < FRESH_MS;

const readCache = (key: string) => cacheGet<SerpPage>(key);
const writeCache = (key: string, data: SerpPage) => cachePut(key, data, data.fetchedAt);

/** Counts one search for a provider. The new count, or null when its free allowance for the month is used up. */
async function spend(p: Provider): Promise<number | null> {
  const limit = p.limit();
  if (!live()) {
    const k = `${p.id}|${month()}`;
    const n = mem().used.get(k) ?? 0;
    if (n >= limit) return null;
    mem().used.set(k, n + 1);
    return n + 1;
  }
  try {
    return await rest<number | null>("rpc/serp_use", { method: "POST", body: JSON.stringify({ p_provider: p.id, p_month: month(), p_limit: limit }) });
  } catch {
    return null; // can't count it, so don't spend it
  }
}

/** Usage this month per provider (admin view and tests). */
export async function usage(): Promise<{ id: string; name: string; used: number; limit: number; ready: boolean }[]> {
  const m = month();
  let rows: { provider: string; used: number }[] = [];
  if (live()) rows = await rest<{ provider: string; used: number }[]>(`serp_usage?month=eq.${m}&select=provider,used`).catch(() => []);
  else rows = PROVIDERS.map((p) => ({ provider: p.id, used: mem().used.get(`${p.id}|${m}`) ?? 0 }));
  return PROVIDERS.map((p) => ({ id: p.id, name: p.name, used: rows.find((r) => r.provider === p.id)?.used ?? 0, limit: p.limit(), ready: p.ready() }));
}

async function alertAt80(p: Provider, used: number) {
  const limit = p.limit();
  if (used < Math.ceil(limit * 0.8) || !live()) return;
  const first = await rest<boolean>("rpc/serp_alert_once", { method: "POST", body: JSON.stringify({ p_provider: p.id, p_month: month() }) }).catch(() => false);
  if (!first) return;
  const to = process.env.SERP_ALERT_TO || process.env.CONTACT_EMAIL || "customer_care@pagelyt.dev";
  await sendEmail({
    from: process.env.ALERT_FROM ?? "Pagelyt <alerts@pagelyt.dev>",
    to,
    subject: `${p.name}: ${used} of ${limit} free searches used this month`,
    text: [
      `The rank checker has used ${used} of ${p.name}'s ${limit} free searches for ${month()}.`,
      "",
      "When every provider's free allowance is used up, the tool shows the last saved results with their date and pauses new checks until the 1st of next month.",
      "To keep it running, add another provider's key or raise this provider's plan (and its SERP_LIMIT_* setting).",
    ].join("\n"),
  });
}

/* ---------- one page of results ---------- */

/** `engine` pins the engine for the rest of a check, so its pages never mix Google's and Brave's order. */
export async function searchPage(r: SerpRequest, engine?: Engine): Promise<PageResult> {
  const engines: Engine[] = engine ? [engine] : ["google", "brave"];
  const stale: Row[] = [];
  for (const e of engines) {
    const hit = await readCache(cacheKey(e, r));
    if (hit && isFresh(hit)) return { page: hit.data, stale: false };
    if (hit) stale.push(hit);
  }

  const ready = PROVIDERS.filter((p) => p.ready() && engines.includes(p.engine));
  if (!ready.length && !PROVIDERS.some((p) => p.ready())) {
    if (!live()) {
      const page = mockPage(r);
      await writeCache(cacheKey("google", r), page);
      return { page, stale: false };
    }
    if (stale[0]) return { page: stale[0].data, stale: true };
    throw new NotSetUp();
  }

  let lastError: unknown = null;
  for (const p of ready) {
    const used = await spend(p);
    if (used == null) continue;
    try {
      const page = await p.fetchPage(r);
      await writeCache(cacheKey(p.engine, r), page);
      void alertAt80(p, used).catch(() => {});
      return { page, stale: false };
    } catch (e) {
      lastError = e;
      console.error("serp", e instanceof Error ? e.message : e);
    }
  }
  if (stale[0]) return { page: stale[0].data, stale: true };
  if (lastError) throw new Error("The search provider didn't answer. Please try again in a minute.");
  throw new QuotaOut(nextMonth());
}
