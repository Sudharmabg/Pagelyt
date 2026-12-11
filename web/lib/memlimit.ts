/* In-memory rate limiter: the first, free layer in front of the Supabase limiter (lib/scan/store.ts rateLimit).
   It lives in one Worker isolate, so it only sees the requests that isolate served: its count is never more than the
   true count, which makes a "no" from it always right. A flood from one address hits one isolate and is refused here
   without a database call. Also the whole limiter in local development without Supabase. No dependencies. */

const MAX_KEYS = 20_000;
const g = globalThis as unknown as { __pagelytHits?: Map<string, number[]> };
const hits = (): Map<string, number[]> => (g.__pagelytHits ??= new Map());

/** Counts one hit for `key`. False (and nothing counted) when `limit` hits already fall inside the last `windowSec`. */
export function memHit(key: string, limit: number, windowSec: number): boolean {
  const map = hits();
  const now = Date.now();
  const recent = (map.get(key) ?? []).filter((t) => now - t < windowSec * 1000);
  if (recent.length >= limit) {
    map.set(key, recent);
    return false;
  }
  recent.push(now);
  map.delete(key); // re-insert so the Map's order is least recently used first
  map.set(key, recent);
  if (map.size > MAX_KEYS) {
    // Drop the oldest tenth. Losing a count only ever lets a request through to the database check.
    let drop = Math.ceil(MAX_KEYS / 10);
    for (const k of map.keys()) {
      if (drop-- <= 0) break;
      map.delete(k);
    }
  }
  return true;
}

/** Takes back the last hit for `key`, when the database refused the request: refused requests are not counted there
    either, and counting them here would make this layer stricter than the real limit. */
export function memUndo(key: string): void {
  hits().get(key)?.pop();
}
