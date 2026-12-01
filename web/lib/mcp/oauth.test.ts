import { test } from "node:test";
import assert from "node:assert/strict";
import { AuthorizeError, OAuthError, approve, authServerMetadata, checkAuthorize, exchangeCode, listGrants, redirectMatches, refreshTokens, registerClient, revokeGrant, revokeToken, s256, userFromAccessToken, validRedirect } from "./oauth";

// Runs without Supabase, so the in-memory store is used.
const O = "https://pagelyt.test";
const USER = "00000000-0000-0000-0000-0000000000aa";
const verifier = "v".repeat(20) + "-._~" + "w".repeat(30);

test("redirect URIs: https, loopback http, app schemes; never scripts or fragments", () => {
  assert.ok(validRedirect("https://claude.ai/api/mcp/auth_callback"));
  assert.ok(validRedirect("http://127.0.0.1:33418/callback"));
  assert.ok(validRedirect("cursor://anysphere.cursor-mcp/oauth/callback"));
  assert.equal(validRedirect("http://evil.example/cb"), null);
  assert.equal(validRedirect("javascript:alert(1)"), null);
  assert.equal(validRedirect("https://a.example/cb#x"), null);
  assert.ok(redirectMatches(["http://127.0.0.1/callback"], "http://127.0.0.1:5555/callback"));
  assert.ok(!redirectMatches(["https://a.example/cb"], "https://a.example/cb2"));
});

test("metadata names our endpoints and S256 only", () => {
  const m = authServerMetadata(O);
  assert.equal(m.issuer, O);
  assert.equal(m.token_endpoint, `${O}/oauth/token`);
  assert.deepEqual(m.code_challenge_methods_supported, ["S256"]);
});

test("full flow: authorize, code, tokens, refresh rotation, reuse revokes, disconnect", async () => {
  const c = await registerClient({ name: "Test app", redirect_uris: ["https://app.example/cb"], client_uri: null });
  const base = { response_type: "code", client_id: c.id, redirect_uri: "https://app.example/cb", code_challenge: await s256(verifier), code_challenge_method: "S256", state: "xyz", resource: `${O}/api/mcp` };

  // Bad redirect: shown on our page, never sent back.
  await assert.rejects(checkAuthorize({ ...base, redirect_uri: "https://evil.example/cb" }, O), (e: unknown) => e instanceof AuthorizeError && e.redirect === null);
  // No PKCE: sent back to the client with an error.
  await assert.rejects(checkAuthorize({ ...base, code_challenge: undefined }, O), (e: unknown) => e instanceof AuthorizeError && !!e.redirect?.startsWith("https://app.example/cb?error=invalid_request"));
  // Wrong resource.
  await assert.rejects(checkAuthorize({ ...base, resource: "https://other.example/mcp" }, O), (e: unknown) => e instanceof AuthorizeError && e.code === "invalid_target");

  const ar = await checkAuthorize(base, O);
  const code = await approve(USER, ar.client, ar.redirect_uri, ar.challenge, ar.resource);
  const ex = { code, client_id: c.id, redirect_uri: base.redirect_uri, code_verifier: verifier, resource: base.resource };
  await assert.rejects(exchangeCode({ ...ex, code_verifier: "x".repeat(43) }, O), (e: unknown) => e instanceof OAuthError && e.code === "invalid_grant");
  const t1 = await exchangeCode(ex, O);
  assert.equal(t1.token_type, "Bearer");
  assert.equal((await userFromAccessToken(t1.access_token, O))?.id, USER);
  assert.equal(await userFromAccessToken(t1.access_token, "https://other.example"), null); // bound to our MCP server

  const t2 = await refreshTokens({ refresh_token: t1.refresh_token, client_id: c.id, resource: undefined }, O);
  assert.notEqual(t2.refresh_token, t1.refresh_token);
  assert.equal((await userFromAccessToken(t2.access_token, O))?.id, USER);
  // A quick retry of a spent refresh token is refused but doesn't disconnect.
  await assert.rejects(refreshTokens({ refresh_token: t1.refresh_token, client_id: c.id, resource: undefined }, O));
  assert.ok(await userFromAccessToken(t2.access_token, O));

  const apps = await listGrants(USER);
  assert.equal(apps.length, 1);
  assert.equal(apps[0].name, "Test app");
  assert.equal(apps[0].redirect_host, "app.example");

  // A code used twice ends the grant (it was intercepted).
  await assert.rejects(exchangeCode(ex, O));
  assert.equal(await userFromAccessToken(t2.access_token, O), null);
  assert.equal((await listGrants(USER)).length, 0);

  // Connect again, then disconnect from the account page and through the revocation endpoint.
  const t3 = await exchangeCode({ ...ex, code: await approve(USER, ar.client, ar.redirect_uri, ar.challenge, ar.resource) }, O);
  const g = (await listGrants(USER))[0];
  assert.ok(await revokeGrant(USER, g.id));
  assert.equal(await userFromAccessToken(t3.access_token, O), null);
  await assert.rejects(refreshTokens({ refresh_token: t3.refresh_token, client_id: c.id, resource: undefined }, O));

  const t4 = await exchangeCode({ ...ex, code: await approve(USER, ar.client, ar.redirect_uri, ar.challenge, ar.resource) }, O);
  await revokeToken(t4.refresh_token);
  assert.equal(await userFromAccessToken(t4.access_token, O), null);
});
