import { live, rest } from "./store";
import { teaserOf, type Teaser } from "./report-props";
import type { ModuleKey, ScanResult, Severity } from "./types";

/* Guest scans (migration 0031): a visitor who is not signed in scans from the home page. The browser that ran the
   scan gets a private key (kept in its localStorage); the row stores only the key's SHA-256. Until that browser signs
   in and claims it (POST /api/scan/:id/guest), anyone opening the report sees only the glimpse below. Server only. */

export const GUEST_PER_HOUR = 3; // guest scans an hour per IP
const KEEP_DAYS = 30; // unclaimed guest scans are deleted after this

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function hashGuestKey(key: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
}

/** A new private key for the browser, and the hash the row keeps. */
export async function newGuestKey(): Promise<{ key: string; hash: string }> {
  const key = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { key, hash: await hashGuestKey(key) };
}

/** Does this key belong to the row? Compares hashes in constant time. */
export async function guestKeyMatches(key: unknown, hash: string | null | undefined): Promise<boolean> {
  if (typeof key !== "string" || !/^[0-9a-f]{64}$/.test(key) || !hash) return false;
  const a = await hashGuestKey(key);
  if (a.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

export type GlimpseIssue = { title: string; severity: Severity; area: ModuleKey };
export type Glimpse = Teaser & { top: GlimpseIssue[] };

const RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** The scores plus the titles of the three issues that matter most: high priority first, then those in the
    weakest areas. Only titles leave the server: no fix, evidence or page list. */
export function glimpseOf(result: ScanResult): Glimpse {
  const teaser = teaserOf(result);
  const areaScore = new Map(result.modules.map((m) => [m.key, m.score]));
  const top = [...result.findings]
    .sort((a, b) => RANK[a.severity] - RANK[b.severity] || (areaScore.get(a.module) ?? 100) - (areaScore.get(b.module) ?? 100))
    .slice(0, 3)
    .map((f) => ({ title: f.title, severity: f.severity, area: f.module }));
  return { ...teaser, top };
}

/** Deletes unclaimed guest scans older than 30 days, a batch at a time (called by the cron's due-sites check). */
export async function dropOldGuestScans(limit = 200): Promise<void> {
  if (!live()) return;
  const before = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString();
  const old = await rest<{ id: string }[]>(`scans?guest_key=not.is.null&user_id=is.null&created_at=lt.${encodeURIComponent(before)}&select=id&limit=${limit}`);
  if (!old.length) return;
  await rest(`scans?id=in.(${old.map((r) => r.id).join(",")})&user_id=is.null`, { method: "DELETE", prefer: "return=minimal" });
}
