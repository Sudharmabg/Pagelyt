"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Suggestion } from "@/lib/serp/suggest";
import { COUNTRIES, countryOf, guessCountry } from "@/lib/serp/country";
import type { GapPoint, Signals } from "@/lib/serp/gap";
import type { GscMatch, RankReport } from "@/lib/serp/rank";
import { callTool, Chip, ErrorNote, isProblem, Verdict, Working, type Problem } from "./checkers";
import { Field, type Ctx } from "./tools";

/* Google rank checker: where a site shows up for any search, page one as searchers see it, what else Google shows
   there, and (on request) why the results above it rank higher. Live results come from our server
   (lib/serp, 7-day shared cache); Search Console's own numbers are added when the site is connected. */

type RankReply = { report: RankReport; gsc: GscMatch | null };
type GapReply = { me: Signals; rivals: Signals[]; points: GapPoint[] };

const hostOf = (raw: string) => {
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const path = (u: string) => {
  try {
    const x = new URL(u);
    return x.hostname.replace(/^www\./, "") + (x.pathname === "/" ? "" : decodeURI(x.pathname));
  } catch {
    return u;
  }
};
const n0 = (n: number) => n.toLocaleString("en-US");

/** `start` (dashboard): a search to put in the box and check straight away; `suggest`: "Try" chips under the form. */
export function RankChecker({ ctx, start, suggest }: { ctx: Ctx; start?: string; suggest?: Suggestion[] }) {
  const [site, setSite] = useState(ctx?.url ?? "");
  const [query, setQuery] = useState(start ?? "");
  const [country, setCountry] = useState(() => guessCountry(ctx?.host ?? ""));
  const [picked, setPicked] = useState(false); // the visitor chose a country: stop guessing it from the site
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [res, setRes] = useState<RankReply | null>(null);

  const onSite = (v: string) => {
    setSite(v);
    if (!picked) setCountry(guessCountry(hostOf(v)));
  };

  const check = async (q: string) => {
    setBusy(true);
    setErr(null);
    const r = await callTool<RankReply>({ tool: "rank", url: site, query: q, country });
    if (isProblem(r)) setErr(r);
    else setRes(r);
    setBusy(false);
  };
  const run = (e: React.FormEvent) => {
    e.preventDefault();
    void check(query);
  };
  // Opened from a suggestion: check it once, on arrival (the dashboard remounts this with a new key per search).
  const started = useRef(false);
  useEffect(() => {
    if (!start || started.current) return;
    const t = window.setTimeout(() => {
      started.current = true;
      void check(start);
    }, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);
  /** A related search or question: put it in the box and check it. */
  const tryQuery = (q: string) => {
    setQuery(q);
    void check(q);
    document.getElementById("rk-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="tcheck">
      <form id="rk-form" className="tform rk-form" onSubmit={run}>
        <Field label="Search people type into Google">{(id) => <input id={id} type="text" placeholder="e.g. teeth whitening in pune" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100} required />}</Field>
        <div className="rk-row">
          <Field label="Your website">{(id) => <input id={id} type="text" inputMode="url" placeholder="https://example.com" value={site} onChange={(e) => onSite(e.target.value)} required />}</Field>
          <Field label="Google in">
            {(id) => (
              <select id={id} value={country} onChange={(e) => { setCountry(e.target.value); setPicked(true); }}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            )}
          </Field>
          <button className="btn" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Checking Google…" : "Check my rank"}</button>
        </div>
      </form>
      {suggest && suggest.length > 0 && !res && !busy && (
        <p className="rk-try">
          <span>Try:</span>
          {suggest.map((x) => <button key={x.query} type="button" className="rk-chip" onClick={() => tryQuery(x.query)}>{x.query}</button>)}
        </p>
      )}
      <ErrorNote p={err} />
      {busy && !res && <Working label="Reading Google's results, page by page…" />}
      {res && <Result key={`${res.report.query}|${res.report.country}|${res.report.host}`} res={res} site={site} onQuery={tryQuery} />}
    </div>
  );
}

function Result({ res, site, onQuery }: { res: RankReply; site: string; onQuery: (q: string) => void }) {
  const { report: r, gsc } = res;
  const where = countryOf(r.country).name;
  const found = r.position != null;
  const tone = !found ? "bad" : r.position! <= 3 ? "ok" : r.position! <= 10 ? "ok" : "warn";
  const pageNo = found ? Math.ceil(r.position! / 10) : 0;
  const title = !found
    ? `${r.host} isn't in the top ${r.depth || 30} for this search`
    : r.position! <= 3 ? `You're in the top 3 on Google` : r.position! <= 10 ? `You're on page one of Google` : `You're on page ${pageNo} of Google`;
  const f = r.features;
  const extras = [
    f.aiOverview && "AI Overview",
    f.featuredSnippet && "Featured snippet",
    f.localPack && "Map results",
    f.questions.length > 0 && "People also ask",
    f.videos && "Videos",
  ].filter(Boolean) as string[];

  return (
    <section className="tres rk" aria-label="Rank results" aria-live="polite">
      <Verdict tone={tone} big={found ? <>#{r.position}</> : <>30+</>} title={title}>
        “{r.query}” in {where}. {found && r.url ? <>Ranking page: <a className="tres-url" href={r.url} target="_blank" rel="noopener noreferrer">{path(r.url)}</a></> : "Searchers would have to go past page three to find you."}
      </Verdict>

      <p className="tnote">
        {r.engine === "brave" ? <><b>These are Brave Search results</b>, our backup while Google checks are used up this month; Google&apos;s order can differ. </> : null}
        Checked {r.stale ? <b>on {day(r.fetchedAt)} (saved result: this month&apos;s free checks are used up)</b> : day(r.fetchedAt)} from a signed-out browser in {where}. Google personalises results, so what you see when you search yourself may differ.
      </p>

      {gsc && (
        <div className="rk-gsc" aria-label="Search Console">
          <span className="rk-gsc-t">Search Console, last {gsc.days} days</span>
          <span><b>{gsc.position.toFixed(1)}</b><small>average position</small></span>
          <span><b>{n0(gsc.clicks)}</b><small>clicks</small></span>
          <span><b>{n0(gsc.impressions)}</b><small>times shown</small></span>
        </div>
      )}

      {r.others.length > 0 && (
        <p className="tnote">Also ranking from your site: {r.others.map((o, i) => <span key={o.url}>{i ? ", " : ""}#{o.pos} <a href={o.url} target="_blank" rel="noopener noreferrer">{path(o.url)}</a></span>)}. Two of your pages competing for one search can hold both back.</p>
      )}

      {extras.length > 0 && (
        <div className="rk-extras">
          <b>Also on the results page:</b>
          {extras.map((x) => <Chip key={x} tone="na">{x}</Chip>)}
          <small>These sit above or between the normal results and take clicks from them.</small>
        </div>
      )}

      {r.top.length > 0 && (
        <div>
          <h3 className="rk-h">Page one for “{r.query}”</h3>
          <ol className="rk-list">
            {r.top.map((o) => {
              const me = r.url === o.url || hostOf(o.url) === r.host || hostOf(o.url).endsWith(`.${r.host}`);
              return (
                <li key={o.url} className={me ? "me" : undefined}>
                  <span className="rk-pos">{o.pos}</span>
                  <span className="rk-hit">
                    <a href={o.url} target="_blank" rel="noopener noreferrer">{o.title || path(o.url)}</a>
                    <small>{path(o.url)}{me ? " · you" : ""}</small>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {(!found || r.position! > 1) && <Gap r={r} site={site} />}

      {(f.questions.length > 0 || r.related.length > 0) && (
        <div className="rk-more">
          {f.questions.length > 0 && (
            <div>
              <h3 className="rk-h">People also ask</h3>
              <p className="tnote">Answer these on your page (a short heading and a direct answer each) to win more of this search.</p>
              <ul className="rk-chips">{f.questions.map((q) => <li key={q}><button type="button" className="rk-chip" onClick={() => onQuery(q)}>{q}</button></li>)}</ul>
            </div>
          )}
          {r.related.length > 0 && (
            <div>
              <h3 className="rk-h">Related searches</h3>
              <ul className="rk-chips">{r.related.map((q) => <li key={q}><button type="button" className="rk-chip" onClick={() => onQuery(q)}>{q}</button></li>)}</ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** "Why do they rank above me?": reads the owner's page and up to 5 results above it. */
function Gap({ r, site }: { r: RankReport; site: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [gap, setGap] = useState<GapReply | null>(null);
  const above = r.top.filter((o) => (r.position == null || o.pos < r.position) && hostOf(o.url) !== r.host && !hostOf(o.url).endsWith(`.${r.host}`)).slice(0, 5);
  if (!above.length) return null;

  const run = async () => {
    setBusy(true);
    setErr(null);
    const x = await callTool<GapReply>({ tool: "rank-gap", query: r.query, page: r.url ?? site, urls: above.map((o) => o.url) });
    if (isProblem(x)) setErr(x);
    else setGap(x);
    setBusy(false);
  };

  const rows = gap ? [{ ...gap.me, label: "Your page" }, ...gap.rivals.map((s, i) => ({ ...s, label: `#${above[i]?.pos ?? i + 1}` }))] : [];
  return (
    <div className="rk-gap">
      <div className="rk-gap-head">
        <div>
          <h3 className="rk-h">Why {r.position == null ? "they rank" : "the results above you rank"} higher</h3>
          <p className="tnote">We read {r.url ? "your ranking page" : "your page"} and the top {above.length} result{above.length === 1 ? "" : "s"} above it, and point out where yours differs.</p>
        </div>
        {!gap && <button type="button" className="btn" onClick={run} disabled={busy} aria-busy={busy}>{busy ? "Reading pages…" : "Compare with them"}</button>}
      </div>
      <ErrorNote p={err} />
      {busy && <Working label={`Reading your page and ${above.length} competitor${above.length === 1 ? "" : "s"}…`} />}
      {gap && (
        <>
          {gap.points.length ? (
            <ul className="tissues rk-points">
              {gap.points.map((p) => <li key={p.text}><Chip tone={p.tone === "ok" ? "ok" : p.tone}>{p.tone === "ok" ? "Strength" : p.tone === "bad" ? "Big gap" : "Gap"}</Chip> {p.text}</li>)}
            </ul>
          ) : (
            <p className="tnote">Nothing on the page itself clearly sets them apart. At this point rankings usually come down to links from other sites, how long each site has been trusted on the topic, and speed: <Link href="/">run a full scan</Link> to check your speed and technical health.</p>
          )}
          <div className="crawl-wrap">
            <table className="crawl rk-table">
              <thead>
                <tr><th>Page</th><th>Words</th><th>Subheadings</th><th>Search in title</th><th>Search in H1</th><th>Markup</th></tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <tr key={s.url + i} className={i === 0 ? "me" : undefined}>
                    <td data-l="Page"><b>{s.label}</b><small>{path(s.url)}</small></td>
                    {s.ok ? (
                      <>
                        <td data-l="Words">{n0(s.words)}</td>
                        <td data-l="Subheadings">{s.headings}</td>
                        <td data-l="Search in title">{s.titleMatch ? "Yes" : "No"}</td>
                        <td data-l="Search in H1">{s.h1Match ? "Yes" : "No"}</td>
                        <td data-l="Markup">{s.schema.length ? s.schema.slice(0, 4).join(", ") : "None"}</td>
                      </>
                    ) : (
                      <td colSpan={5} data-l="Status">{s.error ?? "Couldn't be read"}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tnote">This compares what&apos;s on each page. Links from other sites and how long a site has been trusted on a topic also matter, and no tool outside Google can see them fully.</p>
        </>
      )}
    </div>
  );
}
