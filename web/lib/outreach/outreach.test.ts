import { test } from "node:test";
import assert from "node:assert/strict";
import { emailsIn } from "./agent";
import { nearPageOne, neverProspect } from "./sources";
import { readUnsubToken, unsubToken } from "./unsub";

const row = (pos: number, host: string) => ({ pos, host, url: `https://${host}/x`, title: host, snippet: "" });

test("nearPageOne keeps sites at 8–20 that are in the top 7 for no search", () => {
  const out = nearPageOne(
    [
      { keyword: "dentist bengaluru", rows: [row(2, "strong.in"), row(9, "close.in"), row(12, "justdial.com"), row(15, "blocked.in"), row(21, "far.in")] },
      { keyword: "dentist indiranagar", rows: [row(8, "strong.in"), row(11, "close.in"), row(14, "other.in")] },
    ],
    new Set(["blocked.in"]),
  );
  assert.deepEqual(out.map((p) => p.domain), ["close.in", "other.in"]);
  assert.deepEqual(out[0].ranks.map((r) => r.pos), [9, 11]);
});

test("neverProspect drops directories and their subdomains", () => {
  assert.equal(neverProspect("justdial.com"), true);
  assert.equal(neverProspect("in.linkedin.com"), true);
  assert.equal(neverProspect("smileclinic.in"), false);
});

test("emailsIn prefers the site's own general inbox and skips junk", () => {
  const html = `<a href="mailto:jane@gmail.com">x</a> logo@2x.png info&#64;smile.in hello@smile.in user@example.com x@sentry.io sales@webagency.com`;
  assert.deepEqual(emailsIn(html, "smile.in"), ["hello@smile.in", "info@smile.in", "jane@gmail.com"]);
  assert.deepEqual(emailsIn(`care@widget-vendor.com`, "smile.in"), []);
});

test("unsubscribe tokens round-trip and reject tampering", async () => {
  process.env.OUTREACH_UNSUB_SECRET = "a-test-secret-of-32-characters!!";
  const t = await unsubToken("Jane@Smile.in");
  assert.equal(await readUnsubToken(t), "jane@smile.in");
  const [a, s] = t.split(".");
  assert.equal(await readUnsubToken(`${a}.${s.slice(0, -2)}xx`), null);
  assert.equal(await readUnsubToken(`${Buffer.from("other@x.in").toString("base64url")}.${s}`), null);
  assert.equal(await readUnsubToken("garbage"), null);
});
