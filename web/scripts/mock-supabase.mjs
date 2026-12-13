/* A tiny fake Supabase (Auth + PostgREST) for trying Pagelyt's sign-up and sign-in flow on your own machine
   with no Supabase project, no keys and no email. Everything lives in memory and is lost when it stops.
   Run it with `npm run dev:mock` (starts this and the site together).

   MOCK_CONFIRM=off (default)  accounts are confirmed instantly, so sign-up goes straight to the dashboard.
   MOCK_CONFIRM=on             like real Supabase with "Confirm email" on: sign-up waits for the 6-digit email code.
                               Read the code with  http://localhost:54321/__code?email=you@example.com
                               (or confirm by hand with  /__confirm?email=you@example.com).
   MOCK_SESSION_AGE_DAYS=8     tokens claim the sign-in happened that many days ago (tries the 7-day limit).
   "Continue with Google / GitHub" opens a fake consent page here (/auth/v1/authorize): type any email (and a name,
   or leave it empty to try the "what should we call you?" step). The same email joins an existing account. */
import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.MOCK_PORT || 54321);
const SERVICE_KEY = process.env.MOCK_SERVICE_KEY || "service-test-secret";
const CONFIRM_EMAIL = process.env.MOCK_CONFIRM === "on";

const users = new Map(); // email -> { id, email, password, confirmed, meta, app, providers }
const oauthCodes = new Map(); // one-time code -> { email, challenge, provider }
const refreshes = new Map(); // refresh token -> { email, method }
const sessions = new Map(); // access token -> email
const tables = { site_owners: [], site_claims: [], scans: [], leads: [], sites: [], profiles: [], comparisons: [], scan_shots: [], brands: [], shared_reports: [], ai_prompts: [], ai_runs: [], uptime_checks: [], admins: [], requests: [], google_connections: [], google_links: [], google_cache: [], booking_settings: [], booking_blocks: [], bookings: [], chat_threads: [], chat_messages: [], api_keys: [], oauth_clients: [], oauth_grants: [], oauth_tokens: [], fix_events: [], outreach_runs: [], outreach_contacts: [], outreach_suppressions: [], serp_cache: [], serp_usage: [] };
// Fixes recorded in the mock are dated this many days back, so the fix-impact view has before/after numbers to show.
const FIX_AGE = Number(process.env.MOCK_FIX_AGE ?? 21);
// MOCK_ADMIN_EMAILS=a@x.test,b@x.test seeds the admins table, so those accounts can open /admin once signed up.
for (const email of (process.env.MOCK_ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)) tables.admins.push({ email, created_at: new Date().toISOString() });
// The account plan for every new profile. MOCK_PLAN=professional lets you try the paid-only agency features.
const MOCK_PLAN = process.env.MOCK_PLAN || "free";
const hits = new Map();
const log = { resends: [], signups: 0, logins: 0, redirects: [], emails: [] };
const codes = new Map(); // email -> the current 6-digit sign-up code
const newCode = (email) => { const c = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0"); codes.set(email, c); return c; };
const AGE_DAYS = Number(process.env.MOCK_SESSION_AGE_DAYS || 0);
// Primary keys, so "resolution=ignore-duplicates" skips a row that already exists.
const KEYS = { site_owners: ["domain"], site_claims: ["domain", "user_id"], outreach_contacts: ["run_id", "domain"], outreach_suppressions: ["value"] };
const canon = (e) => { const [l, d] = String(e).toLowerCase().split("@"); const base = l.split("+")[0]; return ["gmail.com", "googlemail.com"].includes(d) ? `${base.replaceAll(".", "")}@gmail.com` : `${base}@${d}`; };

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function tokensFor(u, method = "password") {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const signedIn = Math.floor(Date.now() / 1000) - AGE_DAYS * 86400;
  const access = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp, iat: exp - 3600, amr: [{ method, timestamp: signedIn }] })}.sig`;
  sessions.set(access, u.email);
  const refresh = crypto.randomUUID();
  refreshes.set(refresh, { email: u.email, method });
  return { access_token: access, refresh_token: refresh, token_type: "bearer", expires_in: 3600, expires_at: exp, user: userJson(u) };
}
const userJson = (u) => ({ id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at ?? null, email_confirmed_at: u.confirmed ? new Date().toISOString() : null, user_metadata: u.meta, app_metadata: u.app ?? {}, identities: (u.providers ?? ["email"]).map((provider) => ({ id: `${u.id}-${provider}`, provider })) });
const userById = (id) => [...users.values()].find((u) => u.id === id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* PostgREST column selection: "*", "col", "alias:col", "col->key" (JSON) and "col->>key" (JSON as text). */
function project(rows, select) {
  if (!select || select === "*") return rows;
  const cols = select.split(",").map((c) => {
    const [alias, expr] = c.includes(":") ? c.split(":") : [null, c];
    const [col, ...path] = expr.split(/->>?/);
    return { name: alias || path[path.length - 1] || col, col, path, text: expr.includes("->>") };
  });
  return rows.map((r) => Object.fromEntries(cols.map(({ name, col, path, text }) => {
    let v = r[col];
    for (const k of path) v = v == null ? null : v[k];
    return [name, text && v != null ? String(v) : (v ?? null)];
  })));
}

function matches(row, key, expr) {
  // or=(a.op.val,b.op.val): any one matches. Values may be double-quoted (timestamps with colons).
  if (key === "or") return [...expr.replace(/^\(|\)$/g, "").matchAll(/(\w+)\.((?:[^,"]|"(?:[^"\\]|\\.)*")+)/g)].some(([, k, e]) => matches(row, k, e.replace(/"/g, "")));
  if (expr.startsWith("not.")) return !matches(row, key, expr.slice(4));
  const v = row[key];
  const [op, ...rest] = expr.split(".");
  const arg = rest.join(".");
  if (op === "lt") return String(v) < arg;
  if (op === "gt") return String(v) > arg;
  if (op === "eq") return String(v) === arg;
  if (op === "neq") return String(v) !== arg;
  if (op === "gte") return String(v) >= arg;
  if (op === "lte") return String(v) <= arg;
  if (op === "in") {
    // Values may be double-quoted with backslash escapes (PostgREST), e.g. in.("a,b","c\"d").
    const list = [...arg.replace(/^\(|\)$/g, "").matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((x) => (x[1] != null ? x[1].replace(/\\(.)/g, "$1") : x[2]));
    return list.includes(String(v));
  }
  if (op === "like") { const [pre, ...rest] = arg.split("*"); const post = rest.join("*"); const t = String(v); return rest.length ? t.length >= pre.length + post.length && t.startsWith(pre) && t.endsWith(post) : t === arg; } // one "*" wildcard
  if (op === "is") return arg === "null" ? v == null : String(v) === arg;
  return true;
}

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, accept, prefer, x-client-info, x-supabase-api-version, accept-profile, content-profile, range", "access-control-allow-methods": "*" });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (req.method === "OPTIONS") return send(res, 204);
    let raw = "";
    for await (const c of req) raw += c;
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { body = Object.fromEntries(new URLSearchParams(raw)); } // Google's token endpoint is form-encoded

    const p = url.pathname;

    // ---- test helpers ----
    if (p === "/__confirm") { const u = users.get(url.searchParams.get("email")); if (u) u.confirmed = true; return send(res, 200, { ok: !!u }); }
    if (p === "/__code") { const c = codes.get(url.searchParams.get("email")); return send(res, c ? 200 : 404, { code: c ?? null }); }
    if (p === "/__tokens") { const u = users.get(url.searchParams.get("email")); return send(res, u ? 200 : 404, u ? tokensFor(u) : {}); }
    if (p === "/__state") return send(res, 200, { owners: tables.site_owners, claims: tables.site_claims, users: [...users.values()].map((u) => ({ ...u, password: "***" })), leads: tables.leads, scans: tables.scans.map((s) => ({ id: s.id, user_id: s.user_id, status: s.status, url: s.url })), log });
    // Stand-in for Resend (dev-mock points RESEND_API_URL here): nothing is sent, /__state shows each email.
    if (p === "/emails" && req.method === "POST") { log.emails.push(body); return send(res, 200, { id: crypto.randomUUID() }); }
    if (p === "/__seed-scan") { tables.scans.push(body); return send(res, 200, { ok: true }); }

    // ---- Google (dev-mock sets GOOGLE_MOCK_URL, so every Google call lands here) ----
    if (p.startsWith("/google/")) return mockGoogle(req, res, url, body);
    // ---- OpenAI stand-in for the Analytics AI insights (dev-mock sets OPENAI_MOCK_URL when no real key is set) ----
    if (p === "/v1/responses" && req.method === "POST") return mockOpenAI(res, body);

    // ---- GoTrue ----
    // Admin API (service key only): the admin panel lists accounts for owner emails and analytics.
    const adminOne = p.match(/^\/auth\/v1\/admin\/users\/([\w-]+)$/);
    if (adminOne) {
      if ((req.headers.authorization || "") !== `Bearer ${SERVICE_KEY}`) return send(res, 401, { msg: "service key required" });
      const u = userById(adminOne[1]);
      if (!u) return send(res, 404, { msg: "User not found" });
      if (req.method === "DELETE") { users.delete(u.email); log.deleted = (log.deleted || []).concat(u.email); return send(res, 200, {}); }
      if (body.user_metadata) u.meta = { ...u.meta, ...body.user_metadata };
      if (body.app_metadata) u.app = { ...(u.app ?? {}), ...body.app_metadata };
      return send(res, 200, userJson(u));
    }
    // ---- fake Google / GitHub consent (PKCE): authorize -> this page -> back to redirect_to?code= ----
    if (p === "/auth/v1/authorize") {
      const q = url.searchParams;
      const prov = q.get("provider") === "github" ? "GitHub" : "Google";
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>Mock ${prov} sign-in</title>
<body style="font:16px system-ui;max-width:360px;margin:3rem auto;padding:0 16px"><h1>Mock ${prov} sign-in</h1><p>Local test only. Any email works.</p>
<form action="/auth/v1/__oauth" method="get" style="display:grid;gap:.6rem">
<input type="hidden" name="provider" value="${esc(q.get("provider"))}"><input type="hidden" name="redirect_to" value="${esc(q.get("redirect_to"))}"><input type="hidden" name="challenge" value="${esc(q.get("code_challenge"))}">
<label>Email <input name="email" type="email" required style="width:100%"></label><label>Name (leave empty to test the name step) <input name="name" style="width:100%"></label>
<label><input type="checkbox" name="unverified"> No verified email</label>
<button>Continue</button> <a href="${esc(q.get("redirect_to"))}?error=access_denied&error_description=The+user+denied+access">Cancel</a></form></body>`);
    }
    if (p === "/auth/v1/__oauth") {
      const q = url.searchParams;
      const email = String(q.get("email") || "").toLowerCase();
      const provider = q.get("provider") || "google";
      let u = users.get(email);
      if (!u) { u = { id: crypto.randomUUID(), email, password: null, confirmed: false, meta: {}, app: {}, providers: [], created_at: new Date().toISOString() }; users.set(email, u); }
      if (!(u.providers ?? ["email"]).includes(provider)) u.providers = [...(u.providers ?? ["email"]), provider];
      if (!q.get("unverified")) u.confirmed = true;
      if (q.get("name")) u.meta = { ...u.meta, full_name: q.get("name"), ...(provider === "google" ? { name: q.get("name") } : {}) };
      const code = crypto.randomUUID();
      oauthCodes.set(code, { email, challenge: q.get("challenge"), provider });
      res.writeHead(302, { location: `${q.get("redirect_to")}?code=${code}` });
      return res.end();
    }
    if (p === "/auth/v1/admin/users") {
      if ((req.headers.authorization || "") !== `Bearer ${SERVICE_KEY}`) return send(res, 401, { msg: "service key required" });
      return send(res, 200, { users: [...users.values()].map(userJson) });
    }
    if (p === "/auth/v1/signup") {
      log.signups++;
      log.redirects.push(url.searchParams.get("redirect_to"));
      const { email, password, data } = body;
      if (users.has(email)) {
        // Real Supabase: with confirmation on it answers with a look-alike user; with it off it returns an error.
        return CONFIRM_EMAIL ? send(res, 200, { id: crypto.randomUUID(), email, identities: [], user_metadata: {} }) : send(res, 422, { error_code: "user_already_exists", msg: "User already registered" });
      }
      const u = { id: crypto.randomUUID(), email, password, confirmed: !CONFIRM_EMAIL, meta: data ?? {}, app: {}, providers: ["email"], created_at: new Date().toISOString() };
      users.set(email, u);
      if (CONFIRM_EMAIL) newCode(email);
      return CONFIRM_EMAIL ? send(res, 200, { ...userJson(u), email_confirmed_at: null }) : send(res, 200, tokensFor(u)); // a session straight away
    }
    if (p === "/auth/v1/token" && url.searchParams.get("grant_type") === "refresh_token") {
      const r = refreshes.get(body.refresh_token);
      const u = r && users.get(r.email);
      if (!u) return send(res, 400, { error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
      return send(res, 200, tokensFor(u, r.method));
    }
    if (p === "/auth/v1/token" && url.searchParams.get("grant_type") === "pkce") {
      const c = oauthCodes.get(body.auth_code);
      oauthCodes.delete(body.auth_code);
      const challenge = body.code_verifier ? crypto.createHash("sha256").update(body.code_verifier).digest("base64url") : "";
      const u = c && users.get(c.email);
      if (!c || !u || c.challenge !== challenge) return send(res, 400, { error_code: "flow_state_not_found", msg: "invalid flow state" });
      u.last_sign_in_at = new Date().toISOString();
      return send(res, 200, tokensFor(u, "oauth"));
    }
    if (p === "/auth/v1/token") {
      log.logins++;
      const u = users.get(body.email);
      if (!u || u.password !== body.password) return send(res, 400, { error_code: "invalid_credentials", msg: "Invalid login credentials" });
      if (!u.confirmed) return send(res, 400, { error_code: "email_not_confirmed", msg: "Email not confirmed" });
      u.last_sign_in_at = new Date().toISOString();
      return send(res, 200, tokensFor(u));
    }
    if (p === "/auth/v1/recover") { log.recovers = (log.recovers || []).concat(body.email); log.recoverRedirect = url.searchParams.get("redirect_to"); if (users.has(body.email)) log.recoverCode = newCode(body.email); return send(res, 200, {}); }
    if (p === "/auth/v1/logout") { log.logouts = (log.logouts || []).concat(url.searchParams.get("scope") || "local"); return send(res, 204, {}); }
    if (p === "/auth/v1/resend") { log.resends.push(body.email); const u = users.get(body.email); if (u && !u.confirmed) newCode(body.email); return send(res, 200, {}); }
    if (p === "/auth/v1/verify") {
      const u = users.get(body.email);
      if (!u || !codes.get(body.email) || codes.get(body.email) !== body.token) return send(res, 403, { error_code: "otp_expired", msg: "Token has expired or is invalid" });
      codes.delete(body.email);
      u.confirmed = true;
      return send(res, 200, tokensFor(u));
    }
    if (p === "/auth/v1/user" && req.method === "PUT") {
      const email = sessions.get((req.headers.authorization || "").replace(/^Bearer /, ""));
      const u = email && users.get(email);
      if (!u) return send(res, 401, { msg: "bad jwt" });
      if (body.password) u.password = body.password;
      if (body.data) u.meta = { ...u.meta, ...body.data };
      return send(res, 200, userJson(u));
    }
    if (p === "/auth/v1/user") {
      const email = sessions.get((req.headers.authorization || "").replace(/^Bearer /, ""));
      const u = email && users.get(email);
      return u ? send(res, 200, userJson(u)) : send(res, 401, { msg: "bad jwt" });
    }

    // ---- PostgREST ----
    if (p === "/rest/v1/rpc/email_confirmed") return send(res, 200, [...users.values()].some((u) => u.id === body.p_user && u.confirmed));
    if (p === "/rest/v1/rpc/inbox_has_account") return send(res, 200, [...users.values()].some((u) => canon(u.email) === canon(body.p_email)));
    if (p === "/rest/v1/rpc/inbox_has_other_account") return send(res, 200, [...users.values()].some((u) => u.id !== body.p_user && canon(u.email) === canon(body.p_email)));
    if (p === "/rest/v1/rpc/account_exists") return send(res, 200, users.has(String(body.p_email).toLowerCase()));
    // Search allowance counter (serp_usage), as migration 0028: null once the month's limit is reached.
    if (p === "/rest/v1/rpc/serp_use") {
      let row = tables.serp_usage.find((r) => r.provider === body.p_provider && r.month === body.p_month);
      if (!row) tables.serp_usage.push((row = { provider: body.p_provider, month: body.p_month, used: 0, alerted: false }));
      if (row.used >= body.p_limit) return send(res, 200, null);
      row.used++;
      return send(res, 200, row.used);
    }
    if (p === "/rest/v1/rpc/rate_limit_hit") {
      const now = Date.now();
      const recent = (hits.get(body.p_key) ?? []).filter((t) => now - t < body.p_window_seconds * 1000);
      if (recent.length >= body.p_limit) return send(res, 200, false);
      hits.set(body.p_key, [...recent, now]);
      return send(res, 200, true);
    }
    const m = p.match(/^\/rest\/v1\/(\w+)$/);
    if (m && tables[m[1]]) {
      const rows = tables[m[1]];
      const filters = [...url.searchParams].filter(([k]) => !["select", "order", "limit", "on_conflict"].includes(k));
      const pick = () => rows.filter((r) => filters.every(([k, e]) => matches(r, k, e)));
      if (req.method === "POST") {
        // Upsert (on_conflict + resolution=merge-duplicates) updates the matching row; otherwise insert.
        const conflict = url.searchParams.get("on_conflict")?.split(",");
        const merge = conflict && /merge-duplicates/.test(String(req.headers.prefer || ""));
        const ignore = /ignore-duplicates/.test(String(req.headers.prefer || "")) && KEYS[m[1]];
        const saved = [];
        for (const r0 of Array.isArray(body) ? body : [body]) {
          const r = m[1] === "fix_events" && r0.fixed_at ? { ...r0, fixed_at: new Date(Date.parse(r0.fixed_at) - FIX_AGE * 86400000).toISOString() } : r0;
          const hit = merge && rows.find((x) => conflict.every((c) => String(x[c]) === String(r[c])));
          if (ignore && rows.some((x) => ignore.every((c) => String(x[c]) === String(r[c])))) continue;
          if (hit) saved.push(Object.assign(hit, r));
          else {
            const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...(m[1] === "profiles" ? { plan: MOCK_PLAN, account_type: null } : {}), ...(m[1] === "requests" ? { status: "new" } : {}), ...(m[1] === "bookings" ? { status: "confirmed", meet_url: null } : {}), ...(m[1] === "ai_runs" ? { at: new Date().toISOString() } : {}), ...(m[1] === "sites" ? { cadence: "none", uptime: false, next_run_at: null, brand_terms: [], competitors: [], ai_track: false } : {}), ...r };
            rows.push(row);
            saved.push(row);
          }
        }
        return /return=representation/.test(String(req.headers.prefer || "")) ? send(res, 201, saved) : send(res, 201);
      }
      if (req.method === "DELETE") { for (const r of pick()) rows.splice(rows.indexOf(r), 1); return send(res, 204); }
      if (req.method === "PATCH") { const hit = pick(); for (const r of hit) Object.assign(r, body); return /return=representation/.test(String(req.headers.prefer || "")) ? send(res, 200, hit) : send(res, 204); }
      if (req.method === "GET") {
        let out = pick();
        const bearer = (req.headers.authorization || "").replace(/^Bearer /, "");
        if (m[1] === "scans" && bearer !== SERVICE_KEY) {
          const email = sessions.get(bearer); const u = email && users.get(email);
          out = out.filter((r) => u && r.user_id === u.id);
        }
        if (String(req.headers.accept || "").includes("pgrst.object")) {
          if (out.length !== 1) return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
          return send(res, 200, out[0]);
        }
        const order = url.searchParams.get("order");
        if (order) { const [c, d] = order.split("."); out = [...out].sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (d === "desc" ? -1 : 1)); }
        const lim = Number(url.searchParams.get("limit") || 0);
        // A profile exists for every signed-in user in this mock, created on first read.
        if (m[1] === "profiles" && !out.length) {
          const uid = url.searchParams.get("user_id")?.replace(/^eq\./, "");
          if (uid) { const row = { user_id: uid, plan: MOCK_PLAN, account_type: null, created_at: new Date().toISOString() }; rows.push(row); out = [row]; }
        }
        return send(res, 200, project(lim ? out.slice(0, lim) : out, url.searchParams.get("select")));
      }
    }
    send(res, 404, { msg: `mock: no route ${req.method} ${p}` });
  })
  .listen(PORT, () => console.log(`[mock supabase] listening on ${PORT} (email confirmation ${CONFIRM_EMAIL ? "ON" : "off"}); data is kept in memory only`));

