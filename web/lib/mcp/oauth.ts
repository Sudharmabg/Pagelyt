import type { AuthUser } from "../auth";
import { adminUser } from "../gotrue";
import { live, rest } from "../scan/store";
import { hashKey } from "./keys";

/* OAuth 2.1 authorization server for the MCP server (migration 0022), so connectors such as Claude.ai and ChatGPT can
   link a Pagelyt account with one click. Server only.

   - Clients register themselves (RFC 7591) and are public clients: PKCE S256 is required and there is no secret.
   - The person approves on /oauth/authorize, which makes a one-time code (10 minutes) under a grant: one person's
     approval of one client. Approving the same client again reuses its grant.
   - The code buys an access token (1 hour) and a refresh token. Refresh tokens rotate: each works once and the new one
     lasts 30 days, so a connector stays connected while it is used (decided 2026-12-01; browser sign-ins keep the hard
     7 days). Reusing a spent refresh token revokes the whole grant, as it means the token leaked.
   - Disconnecting on the account page (or the revocation endpoint) revokes the grant and ends its tokens at once.
   - Only SHA-256 hashes of codes and tokens are stored. Tokens are bound to the MCP server URL (RFC 8707 `resource`).
   Without Supabase everything lives in memory. */

export const ACCESS_TTL = 3600;
export const REFRESH_TTL = 30 * 86_400;
export const CODE_TTL = 600;
const REUSE_GRACE_MS = 2 * 60_000; // a refresh retried this soon after it was spent is refused without revoking
const TOUCH_MS = 5 * 60_000;

export type Client = { id: string; name: string; redirect_uris: string[]; client_uri: string | null; created_at: string };
export type Grant = { id: string; user_id: string; client_id: string; redirect_uri: string; created_at: string; last_used_at: string | null; revoked_at: string | null };
type Kind = "code" | "access" | "refresh";
type TokenRow = { hash: string; kind: Kind; grant_id: string; user_id: string; client_id: string; redirect_uri: string | null; challenge: string | null; resource: string | null; expires_at: string; used_at: string | null; created_at: string };

export class OAuthError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/* ---------- URLs ---------- */

/** Our own origin as the caller reached it, so the metadata is right on pagelyt.dev, previews and localhost alike. */
export const originOf = (req: Request) => new URL(req.url).origin;
export const mcpResource = (origin: string) => `${origin}/api/mcp`;
export const resourceMetadataUrl = (origin: string) => `${origin}/.well-known/oauth-protected-resource/api/mcp`;

export function authServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    revocation_endpoint: `${origin}/oauth/revoke`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["mcp"],
    authorization_response_iss_parameter_supported: true,
    service_documentation: `${origin}/account`,
  };
}

export function resourceMetadata(origin: string) {
  return { resource: mcpResource(origin), authorization_servers: [origin], scopes_supported: ["mcp"], bearer_methods_supported: ["header"], resource_name: "Pagelyt", resource_documentation: `${origin}/account` };
}

/* ---------- validation (pure) ---------- */

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];
const BAD_SCHEMES = ["javascript:", "data:", "file:", "vbscript:", "about:", "blob:", "filesystem:"];

/** A redirect URI a client may register: https anywhere, http only on this computer (loopback), or an app's own
    scheme such as cursor:// (RFC 8252). Never a fragment, never a script or data URL. */
export function validRedirect(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 500) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.hash || u.username || u.password) return null;
  if (BAD_SCHEMES.includes(u.protocol)) return null;
  if (u.protocol === "https:") return u.hostname ? raw : null;
  if (u.protocol === "http:") return LOOPBACK.includes(u.hostname) ? raw : null;
  return /^[a-z][a-z0-9+.-]*:$/.test(u.protocol) ? raw : null;
}

