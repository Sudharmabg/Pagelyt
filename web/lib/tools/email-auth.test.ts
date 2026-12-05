import assert from "node:assert/strict";
import { test } from "node:test";
import { dmarcReport, mailDomain, parseDmarc, parseSpf, resolveSpf, spfReport, type TxtLookup } from "./email-auth.ts";

test("mailDomain accepts domains, emails and URLs", () => {
  assert.equal(mailDomain("Example.com"), "example.com");
  assert.equal(mailDomain("me@mail.example.co.uk"), "mail.example.co.uk");
  assert.equal(mailDomain("https://example.com/path?x"), "example.com");
  assert.equal(mailDomain("localhost"), null);
  assert.equal(mailDomain("10.0.0.1"), null);
  assert.equal(mailDomain("foo.local"), null);
});

test("parseSpf flags +all, ?all, ptr, missing all and terms after all", () => {
  assert.ok(parseSpf("v=spf1 include:_spf.google.com +all").issues.some((i) => i.level === "error" && /\+all/.test(i.text)));
  assert.ok(parseSpf("v=spf1 ?all").issues.some((i) => i.level === "warn"));
  assert.ok(parseSpf("v=spf1 ptr ~all").issues.some((i) => /ptr/.test(i.text)));
  assert.ok(parseSpf("v=spf1 include:x.com").issues.some((i) => /no all/.test(i.text)));
  assert.ok(parseSpf("v=spf1 ~all include:x.com").issues.some((i) => /after all/.test(i.text)));
  assert.ok(parseSpf("v=spf2 ~all").issues.some((i) => /v=spf1/.test(i.text)));
  assert.ok(parseSpf("v=spf1 ip:1.2.3.4 ~all").issues.some((i) => i.level === "error"));
  const ok = parseSpf("v=spf1 ip4:192.0.2.0/24 ip6:2001:db8::/32 include:_spf.google.com -all");
  assert.equal(ok.issues.length, 0);
  assert.equal(ok.terms.filter((t) => t.lookup).length, 1);
});

const fake = (zone: Record<string, string[] | null>): TxtLookup => async (n) => (n in zone ? zone[n] : []);

test("resolveSpf follows includes and counts lookups, including nested ones", async () => {
  const tree = await resolveSpf("example.com", fake({
    "example.com": ["v=spf1 include:a.com include:b.com mx a ~all"],
    "a.com": ["v=spf1 include:c.com ip4:192.0.2.1 ~all"],
    "b.com": ["v=spf1 ip4:192.0.2.2 ~all"],
    "c.com": ["v=spf1 a ~all"],
  }));
  // example: 4 (2 includes, mx, a) + a.com: 1 + c.com: 1 = 6
  assert.equal(tree.total, 6);
  assert.equal(tree.children.length, 2);
});

test("spfReport flags too many lookups, two records and a missing include", async () => {
  const zone: Record<string, string[]> = { "example.com": ["v=spf1 " + Array.from({ length: 11 }, (_, i) => `include:s${i}.com`).join(" ") + " ~all"] };
  for (let i = 0; i < 11; i++) zone[`s${i}.com`] = ["v=spf1 ~all"];
  const tree = await resolveSpf("example.com", fake(zone));
  const r = spfReport("example.com", zone["example.com"], tree, []);
  assert.equal(r.verdict, "bad");
  assert.ok(r.issues.some((i) => /11 DNS lookups/.test(i.text)));

  const two = spfReport("example.com", ["v=spf1 ~all", "v=spf1 -all"], null, []);
  assert.ok(two.issues.some((i) => /2 SPF records/.test(i.text)));

  const none = spfReport("example.com", [], null, ["aspmx.l.google.com"]);
  assert.equal(none.verdict, "bad");
  assert.equal(none.suggested, "v=spf1 include:_spf.google.com ~all");

  const broken = await resolveSpf("example.com", fake({ "example.com": ["v=spf1 include:typo.com ~all"] }));
  assert.ok(spfReport("example.com", ["v=spf1 include:typo.com ~all"], broken, []).issues.some((i) => /typo\.com/.test(i.text)));

  const plus = spfReport("example.com", ["v=spf1 include:x.com +all"], null, []);
  assert.equal(plus.suggested, "v=spf1 include:x.com ~all");
});

test("parseDmarc reads tags and flags weak or broken settings", () => {
  const ok = parseDmarc("v=DMARC1; p=reject; rua=mailto:d@example.com; adkim=s");
  assert.equal(ok.policy, "reject");
  assert.deepEqual(ok.rua, ["d@example.com"]);
  assert.equal(ok.issues.length, 0);
  assert.ok(parseDmarc("v=DMARC1; p=none; rua=mailto:d@example.com").issues.some((i) => /monitors/.test(i.text)));
  assert.ok(parseDmarc("v=DMARC1; rua=mailto:d@example.com").issues.some((i) => i.level === "error" && /policy/.test(i.text)));
  assert.ok(parseDmarc("v=DMARC1; p=reject").issues.some((i) => /rua/.test(i.text)));
  assert.ok(parseDmarc("v=DMARC1; p=block; rua=mailto:d@example.com").issues.some((i) => /p=block/.test(i.text)));
  assert.ok(parseDmarc("v=DMARC1; p=reject; pct=150; rua=mailto:d@example.com").issues.some((i) => /pct/.test(i.text)));
  assert.ok(parseDmarc("v=DMARC1; p=reject; rua=d@example.com").issues.some((i) => /mailto/.test(i.text)));
});

test("dmarcReport falls back to the main domain and flags missing or duplicate records", () => {
  const sub = dmarcReport("mail.example.com", [], { domain: "example.com", rows: ["v=DMARC1; p=reject; sp=quarantine; rua=mailto:d@example.com"] }, []);
  assert.equal(sub.from, "example.com");
  assert.equal(sub.policy, "quarantine");
  assert.equal(dmarcReport("example.com", [], null, []).verdict, "bad");
  assert.ok(dmarcReport("example.com", ["v=DMARC1; p=none", "v=DMARC1; p=reject"], null, []).issues.some((i) => /2 DMARC records/.test(i.text)));
  assert.equal(dmarcReport("example.com", null, null, []).unknown, true);
  assert.ok(dmarcReport("example.com", ["v=DMARC1; p=reject; rua=mailto:x@vendor.com"], null, ["vendor.com"]).issues.some((i) => /vendor\.com/.test(i.text)));
});
