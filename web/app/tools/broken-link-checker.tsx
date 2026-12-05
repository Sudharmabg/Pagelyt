"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { bareHost, brokenCsv, crawlable, linkKey, linkRows, toCheck, type CheckedLink, type LinkPage, type LinkRow } from "@/lib/tools/broken-links";
import type { LinkStatus } from "@/lib/tools/links";
import { BROKEN_LINKS } from "@/lib/tools/limits";
import { callTool, Chip, ErrorNote, isProblem, Verdict, type Problem } from "./checkers";
import { Field, Output, type Ctx } from "./tools";

/* Broken link checker. The browser drives it in two stages: crawl the site's own pages in batches (link-crawl),
   queueing the internal links each page has, then check every other address those pages link to (link-check),
   up to the plan's caps. Classification and grouping are in lib/tools/broken-links.ts. */

type Caps = { pages: number; links: number };
type Plan = { paid: boolean; brokenLinks: Caps };
type Stage = "crawl" | "check" | "done";
type View = "broken" | "redirect" | "blocked" | "all";

const VIEWS: [View, string][] = [["broken", "Broken"], ["redirect", "Redirects"], ["blocked", "Couldn't verify"], ["all", "All"]];
const n = (x: number) => x.toLocaleString("en-GB");

function short(u: string, host: string) {
  try {
    const x = new URL(u);
    return bareHost(x.hostname) === host ? x.pathname + x.search || "/" : u.replace(/^https?:\/\//, "");
  } catch {
    return u;
  }
}

function startUrl(raw: string): URL | null {
  const s = raw.trim();
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return /\./.test(u.hostname) ? u : null;
  } catch {
    return null;
  }
}

function StatusChip({ r }: { r: LinkRow }) {
  if (r.state === "unchecked") return <Chip tone="na">Not checked</Chip>;
  const tone = r.state === "broken" ? "bad" : r.state === "redirect" ? "warn" : r.state === "blocked" ? "na" : "ok";
  const label = r.state === "blocked" && !r.status ? "Skipped" : r.status ? String(r.status) : "No answer";
  return <Chip tone={tone}>{label}{r.state === "redirect" ? " · moved" : ""}</Chip>;
}

function Sources({ r, host }: { r: LinkRow; host: string }) {
  const first = r.sources.slice(0, 2);
  const rest = r.sources.slice(2);
  const item = (s: LinkRow["sources"][number]) => (
    <li key={s.page}>
      <a href={s.page} target="_blank" rel="noopener noreferrer nofollow">{short(s.page, host)}</a>
      {s.text && <small> “{s.text}”</small>}
    </li>
  );
  return (
    <>
      <ul className="bl-src">{first.map(item)}</ul>
      {rest.length > 0 && (
        <details className="bl-more">
          <summary>{rest.length} more page{rest.length === 1 ? "" : "s"}</summary>
          <ul className="bl-src">{rest.map(item)}</ul>
        </details>
      )}
    </>
  );
}

