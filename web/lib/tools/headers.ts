/* Security headers checker: a pure grader for one page's response headers (runs in the browser, so the API only
   returns the headers). Each header earns points for being present and for being set well; the total is a grade
   from A+ to F. The scan's own Security checks stay in lib/scan/checks.ts (presence only). */

export type HeaderState = "good" | "weak" | "missing";
export type HeaderCheck = { name: string; value: string | null; state: HeaderState; points: number; max: number; note: string; fix?: string };
export type HeaderGrade = { grade: string; score: number; checks: HeaderCheck[]; leaks: { name: string; value: string }[]; obsolete: { name: string; value: string; note: string }[] };

const lower = (h: Record<string, string>) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));

/** A CSP directive's sources, falling back to default-src. */
function sources(csp: string, dir: string): string[] | null {
  const parts = csp.split(";").map((s) => s.trim().split(/\s+/));
  const hit = parts.find((p) => p[0]?.toLowerCase() === dir) ?? parts.find((p) => p[0]?.toLowerCase() === "default-src");
  return hit ? hit.slice(1) : null;
}

export function gradeHeaders(raw: Record<string, string>, https: boolean): HeaderGrade {
  const h = lower(raw);
  const checks: HeaderCheck[] = [];
  const add = (c: HeaderCheck) => checks.push(c);

  /* HSTS: 25 */
  const hsts = h["strict-transport-security"] ?? null;
  const age = Number(hsts?.match(/max-age\s*=\s*"?(\d+)/i)?.[1] ?? NaN);
  if (!https) add({ name: "Strict-Transport-Security", value: hsts, state: "missing", points: 0, max: 25, note: "The page isn't served over HTTPS, so HSTS can't apply.", fix: "Move the site to HTTPS first, then send HSTS." });
  else if (!hsts) add({ name: "Strict-Transport-Security", value: null, state: "missing", points: 0, max: 25, note: "Browsers can be tricked into loading the site over plain HTTP.", fix: "Send Strict-Transport-Security: max-age=31536000; includeSubDomains" });
  else if (!(age > 0)) add({ name: "Strict-Transport-Security", value: hsts, state: "weak", points: 0, max: 25, note: "max-age is 0 or missing, which switches HSTS off.", fix: "Set max-age=31536000 (one year)." });
  else if (age < 15_552_000) add({ name: "Strict-Transport-Security", value: hsts, state: "weak", points: 15, max: 25, note: `max-age is ${Math.round(age / 86_400)} days. Six months or more is recommended.`, fix: "Raise max-age to 31536000 once the whole site works on HTTPS." });
  else add({ name: "Strict-Transport-Security", value: hsts, state: "good", points: 25, max: 25, note: /includesubdomains/i.test(hsts) ? "HTTPS is enforced here and on subdomains." : "HTTPS is enforced. Add includeSubDomains once every subdomain has HTTPS." });

  /* CSP: 25 */
  const csp = h["content-security-policy"] ?? null;
  const ro = h["content-security-policy-report-only"] ?? null;
  if (!csp && ro) add({ name: "Content-Security-Policy", value: ro, state: "weak", points: 8, max: 25, note: "Only a report-only policy is sent, so nothing is blocked yet.", fix: "When the reports are quiet, send the same policy as Content-Security-Policy." });
  else if (!csp) add({ name: "Content-Security-Policy", value: null, state: "missing", points: 0, max: 25, note: "Nothing limits where scripts can load from, so an injected script runs freely.", fix: "Start with a report-only policy listing the domains you load scripts, styles and images from." });
  else {
    const s = (sources(csp, "script-src") ?? []).map((x) => x.toLowerCase());
    const nonce = s.some((x) => /^'(nonce-|sha(256|384|512)-)/.test(x) || x === "'strict-dynamic'");
    const weak = [
      !sources(csp, "script-src") && "no script-src or default-src",
      s.includes("'unsafe-inline'") && !nonce && "'unsafe-inline'",
      s.includes("'unsafe-eval'") && "'unsafe-eval'",
      s.some((x) => x === "*" || x === "https:" || x === "http:" || x === "data:") && "a wildcard source",
    ].filter(Boolean) as string[];
    if (weak.length) add({ name: "Content-Security-Policy", value: csp, state: "weak", points: 15, max: 25, note: `The policy allows ${weak.join(", ")} for scripts, which removes much of its protection.`, fix: "Replace inline scripts with files (or nonces) and list exact script domains." });
    else add({ name: "Content-Security-Policy", value: csp, state: "good", points: 25, max: 25, note: "Scripts can only load from the sources you list." });
  }

  /* Framing: 15 */
  const xfo = h["x-frame-options"] ?? null;
  const fa = csp && /frame-ancestors/i.test(csp);
  if (fa) add({ name: "X-Frame-Options", value: xfo ?? "(covered by CSP frame-ancestors)", state: "good", points: 15, max: 15, note: "Your CSP's frame-ancestors controls who may frame the page." });
  else if (!xfo) add({ name: "X-Frame-Options", value: null, state: "missing", points: 0, max: 15, note: "Other sites can show this page in a frame and trick visitors into clicking (clickjacking).", fix: "Send X-Frame-Options: SAMEORIGIN (or CSP frame-ancestors 'self')." });
  else if (/^(deny|sameorigin)$/i.test(xfo.trim())) add({ name: "X-Frame-Options", value: xfo, state: "good", points: 15, max: 15, note: "Other sites can't frame this page." });
  else add({ name: "X-Frame-Options", value: xfo, state: "weak", points: 5, max: 15, note: "Browsers ignore this value (ALLOW-FROM is obsolete).", fix: "Use SAMEORIGIN, or CSP frame-ancestors for a list of sites." });

  /* nosniff: 10 */
  const xcto = h["x-content-type-options"] ?? null;
  if (xcto && /^nosniff$/i.test(xcto.trim())) add({ name: "X-Content-Type-Options", value: xcto, state: "good", points: 10, max: 10, note: "Browsers trust the declared file type." });
  else add({ name: "X-Content-Type-Options", value: xcto, state: xcto ? "weak" : "missing", points: 0, max: 10, note: xcto ? "The only valid value is nosniff." : "Browsers may guess file types and run a file as a script.", fix: "Send X-Content-Type-Options: nosniff" });

  /* Referrer-Policy: 10 */
  const rp = h["referrer-policy"] ?? null;
  const last = rp?.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).pop();
  if (!rp) add({ name: "Referrer-Policy", value: null, state: "missing", points: 0, max: 10, note: "Browsers use their default; older ones send full page addresses to other sites.", fix: "Send Referrer-Policy: strict-origin-when-cross-origin" });
  else if (last === "unsafe-url" || last === "no-referrer-when-downgrade" || last === "origin-when-cross-origin") add({ name: "Referrer-Policy", value: rp, state: "weak", points: 4, max: 10, note: `${last} still sends full addresses to other sites.`, fix: "Use strict-origin-when-cross-origin." });
  else add({ name: "Referrer-Policy", value: rp, state: "good", points: 10, max: 10, note: "Other sites see at most your domain." });

  /* Permissions-Policy: 10 */
  const pp = h["permissions-policy"] ?? null;
  add(pp
    ? { name: "Permissions-Policy", value: pp, state: "good", points: 10, max: 10, note: "Browser features you don't use are switched off." }
    : { name: "Permissions-Policy", value: null, state: "missing", points: 0, max: 10, note: "A script on the page could ask for the camera, microphone or location.", fix: "Send Permissions-Policy: camera=(), microphone=(), geolocation=()" });

  /* Cross-Origin-Opener-Policy: 5 */
  const coop = h["cross-origin-opener-policy"] ?? null;
  add(coop && /same-origin/i.test(coop)
    ? { name: "Cross-Origin-Opener-Policy", value: coop, state: "good", points: 5, max: 5, note: "Pages you open can't reach back into this window." }
    : { name: "Cross-Origin-Opener-Policy", value: coop, state: coop ? "weak" : "missing", points: 0, max: 5, note: "Windows this page opens (or that open it) can interact with it.", fix: "Send Cross-Origin-Opener-Policy: same-origin-allow-popups (or same-origin)." });

  const leaks = [["server", "Server"], ["x-powered-by", "X-Powered-By"], ["x-aspnet-version", "X-AspNet-Version"], ["x-aspnetmvc-version", "X-AspNetMvc-Version"]]
    .filter(([k]) => h[k] && (k !== "server" || /\d/.test(h[k])))
    .map(([k, name]) => ({ name, value: h[k] }));
  const obsolete = h["x-xss-protection"] && !/^0/.test(h["x-xss-protection"].trim())
    ? [{ name: "X-XSS-Protection", value: h["x-xss-protection"], note: "Modern browsers ignore it and the old filter caused its own bugs. Remove it or set it to 0; CSP does this job now." }]
    : [];

  const score = Math.max(0, checks.reduce((n, c) => n + c.points, 0) - Math.min(10, leaks.length * 5));
  const grade = score >= 95 ? "A+" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";
  return { grade, score, checks, leaks, obsolete };
}
