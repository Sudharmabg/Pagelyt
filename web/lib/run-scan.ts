import type { ModuleKey } from "./scan/types";

/* Runs a full scan from the browser as a signed-in user, one stage per request (what keeps each request inside the
   Workers limits). Resolves to the new report's id, or an error message. */

/** What each step reports: the stage just finished and the areas whose score is already final. */
export type StepInfo = { stage: number; total: number; done: boolean; label: string; areas: { key: ModuleKey; score: number }[] };

/** Starts a scan without running it. The dashboard at /dashboard/<id> runs the stages and shows them live. */
export async function beginScan(url: string, token: string, opts: { siteId?: string; purpose?: "compare"; fresh?: boolean } = {}): Promise<{ id: string; done: boolean; prevId: string | null } | { error: string; code?: string }> {
  try {
    const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };
    const start = (await (await fetch("/api/scan", { method: "POST", headers: auth, body: JSON.stringify({ url, siteId: opts.siteId, purpose: opts.purpose, fresh: opts.fresh }) })).json()) as { id?: string; done?: boolean; prevId?: string | null; error?: string; code?: string };
    if (!start.id) return { error: start.error || "Scan failed.", code: start.code };
    return { id: start.id, done: !!start.done, prevId: start.prevId ?? null };
  } catch {
    return { error: "Could not reach the server. Please try again." };
  }
}

export async function runScan(url: string, token: string, onStage?: (label: string, info: StepInfo) => void, opts: { siteId?: string; purpose?: "compare" } = {}): Promise<{ id: string } | { error: string; code?: string }> {
  const start = await beginScan(url, token, opts);
  if ("error" in start) return start;
  return start.done ? { id: start.id } : await stepScan(start.id, onStage);
}

/** A random id for this browser tab's run, sent with each step: the server lets the same run take over its own
    step at once after Cloudflare stopped it, while anyone else waits for the lock to run out. */
export const newRunner = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, "0")).join("");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tries in a row with no answer from the server (Cloudflare stopped the step) before the browser gives up. The server
    skips a stage after 3 stopped tries, so this leaves room for that plus a few network blips. */
const MAX_CUTS = 6;
/** Longest wait while someone else (another tab, the client's link) runs the same scan. */
const MAX_BUSY_MS = 4 * 60_000;

/** Runs the remaining stages of a scan that has already been started. A step that Cloudflare stopped (an HTML error
    page, a 5xx or no answer) is tried again after a short wait: it starts over from the last saved stage. */
export async function stepScan(id: string, onStage?: (label: string, info: StepInfo) => void): Promise<{ id: string } | { error: string }> {
  const runner = newRunner();
  let cuts = 0;
  let busySince = 0;
  for (;;) {
    let res: Response | null = null;
    let p: (Partial<StepInfo> & { error?: string; busy?: boolean }) | null = null;
    try {
      res = await fetch(`/api/scan/${id}/step`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ runner }) });
      p = await res.json().catch(() => null);
    } catch {
      res = null;
    }
    // Too many steps from this address just now: wait, then carry on (counts as a stopped try, so it can't loop forever).
    if (res?.status === 429) {
      if (++cuts > MAX_CUTS) return { error: p?.error || "Too many requests. Open the report link again in a few minutes and it will carry on." };
      await sleep(15_000);
      continue;
    }
    // A real answer about the scan (it failed, or there is no such report): stop and say why.
    if (res && p?.error && res.status >= 400 && res.status < 500) return { error: p.error };
    if (!res?.ok || !p) {
      if (++cuts > MAX_CUTS) return { error: "The server kept stopping this scan. Open the report link again in a few minutes and it will carry on from where it stopped." };
      await sleep(1500 * cuts);
      continue;
    }
    cuts = 0;
    if (p.busy) {
      busySince ||= Date.now();
      if (Date.now() - busySince > MAX_BUSY_MS) return { error: "Someone else is running this scan. Open the report link to see it finish." };
      if (p.label) onStage?.(p.label, { stage: p.stage ?? 0, total: p.total ?? 0, done: false, label: p.label, areas: p.areas ?? [] });
      await sleep(4000);
      continue;
    }
    busySince = 0;
    if (p.label) onStage?.(p.label, { stage: p.stage ?? 0, total: p.total ?? 0, done: !!p.done, label: p.label, areas: p.areas ?? [] });
    if (p.done) return { id };
  }
}

/** "Try again" for one stage a finished scan had to skip. `skipped`: the stages still missing afterwards. */
export async function recheckScan(id: string, stage: number): Promise<{ skipped: number[] } | { busy: true } | { error: string }> {
  try {
    const res = await fetch(`/api/scan/${id}/recheck`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ stage, runner: newRunner() }) });
    const p = (await res.json().catch(() => null)) as { skipped?: number[]; busy?: boolean; error?: string } | null;
    if (!p) return { error: "The server stopped before it finished. Please try again in a minute." };
    if (p.busy) return { busy: true };
    if (!res.ok || !p.skipped) return { error: p.error || "That check failed again. Please try later." };
    return { skipped: p.skipped };
  } catch {
    return { error: "Could not reach the server. Please try again." };
  }
}
