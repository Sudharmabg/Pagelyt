import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLlms } from "./llms.ts";
import { gradeHeaders } from "./headers.ts";

const GOOD = `# Sharma Dental
> Family dental care in Pune.

Some optional notes.

## Services
- [Whitening](https://example.com/whitening): one visit
- [Braces](https://example.com/braces)

## Optional
- [Blog](https://example.com/blog)
`;

test("parseLlms reads a valid file", () => {
  const r = parseLlms(GOOD);
  assert.equal(r.title, "Sharma Dental");
  assert.equal(r.summary, "Family dental care in Pune.");
  assert.equal(r.sections.length, 2);
  assert.equal(r.links.length, 3);
  assert.equal(r.links[0].note, "one visit");
  assert.equal(r.verdict, "ok");
});

test("parseLlms flags a missing H1, relative links, plain list items and empty files", () => {
  assert.equal(parseLlms("").verdict, "bad");
  assert.ok(parseLlms("Hello\n## Docs\n- [a](https://x.com)").issues.some((i) => /No H1/.test(i.text)));
  assert.ok(parseLlms("intro\n# Late\n> s\n## A\n- [a](https://x.com)").issues.some((i) => /first line/.test(i.text)));
  const rel = parseLlms("# A\n> s\n## Docs\n- [a](/a)\n- just text", "https://example.com/llms.txt");
  assert.equal(rel.links[0].url, "https://example.com/a");
  assert.ok(rel.issues.some((i) => /relative/.test(i.text) && i.line === 4));
  assert.ok(rel.issues.some((i) => /isn't a link/.test(i.text) && i.line === 5));
  assert.ok(parseLlms("# A\n## Docs\n- [a](https://x.com)").issues.some((i) => /No summary/.test(i.text)));
});

test("gradeHeaders grades a well-protected page A+ and a bare one F", () => {
  const good = gradeHeaders({
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Content-Security-Policy": "default-src 'self'; frame-ancestors 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=()",
    "Cross-Origin-Opener-Policy": "same-origin",
  }, true);
  assert.equal(good.grade, "A+");
  assert.equal(good.score, 100);
  const bare = gradeHeaders({ server: "Apache/2.4.1", "x-powered-by": "PHP/8.1" }, true);
  assert.equal(bare.grade, "F");
  assert.equal(bare.leaks.length, 2);
});

test("gradeHeaders spots weak values", () => {
  const g = gradeHeaders({
    "strict-transport-security": "max-age=300",
    "content-security-policy": "script-src 'self' 'unsafe-inline'",
    "x-frame-options": "ALLOW-FROM https://x.com",
    "referrer-policy": "unsafe-url",
    "x-xss-protection": "1; mode=block",
  }, true);
  const by = (n: string) => g.checks.find((c) => c.name === n)!;
  assert.equal(by("Strict-Transport-Security").state, "weak");
  assert.equal(by("Content-Security-Policy").state, "weak");
  assert.equal(by("X-Frame-Options").state, "weak");
  assert.equal(by("Referrer-Policy").state, "weak");
  assert.equal(g.obsolete.length, 1);
  const nonce = gradeHeaders({ "content-security-policy": "script-src 'nonce-abc' 'unsafe-inline' 'strict-dynamic'" }, true);
  assert.equal(nonce.checks.find((c) => c.name === "Content-Security-Policy")!.state, "good");
  assert.equal(gradeHeaders({}, false).checks[0].state, "missing");
});