/** Does `given` match a registered redirect URI? Exact match, except that a loopback address may use any port (RFC 8252 7.3). */
export function redirectMatches(registered: string[], given: string): boolean {
  if (registered.includes(given)) return true;
  let g: URL;
  try {
    g = new URL(given);
  } catch {
    return false;
  }
  if (g.protocol !== "http:" || !LOOPBACK.includes(g.hostname)) return false;
  return registered.some((r) => {
    try {
      const u = new URL(r);
      return u.protocol === "http:" && u.hostname === g.hostname && u.pathname === g.pathname && u.search === g.search;
    } catch {
      return false;
    }
  });
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = (prefix: string, n = 32) => prefix + b64url(crypto.getRandomValues(new Uint8Array(n)));

export const validChallenge = (c: unknown): c is string => typeof c === "string" && /^[A-Za-z0-9_-]{43}$/.test(c);
export const validVerifier = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9._~-]{43,128}$/.test(v);

export async function s256(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

/** A client name for display: printable, single-spaced, at most 100 characters. */
export function cleanClientName(v: unknown): string {
  const s = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 100) : "";
  return s || "Unnamed app";
}

/** The `resource` a request names must be our MCP server when given (RFC 8707). */
export function checkResource(resource: unknown, origin: string): string {
  if (resource === undefined || resource === null || resource === "") return mcpResource(origin);
  if (typeof resource !== "string" || resource.replace(/\/$/, "") !== mcpResource(origin)) throw new OAuthError("invalid_target", "This server only issues tokens for its MCP server.");
  return mcpResource(origin);
}

/* ---------- the authorization request ---------- */

export type AuthorizeRequest = { client: Client; redirect_uri: string; challenge: string; state: string | null; resource: string };

/** Problems found before the client and redirect URI are trusted are shown on our page (never redirected, RFC 6749
    4.1.2.1); later ones go back to the client as `error=` on its redirect URI. */
export class AuthorizeError extends Error {
  readonly code: string;
  readonly redirect: string | null;
  constructor(code: string, message: string, redirect: string | null = null) {
    super(message);
    this.code = code;
    this.redirect = redirect;
  }
}

/** The client's redirect URI with the response added (`iss` per RFC 9207). */
export function redirectWith(uri: string, params: Record<string, string | null | undefined>, origin: string): string {
  const u = new URL(uri);
  for (const [k, v] of Object.entries({ ...params, iss: origin })) if (v != null) u.searchParams.set(k, v);
  return u.toString();
}

export async function checkAuthorize(p: Record<string, unknown>, origin: string): Promise<AuthorizeRequest> {
  const s = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : undefined);
  const client = await getClient(s("client_id"));
  if (!client) throw new AuthorizeError("invalid_client", "This app isn't registered with Pagelyt, or its registration has expired. Go back to the app and try connecting again.");
  const redirect = s("redirect_uri") ?? (client.redirect_uris.length === 1 ? client.redirect_uris[0] : undefined);
  if (!redirect || !redirectMatches(client.redirect_uris, redirect)) throw new AuthorizeError("invalid_request", "This app sent an address to return to that it didn't register. For your safety, Pagelyt stopped here.");
  const state = s("state") ?? null;
  const back = (code: string, msg: string) => new AuthorizeError(code, msg, redirectWith(redirect, { error: code, error_description: msg, state }, origin));
  if (s("response_type") !== "code") throw back("unsupported_response_type", "Only response_type=code is supported.");
  if (!validChallenge(s("code_challenge")) || s("code_challenge_method") !== "S256") throw back("invalid_request", "PKCE with code_challenge_method=S256 is required.");
  if (state && state.length > 1000) throw back("invalid_request", "state is too long.");
  let resource: string;
  try {
    resource = checkResource(p.resource, origin);
  } catch (e) {
    throw back("invalid_target", e instanceof Error ? e.message : "Unknown resource.");
  }
  return { client, redirect_uri: redirect, challenge: s("code_challenge")!, state, resource };
}

/* ---------- storage ---------- */

type Mem = { clients: Client[]; grants: Grant[]; tokens: TokenRow[] };
const mem = (): Mem => ((globalThis as unknown as { __pagelytOAuth?: Mem }).__pagelytOAuth ??= { clients: [], grants: [], tokens: [] });
const q = encodeURIComponent;
const uuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const iso = (ms: number) => new Date(ms).toISOString();