export function BrokenLinkChecker({ ctx }: { ctx: Ctx }) {
  const [url, setUrl] = useState(ctx?.origin ?? "");
  const [stage, setStage] = useState<Stage | null>(null);
  const [err, setErr] = useState<Problem | null>(null);
  const [host, setHost] = useState("");
  const [pages, setPages] = useState<LinkPage[]>([]);
  const [checked, setChecked] = useState<Map<string, CheckedLink>>(new Map());
  const [state, setState] = useState({ queued: 0, toCheck: 0, caps: BROKEN_LINKS.free as Caps, paid: false, stopped: false });
  const [view, setView] = useState<View>("broken");
  const stop = useRef(false);
  const busy = stage === "crawl" || stage === "check";

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    const start = startUrl(url);
    if (!start) return setErr({ error: "Enter a website address such as https://example.com" });
    stop.current = false;
    setErr(null);
    setPages([]);
    setChecked(new Map());
    setView("broken");
    let site = bareHost(start.hostname);
    setHost(site);
    setStage("crawl");
    const plan = await callTool<Plan>({ tool: "plan" });
    if (isProblem(plan)) {
      setStage(null);
      return setErr(plan);
    }
    const caps = plan.brokenLinks;
    setState({ queued: 1, toCheck: 0, caps, paid: plan.paid, stopped: false });

    /* Stage 1: the site's own pages */
    const queue: string[] = [];
    const seen = new Set<string>();
    const enqueue = (u: string) => {
      const k = linkKey(u);
      if (seen.has(k) || !crawlable(k, site)) return;
      seen.add(k);
      queue.push(k);
    };
    enqueue(start.href);
    const done: LinkPage[] = [];
    let failed = false;
    while (queue.length && done.length < caps.pages && !stop.current && !failed) {
      const batches: string[][] = [];
      let room = caps.pages - done.length;
      while (queue.length && room > 0 && batches.length < BROKEN_LINKS.parallel) {
        const b = queue.splice(0, Math.min(BROKEN_LINKS.pageBatch, room));
        room -= b.length;
        batches.push(b);
      }
      const results = await Promise.all(batches.map((urls) => callTool<{ pages: LinkPage[] }>({ tool: "link-crawl", host: site, urls })));
      for (const r of results) {
        if (isProblem(r)) {
          setErr(r);
          failed = true;
          continue;
        }
        for (const p of r.pages) {
          // The start page moved to another domain (example.com → example.co.uk): crawl that site instead.
          if (done.length === 0 && p.final && bareHost(new URL(p.final).hostname) !== site) {
            site = bareHost(new URL(p.final).hostname);
            setHost(site);
            enqueue(p.final);
          }
          if (p.final) seen.add(linkKey(p.final));
          done.push(p);
          p.links.forEach((l) => l.kind === "link" && enqueue(l.href));
        }
      }
      setPages([...done]);
      setState((s) => ({ ...s, queued: queue.length }));
    }
    const stoppedEarly = stop.current;

    /* Stage 2: every other address those pages link to */
    const map = new Map<string, CheckedLink>();
    if (!failed && !stop.current) {
      setStage("check");
      const todo = toCheck(done, map).slice(0, caps.links);
      setState((s) => ({ ...s, toCheck: todo.length }));
      while (todo.length && !stop.current && !failed) {
        const batches: string[][] = [];
        while (todo.length && batches.length < BROKEN_LINKS.parallel) batches.push(todo.splice(0, BROKEN_LINKS.linkBatch));
        const results = await Promise.all(batches.map((urls) => callTool<{ links: LinkStatus[] }>({ tool: "link-check", urls })));
        for (const r of results) {
          if (isProblem(r)) {
            setErr(r);
            failed = true;
            continue;
          }
          for (const l of r.links) map.set(linkKey(l.url), { status: l.status, final: l.final, blocked: l.blocked });
        }
        setChecked(new Map(map));
      }
    }
    setState((s) => ({ ...s, stopped: stoppedEarly || stop.current }));
    setStage("done");
  };

  const rows = useMemo(() => linkRows(pages, checked, host), [pages, checked, host]);
  const count = (v: View) => (v === "all" ? rows.length : rows.filter((r) => r.state === v).length);
  const broken = count("broken");
  const unchecked = rows.filter((r) => r.state === "unchecked").length;
  const shown = rows
    .filter((r) => view === "all" || r.state === view)
    .sort((a, b) => Number(b.internal) - Number(a.internal) || b.sources.length - a.sources.length)
    .slice(0, 500);
  const pageCapped = stage === "done" && !state.stopped && pages.length >= state.caps.pages && state.queued > 0;

  return (
    <div className="tcheck">
      <form className="tform trow" onSubmit={run}>
        <Field label="Website to check">{(id) => <input id={id} type="text" inputMode="url" placeholder="https://example.com" value={url} onChange={(e) => setUrl(e.target.value)} required />}</Field>
        {busy ? (
          <button className="btn outline" type="button" onClick={() => (stop.current = true)}>Stop and show results</button>
        ) : (
          <button className="btn" type="submit">Find broken links</button>
        )}
      </form>
      <p className="tnote">We start from the address you enter, follow the links between your pages, then check every link and image they contain, on your site and others. Free accounts check up to {BROKEN_LINKS.free.pages} pages and {BROKEN_LINKS.free.links} links; paid plans {BROKEN_LINKS.paid.pages} pages and {n(BROKEN_LINKS.paid.links)} links.</p>
      <ErrorNote p={err} />
      {stage && (
        <section className="tres" aria-label="Broken link results" aria-live="polite">
          {stage === "crawl" && (
            <div className="tprog" role="status">
              <span>Crawling pages: <b>{pages.length}</b> of up to {n(state.caps.pages)} · {state.queued} waiting</span>
              <progress max={state.caps.pages} value={pages.length} />
            </div>
          )}
          {stage === "check" && (
            <div className="tprog" role="status">
              <span>Checking links: <b>{checked.size}</b> of {n(state.toCheck)} · {pages.length} pages crawled</span>
              <progress max={Math.max(1, state.toCheck)} value={checked.size} />
            </div>
          )}
          {stage === "done" && (
            <Verdict tone={broken ? "bad" : count("redirect") ? "warn" : "ok"} big={broken} title={broken ? `broken link${broken === 1 ? "" : "s"} found` : "No broken links found"}>
              {n(pages.length)} page{pages.length === 1 ? "" : "s"} crawled, {n(rows.length - unchecked)} address{rows.length - unchecked === 1 ? "" : "es"} checked on <b>{host}</b>.
            </Verdict>
          )}
          {rows.length > 0 && (
            <>
              <div className="bl-tabs" role="group" aria-label="Show">
                {VIEWS.map(([v, label]) => (
                  <button key={v} type="button" className={view === v ? "on" : ""} aria-pressed={view === v} onClick={() => setView(v)}>
                    {label} <b>{n(count(v))}</b>
                  </button>
                ))}
              </div>
              {view === "blocked" && <p className="tnote">These sites turned our checker away (often LinkedIn, Instagram or a firewall) or we don&apos;t open them (private addresses). They usually work for visitors, but open them yourself to be sure.</p>}
              {view === "redirect" && <p className="tnote">These work but redirect. Pointing links straight at the final address saves visitors a hop; it matters most for links between your own pages.</p>}
              {shown.length > 0 ? (
                <div className="crawl-wrap">
                  <table className="crawl tstack tstack-bl">
                    <thead>
                      <tr><th>Address</th><th>Status</th><th>Found on</th></tr>
                    </thead>
                    <tbody>
                      {shown.map((r) => (
                        <tr key={r.url}>
                          <td title={r.url}>
                            <a href={r.url} target="_blank" rel="noopener noreferrer nofollow">{short(r.url, host)}</a>
                            <small>{r.kind === "image" ? "Image" : r.internal ? "Your site" : "Other site"}{r.state === "redirect" && r.final ? ` → ${short(r.final, host)}` : ""}</small>
                          </td>
                          <td><StatusChip r={r} /></td>
                          <td><Sources r={r} host={host} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="tnote">{busy ? "Nothing here yet." : view === "broken" ? "No broken links or images on the pages we checked." : "Nothing in this list."}</p>
              )}
              {count(view) > shown.length && <p className="tnote">Showing the first {shown.length} of {n(count(view))}.</p>}
            </>
          )}
          {stage === "done" && broken > 0 && (
            <div className="pad-top">
              <p className="tnote"><b>Every broken link, page by page</b>, ready for a spreadsheet.</p>
              <Output text={brokenCsv(rows)} filename="broken-links.csv" scroll />
            </div>
          )}
          {stage === "done" && pages.length === 1 && rows.length === 0 && <p className="terr" role="alert">The page had no links we could read. If the site builds its menus with JavaScript, its raw HTML has no links to follow.</p>}
          {pageCapped && <p className="tnote">Stopped at your limit of {n(state.caps.pages)} pages with {state.queued} more waiting.{!state.paid && ` Paid plans crawl up to ${n(BROKEN_LINKS.paid.pages)}.`}</p>}
          {stage === "done" && unchecked > 0 && <p className="tnote">{n(unchecked)} address{unchecked === 1 ? " wasn't" : "es weren't"} checked{state.stopped ? " because you stopped early" : `: your plan checks ${n(state.caps.links)} links per run`}.{!state.paid && !state.stopped && ` Paid plans check up to ${n(BROKEN_LINKS.paid.links)}.`}</p>}
          {stage === "done" && <p className="tnote">Fixing them? See <Link href="/fix/broken-links">how to fix broken links</Link>: update the link, or redirect the old address to the closest page.</p>}
        </section>
      )}
    </div>
  );
}