/* ---------- fake Google: consent, tokens, Search Console, Analytics, Google Ads ----------
   MOCK_GOOGLE=deny makes the consent screen decline; MOCK_GOOGLE=noscope grants sign-in but not Search Console,
   Analytics or Ads; MOCK_GOOGLE=empty gives an account with no properties or ad accounts; MOCK_GOOGLE=adstoken answers
   Ads queries like a Cloud project Google hasn't approved for real accounts. The numbers are made up but stable. */
const MOCK_GOOGLE = process.env.MOCK_GOOGLE || "";
const gCodes = new Map(); // code -> scope
const gGranted = []; // scopes the (single) mock Google account has granted so far
function hashN(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 2 ** 32; }
/** Fix impact in the mock: after a recorded fix, its pages' numbers move (most rise by about a third, some drop). */
function fixBoost(u, date) {
  let path = "/";
  try { path = new URL(u, "https://x").pathname.replace(/\/+$/, "") || "/"; } catch { /* keep "/" */ }
  let f = 1;
  for (const e of tables.fix_events) {
    if (date <= String(e.fixed_at).slice(0, 10)) continue;
    const on = (e.pages ?? []).some((p) => { try { return (new URL(p).pathname.replace(/\/+$/, "") || "/") === path; } catch { return false; } });
    if (on) f *= hashN(e.finding_key) < 0.25 ? 0.85 : 1.35;
  }
  return f;
}
function mockGoogle(req, res, url, body) {
  const rest = url.pathname.slice("/google/".length);
  const host = rest.split("/")[0];
  const path = rest.slice(host.length);
  if (host === "accounts.google.com" && path === "/o/oauth2/v2/auth") {
    const back = new URL(url.searchParams.get("redirect_uri"));
    back.searchParams.set("state", url.searchParams.get("state") || "");
    if (MOCK_GOOGLE === "deny") back.searchParams.set("error", "access_denied");
    else {
      const code = `mock-${crypto.randomUUID()}`;
      const asked = (url.searchParams.get("scope") || "").split(" ").filter((x) => MOCK_GOOGLE !== "noscope" || !(x.includes("webmasters") || x.includes("analytics") || x.includes("adwords") || x.includes("tagmanager")));
      // Like Google with include_granted_scopes=true: the new token also carries every scope granted before.
      if (url.searchParams.get("include_granted_scopes") === "true") asked.push(...gGranted);
      for (const x of asked) if (!gGranted.includes(x)) gGranted.push(x);
      gCodes.set(code, [...new Set(asked)].join(" "));
      back.searchParams.set("code", code);
    }
    res.writeHead(302, { location: back.toString() });
    return res.end();
  }
  if (host === "oauth2.googleapis.com" && path === "/token") {
    if (body.grant_type === "authorization_code") {
      const scope = gCodes.get(body.code);
      if (!scope || !body.code_verifier) return send(res, 400, { error: "invalid_grant" });
      gCodes.delete(body.code);
      return send(res, 200, { access_token: `gat-${crypto.randomUUID()}`, refresh_token: `grt-${crypto.randomUUID()}`, scope: scope.replace(/\bemail\b/, "https://www.googleapis.com/auth/userinfo.email"), expires_in: 3599, id_token: `x.${b64({ email: "owner@gmail.example" })}.y` });
    }
    if (body.grant_type === "refresh_token") return String(body.refresh_token).startsWith("grt-") ? send(res, 200, { access_token: `gat-${crypto.randomUUID()}`, expires_in: 3599 }) : send(res, 400, { error: "invalid_grant" });
    return send(res, 400, { error: "unsupported_grant_type" });
  }
  if (host === "oauth2.googleapis.com" && path === "/revoke") return send(res, 200, {});
  // Chrome UX Report History API: 25 weekly 28-day windows. The whole site on phones fails on LCP and is getting
  // slower; desktops pass. About a quarter of single pages answer 404 (too little Chrome traffic); some pages also fail
  // on CLS. Any address containing "nodata" answers 404 for the whole site too.
  if (host === "chromeuxreport.googleapis.com") {
    // Public data read with an API key: no Google sign-in.
    const target = String(body.url || body.origin || "");
    if (!target || target.includes("nodata") || (body.url && hashN(body.url + "crux") < 0.25)) return send(res, 404, { error: { code: 404, message: "chrome ux report data not found", status: "NOT_FOUND" } });
    const phone = body.formFactor !== "DESKTOP";
    const n = Math.min(Number(body.collectionPeriodCount) || 25, 40);
    const end = new Date(Date.UTC(2026, 10, 29));
    const day = (i) => { const d = new Date(end.getTime() - (n - 1 - i) * 7 * 86400000); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }; };
    const periods = Array.from({ length: n }, (_, i) => ({ firstDate: day(i), lastDate: day(i) }));
    const h = hashN(target + (phone ? "p" : "d"));
    // [now value, how much lower it was n weeks ago (share), limits]
    const base = {
      largest_contentful_paint: [phone ? (body.url ? 1700 + h * 2600 : 2600 + h * 1400) : 1500 + h * 600, 0.18, [2500, 4000]],
      interaction_to_next_paint: [phone ? (body.url ? 110 + h * 160 : 140 + h * 120) : 70 + h * 40, -0.1, [200, 500]],
      cumulative_layout_shift: [body.url && hashN(body.url + "cls") < 0.3 ? 0.18 + h * 0.1 : 0.04 + h * 0.04, 0, [0.1, 0.25]],
      first_contentful_paint: [phone ? 1700 + h * 900 : 900 + h * 400, 0.12, [1800, 3000]],
      experimental_time_to_first_byte: [phone ? 700 + h * 600 : 400 + h * 300, 0.05, [800, 1800]],
    };
    const metrics = {};
    for (const [name, [now, drift, [g, p]]] of Object.entries(base)) {
      const p75 = Array.from({ length: n }, (_, i) => { const v = now * (1 - drift * (1 - i / (n - 1))) * (1 + Math.sin(i * 1.7 + h * 9) * 0.03); return name === "cumulative_layout_shift" ? v.toFixed(2) : Math.round(v); });
      if (!phone && name === "interaction_to_next_paint") p75[0] = "NaN";
      const share = (v) => { const r = Number(v) / g; const good = Math.max(0.05, Math.min(0.97, 1.35 - r * 0.6)); const poor = Math.max(0.01, Math.min(0.6, (Number(v) / p - 0.55) * 0.5)); return [good, Math.max(0, 1 - good - poor), poor]; };
      const sh = p75.map(share);
      metrics[name] = {
        histogramTimeseries: [0, 1, 2].map((b) => ({ start: b === 0 ? 0 : b === 1 ? g : p, ...(b < 2 ? { end: b === 0 ? g : p } : {}), densities: sh.map((x) => Number(x[b].toFixed(4))) })),
        percentilesTimeseries: { p75s: p75 },
      };
    }
    return send(res, 200, { record: { key: { ...(body.url ? { url: body.url } : { origin: body.origin }), formFactor: body.formFactor }, metrics, collectionPeriods: periods } });
  }
  if (!/^Bearer gat-/.test(String(req.headers.authorization || ""))) return send(res, 401, { error: { code: 401 } });
  const props = () => MOCK_GOOGLE === "empty" ? [] : [...new Set(tables.sites.map((x) => x.host.replace(/^www\./, "")))].flatMap((h) => [{ siteUrl: `sc-domain:${h}`, permissionLevel: "siteOwner" }]).concat([{ siteUrl: "https://another-site.example/", permissionLevel: "siteFullUser" }]);
  if (host === "www.googleapis.com" && path === "/webmasters/v3/sites") return send(res, 200, { siteEntry: props() });
  const sa = path.match(/^\/webmasters\/v3\/sites\/(.+)\/searchAnalytics\/query$/);
  if (host === "www.googleapis.com" && sa) {
    const prop = decodeURIComponent(sa[1]);
    const h = prop.replace(/^sc-domain:/, "").replace(/^https?:\/\//, "").replace(/\/$/, "");
    const scan = [...tables.scans].reverse().find((x) => x.result && x.host.replace(/^www\./, "") === h.replace(/^www\./, ""));
    const urls = [...new Set([scan?.result?.url, ...(scan?.result?.crawl?.list ?? []).map((x) => x.url)].filter(Boolean))];
    if (!urls.length) urls.push(`https://${h}/`);
    const seed = body.startDate;
    const page = (u) => { const r = hashN(u + seed); const r0 = hashN(u); const imp = Math.round(200 + r0 * 6000 * (u === urls[0] ? 3 : 1) * (0.6 + r * 0.8)); const pos = 2 + r0 * 22; const ctr = Math.max(0.003, (pos < 10 ? 0.22 / pos : 0.006) * (0.4 + hashN(u + "c") * 1.2)); return { keys: [u], clicks: Math.round(imp * ctr), impressions: imp, ctr, position: pos }; };
    const dims = body.dimensions || [];
    let rows;
    if (!dims.length) { const all = urls.map(page); const c = all.reduce((a, x) => a + x.clicks, 0); const i = all.reduce((a, x) => a + x.impressions, 0); rows = [{ clicks: c, impressions: i, ctr: c / i, position: all.reduce((a, x) => a + x.position * x.impressions, 0) / i }]; }
    else if (dims[0] === "page") rows = urls.map(page);
    else if (dims[0] === "device" || dims[0] === "country") { const keys = dims[0] === "device" ? ["MOBILE", "DESKTOP", "TABLET"] : ["ind", "usa", "gbr", "can", "aus", "deu"]; const share = dims[0] === "device" ? [0.62, 0.33, 0.05] : [0.41, 0.22, 0.14, 0.09, 0.08, 0.06]; const all = urls.map(page); const c = all.reduce((a, x) => a + x.clicks, 0); const i = all.reduce((a, x) => a + x.impressions, 0); rows = keys.map((k, n) => ({ keys: [k], clicks: Math.round(c * share[n]), impressions: Math.round(i * share[n]), ctr: c / i, position: 8 + n })); }
    else if (dims[0] === "date" && dims[1] === "page") {
      // Fix impact: daily clicks per page, only the pages the filter's regular expression matches.
      const ex = body.dimensionFilterGroups?.[0]?.filters?.[0]?.expression;
      const re = ex ? new RegExp(ex) : null;
      rows = [];
      const d0 = new Date(body.startDate); const nd = Math.round((new Date(body.endDate) - d0) / 86400000) + 1;
      for (const u of urls.filter((x) => !re || re.test(x))) {
        const base = page(u);
        for (let k = 0; k < nd; k++) {
          const d = new Date(d0.getTime() + k * 86400000).toISOString().slice(0, 10);
          const w = (0.8 + hashN(u + d) * 0.4) * fixBoost(u, d);
          const imp = Math.round((base.impressions / 28) * w);
          if (!imp) continue;
          rows.push({ keys: [d, u], clicks: Math.round((base.clicks / 28) * w), impressions: imp, ctr: base.ctr, position: Math.max(1, base.position / Math.sqrt(fixBoost(u, d))) });
        }
      }
    }
    else if (dims[0] === "date") { rows = []; const d0 = new Date(body.startDate); const nd = Math.round((new Date(body.endDate) - d0) / 86400000) + 1; for (let k = 0; k < nd; k++) { const d = new Date(d0.getTime() + k * 86400000).toISOString().slice(0, 10); const imp = Math.round(800 + hashN(d) * 600); rows.push({ keys: [d], clicks: Math.round(imp * 0.04), impressions: imp, ctr: 0.04, position: 9 }); } }
    else if (dims[0] === "searchAppearance") rows = [["REVIEW_SNIPPET", 0.09], ["FAQ_RICH_RESULT", 0.05], ["VIDEO", 0.02]].map(([k, sh]) => { const imp = Math.round(4000 * sh * (0.5 + hashN(k + seed))); const c = Math.round(imp * 0.06); return { keys: [k], clicks: c, impressions: imp, ctr: c / imp, position: 4 }; });
    else {
      // Brand searches ("<name> pricing") and non-brand ones ("best seo checker"); non-brand ones land on several
      // pages, so competing pages show. The seed (window start) shifts the numbers, so searches gain and lose clicks.
      const brand = h.split(".")[0];
      const words = ["pricing", "reviews", "login", "contact"];
      const topics = ["best website audit tool", "seo checker free", "site speed test", "broken link checker", "website health check", "core web vitals test"];
      const qp = urls.flatMap((u, n) => [
        ...words.slice(0, 1 + Math.floor(hashN(u) * 3)).map((w) => [`${brand} ${w}`, u]),
        ...topics.filter((t, k) => (k + n) % 3 !== 0 || hashN(t + u) > 0.6).map((t) => [t, u]),
      ]).map(([q, u]) => { const r = hashN(q + u); const swing = 0.3 + hashN(q + seed) * 1.4; const imp = Math.round((20 + r * 900) * swing); const pos = 1.5 + hashN(u + q) * 24; const ctr = pos < 10 ? 0.15 / pos : 0.005; return { keys: [q, u], clicks: Math.round(imp * ctr), impressions: imp, ctr, position: pos }; });
      if (dims[0] === "query" && dims.length === 1) { const m = new Map(); for (const r of qp) { const had = m.get(r.keys[0]); m.set(r.keys[0], had ? { ...had, clicks: had.clicks + r.clicks, impressions: had.impressions + r.impressions, position: Math.min(had.position, r.position) } : { ...r, keys: [r.keys[0]] }); } rows = [...m.values()].map((r) => ({ ...r, ctr: r.impressions ? r.clicks / r.impressions : 0 })); }
      else rows = qp;
    }
    return send(res, 200, { rows, responseAggregationType: "byPage" });
  }
  if (host === "searchconsole.googleapis.com" && path === "/v1/urlInspection/index:inspect") {
    const u = body.inspectionUrl;
    const bad = hashN(u + "idx") < 0.25;
    return send(res, 200, { inspectionResult: { indexStatusResult: { verdict: bad ? "NEUTRAL" : "PASS", coverageState: bad ? "Crawled - currently not indexed" : "Submitted and indexed", lastCrawlTime: new Date(Date.now() - hashN(u) * 20 * 86400000).toISOString(), googleCanonical: u, userCanonical: u } } });
  }
  // Google Analytics: one account with a GA4 property per saved site (its web stream is the site), plus one other.
  const gaHosts = () => (MOCK_GOOGLE === "empty" ? [] : [...new Set(tables.sites.map((x) => x.host.replace(/^www\./, "")))]);
  const gaId = (h) => String(100000000 + Math.floor(hashN(h) * 800000000));
  if (host === "analyticsadmin.googleapis.com" && path === "/v1beta/accountSummaries") {
    const hs = gaHosts();
    return send(res, 200, { accountSummaries: hs.length ? [{ account: "accounts/1", displayName: "Mock account", propertySummaries: [...hs.map((h) => ({ property: `properties/${gaId(h)}`, displayName: `${h} – GA4` })), { property: "properties/999", displayName: "Another site – GA4" }] }] : [] });
  }
  const ds = path.match(/^\/v1beta\/properties\/(\d+)\/dataStreams$/);
  if (host === "analyticsadmin.googleapis.com" && ds) {
    const h = gaHosts().find((x) => gaId(x) === ds[1]);
    return send(res, 200, { dataStreams: [{ type: "WEB_DATA_STREAM", webStreamData: { defaultUri: `https://${h ?? "another-site.example"}` } }] });
  }
  // Key events set up in the property: generate_lead fires; sign_up stopped firing this window (silent key event).
  if (host === "analyticsadmin.googleapis.com" && /^\/v1beta\/properties\/\d+\/keyEvents$/.test(path)) return send(res, 200, { keyEvents: [{ eventName: "generate_lead" }, { eventName: "sign_up" }] });
  const br = path.match(/^\/v1beta\/properties\/(\d+):batchRunReports$/);
  if (host === "analyticsdata.googleapis.com" && br) {
    const h = gaHosts().find((x) => gaId(x) === br[1]) ?? "another-site.example";
    const scan = [...tables.scans].reverse().find((x) => x.result && x.host.replace(/^www\./, "") === h);
    const paths = [...new Set([scan?.result?.url, ...(scan?.result?.crawl?.list ?? []).map((x) => x.url)].filter(Boolean).map((u) => { try { return new URL(u).pathname; } catch { return "/"; } }))];
    if (!paths.length) paths.push("/");
    const CH = ["Organic Search", "Direct", "Referral", "Organic Social", "Email"];
    // Each page's visits now and before; the second-busiest page drops by about half, mostly from Organic Search.
    const visits = (pth, prev, ch) => { const base = Math.round((pth === "/" ? 2400 : 120) + hashN(pth) * 900); const share = ch == null ? 1 : [0.55, 0.22, 0.1, 0.08, 0.05][CH.indexOf(ch)]; const drop = !prev && pth === paths[1] ? (ch == null || ch === "Organic Search" ? 0.45 : 0.9) : 1; return Math.max(0, Math.round(base * share * (prev ? 0.9 + hashN(pth + "p") * 0.25 : drop))); };
    const engagedShare = (pth) => (hashN(pth + "e") < 0.25 ? 0.28 : 0.55 + hashN(pth + "e") * 0.25);
    const report = (q) => {
      const ranges = (q.dateRanges || []).map((r, i) => r.name || `date_range_${i}`);
      const dims = (q.dimensions || []).map((x) => x.name);
      const mets = (q.metrics || []).map((x) => x.name);
      const two = ranges.length > 1;
      const dh = [...dims, ...(two ? ["dateRange"] : [])].map((name) => ({ name }));
      const rows = [];
      for (const rn of ranges) {
        const prev = rn === "prev";
        const val = (m, pth, ch, scale = 1) => { const sess = pth == null ? paths.reduce((a, x) => a + visits(x, prev, ch), 0) : visits(pth, prev, ch); const eng = pth == null ? 0.58 : engagedShare(pth); const v = { sessions: sess, engagedSessions: Math.round(sess * eng), activeUsers: Math.round(sess * 0.78), newUsers: Math.round(sess * 0.52), screenPageViews: Math.round(sess * 1.9), averageSessionDuration: 95 + hashN(String(pth) + rn) * 60, keyEvents: Math.round(sess * 0.021) }[m] ?? 0; return String(Math.round(v * scale * 100) / 100); };
        const row = (dv, mv) => rows.push({ dimensionValues: [...dv, ...(two ? [rn] : [])].map((value) => ({ value })), metricValues: mv.map((value) => ({ value })) });
        if (!dims.length) row([], mets.map((m) => val(m, null, null)));
        else if (dims[0] === "date" && dims[1] === "landingPage") {
          // Fix impact: daily visits and key events per landing page, only the listed pages.
          const want = q.dimensionFilter?.filter?.inListFilter?.values;
          const d0 = new Date(q.dateRanges[0].startDate); const nd = Math.round((new Date(q.dateRanges[0].endDate) - d0) / 86400000) + 1;
          for (const pth of paths.filter((x) => !want || want.includes(x))) for (let k = 0; k < nd; k++) {
            const d = new Date(d0.getTime() + k * 86400000).toISOString().slice(0, 10);
            const sess = Math.round((visits(pth, false, null) / 28) * (0.8 + hashN(pth + d) * 0.4) * fixBoost(pth, d));
            if (sess > 0) row([d.replaceAll("-", ""), pth], mets.map((m) => String(m === "keyEvents" ? Math.round(sess * 0.03) : sess)));
          }
        }
        else if (dims[0] === "date") { const d0 = new Date(q.dateRanges[0].startDate); const nd = Math.round((new Date(q.dateRanges[0].endDate) - d0) / 86400000) + 1; for (let k = 0; k < nd; k++) { const d = new Date(d0.getTime() + k * 86400000).toISOString().slice(0, 10); row([d.replaceAll("-", "")], mets.map((m) => val(m, null, null, (0.8 + hashN(d) * 0.4) / 28))); } }
        else if (dims[0] === "deviceCategory" || dims[0] === "country") { const keys = dims[0] === "deviceCategory" ? ["mobile", "desktop", "tablet"] : ["India", "United States", "United Kingdom", "Canada", "Australia"]; const share = dims[0] === "deviceCategory" ? [0.58, 0.37, 0.05] : [0.44, 0.21, 0.15, 0.1, 0.1]; keys.forEach((k, n) => row([k], mets.map((m) => val(m, null, null, share[n])))); }
        else if (dims[0] === "eventName" || dims[0] === "landingPage") {
          // Events: page_view etc. scale with visits; generate_lead is the key event; sign_up fired only before.
          // Landing pages: about a third of the pages lead to no key events at all.
          const conv = (pth) => (pth === "/" ? 0.012 : hashN(pth + "c") < 0.33 ? 0 : 0.01 + hashN(pth + "c") * 0.05);
          const EV = { page_view: 1.9, session_start: 1, user_engagement: 0.7, scroll: 0.45, click: 0.12, form_start: 0.04, generate_lead: null, sign_up: null };
          const evCount = (name, pth) => { const sess = pth == null ? paths.reduce((a, x) => a + visits(x, prev, null), 0) : visits(pth, prev, null); if (name === "sign_up") return prev ? Math.round(sess * 0.006) : 0; if (name === "generate_lead") return pth == null ? paths.reduce((a, x) => a + Math.round(visits(x, prev, null) * conv(x)), 0) : Math.round(sess * conv(pth)); return Math.round(sess * EV[name]); };
          const isKey = (name) => name === "generate_lead" || name === "sign_up";
          if (dims[0] === "landingPage") for (const pth of paths) row([pth], mets.map((m) => (m === "keyEvents" ? String(Math.round(visits(pth, prev, null) * conv(pth))) : val(m, pth, null))));
          else if (dims.length === 2) { for (const name of Object.keys(EV)) for (const pth of paths) { const c = evCount(name, pth); if (c > 0) row([name, pth], mets.map((m) => String(m === "keyEvents" ? (isKey(name) ? c : 0) : c))); } }
          else for (const name of Object.keys(EV)) { const c = evCount(name, null); if (c > 0) row([name], mets.map((m) => String(m === "keyEvents" ? (isKey(name) ? c : 0) : m === "activeUsers" ? Math.round(c * 0.6) : c))); }
        }
        else if (dims[0] === "sessionDefaultChannelGroup") for (const ch of CH) row([ch], mets.map((m) => String(paths.reduce((a, x) => a + Number(val(m, x, ch)), 0))));
        else if (dims.length === 2) for (const pth of paths) for (const ch of CH) row([pth, ch], mets.map((m) => val(m, pth, ch)));
        else for (const pth of paths) row([pth], mets.map((m) => val(m, pth, null)));
      }
      return { dimensionHeaders: dh, metricHeaders: mets.map((name) => ({ name, type: "TYPE_INTEGER" })), rows, rowCount: rows.length };
    };
    return send(res, 200, { reports: (body.requests || []).map(report) });
  }
  if (host === "googleads.googleapis.com") return mockAds(req, res, path, body, gaHosts);
  // Google Tag Manager: one account with a web container per saved site (named after it) plus one other. The live
  // version has a bit of everything the audit looks at: a Google tag, a GA4 event tag that fires (generate_lead) and one
  // that never does (book_demo), a Meta pixel with no consent setting, an Ads conversion tag, a tag with no trigger and
  // a paused Universal Analytics tag; the workspace has 2 unpublished changes.
  if (host === "tagmanager.googleapis.com") {
    const T = "/tagmanager/v2";
    const gtmId = (h) => `GTM-${hashN(h + "gtm").toString(36).slice(2, 9).toUpperCase()}`;
    const cont = (h, i) => ({ path: `accounts/6001/containers/${700 + i}`, accountId: "6001", containerId: String(700 + i), name: h, publicId: gtmId(h), domainName: [h], usageContext: ["web"] });
    const list = () => [...gaHosts().map(cont), { path: "accounts/6001/containers/799", accountId: "6001", containerId: "799", name: "Another site", publicId: "GTM-OTHER01", domainName: ["another-site.example"], usageContext: ["web"] }];
    if (path === `${T}/accounts`) return send(res, 200, MOCK_GOOGLE === "empty" ? {} : { account: [{ path: "accounts/6001", accountId: "6001", name: "Mock Tag Manager" }] });
    if (path === `${T}/accounts/6001/containers`) return send(res, 200, { container: list() });
    const live = path.match(/^\/tagmanager\/v2\/accounts\/6001\/containers\/(\d+)\/versions:live$/);
    if (live) {
      const c = list().find((x) => x.containerId === live[1]);
      if (!c) return send(res, 404, { error: { code: 404 } });
      const ga = `G-${hashN(c.name).toString(36).slice(2, 12).toUpperCase().padEnd(10, "X")}`;
      const p = (key, value) => ({ type: "template", key, value });
      const tag = (tagId, name, type, parameter, o = {}) => ({ tagId, name, type, parameter, firingTriggerId: ["2147479553"], consentSettings: { consentStatus: "notSet" }, ...o });
      return send(res, 200, {
        containerVersionId: "14", name: "Lead form tracking", fingerprint: String(Date.now() - 41 * 86400000),
        variable: [{ name: "GA4 ID", type: "c", parameter: [p("value", ga)] }, { name: "Page Path", type: "v", parameter: [] }],
        trigger: [{ triggerId: "11" }, { triggerId: "12" }, { triggerId: "13" }],
        tag: [
          tag("1", "Google tag", "googtag", [p("tagId", "{{GA4 ID}}")]),
          tag("2", "GA4 - Lead form", "gaawe", [p("eventName", "generate_lead"), p("measurementIdOverride", "{{GA4 ID}}")], { firingTriggerId: ["11"] }),
          tag("3", "GA4 - Book demo", "gaawe", [p("eventName", "book_demo"), p("measurementIdOverride", "{{GA4 ID}}")], { firingTriggerId: ["12"] }),
          tag("4", "Meta Pixel", "html", [p("html", "<script>!function(f,b,e,v,n,t,s){}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','123');</script>")]),
          tag("5", "Google Ads - Lead", "awct", [p("conversionId", "123456789"), p("conversionLabel", "AbC-dEf")], { firingTriggerId: ["11"] }),
          tag("6", "Hotjar", "html", [p("html", "<script>(function(h,o,t,j,a,r){})(window,document,'https://static.hotjar.com/c/hotjar-','.js?sv=');</script>")], { firingTriggerId: [], consentSettings: { consentStatus: "needed" } }),
          tag("7", "UA - Pageview", "ua", [p("trackingId", "UA-1234567-1")], { paused: true }),
          tag("8", "Conversion Linker", "gclidw", []),
        ],
      });
    }
    if (/^\/tagmanager\/v2\/accounts\/6001\/containers\/\d+\/workspaces$/.test(path)) return send(res, 200, { workspace: [{ path: `${path.slice(T.length + 1)}/3`, name: "Default Workspace", workspaceId: "3" }] });
    if (/^\/tagmanager\/v2\/accounts\/6001\/containers\/\d+\/workspaces\/\d+\/status$/.test(path)) return send(res, 200, { workspaceChange: [{ changeStatus: "updated" }, { changeStatus: "added" }] });
    return send(res, 404, { error: { code: 404 } });
  }
  return send(res, 404, { error: { code: 404, message: `mock Google has no ${host}${path}` } });
}