export async function registerClient(input: { name: string; redirect_uris: string[]; client_uri: string | null }): Promise<Client> {
  const c: Client = { id: random("mcpc_", 16), ...input, created_at: iso(Date.now()) };
  if (live()) await rest("oauth_clients", { method: "POST", body: JSON.stringify(c), prefer: "return=minimal" });
  else mem().clients.push(c);
  return c;
}

export async function getClient(id: unknown): Promise<Client | null> {
  if (typeof id !== "string" || !/^mcpc_[A-Za-z0-9_-]{16,40}$/.test(id)) return null;
  if (!live()) return mem().clients.find((c) => c.id === id) ?? null;
  return (await rest<Client[]>(`oauth_clients?id=eq.${q(id)}&select=*&limit=1`))[0] ?? null;
}

async function insertToken(raw: string, t: Omit<TokenRow, "hash" | "created_at" | "used_at">) {
  const row: TokenRow = { ...t, hash: await hashKey(raw), used_at: null, created_at: iso(Date.now()) };
  if (live()) await rest("oauth_tokens", { method: "POST", body: JSON.stringify(row), prefer: "return=minimal" });
  else mem().tokens.push(row);
}

async function findToken(raw: string, kind: Kind): Promise<TokenRow | null> {
  const hash = await hashKey(raw);
  if (!live()) return mem().tokens.find((t) => t.hash === hash && t.kind === kind) ?? null;
  return (await rest<TokenRow[]>(`oauth_tokens?hash=eq.${hash}&kind=eq.${kind}&select=*&limit=1`))[0] ?? null;
}

/** Marks a code or refresh token used. False when it was already used (another request got there first). */
async function spend(t: TokenRow): Promise<boolean> {
  const at = iso(Date.now());
  if (!live()) {
    const m = mem().tokens.find((x) => x.hash === t.hash);
    if (!m || m.used_at) return false;
    m.used_at = at;
    return true;
  }
  const rows = await rest<{ hash: string }[]>(`oauth_tokens?hash=eq.${t.hash}&used_at=is.null`, { method: "PATCH", body: JSON.stringify({ used_at: at }), prefer: "return=representation" });
  return (rows?.length ?? 0) > 0;
}

/** Records the person's approval and returns a one-time code for the client. */
export async function approve(userId: string, client: Client, redirectUri: string, challenge: string, resource: string): Promise<string> {
  let grant: Grant | undefined;
  if (live()) {
    grant = (await rest<Grant[]>(`oauth_grants?user_id=eq.${q(userId)}&client_id=eq.${q(client.id)}&revoked_at=is.null&select=*&limit=1`))[0];
    if (grant) await rest(`oauth_grants?id=eq.${q(grant.id)}`, { method: "PATCH", body: JSON.stringify({ redirect_uri: redirectUri }), prefer: "return=minimal" });
    else grant = (await rest<Grant[]>("oauth_grants", { method: "POST", body: JSON.stringify({ user_id: userId, client_id: client.id, redirect_uri: redirectUri }), prefer: "return=representation" }))[0];
  } else {
    grant = mem().grants.find((g) => g.user_id === userId && g.client_id === client.id && !g.revoked_at);
    if (!grant) mem().grants.push((grant = { id: crypto.randomUUID(), user_id: userId, client_id: client.id, redirect_uri: redirectUri, created_at: iso(Date.now()), last_used_at: null, revoked_at: null }));
  }
  const code = random("mcpcode_");
  await insertToken(code, { kind: "code", grant_id: grant.id, user_id: userId, client_id: client.id, redirect_uri: redirectUri, challenge, resource, expires_at: iso(Date.now() + CODE_TTL * 1000) });
  return code;
}

export type TokenSet = { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string };

async function issue(grantId: string, userId: string, clientId: string, resource: string): Promise<TokenSet> {
  const access = random("plat_");
  const refresh = random("plrt_");
  const now = Date.now();
  await insertToken(access, { kind: "access", grant_id: grantId, user_id: userId, client_id: clientId, redirect_uri: null, challenge: null, resource, expires_at: iso(now + ACCESS_TTL * 1000) });
  await insertToken(refresh, { kind: "refresh", grant_id: grantId, user_id: userId, client_id: clientId, redirect_uri: null, challenge: null, resource, expires_at: iso(now + REFRESH_TTL * 1000) });
  if (Math.random() < 0.05) void sweep(); // now and then, clear out long-dead rows
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: refresh, scope: "mcp" };
}

