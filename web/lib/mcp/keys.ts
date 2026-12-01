import type { AuthUser } from "../auth";
import { adminUser } from "../gotrue";
import { live, rest } from "../scan/store";

/* Personal API keys for the MCP server (migration 0021). Server only.

   A key looks like `pl_` + 43 URL-safe characters (256 random bits). It is shown once, when it is made; the table
   keeps only its SHA-256 hash and the first 11 characters (`prefix`) so the account page can tell keys apart.
   Revoking sets `revoked_at`; a revoked key never works again. Without Supabase (plain `npm run dev`) keys live in
   memory and are lost on restart. */

export type ApiKey = { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null };
type Row = ApiKey & { user_id: string; hash: string; revoked_at: string | null };

export const KEY_PREFIX = "pl_";
/** Active keys one account may hold at once. */
export const MAX_KEYS = 10;
const SHOWN = 11; // "pl_" + 8 characters
const TOUCH_MS = 5 * 60_000; // last_used_at is only written when older than this, so busy keys don't write on every call

const mem = () => ((globalThis as unknown as { __pagelytKeys?: Row[] }).__pagelytKeys ??= []);
const q = encodeURIComponent;
const uuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export function newKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return KEY_PREFIX + btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const looksLikeKey = (s: string) => /^pl_[A-Za-z0-9_-]{43}$/.test(s);

export async function hashKey(key: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A key name as the person typed it: trimmed, single-spaced, no control characters, at most 60 characters. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  return s.length >= 1 && s.length <= 60 ? s : null;
}

const pub = (r: Row): ApiKey => ({ id: r.id, name: r.name, prefix: r.prefix, created_at: r.created_at, last_used_at: r.last_used_at });

/** The account's keys that still work, newest first. */
export async function listKeys(userId: string): Promise<ApiKey[]> {
  if (!live()) return mem().filter((r) => r.user_id === userId && !r.revoked_at).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(pub);
  if (!uuid(userId)) return [];
  return rest<ApiKey[]>(`api_keys?user_id=eq.${q(userId)}&revoked_at=is.null&select=id,name,prefix,created_at,last_used_at&order=created_at.desc&limit=50`);
}

/** Makes a key. Returns the full key (shown once) with its listing, or "limit" when the account already has MAX_KEYS. */
export async function createKey(userId: string, name: string): Promise<{ key: string; info: ApiKey } | "limit"> {
  if ((await listKeys(userId)).length >= MAX_KEYS) return "limit";
  const key = newKey();
  const row: Row = { id: crypto.randomUUID(), user_id: userId, name, prefix: key.slice(0, SHOWN), hash: await hashKey(key), created_at: new Date().toISOString(), last_used_at: null, revoked_at: null };
  if (live()) await rest("api_keys", { method: "POST", body: JSON.stringify({ user_id: row.user_id, name: row.name, prefix: row.prefix, hash: row.hash }), prefer: "return=representation" }).then((r) => Object.assign(row, (r as Row[])[0] ?? {}));
  else mem().push(row);
  return { key, info: pub(row) };
}

/** Revokes one of the account's keys. True when a key was revoked. */
export async function revokeKey(userId: string, id: string): Promise<boolean> {
  const at = new Date().toISOString();
  if (!live()) {
    const r = mem().find((x) => x.id === id && x.user_id === userId && !x.revoked_at);
    if (r) r.revoked_at = at;
    return !!r;
  }
  if (!uuid(userId) || !uuid(id)) return false;
  const rows = await rest<{ id: string }[]>(`api_keys?id=eq.${q(id)}&user_id=eq.${q(userId)}&revoked_at=is.null`, { method: "PATCH", body: JSON.stringify({ revoked_at: at }), prefer: "return=representation" });
  return rows.length > 0;
}

/** The account a key belongs to, or null for an unknown or revoked key. Also records when the key was last used. */
export async function userFromKey(key: string): Promise<AuthUser | null> {
  if (!looksLikeKey(key)) return null;
  const hash = await hashKey(key);
  let row: Row | undefined;
  if (!live()) row = mem().find((r) => r.hash === hash && !r.revoked_at);
  else row = (await rest<Row[]>(`api_keys?hash=eq.${hash}&revoked_at=is.null&select=*&limit=1`).catch(() => []))[0];
  if (!row) return null;

  const now = Date.now();
  if (!row.last_used_at || now - Date.parse(row.last_used_at) > TOUCH_MS) {
    const at = new Date(now).toISOString();
    if (!live()) row.last_used_at = at;
    else await rest(`api_keys?id=eq.${q(row.id)}`, { method: "PATCH", body: JSON.stringify({ last_used_at: at }), prefer: "return=minimal" }).catch(() => {});
  }
  if (!live()) return { id: row.user_id, email: null, verified: true, name: null };
  // The account itself, for the email-confirmed flag that site ownership needs. A deleted account's keys are gone
  // with it (on delete cascade), so a missing account here means Supabase did not answer: refuse rather than guess.
  return adminUser(row.user_id);
}