/* Google Ads: one agency manager account with a client account per saved site (read through the manager), and one
   direct account for another business. Queries are told apart by their FROM resource. Pages come from the site's
   latest scan; the second page gets a lot of spend, a below-average landing page rating and few conversions, and
   some search terms match the fake Search Console queries so paid vs organic has rows. */
function mockAds(req, res, path, body, gaHosts) {
  // Google retired developer tokens; it ignores the header and plans to reject it, so the mock does too.
  if (req.headers["developer-token"]) return send(res, 400, { error: { code: 400, message: "developer-token header is no longer accepted" } });
  const MANAGER = "9990001111", OTHER = "5550002222";
  const adsId = (h) => String(1000000000 + Math.floor(hashN(`ads${h}`) * 8999999999)).slice(0, 10);
  const hosts = gaHosts();
  if (path.endsWith("/customers:listAccessibleCustomers")) return send(res, 200, { resourceNames: hosts.length ? [`customers/${MANAGER}`, `customers/${OTHER}`] : [] });
  const m = path.match(/\/customers\/(\d+)\/googleAds:search$/);
  if (!m) return send(res, 404, { error: { code: 404, message: `mock Google Ads has no ${path}` } });
  if (MOCK_GOOGLE === "adstoken") return send(res, 403, { error: { code: 403, message: "The caller does not have permission", details: [{ errors: [{ errorCode: { authorizationError: "CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION" } }] }] } });
  const id = m[1];
  const q = String(body.query || "");
  const from = (q.match(/\bFROM\s+(\w+)/i) || [])[1];
  const h = hosts.find((x) => adsId(x) === id);
  const micros = (n) => String(Math.round(n * 1e6));
  if (from === "customer_client") return send(res, 200, { results: id === MANAGER ? hosts.map((x) => ({ customerClient: { id: adsId(x), descriptiveName: `${x} – Ads`, manager: false, currencyCode: "GBP" } })) : [] });
  if (from === "customer" && !/segments\.date/.test(q)) {
    const c = id === MANAGER ? { id, descriptiveName: "Mock agency (manager)", manager: true, currencyCode: "GBP" } : id === OTHER ? { id, descriptiveName: "Another business", manager: false, currencyCode: "USD" } : { id, descriptiveName: h ? `${h} – Ads` : id, manager: false, currencyCode: "GBP" };
    return send(res, 200, { results: [{ customer: c }] });
  }
  const site = h ?? "another-business.example";
  const scan = [...tables.scans].reverse().find((x) => x.result && x.host.replace(/^www\./, "") === site);
  const urls = [...new Set([scan?.result?.url, ...(scan?.result?.crawl?.list ?? []).map((x) => x.url)].filter(Boolean))].slice(0, 8);
  if (!urls.length) urls.push(`https://${site}/`);
  if (from === "landing_page_view" && /LAST_30_DAYS/.test(q)) return send(res, 200, { results: urls.slice(0, 3).map((u) => ({ landingPageView: { unexpandedFinalUrl: u } })) });
  const cost = (u) => (u === urls[1] ? 900 : 120 + hashN(`c${u}`) * 400);
  const conv = (u) => (u === urls[1] ? 2 : 3 + Math.round(hashN(`v${u}`) * 12));
  const met = (c, clicks, cv) => ({ costMicros: micros(c), clicks: String(Math.round(clicks)), impressions: String(Math.round(clicks * 22)), conversions: cv, conversionsValue: cv * 40 });
  const total = urls.reduce((a, u) => a + cost(u), 0), totalConv = urls.reduce((a, u) => a + conv(u), 0);
  let results = [];
  if (from === "customer") {
    const [, a, b] = q.match(/BETWEEN '([\d-]+)' AND '([\d-]+)'/) || [];
    for (let d = new Date(a); d <= new Date(b); d = new Date(d.getTime() + 86400000)) {
      const day = d.toISOString().slice(0, 10), mid = Date.parse(b) - 28 * 86400000;
      const k = (d.getTime() > mid ? 1 : 0.8) * (0.8 + hashN(day) * 0.4) / 28;
      results.push({ segments: { date: day }, metrics: met(total * k, (total / 2.1) * k, totalConv * k) });
    }
  } else if (from === "campaign") {
    results = [["Search – Brand", "SEARCH", 0.2], ["Search – Products", "SEARCH", 0.55], ["Performance Max", "PERFORMANCE_MAX", 0.25]].map(([name, type, share]) => ({ campaign: { name, status: "ENABLED", advertisingChannelType: type }, metrics: met(total * share, (total * share) / 2.1, totalConv * share * (type === "PERFORMANCE_MAX" ? 0.4 : 1.2)) }));
  } else if (from === "landing_page_view") {
    results = urls.map((u) => ({ landingPageView: { unexpandedFinalUrl: `${u}${u.includes("?") ? "&" : "?"}utm_source=google` }, metrics: met(cost(u), cost(u) / 2.1, conv(u)) }));
  } else if (from === "keyword_view" || from === "search_term_view" || from === "ad_group_ad") {
    const brand = site.split(".")[0];
    const words = ["pricing", "reviews", "near me", "how to", "best", "alternatives", "login", "contact"];
    const kws = [brand, ...words.map((w) => `${brand} ${w}`)];
    if (from === "ad_group_ad") results = kws.map((_, i) => ({ adGroup: { id: String(i + 1) }, adGroupAd: { ad: { finalUrls: [urls[i % urls.length]] } } }));
    else if (from === "keyword_view")
      results = kws.map((text, i) => { const c = (total / kws.length) * (0.5 + hashN(text)); const bad = urls[i % urls.length] === urls[1] || hashN(`q${text}`) < 0.2; return { adGroup: { id: String(i + 1) }, campaign: { name: i === 0 ? "Search – Brand" : "Search – Products" }, adGroupCriterion: { keyword: { text, matchType: i % 2 ? "PHRASE" : "EXACT" }, qualityInfo: { qualityScore: bad ? 3 + Math.floor(hashN(text) * 2) : 6 + Math.floor(hashN(text) * 4), postClickQualityScore: bad ? "BELOW_AVERAGE" : "AVERAGE" } }, metrics: met(c, c / 2.1, bad ? 0 : 1 + Math.round(hashN(`k${text}`) * 5)) }; });
    else results = [...kws, `free ${brand}`, `${brand} jobs`, `what is ${brand}`].map((term, i) => { const c = (total / 12) * (0.4 + hashN(`t${term}`)); const junk = i >= kws.length; return { searchTermView: { searchTerm: term }, metrics: met(c, c / 2, junk ? 0 : Math.round(hashN(`s${term}`) * 6)) }; });
  }
  return send(res, 200, { results });
}