/** Rows that expired more than a day ago serve no purpose (spent refresh tokens are kept that long for reuse detection). */
async function sweep() {
  const cut = iso(Date.now() - 86_400_000);
  if (!live()) {
    mem().tokens = mem().tokens.filter((t) => t.expires_at >= cut);
    return;
  }
  await rest(`oauth_tokens?expires_at=lt.${q(cut)}`, { method: "DELETE", prefer: "return=minimal" }).catch(() => {});
}

const expired = (t: TokenRow) => Date.parse(t.expires_at) <= Date.now();

/** authorization_code grant: the code, checked against the client, redirect URI, PKCE verifier and resource. */
export async function exchangeCode(p: { code: unknown; client_id: unknown; redirect_uri: unknown; code_verifier: unknown; resource: unknown }, origin: string): Promise<TokenSet> {
  if (typeof p.code !== "string" || !p.code.startsWith("mcpcode_")) throw new OAuthError("invalid_grant", "Unknown or expired code.");
  if (!validVerifier(p.code_verifier)) throw new OAuthError("invalid_request", "code_verifier is missing or malformed.");
  const t = await findToken(p.code, "code");
  if (!t || expired(t) || t.used_at) {
    // A code used twice means it was intercepted: end everything issued under that grant (OAuth 2.1 4.1.3).
    if (t?.used_at) await revokeGrantById(t.grant_id);
    throw new OAuthError("invalid_grant", "Unknown, used or expired code.");
  }
  if (p.client_id !== t.client_id) throw new OAuthError("invalid_grant", "This code was issued to another client.");
  if (p.redirect_uri !== t.redirect_uri) throw new OAuthError("invalid_grant", "redirect_uri does not match the authorization request.");
  if ((await s256(p.code_verifier)) !== t.challenge) throw new OAuthError("invalid_grant", "PKCE verification failed.");
  const resource = checkResource(p.resource, origin);
  if (t.resource && t.resource !== resource) throw new OAuthError("invalid_target", "resource does not match the authorization request.");
  if (!(await spend(t))) throw new OAuthError("invalid_grant", "This code has already been used.");
  return issue(t.grant_id, t.user_id, t.client_id, resource);
}

/** refresh_token grant: rotates the refresh token. */
export async function refreshTokens(p: { refresh_token: unknown; client_id: unknown; resource: unknown }, origin: string): Promise<TokenSet> {
  if (typeof p.refresh_token !== "string" || !p.refresh_token.startsWith("plrt_")) throw new OAuthError("invalid_grant", "Unknown refresh token.");
  const t = await findToken(p.refresh_token, "refresh");
  if (!t) throw new OAuthError("invalid_grant", "Unknown refresh token.");
  if (t.used_at) {
    if (Date.now() - Date.parse(t.used_at) > REUSE_GRACE_MS) await revokeGrantById(t.grant_id);
    throw new OAuthError("invalid_grant", "This refresh token has already been used.");
  }
  if (expired(t)) throw new OAuthError("invalid_grant", "This connection has expired. Please connect Pagelyt again.");
  if (p.client_id !== undefined && p.client_id !== t.client_id) throw new OAuthError("invalid_grant", "This refresh token was issued to another client.");
  const resource = checkResource(p.resource ?? t.resource, origin);
  if (!(await spend(t))) throw new OAuthError("invalid_grant", "This refresh token has already been used.");
  return issue(t.grant_id, t.user_id, t.client_id, resource);
}

