import { gUrl } from "./oauth";
import type { CruxData, CruxMetric, CruxPage, CruxRecord, CruxSeries } from "./crux-insights";

/* Server only. Real-user speed from the Chrome UX Report History API: about six months of weekly 28-day windows for
   the whole site (phones and desktops) and the top pages (phones). Public data read with Pagelyt's own API key, so
   it needs no Google sign-in. Each address is one request; addresses with too little Chrome traffic answer 404. */

const API = "https://chromeuxreport.googleapis.com/v1/records:queryHistoryRecord";
/** Top pages asked about (phones only). */
export const CRUX_PAGES = 20;
const GROUP = 6;
const BUDGET_MS = 20_000;

/** CRUX_API_KEY, else the PageSpeed key (one Cloud key can have both APIs turned on). */
const key = () => process.env.CRUX_API_KEY || process.env.PAGESPEED_API_KEY || "";
export const cruxOn = () => !!key() || !!process.env.GOOGLE_MOCK_URL;

const NAMES: Record<string, CruxMetric> = {
  largest_contentful_paint: "lcp",
  interaction_to_next_paint: "inp",
  cumulative_layout_shift: "cls",
  first_contentful_paint: "fcp",
  experimental_time_to_first_byte: "ttfb",
  time_to_first_byte: "ttfb",
};

type Hist = { start?: number | string; end?: number | string; densities?: (number | string | null)[] };
type ApiMetric = { histogramTimeseries?: Hist[]; percentilesTimeseries?: { p75s?: (number | string | null)[] } };
type Ymd = { year: number; month: number; day: number };
type Reply = { record?: { metrics?: Record<string, ApiMetric>; collectionPeriods?: { firstDate?: Ymd; lastDate?: Ymd }[] } };

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};
const ymd = (d?: Ymd) => (d ? `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}` : "");

/** The API's answer as a CruxRecord: p75 per week plus the good (first bin) and poor (last bin) shares. */
export function toRecord(r: Reply): CruxRecord | null {
  const rec = r.record;
  if (!rec?.metrics) return null;
  const dates = (rec.collectionPeriods ?? []).map((p) => ymd(p.lastDate));
  const metrics: CruxRecord["metrics"] = {};
  for (const [name, m] of Object.entries(rec.metrics)) {
    const k = Object.hasOwn(NAMES, name) ? NAMES[name] : undefined;
    if (!k || metrics[k]) continue;
    const p75 = (m.percentilesTimeseries?.p75s ?? []).map(num);
    if (!p75.some((v) => v != null)) continue;
    const h = m.histogramTimeseries ?? [];
    const share = (bin: Hist | undefined) => p75.map((_, i) => num(bin?.densities?.[i]));
    const s: CruxSeries = { p75, good: share(h[0]), poor: share(h[2]) };
    metrics[k] = s;
  }
  return Object.keys(metrics).length ? { dates, metrics } : null;
}

async function ask(body: Record<string, unknown>): Promise<CruxRecord | null> {
  const r = await fetch(gUrl(`${API}?key=${encodeURIComponent(key())}`), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, collectionPeriodCount: 25 }) });
  if (r.status === 404) return null; // not enough Chrome traffic for this address
  if (!r.ok) throw new Error(`CrUX ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return toRecord((await r.json()) as Reply);
}

/** The whole site (phones and desktops) and each top page (phones). A page whose request fails or runs out of time
    is listed without numbers; a failure for the whole site throws, so the old cache is kept. */
export async function fetchCrux(origin: string, pages: { url: string; clicks: number }[], from: CruxData["pagesFrom"]): Promise<CruxData> {
  const [phone, desktop] = await Promise.all([ask({ origin, formFactor: "PHONE" }), ask({ origin, formFactor: "DESKTOP" })]);
  const list = pages.slice(0, CRUX_PAGES);
  const got = new Map<string, CruxRecord | null>();
  const deadline = Date.now() + BUDGET_MS;
  for (let i = 0; i < list.length && Date.now() < deadline; i += GROUP) {
    await Promise.all(list.slice(i, i + GROUP).map((p) => ask({ url: p.url, formFactor: "PHONE" }).then((r) => got.set(p.url, r), () => {})));
  }
  const out: CruxPage[] = list.map((p) => ({ url: p.url, clicks: p.clicks, rec: got.get(p.url) ?? null }));
  return { origin, site: { phone, desktop }, pages: out, pagesFrom: from };
}
