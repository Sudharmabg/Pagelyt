"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { DmarcReport, EmailAuthReport, Issue, SpfNode, SpfReport } from "@/lib/tools/email-auth";
import { gradeHeaders } from "@/lib/tools/headers";
import { parseLlms } from "@/lib/tools/llms";
import type { LinkStatus } from "@/lib/tools/links";
import { LLMS_LINKS } from "@/lib/tools/limits";
import { callTool, Chip, ErrorNote, isProblem, Verdict, Working, type Problem } from "./checkers";
import { Field, Output, type Ctx } from "./tools";

/* Phase 1 checkers: SPF and DMARC (one server call, two pages), the llms.txt validator and the security headers
   checker. Parsing and grading run in the browser (lib/tools/llms.ts, headers.ts); the server only fetches. */

const LEVEL = { error: ["bad", "Error"], warn: ["warn", "Warning"], info: ["na", "Note"] } as const;

function Issues({ list }: { list: Issue[] }) {
  if (!list.length) return null;
  return (
    <ul className="tissues">
      {list.map((i) => (
        <li key={i.text}>
          <Chip tone={LEVEL[i.level][0]}>{LEVEL[i.level][1]}</Chip> {i.text}
          {i.fix && <small>{i.fix}</small>}
        </li>
      ))}
    </ul>
  );
}

/* ---------------- SPF and DMARC ---------------- */

function useEmailAuth(ctx: Ctx) {
  const [domain, setDomain] = useState(ctx?.host ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [rep, setRep] = useState<EmailAuthReport | null>(null);
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await callTool<{ report: EmailAuthReport }>({ tool: "email-auth", domain });
    if (isProblem(r)) setErr(r);
    else setRep(r.report);
    setBusy(false);
  };
  return { domain, setDomain, busy, err, rep, run };
}

function DomainForm({ s, label }: { s: ReturnType<typeof useEmailAuth>; label: string }) {
  return (
    <form className="tform trow" onSubmit={s.run}>
      <Field label="Domain or email address">{(id) => <input id={id} type="text" inputMode="email" autoCapitalize="off" spellCheck={false} placeholder="example.com" value={s.domain} onChange={(e) => s.setDomain(e.target.value)} required />}</Field>
      <button className="btn" type="submit" disabled={s.busy} aria-busy={s.busy}>{s.busy ? "Looking up DNS…" : label}</button>
    </form>
  );
}

const termTone = (kind: string, q: string): "ok" | "bad" | "warn" | "na" => (kind === "all" ? (q === "+" ? "bad" : q === "?" ? "warn" : "ok") : kind === "ptr" ? "warn" : "na");

function SpfTree({ n, top }: { n: SpfNode; top?: boolean }) {
  return (
    <li>
      <span className="spf-node">
        <b>{n.domain}</b>
        {n.record ? <Chip tone="na">{n.own} lookup{n.own === 1 ? "" : "s"}{n.children.length ? ` · ${n.total} in all` : ""}</Chip> : <Chip tone={top ? "na" : "bad"}>{n.error}</Chip>}
        {n.record && n.error && <Chip tone="bad">{n.error}</Chip>}
      </span>
      {n.record && !top && <code className="spf-sub">{n.record}</code>}
      {n.children.length > 0 && (
        <ul>
          {n.children.map((c) => <SpfTree key={c.domain} n={c} />)}
        </ul>
      )}
    </li>
  );
}

function SpfBody({ spf }: { spf: SpfReport }) {
  const none = !spf.records.length;
  return (
    <>
      {spf.records[0] && (
        <div className="spf-rec" aria-label="Your SPF record, part by part">
          {spf.records[0].split(/\s+/).map((t, i) => {
            const m = t.match(/^([+\-~?]?)([a-z0-9]+)/i);
            return <span key={i} className={`spf-t ${i === 0 ? "v" : termTone((m?.[2] ?? "").toLowerCase(), m?.[1] || "+")}`}>{t}</span>;
          })}
        </div>
      )}
      <Issues list={spf.issues} />
      {spf.suggested && (
        <div className="pad-top">
          <p className="tnote"><b>{none ? "Suggested record to publish" : "Corrected record"}</b>: a TXT record on {spf.domain}. Check it lists every service that sends your mail before you publish it.</p>
          <Output text={spf.suggested} filename="spf.txt" />
        </div>
      )}
      {spf.tree && (spf.tree.children.length > 0 || spf.tree.own > 0) && (
        <details className="spf-tree" open={spf.lookups > 7}>
          <summary>DNS lookups, include by include ({spf.lookups} of 10)</summary>
          <ul><SpfTree n={spf.tree} top /></ul>
        </details>
      )}
    </>
  );
}