/** The account behind an access token for this MCP server, or null. Also records when the grant was last used. */
export async function userFromAccessToken(token: string, origin: string): Promise<AuthUser | null> {
  if (!/^plat_[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const t = await findToken(token, "access");
  if (!t || expired(t) || (t.resource && t.resource !== mcpResource(origin))) return null;
  await touchGrant(t.grant_id);
  if (!live()) return { id: t.user_id, email: null, verified: true, name: null };
  return adminUser(t.user_id);
}

const touched = new Map<string, number>();
async function touchGrant(id: string) {
  const now = Date.now();
  if (now - (touched.get(id) ?? 0) < TOUCH_MS) return;
  touched.set(id, now);
  if (!live()) {
    const g = mem().grants.find((x) => x.id === id);
    if (g) g.last_used_at = iso(now);
    return;
  }
  await rest(`oauth_grants?id=eq.${q(id)}`, { method: "PATCH", body: JSON.stringify({ last_used_at: iso(now) }), prefer: "return=minimal" }).catch(() => {});
}

async function revokeGrantById(id: string) {
  const now = iso(Date.now());
  if (!live()) {
    const g = mem().grants.find((x) => x.id === id);
    if (g && !g.revoked_at) g.revoked_at = now;
    for (const t of mem().tokens) if (t.grant_id === id && t.expires_at > now) t.expires_at = now;
    return;
  }
  await rest(`oauth_grants?id=eq.${q(id)}&revoked_at=is.null`, { method: "PATCH", body: JSON.stringify({ revoked_at: now }), prefer: "return=minimal" });
  await rest(`oauth_tokens?grant_id=eq.${q(id)}&expires_at=gt.${q(now)}`, { method: "PATCH", body: JSON.stringify({ expires_at: now }), prefer: "return=minimal" });
}

/** RFC 7009: revoking an access or refresh token disconnects its grant. Unknown tokens are not an error. */
export async function revokeToken(token: unknown): Promise<void> {
  if (typeof token !== "string") return;
  const kind: Kind | null = token.startsWith("plat_") ? "access" : token.startsWith("plrt_") ? "refresh" : null;
  if (!kind) return;
  const t = await findToken(token, kind);
  if (t) await revokeGrantById(t.grant_id);
}

/* ---------- account page ---------- */

export type ConnectedApp = { id: string; name: string; redirect_host: string; created_at: string; last_used_at: string | null };

const hostOf = (u: string) => {
  try {
    const x = new URL(u);
    return x.host || x.protocol.replace(/:$/, "");
  } catch {
    return "";
  }
};

/** The apps this account has connected and not disconnected, newest first. */
export async function listGrants(userId: string): Promise<ConnectedApp[]> {
  let grants: Grant[];
  let clients: Client[];
  if (!live()) {
    grants = mem().grants.filter((g) => g.user_id === userId && !g.revoked_at);
    clients = mem().clients;
  } else {
    if (!uuid(userId)) return [];
    grants = await rest<Grant[]>(`oauth_grants?user_id=eq.${q(userId)}&revoked_at=is.null&select=*&order=created_at.desc&limit=50`);
    const ids = [...new Set(grants.map((g) => g.client_id))];
    clients = ids.length ? await rest<Client[]>(`oauth_clients?id=in.(${ids.map(q).join(",")})&select=*`) : [];
  }
  // A connection that has gone unused past the refresh lifetime can never be used again: don't list it.
  const alive = (g: Grant) => Date.now() - Date.parse(g.last_used_at ?? g.created_at) < REFRESH_TTL * 1000;
  return grants
    .filter(alive)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((g) => ({ id: g.id, name: clients.find((c) => c.id === g.client_id)?.name ?? "Unnamed app", redirect_host: hostOf(g.redirect_uri), created_at: g.created_at, last_used_at: g.last_used_at }));
}

/** Disconnects one of the account's apps. True when one was disconnected. */
export async function revokeGrant(userId: string, id: string): Promise<boolean> {
  if (!live()) {
    const g = mem().grants.find((x) => x.id === id && x.user_id === userId && !x.revoked_at);
    if (g) await revokeGrantById(g.id);
    return !!g;
  }
  if (!uuid(userId) || !uuid(id)) return false;
  const rows = await rest<Grant[]>(`oauth_grants?id=eq.${q(id)}&user_id=eq.${q(userId)}&revoked_at=is.null&select=id&limit=1`);
  if (!rows.length) return false;
  await revokeGrantById(id);
  return true;
}
