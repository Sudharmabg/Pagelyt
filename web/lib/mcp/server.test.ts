import { test } from "node:test";
import assert from "node:assert/strict";
import { ERR, PROTOCOL_VERSIONS, handle, isNotification, isRequest, negotiate } from "./server";
import { TOOLS, hostOf } from "./tools";
import { cleanName, hashKey, looksLikeKey, newKey } from "./keys";

const user = { id: "00000000-0000-0000-0000-000000000001", email: "a@example.com", verified: true, name: null };
const req = (method: string, params?: Record<string, unknown>, id: number | undefined = 1) => ({ jsonrpc: "2.0" as const, id, method, params });

test("initialize negotiates the protocol version", async () => {
  const r = (await handle(req("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }), user)).result as Record<string, unknown>;
  assert.equal(r.protocolVersion, "2025-06-18");
  assert.deepEqual(r.capabilities, { tools: { listChanged: false } });
  assert.equal(negotiate("1999-01-01"), PROTOCOL_VERSIONS[0]);
});

test("tools/list lists every tool with a schema", async () => {
  const r = (await handle(req("tools/list"), user)).result as { tools: { name: string; inputSchema: { type: string } }[] };
  assert.deepEqual(r.tools.map((t) => t.name), TOOLS.map((t) => t.name));
  for (const t of r.tools) assert.equal(t.inputSchema.type, "object");
});

test("unknown methods and tools are JSON-RPC errors", async () => {
  assert.equal((await handle(req("nope"), user)).error?.code, ERR.method);
  assert.equal((await handle(req("tools/call", { name: "nope" }), user)).error?.code, ERR.params);
  assert.equal((await handle(req("tools/call", { name: "get_report", arguments: [] }), user)).error?.code, ERR.params);
});

test("a tool's own failure is a result with isError", async () => {
  const r = (await handle(req("tools/call", { name: "get_report", arguments: {} }), user)).result as { isError: boolean; content: { text: string }[] };
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /site/);
  const f = (await handle(req("tools/call", { name: "get_fix_steps", arguments: { finding_id: "hsts" } }), user)).result as {
    isError: boolean;
    structuredContent: { steps: string[]; short_answer: string; platform_fixes: { platform: string; code?: string }[]; faq: { question: string }[] };
  };
  assert.equal(f.isError, false);
  assert.ok(f.structuredContent.steps.length > 0);
  // the search layer and extras come along: a quotable answer, the fix per platform and the FAQ
  assert.ok(f.structuredContent.short_answer.length > 100);
  assert.ok(f.structuredContent.platform_fixes.some((p) => p.platform === "Nginx" && p.code?.includes("Strict-Transport-Security")));
  assert.ok(f.structuredContent.faq.length >= 4);
});

test("request shape checks", () => {
  assert.ok(isRequest(req("ping")));
  assert.ok(!isRequest({ jsonrpc: "1.0", id: 1, method: "ping" }));
  assert.ok(!isRequest({ jsonrpc: "2.0", id: {}, method: "ping" }));
  assert.ok(isNotification({ jsonrpc: "2.0", method: "notifications/initialized" }));
});

test("hostOf normalises what people type", () => {
  assert.equal(hostOf("https://www.Example.com/about?x=1"), "example.com");
  assert.equal(hostOf("shop.example.co.uk"), "shop.example.co.uk");
  assert.equal(hostOf("  "), null);
});

test("keys: shape, hash and names", async () => {
  const k = newKey();
  assert.ok(looksLikeKey(k));
  assert.ok(!looksLikeKey("pl_short"));
  assert.equal((await hashKey(k)).length, 64);
  assert.equal(cleanName("  Claude \n Code "), "Claude Code");
  assert.equal(cleanName(""), null);
  assert.equal(cleanName("x".repeat(61)), null);
});