const POLICY_STEPS: ["none" | "quarantine" | "reject", string][] = [
  ["none", "Monitor: reports only"],
  ["quarantine", "Failing mail goes to spam"],
  ["reject", "Failing mail is refused"],
];

function DmarcBody({ d, org }: { d: DmarcReport; org: string }) {
  return (
    <>
      {d.record && <code className="spf-rec mono">{d.record}</code>}
      {d.policy && (
        <ol className="dm-ladder" aria-label="DMARC policy steps">
          {POLICY_STEPS.map(([p, text]) => (
            <li key={p} className={p === d.policy ? "on" : POLICY_STEPS.findIndex((x) => x[0] === p) < POLICY_STEPS.findIndex((x) => x[0] === d.policy) ? "done" : ""}>
              <b>p={p}</b>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      )}
      <Issues list={d.issues} />
      {d.tags.length > 0 && (
        <div className="crawl-wrap">
          <table className="crawl tstack tstack-kv">
            <thead>
              <tr><th>Tag</th><th>Value</th><th>What it means</th></tr>
            </thead>
            <tbody>
              {d.tags.map((t) => (
                <tr key={t.tag + t.value}>
                  <td><b>{t.tag}</b></td>
                  <td className="mono">{t.value}</td>
                  <td>{t.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!d.record && !d.unknown && (
        <div className="pad-top">
          <p className="tnote"><b>Record to publish</b>: a TXT record named <code>_dmarc</code> on {org}. It only monitors, so nothing is blocked while you read the reports.</p>
          <Output text={`v=DMARC1; p=none; rua=mailto:dmarc@${org}`} filename="dmarc.txt" />
        </div>
      )}
    </>
  );
}

/** The other record, in a small panel with a link to its own checker. */
function Side({ rep, show }: { rep: EmailAuthReport; show: "spf" | "dmarc" }) {
  const tone = show === "spf" ? rep.spf.verdict : rep.dmarc.verdict;
  const text = show === "spf"
    ? rep.spf.records.length ? `SPF record found · ${rep.spf.lookups} of 10 lookups` : "No SPF record"
    : rep.dmarc.record ? `DMARC policy p=${rep.dmarc.policy ?? "?"}` : "No DMARC record";
  return (
    <aside className="tside">
      <Chip tone={tone === "ok" ? "ok" : tone}>{tone === "ok" ? "OK" : tone === "warn" ? "Check" : "Fix"}</Chip>
      <span>{text}{show === "dmarc" && rep.dkim && `, DKIM ${rep.dkim.length ? `found (${rep.dkim.join(", ")})` : "not found at common selectors"}`}</span>
      <Link href={show === "spf" ? "/tools/spf-checker" : "/tools/dmarc-checker"}>{show === "spf" ? "Open the SPF checker" : "Open the DMARC checker"}</Link>
    </aside>
  );
}

export function SpfChecker({ ctx }: { ctx: Ctx }) {
  const s = useEmailAuth(ctx);
  const spf = s.rep?.spf;
  return (
    <div className="tcheck">
      <DomainForm s={s} label="Check SPF" />
      <ErrorNote p={s.err} />
      {s.busy && !s.rep && <Working label="Reading the SPF record and every include…" />}
      {s.rep && spf && (
        <section className="tres" aria-label="SPF results" aria-live="polite">
          <Verdict
            tone={spf.verdict}
            big={spf.records.length ? <>{spf.lookups}<small>/10</small></> : undefined}
            title={spf.unknown ? "Couldn't read the SPF record" : !spf.records.length ? "No SPF record found" : spf.verdict === "ok" ? "SPF record is valid" : spf.verdict === "warn" ? "SPF works, with warnings" : "SPF record has errors"}
          >
            {spf.records.length ? `DNS lookups used for ${spf.domain}. Receivers stop at 10.` : spf.domain}
            {s.rep.mx.length > 0 && ` Mail servers: ${s.rep.mx.slice(0, 2).join(", ")}${s.rep.mx.length > 2 ? "…" : ""}.`}
          </Verdict>
          <SpfBody spf={spf} />
          <Side rep={s.rep} show="dmarc" />
        </section>
      )}
    </div>
  );
}

export function DmarcChecker({ ctx }: { ctx: Ctx }) {
  const s = useEmailAuth(ctx);
  const d = s.rep?.dmarc;
  return (
    <div className="tcheck">
      <DomainForm s={s} label="Check DMARC" />
      <ErrorNote p={s.err} />
      {s.busy && !s.rep && <Working label="Reading the DMARC record…" />}
      {s.rep && d && (
        <section className="tres" aria-label="DMARC results" aria-live="polite">
          <Verdict
            tone={d.verdict}
            big={d.policy ?? undefined}
            title={d.unknown ? "Couldn't read the DMARC record" : !d.record ? "No DMARC record found" : d.policy === "reject" ? "Spoofed mail is refused" : d.policy === "quarantine" ? "Spoofed mail goes to spam" : "Monitoring only: spoofed mail still arrives"}
          >
            {d.record ? `Record at _dmarc.${d.from}` : s.rep.domain}
          </Verdict>
          <DmarcBody d={d} org={s.rep.org} />
          {s.rep.dkim && (
            <p className="tnote">
              <Chip tone={s.rep.dkim.length ? "ok" : "warn"}>DKIM</Chip>{" "}
              {s.rep.dkim.length ? `Key found at selector ${s.rep.dkim.join(", ")}.` : "No DKIM key at the common selectors we tried. Your provider may use another name; check its DKIM settings, because DMARC passes far more reliably with DKIM than with SPF alone."}
            </p>
          )}
          <Side rep={s.rep} show="spf" />
        </section>
      )}
    </div>
  );
}

/* ---------------- llms.txt validator ---------------- */

type LlmsFile = { origin: string; url: string; status: number; type: string; bytes: number; html: boolean; text: string; full: number };

export function LlmsValidator({ ctx }: { ctx: Ctx }) {
  const [site, setSite] = useState(ctx?.origin ?? "");
  const [text, setText] = useState("");
  const [file, setFile] = useState<LlmsFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [links, setLinks] = useState<Record<string, LinkStatus>>({});
  const [checking, setChecking] = useState(false);
  const [cap, setCap] = useState<number>(LLMS_LINKS.free);

  const load = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setLinks({});
    const r = await callTool<LlmsFile>({ tool: "llms", url: site });
    if (isProblem(r)) setErr(r);
    else {
      setFile(r);
      setText(r.text);
    }
    setBusy(false);
  };

  const rep = useMemo(() => (text.trim() ? parseLlms(text, file ? `${file.origin}/llms.txt` : undefined) : null), [text, file]);

  const checkLinks = async () => {
    if (!rep) return;
    setChecking(true);
    setErr(null);
    const plan = await callTool<{ llmsLinks: number }>({ tool: "plan" });
    const max = isProblem(plan) ? LLMS_LINKS.free : plan.llmsLinks;
    setCap(max);
    const todo = [...new Set(rep.links.map((l) => l.url))].filter((u) => /^https?:\/\//.test(u)).slice(0, max);
    for (let i = 0; i < todo.length; i += LLMS_LINKS.batch) {
      const r = await callTool<{ links: LinkStatus[] }>({ tool: "links", urls: todo.slice(i, i + LLMS_LINKS.batch) });
      if (isProblem(r)) {
        setErr(r);
        break;
      }
      setLinks((m) => ({ ...m, ...Object.fromEntries(r.links.map((l) => [l.url, l])) }));
    }
    setChecking(false);
  };

  const checked = Object.values(links);
  const bad = checked.filter((l) => l.status === 0 || l.status >= 400).length;
  const typeOk = file && /text\/(plain|markdown)/i.test(file.type);

  return (
    <div className="tgrid">
      <div className="tform">
        <form onSubmit={load}>
          <Field label="Website" hint="We load its live /llms.txt into the editor.">
            {(id) => (
              <div className="tinline">
                <input id={id} type="text" inputMode="url" placeholder="https://example.com" value={site} onChange={(e) => setSite(e.target.value)} required />
                <button className="btn" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Loading…" : "Check llms.txt"}</button>
              </div>
            )}
          </Field>
        </form>
        <ErrorNote p={err} />
        {file && (
          <ul className="tfacts">
            <li><Chip tone={file.status === 200 && !file.html ? "ok" : "bad"}>{file.status === 200 && !file.html ? "Found" : file.html ? "Web page" : file.status || "No answer"}</Chip> /llms.txt {file.html && "returns an HTML page, not a text file."}{file.status !== 200 && !file.html && <> <Link href="/tools/llms-txt-generator">Create one</Link></>}</li>
            {file.status === 200 && !file.html && <li><Chip tone={typeOk ? "ok" : "warn"}>{file.type.split(";")[0] || "No type"}</Chip> {typeOk ? "Served as text" : "Serve it as text/plain or text/markdown"} · {(file.bytes / 1024).toFixed(1)} KB</li>}
            <li><Chip tone={file.full === 200 ? "ok" : "na"}>{file.full === 200 ? "Found" : "None"}</Chip> /llms-full.txt (optional: your full content in one file)</li>
          </ul>
        )}
        <Field label="llms.txt" hint="Or paste a file here. Results update as you type.">{(id) => <textarea id={id} rows={12} className="mono" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder={"# Your site name\n> One sentence on what you do.\n\n## Key pages\n- [Pricing](https://example.com/pricing): plans and prices"} />}</Field>
      </div>
      <div className="tres" aria-live="polite">
        {busy && !rep && <Working label="Fetching /llms.txt…" />}
        {rep && (
          <>
            <Verdict tone={rep.verdict} big={<>{rep.links.length}<small> links</small></>} title={rep.verdict === "ok" ? "The file follows the llms.txt format" : rep.verdict === "warn" ? "Valid, with things to improve" : "The file doesn't follow the format"}>
              {rep.title ? `${rep.title} · ${rep.sections.length} section${rep.sections.length === 1 ? "" : "s"}` : "No title found"}
            </Verdict>
            {rep.summary && <p className="tnote"><b>Summary:</b> {rep.summary}</p>}
            {rep.issues.length > 0 && (
              <ul className="tissues">
                {rep.issues.map((i, k) => (
                  <li key={k}><Chip tone={LEVEL[i.level][0]}>{i.line ? `Line ${i.line}` : LEVEL[i.level][1]}</Chip> {i.text}</li>
                ))}
              </ul>
            )}
            {rep.links.length > 0 && (
              <>
                <div className="tinline pad-top">
                  <button className="btn ghost" type="button" data-gate onClick={checkLinks} disabled={checking} aria-busy={checking}>{checking ? "Opening links…" : `Test ${Math.min(rep.links.length, cap) === 1 ? "the link" : `${Math.min(rep.links.length, cap)} links`}`}</button>
                  {checked.length > 0 && !checking && <span className="tnote">{bad ? `${bad} of ${checked.length} don't load.` : `All ${checked.length} load.`}</span>}
                </div>
                <div className="crawl-wrap">
                  <table className="crawl tstack tstack-llms">
                    <thead>
                      <tr><th>Section</th><th>Link</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {rep.sections.flatMap((s) => s.links.map((l) => {
                        const st = links[l.url];
                        return (
                          <tr key={`${l.line}`}>
                            <td>{s.name}</td>
                            <td title={l.url}><b>{l.name}</b><small>{l.url}</small></td>
                            <td>{!st ? <small>Not checked</small> : <Chip tone={st.status >= 200 && st.status < 400 ? (st.final ? "warn" : "ok") : "bad"}>{st.status || "No answer"}{st.final ? " · redirects" : ""}</Chip>}</td>
                          </tr>
                        );
                      }))}
                    </tbody>
                  </table>
                </div>
                {rep.links.length > cap && <p className="tnote">The first {cap} links are checked on your plan.</p>}
              </>
            )}
            <p className="tnote">Need to fix it? The <Link href="/tools/llms-txt-generator">llms.txt generator</Link> builds a valid file from a simple form.</p>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- Security headers checker ---------------- */

type HeadersReply = { url: string; status: number; https: boolean; headers: Record<string, string>; chain: { url: string; status: number }[] };
const STATE = { good: ["ok", "Good"], weak: ["warn", "Weak"], missing: ["bad", "Missing"] } as const;

export function HeadersChecker({ ctx }: { ctx: Ctx }) {
  const [url, setUrl] = useState(ctx?.url ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [res, setRes] = useState<HeadersReply | null>(null);
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await callTool<HeadersReply>({ tool: "headers", url });
    if (isProblem(r)) setErr(r);
    else setRes(r);
    setBusy(false);
  };
  const g = useMemo(() => (res ? gradeHeaders(res.headers, res.https) : null), [res]);
  return (
    <div className="tcheck">
      <form className="tform trow" onSubmit={run}>
        <Field label="Page to check">{(id) => <input id={id} type="text" inputMode="url" placeholder="https://example.com" value={url} onChange={(e) => setUrl(e.target.value)} required />}</Field>
        <button className="btn" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Reading headers…" : "Check headers"}</button>
      </form>
      <ErrorNote p={err} />
      {busy && !res && <Working label="Requesting the page and reading its headers…" />}
      {res && g && (
        <section className="tres" aria-label="Security headers results" aria-live="polite">
          <Verdict tone={g.score >= 85 ? "ok" : g.score >= 55 ? "warn" : "bad"} big={g.grade} title={`Score ${g.score} out of 100`}>
            {g.checks.filter((c) => c.state === "missing").length ? `${g.checks.filter((c) => c.state === "missing").length} missing, ${g.checks.filter((c) => c.state === "weak").length} weak. ` : ""}
            <span className="tres-url">{res.url}</span>
          </Verdict>
          {res.chain.length > 1 && <p className="tnote">Redirected {res.chain.length - 1} time{res.chain.length > 2 ? "s" : ""}; these are the headers of the final page (HTTP {res.status}).</p>}
          <div className="crawl-wrap">
            <table className="crawl hdr-t tstack">
              <thead>
                <tr><th>Header</th><th>Result</th><th>What we found</th></tr>
              </thead>
              <tbody>
                {g.checks.map((c) => (
                  <tr key={c.name}>
                    <td><b>{c.name}</b><small>{c.points} / {c.max} points</small></td>
                    <td><Chip tone={STATE[c.state][0]}>{STATE[c.state][1]}</Chip></td>
                    <td>
                      {c.value && <code className="hdr-v">{c.value}</code>}
                      <span>{c.note}</span>
                      {c.fix && c.state !== "good" && <small>{c.fix}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(g.leaks.length > 0 || g.obsolete.length > 0) && (
            <ul className="tissues">
              {g.leaks.map((l) => <li key={l.name}><Chip tone="warn">Leak</Chip> <b>{l.name}: {l.value}</b>. Software names and versions help attackers look up known flaws.<small>Hide the version (or the whole header) in your server settings.</small></li>)}
              {g.obsolete.map((o) => <li key={o.name}><Chip tone="na">Obsolete</Chip> <b>{o.name}: {o.value}</b>. {o.note}</li>)}
            </ul>
          )}
          <p className="tnote">
            <Link href="/tools/security-headers-generator">Generate the missing headers</Link> for Netlify, Vercel, Nginx or Apache. Headers can differ from page to page, so check your key pages too.
          </p>
          <details className="hdr-raw">
            <summary>All response headers ({Object.keys(res.headers).length})</summary>
            <pre className="mono">{Object.entries(res.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}</pre>
          </details>
        </section>
      )}
    </div>
  );
}