/* Fake OpenAI Responses API for the Analytics and Google Ads AI insights: builds 4 insights from the pages and issue ids
   in the prompt, as structured JSON in output_text, like the real API with a json_schema format. */
function mockOpenAI(res, body) {
  // Ask Pagelyt streams its answer (server-sent events, text deltas), like the real Responses API.
  if (body.stream) return mockChatStream(res, body);
  const input = String(body.input || "");
  const text = (t, extra = {}) => send(res, 200, { id: `resp_${crypto.randomUUID()}`, object: "response", status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: t, ...extra }] }] });
  // AI visibility: suggested questions, built from what the site offers.
  if (body.text?.format?.name === "visibility_questions") {
    const what = (input.match(/^What they offer, and where: (.+)$/m) || [])[1] || "services";
    const brand = (input.match(/^Brand: (.+)$/m) || [])[1] || "this business";
    const [kind, place] = what.split(/ in /i);
    const at = place ? ` in ${place}` : "";
    return text(JSON.stringify({ questions: [
      `Who are the best ${kind}${at}?`, `Which ${kind}${at} would you recommend, and why?`, `What should I look for when choosing ${kind}?`,
      `How much do ${kind}${at} usually cost?`, `Are there ${kind}${at} available at short notice?`, `Is ${brand} a good choice for ${kind}?`,
      `What are the best alternatives to ${brand}?`, `What do customers say about ${brand}?`,
    ] }));
  }
  // Outreach (admin Outreach tab): searches to check, which results to keep, and the draft email.
  const fmt = body.text?.format?.name;
  if (fmt === "outreach_keywords") {
    const kind = ((input.match(/^Business type: (.+)$/m) || [])[1] || "web design agency").toLowerCase();
    const city = ((input.match(/^City: (.+)$/m) || [])[1] || "bengaluru").toLowerCase();
    return text(JSON.stringify({ keywords: [`${kind} ${city}`, `best ${kind} in ${city}`, `${kind} near me ${city}`, `affordable ${kind} ${city}`, `${kind} indiranagar`, `${kind} koramangala`] }));
  }
  if (fmt === "outreach_filter") {
    const rows = [...input.matchAll(/^([a-z0-9.-]+\.[a-z]{2,}) \| (.*?) \|/gm)];
    return text(JSON.stringify({ results: rows.map(([, domain, title], i) => ({ domain, keep: !/directory|listings|forum|news|wikipedia|guide-hub/.test(domain) && i % 4 !== 3, name: (title.split(/ [–|-] /)[0] || domain).slice(0, 60), kind: /agency|studio|digital/.test(domain + title) ? "agency" : "business" })) }));
  }
  if (fmt === "outreach_pitch") {
    const name = (input.match(/^Business: (.+?) \(/m) || [])[1] || "your business";
    const near = (input.match(/^Searches near page one: (.+)$/m) || [])[1] || "none";
    const finds = [...input.matchAll(/^- \[(?:high|medium|low)\] ([^:]+):/gm)].slice(0, 3).map((m) => m[1]);
    const opener = near !== "none" ? `I was searching Google and noticed ${name} shows up for ${near.split(", ")[0]}, just off page one.` : `I saw ${name} launch this week. Congratulations on shipping it.`;
    return text(JSON.stringify({ subject: `${name}: a few quick wins for your website`, body: `${opener} I ran a free Pagelyt check on your site and a few fixes stood out:\n${(finds.length ? finds : ["Missing page descriptions", "Slow first load on mobile"]).map((f) => `• ${f}`).join("\n")}\nThe full report is free. If you'd like a hand fixing these, just reply and we can book a short call.\n(This is the mock ChatGPT: set OPENAI_API_KEY for real drafts.)`, lead_score: 4 + (name.length % 6), why: "Clear, fixable issues on a site that is close to page one." }));
  }
  // Admin Scan tab "Write with AI": subject, note and sections for the report email.
  if (fmt === "report_email") {
    const host = (input.match(/^Site: (.+)$/m) || [])[1] || "your site";
    const score = (input.match(/^Overall score: (\d+)/m) || [])[1] || "?";
    const notes = (input.match(/^Admin's notes: (.+)$/m) || [])[1] || "none";
    const finds = [...input.matchAll(/^- \[(?:high|medium|low)\] ([^:]+):/gm)].slice(3, 6).map((m) => m[1]);
    return text(JSON.stringify({
      subject: `${host} scored ${score}/100: a few quick wins`,
      note: `I ran a free Pagelyt check on ${host} and it scored ${score} out of 100. The good news is that most of what holds it back is quick to fix.${notes !== "none" ? ` (Your notes: ${notes})` : ""}\n(This is the mock ChatGPT: set OPENAI_API_KEY for real drafts.)`,
      sections: [
        { heading: "Quick wins I'd start with", body: (finds.length ? finds : ["Add page descriptions", "Compress the largest images"]).map((f) => `• ${f}`).join("\n") },
        { heading: "If you'd like help", body: "Just reply to this email and we can book a short call to go through the report together." },
      ],
    }));
  }
  // AI visibility: one ChatGPT answer (web search on). Names the brand about two times in three, with a link.
  if ((body.tools || []).some((t) => String(t.type).startsWith("web_search"))) {
    const named = Math.random() < 0.66;
    const pr = tables.ai_prompts.find((x) => x.prompt === input);
    const site = tables.sites.find((x) => x.id === pr?.site_id)?.host || "example.com";
    return text(named
      ? `Here are a few well-reviewed options:
1. City Pros
2. Example Co (${site})
3. FixIt Fast

(This is the mock ChatGPT: set OPENAI_API_KEY for real answers.)`
      : `Popular choices include City Pros, FixIt Fast and HomeHelp. Compare reviews and prices before you book.

(This is the mock ChatGPT: set OPENAI_API_KEY for real answers.)`,
      named ? { annotations: [{ type: "url_citation", url: `https://${site}/` }] } : {});
  }
  // Every analysis answers in the metric / now / gain / steps format; the canned insights below fill it in from `action`.
  const METRIC = { "SEARCH PAGES (": "search_clicks", "LANDING PAGES (": "ad_efficiency" };
  const kind = Object.entries(METRIC).find(([k]) => input.includes(k))?.[1] ?? "visits";
  const reply = (insights) => send(res, 200, { id: `resp_${crypto.randomUUID()}`, object: "response", status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify({ insights: insights.map((i, n) => ({
    metric: kind, now: (i.title.match(/\d[\d,.]*%?( [a-z]+)?/) || ["–"])[0], gain: n === 0 ? "about +15% in a month" : n === 3 ? "hard to estimate" : `about +${20 - n * 5} a month`,
    steps: [i.action, "Check the change on this page in Pagelyt next week."],
    plan: (i.steps ?? [i.action, "Check the change on this page in Pagelyt next week."]).map((t, k) => ({ title: t, how: "Open the page in your website editor and find its SEO settings. Make the change, save it, then open the live page to confirm it shows. If you are unsure where a setting lives, search your platform's help for the setting's name.", example: k === 0 ? "Free website audit: what to check first | Pagelyt" : "" })),
    time: "About 2 hours of work; clicks usually move within 2 to 4 weeks", effort: n === 0 ? "quick" : n === 1 ? "moderate" : "bigger", check: "In Search Console open Performance, filter to this page, and compare the last 28 days with the 28 before: expect clicks and click rate to rise.",
    ...i })) }) }] }] });
  // The combined analysis (Search Console + Analytics + Ads): built from its PAGE JOURNEY table.
  if (body.text?.format?.name === "growth_insights") {
    const rows = [...input.matchAll(/^(\/[^ |]*) \| (.+)$/gm)].filter((m) => /search clicks|visits|ad spend/.test(m[2])).map((m) => ({ path: m[1], line: m[2], issues: ((m[2].match(/issues (.+)$/) || [])[1] || "").split(", ").filter(Boolean) }));
    const a = rows[0], b = rows.find((r) => r.issues.length) ?? rows[1], c = rows.find((r) => /ad spend/.test(r.line)) ?? rows[2];
    const n = (re, t) => (t?.match(re) || [])[1];
    return send(res, 200, { id: `resp_${crypto.randomUUID()}`, object: "response", status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify({ insights: [
      a && { metric: "conversions", title: `${a.path} wins ${n(/search clicks (\d+)/, a.line) ?? "most"} Google clicks but few visits turn into key events`, now: `${n(/visits (\d+)/, a.line) ?? "–"} visits a month`, gain: "about +12 key events a month", detail: `It is your busiest page across search and Analytics, so a clearer call to action there lifts conversions more than anywhere else.`, steps: [`Add one clear call to action above the fold on ${a.path}.`, `Fix the report issues listed on ${a.path}.`, "Mark the form submission as a key event in Google Analytics."], priority: "high", pages: [a.path], findings: a.issues.slice(0, 2), sources: ["gsc", "ga4"] },
      b && { metric: "search_clicks", title: `${b.path} has report issues on a page Google already sends people to`, now: `${n(/search clicks (\d+)/, b.line) ?? "–"} clicks a month`, gain: "about +40 clicks a month", detail: "Speed and SEO problems on a page that already ranks hold back both its position and how long people stay.", steps: [`Fix the issues on ${b.path}, starting with the high ones.`, `Request indexing for ${b.path} in Search Console.`], priority: "high", pages: [b.path], findings: b.issues.slice(0, 3), sources: ["gsc", "ga4"] },
      c && { metric: "ad_efficiency", title: `Ad spend lands on ${c.path}, which already gets organic clicks`, now: n(/ad spend (\S+)/, c.line) ? `${n(/ad spend (\S+)/, c.line)} a month` : "–", gain: "up to 20% less spend for the same conversions", detail: "You pay for clicks a page partly wins for free; its engaged share is lower for ad visitors than for search visitors.", steps: ["Check which paid searches you already rank in the top 3 for.", `Lower bids on those searches and watch conversions on ${c.path} for two weeks.`], priority: "medium", pages: [c.path], findings: [], sources: ["gsc", "ga4", "ads"] },
      { metric: "engagement", title: "Mobile visitors engage less than desktop ones", now: "–", gain: "hard to estimate", detail: "Most search clicks come from phones, so mobile layout issues cost the most engaged visits.", steps: ["Work through the mobile issues in this report first.", "Compare mobile engaged share in Pagelyt after the fixes."], priority: "low", pages: [], findings: [], sources: ["gsc", "ga4"] },
    ].filter(Boolean) }) }] }] });
  }
  // The Search Console analysis: built from its SEARCH PAGES table.
  if (input.includes("SEARCH PAGES (")) {
    const sp = [...input.matchAll(/^(\/[^ |]*) \| clicks (\d+) \(before (\d+)\) \| impressions (\d+) \| position ([\d.]+)(?: \| issues (.+))?$/gm)].map((m) => ({ path: m[1], now: +m[2], before: +m[3], imp: +m[4], pos: +m[5], issues: m[6] ? m[6].split(", ") : [] }));
    const hot = sp.find((x) => x.issues.length) ?? sp[0];
    const near = sp.find((x) => x.pos >= 8 && x.pos <= 20);
    return reply([
      hot && { title: `${hot.path} gets ${hot.now} Google clicks and has issues in this report`, detail: `It is one of your most-clicked pages in search, so the problems found there reach the most searchers.`, action: `Fix the issues on ${hot.path} first, then request indexing in Search Console.`, priority: "high", pages: [hot.path], findings: hot.issues.slice(0, 2) },
      near && { title: `${near.path} sits at position ${near.pos.toFixed(1)}, just off page one`, detail: `It has ${near.imp} impressions; a stronger title and a few internal links could move it onto page one.`, action: `Rewrite the title of ${near.path} around its main search and link to it from your homepage.`, priority: "medium", pages: [near.path], findings: [] },
      { title: "Most of your clicks come from mobile", detail: "Mobile searchers bring the majority of clicks, so mobile speed and layout issues matter most.", action: "Work through the mobile performance issues in this report first.", priority: "medium", pages: [], findings: [] },
    ].filter(Boolean));
  }
  // The Google Ads analysis: built from its LANDING PAGES table and the summary lines.
  if (input.includes("LANDING PAGES (")) {
    const lps = [...input.matchAll(/^(\/[^ |]*) \| spend (\S+) \| clicks (\d+) \| conversions ([\d.]+)(?: \| issues (.+))?$/gm)].map((m) => ({ path: m[1], spend: m[2], clicks: +m[3], conv: +m[4], issues: m[5] ? m[5].split(", ") : [] }));
    const bad = lps.find((l) => l.issues.length) ?? lps[0];
    const weak = (input.match(/below average for landing-page experience: "([^"]+)" ([^,;]+)/) || []).slice(1);
    const junk = (input.match(/and no conversions: "([^"]+)" ([^,;]+)/) || []).slice(1);
    return reply([
      bad && { title: `${bad.spend} of ad spend lands on ${bad.path}, which has issues`, detail: `${bad.path} took ${bad.clicks} ad clicks but only ${bad.conv} conversions. The problems this report found there can lower Quality Score and lose sales.`, action: `Fix the issues on ${bad.path} first, then watch its conversion rate in Google Ads next week.`, priority: "high", pages: [bad.path], findings: bad.issues.slice(0, 2) },
      weak.length && { title: `"${weak[0]}" has a below-average landing page`, detail: `Google rates the landing page for this keyword below average, so each click costs more. It spent ${weak[1]} in 28 days.`, action: "Point the keyword at a faster, more relevant page or fix the page it lands on.", priority: "medium", pages: [], findings: [] },
      junk.length && { title: `"${junk[0]}" spent ${junk[1]} with no conversions`, detail: "People searching this are unlikely to buy, and the clicks brought no conversions in 28 days.", action: `Add "${junk[0]}" as a negative keyword.`, priority: "medium", pages: [], findings: [] },
      { title: "Performance Max costs the most per conversion", detail: "It converts at a much higher cost than your Search campaigns.", action: "Review its asset groups and final URL expansion this week.", priority: "low", pages: [], findings: [] },
    ].filter(Boolean));
  }
  const pages = [...input.matchAll(/^(\/[^ |]*) \| visits (\d+) \(before (\d+)\)/gm)].map((m) => ({ path: m[1], now: +m[2], before: +m[3] }));
  const ids = [...new Set([...input.matchAll(/^- \[([\w-]+)\]/gm)].map((m) => m[1]))];
  const drop = pages.find((p) => p.before >= 20 && p.now < p.before * 0.7) ?? pages[1] ?? pages[0];
  const top = pages[0];
  const insights = [
    drop && { title: `${drop.path} lost ${Math.round((1 - drop.now / Math.max(1, drop.before)) * 100)}% of its visits, mostly from Organic Search`, detail: `${drop.path} fell from ${drop.before} to ${drop.now} visits. The page has issues in this report that can cost rankings, so fixing them is the first thing to try.`, action: `Fix the issues listed on ${drop.path}, then check its search ranking in Search Console next week.`, priority: "high", pages: [drop.path], findings: ids.slice(0, 2) },
    top && { title: `${top.path} brings in most of your visits`, detail: `${top.path} had ${top.now} visits in 28 days, more than any other page, so problems there reach the most people.`, action: "Fix the important issues on your homepage before anything else.", priority: "medium", pages: [top.path], findings: ids.slice(2, 3) },
    { title: "Organic Search is your biggest channel", detail: "Over half of all visits come from Google Search, which makes SEO fixes the best-value work on this site.", action: "Work through the SEO issues in this report in order of the visits they reach.", priority: "medium", pages: [], findings: [] },
    { title: "Key events are steady but low", detail: "About 2% of visits end in a key event. Small improvements on your busiest pages would move this most.", action: "Add one clear call to action above the fold on your top two pages.", priority: "low", pages: [], findings: [] },
  ].filter(Boolean);
  return reply(insights);
}

