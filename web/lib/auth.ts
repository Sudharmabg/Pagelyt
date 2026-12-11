import { memHit } from "./memlimit";
import { live, rateLimit, rest } from "./scan/store";
import { payload, sessionFresh } from "./session-age";

/* Server-side helpers for Supabase auth. The browser signs in with the anon key; API routes receive
   the user's access token as `Authorization: Bearer <jwt>` and verify it with Supabase. */

export type AuthUser = { id: string; email: string | null; verified: boolean; name: string | null };

/* Checked sessions, remembered for up to a minute per isolate, so a dashboard's burst of requests (and a script
   repeating one fake token) costs one Supabase Auth call instead of one each. Supabase Auth has its own per-project
   rate limit: spending it on junk would lock real people out. Keyed by a hash, so tokens are not kept in memory. */
const CACHE_MS = 60_000;
const CACHE_MAX = 5_000;
const ga = globalThis as unknown as { __pagelytAuth?: Map<string, { user: AuthUser | null; until: number }> };
const authCache = () => (ga.__pagelytAuth ??= new Map());
/** Supabase Auth lookups (cache misses) allowed per caller IP a minute, per isolate. */
const LOOKUPS_PER_MIN = 60;

async function tokenHash(token: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function remember(key: string, user: AuthUser | null, until: number) {
  const c = authCache();
  if (c.size >= CACHE_MAX) {
    const now = Date.now();
    for (const [k, v] of c) if (v.until <= now) c.delete(k);
    if (c.size >= CACHE_MAX) c.clear();
  }
  c.set(key, { user, until });
}

export async function userFromRequest(req: Request): Promise<AuthUser | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  // The anon key is a build-time variable; fall back to the service key so a missing one cannot lock everyone out.
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !base || !anon) return null;
  // Sessions end 7 days after sign-in, however often they were refreshed (lib/session-age.ts).
  if (!sessionFresh(token)) return null;
  // Not a user's access token at all (no subject, or already expired): refuse without asking Supabase.
  const claims = payload(token);
  const exp = Number(claims?.exp) * 1000;
  if (!claims || typeof claims.sub !== "string" || !claims.sub || !Number.isFinite(exp) || exp <= Date.now()) return null;

  const key = await tokenHash(token);
  const hit = authCache().get(key);
  if (hit && hit.until > Date.now()) return hit.user;
  if (!memHit(`authcheck:${clientIp(req)}`, LOOKUPS_PER_MIN, 60)) return null;
  try {
    const r = await fetch(`${base}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
    if (!r.ok) {
      // Remember a token Supabase refused, so repeating it costs nothing. Outages (5xx) are not remembered.
      if (r.status === 401 || r.status === 403) remember(key, null, Date.now() + CACHE_MS);
      return null;
    }
    const u = (await r.json()) as { id?: string; email?: string; email_confirmed_at?: string | null; user_metadata?: { name?: unknown } };
    const name = typeof u.user_metadata?.name === "string" ? u.user_metadata.name : null;
    const user = u.id ? { id: u.id, email: u.email ?? null, verified: !!u.email_confirmed_at, name } : null;
    // Never past the token's own expiry. A changed name or new verification shows up within the minute.
    if (user) remember(key, user, Math.min(Date.now() + CACHE_MS, exp));
    return user;
  } catch {
    return null;
  }
}

/** Cloudflare Turnstile. Only enforced when TURNSTILE_SECRET_KEY is set. */
export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) {
    console.warn("[turnstile] rejected: the request carried no token (the check did not finish in the browser)");
    return false;
  }
  try {
    // remoteip is optional; an IPv6 /64 bucket from clientIp is not an address, so it is left out.
    const body = new URLSearchParams({ secret, response: token, ...(ip.includes("/") || ip === "unknown" ? {} : { remoteip: ip }) });
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const d = (await r.json()) as { success?: boolean; "error-codes"?: string[]; hostname?: string; action?: string };
    // Logs Cloudflare's reason (e.g. invalid-input-secret, timeout-or-duplicate) and the page hostname; never the token or secret.
    if (!d.success) console.warn(`[turnstile] rejected by Cloudflare: ${(d["error-codes"] ?? []).join(", ") || "no reason given"}; hostname=${d.hostname ?? "?"}`);
    return !!d.success;
  } catch (e) {
    console.warn(`[turnstile] siteverify request failed: ${e instanceof Error ? e.message : String(e)}`);
    return false;
  }
}

/** The caller's IP, used for rate limits. On Cloudflare the `cf-connecting-ip` header is set by Cloudflare itself.
    Anywhere else `x-forwarded-for` is just whatever the caller typed, so it is only trusted in local development;
    in production a request without the Cloudflare header shares one strict "unknown" bucket.
    IPv6 callers are grouped by their /64 block: one connection usually owns a whole /64 and could otherwise get a
    fresh address, and fresh limits, for every request. */
export function clientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return ipBucket(cf);
  if (process.env.NODE_ENV !== "production") return ipBucket(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local");
  return "unknown";
}

/** IPv4 as is; IPv6 as its /64 prefix ("2001:db8:1:2::/64"); an IPv4-mapped IPv6 address as the IPv4 address. */
export function ipBucket(ip: string): string {
  const a = ip.trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!a.includes(":")) return a;
  const v4 = a.startsWith("::ffff:") ? a.slice(7) : "";
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v4)) return v4;
  const [head, tail] = a.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const groups = a.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return `${groups.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "") || "0").join(":")}::/64`;
}

/** Admins are the email addresses in the Supabase `admins` table (migration 0007; service role only).
    Only a verified address counts, so an unconfirmed sign-up with an admin's email cannot get in. */
export async function isAdmin(user: AuthUser): Promise<boolean> {
  if (!user.verified || !user.email || !live()) return false;
  const rows = await rest<{ email: string }[]>(`admins?email=eq.${encodeURIComponent(user.email.toLowerCase())}&select=email&limit=1`).catch(() => []);
  return rows.length > 0;
}

/** The signed-in admin, or the error response to send back (401 signed out, 403 not an admin). */
export async function adminFromRequest(req: Request): Promise<{ user: AuthUser } | { error: Response }> {
  const user = await userFromRequest(req);
  if (!user) return { error: Response.json({ error: "Please sign in first." }, { status: 401 }) };
  if (!(await isAdmin(user))) return { error: Response.json({ error: "Admins only." }, { status: 403 }) };
  // A ceiling, not a working limit: the admin panel loads a few lists at once. Stops a stolen session or a runaway
  // script hammering the admin endpoints (memory only, so it adds no database call).
  if (!(await rateLimit(`admin:${user.id}`, 300, 60, { memoryOnly: true })))
    return { error: Response.json({ error: "Too many requests. Wait a moment." }, { status: 429, headers: { "retry-after": "60" } }) };
  return { user };
}