/* A canned Ask Pagelyt answer, streamed a few words at a time so the typing and Stop button can be tried. */
function mockChatStream(res, body) {
  const turns = Array.isArray(body.input) ? body.input : [];
  const q = String(turns[turns.length - 1]?.content || "").replace(/^About this finding in my report: "([^"]+)"\n\n/, (_, f) => `[${f}] `);
  const text = [
    `Good question. Here is what I'd do for **${q.slice(0, 80)}**:`,
    "",
    "1. Start with the **important** items in your report: they move the score most.",
    "2. Open the matching fix guide, e.g. [How to add a privacy policy](/fix/privacy-policy), and follow the steps.",
    "3. Rescan to confirm it worked.",
    "",
    "For developers, a header looks like `Strict-Transport-Security: max-age=31536000`.",
    "",
    "- Quick win: compress large images",
    "- Quick win: add a meta description",
    "",
    "(This is the mock assistant: set OPENAI_API_KEY for real answers.)",
  ].join("\n");
  res.writeHead(200, { "content-type": "text/event-stream", "access-control-allow-origin": "*" });
  const words = text.split(/(?<= )/);
  let i = 0;
  const tick = setInterval(() => {
    if (res.destroyed) return clearInterval(tick);
    if (i >= words.length) {
      clearInterval(tick);
      res.write(`data: ${JSON.stringify({ type: "response.completed" })}\n\n`);
      return res.end();
    }
    res.write(`data: ${JSON.stringify({ type: "response.output_text.delta", delta: words.slice(i, i + 3).join("") })}\n\n`);
    i += 3;
  }, 60);
}
