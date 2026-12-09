"use client";

import { useMemo, useState } from "react";
import { COUNTRIES, countryOf, guessCountry } from "@/lib/serp/country";
import type { Intent, KeywordReport } from "@/lib/serp/keywords";
import { ideaMarkdown, ideaTags, type BlogIdea, type BlogIdeas } from "@/lib/serp/blog-ld";
import { callTool, Chip, ErrorNote, isProblem, Working, type Problem } from "./checkers";
import { Field, Output, type Ctx } from "./tools";
import { topicsFrom } from "@/lib/serp/suggest";

/* Keyword research: what people search around a topic (Google autocomplete, related searches, People also ask),
   how hard page one looks, the searches the site already shows up for (Search Console, when connected), and AI blog
   ideas built to beat page one, each with an outline, FAQ and paste-ready tags. Server: lib/serp/keywords.ts and
   blog-ideas.ts. */

type GscRow = { query: string; clicks: number; impressions: number; pos: number };
type KwReply = { report: KeywordReport; gsc: GscRow[] | null };
type IdeasReply = BlogIdeas & { origin: string; name: string };

const INTENT: Record<Intent, { label: string; tone: "ok" | "warn" | "bad" | "na" }> = {
  learn: { label: "Learn", tone: "na" },
  compare: { label: "Compare", tone: "warn" },
  buy: { label: "Ready to buy", tone: "ok" },
  local: { label: "Local", tone: "ok" },
};
const SHOWN = 25;
const VIEWS = ["all", "questions", "buy", "compare", "local", "learn"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = { all: "All", questions: "Questions", buy: "Ready to buy", compare: "Compare", local: "Local", learn: "Learn" };

const hostOf = (raw: string) => {
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};
const n0 = (n: number) => n.toLocaleString("en-US");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function download(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function KeywordTool({ ctx }: { ctx: Ctx }) {
  const topics = useMemo(() => topicsFrom(ctx), [ctx]);
  const [seed, setSeed] = useState("");
  const [site, setSite] = useState(ctx?.url ?? "");
  const [country, setCountry] = useState(() => guessCountry(ctx?.host ?? ""));
  const [picked, setPicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [res, setRes] = useState<KwReply | null>(null);

  const onSite = (v: string) => {
    setSite(v);
    if (!picked) setCountry(guessCountry(hostOf(v)));
  };
  const check = async (q: string) => {
    setBusy(true);
    setErr(null);
    const r = await callTool<KwReply>({ tool: "keywords", query: q, url: site, country });
    if (isProblem(r)) setErr(r);
    else setRes(r);
    setBusy(false);
  };
  const run = (e: React.FormEvent) => {
    e.preventDefault();
    void check(seed);
  };
  const pickSeed = (q: string) => {
    setSeed(q);
    void check(q);
    document.getElementById("kw-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="tcheck">
      <form id="kw-form" className="tform rk-form" onSubmit={run}>
        <Field label="Topic or search to research">{(id) => <input id={id} type="text" placeholder="e.g. teeth whitening" value={seed} onChange={(e) => setSeed(e.target.value)} maxLength={100} required />}</Field>
        {topics.length > 0 && (
          <div className="kw-topics">
            <span>From your site:</span>
            {topics.map((t) => <button key={t} type="button" className="rk-chip" data-gate onClick={() => pickSeed(t)}>{t}</button>)}
          </div>
        )}
        <div className="rk-row">
          <Field label="Your website (optional)">{(id) => <input id={id} type="text" inputMode="url" placeholder="https://example.com" value={site} onChange={(e) => onSite(e.target.value)} />}</Field>
          <Field label="Google in">
            {(id) => (
              <select id={id} value={country} onChange={(e) => { setCountry(e.target.value); setPicked(true); }}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            )}
          </Field>
          <button className="btn" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Researching…" : "Find keywords"}</button>
        </div>
      </form>
      <ErrorNote p={err} />
      {busy && !res && <Working label="Collecting what people search around this topic…" />}
      {res && <Result key={`${res.report.seed}|${res.report.country}`} res={res} site={site} ctx={ctx} onSeed={pickSeed} />}
    </div>
  );
}

function Result({ res, site, ctx, onSeed }: { res: KwReply; site: string; ctx: Ctx; onSeed: (q: string) => void }) {
  const { report: r, gsc } = res;
  const [view, setView] = useState<View>("all");
  const [all, setAll] = useState(false);
  const where = countryOf(r.country).name;
  const count = (v: View) => (v === "all" ? r.keywords.length : v === "questions" ? r.questions.length : r.keywords.filter((k) => k.intent === v).length);
  const list = view === "questions" ? r.questions.map((q) => ({ text: q, intent: "learn" as Intent })) : view === "all" ? r.keywords : r.keywords.filter((k) => k.intent === view);
  const d = r.difficulty;
  const csv = ["keyword,intent", ...r.keywords.map((k) => `"${k.text.replace(/"/g, '""')}",${k.intent}`)].join("\n");

  return (
    <section className="tres kw" aria-label="Keyword results" aria-live="polite">
      <div className="kw-head">
        <div className={`kw-diff ${d ? d.label.toLowerCase() : "none"}`}>
          {d ? (
            <>
              <span className="kw-score"><b>{d.score}</b><small>/100</small></span>
              <span className="kw-diff-txt">
                <b>{d.label} to rank for “{r.seed}”</b>
                <small>Our estimate from page one of Google in {where}, not Google&apos;s own number.</small>
              </span>
            </>
          ) : (
            <span className="kw-diff-txt">
              <b>Keywords for “{r.seed}”</b>
              <small>{r.serpNote ?? "Page one isn't available right now, so there's no difficulty estimate."}</small>
            </span>
          )}
        </div>
        {d && <ul className="kw-reasons">{d.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}
        {r.fetchedAt && (
          <p className="tnote">
            {r.engine === "brave" ? "Page one from Brave Search (our backup this month). " : ""}
            Page one checked {r.stale ? <b>on {day(r.fetchedAt)} (saved: this month&apos;s free checks are used up)</b> : day(r.fetchedAt)}. Suggestions come from Google&apos;s autocomplete. Free tools can&apos;t show monthly search numbers; use the order and wording as your guide.
          </p>
        )}
      </div>

      {gsc && gsc.length > 0 && (
        <div className="kw-gsc">
          <h3 className="rk-h">You already show up for these (Search Console, last 28 days)</h3>
          <div className="crawl-wrap">
            <table className="crawl rk-table">
              <thead><tr><th>Search</th><th>Position</th><th>Clicks</th><th>Times shown</th></tr></thead>
              <tbody>
                {gsc.map((g) => (
                  <tr key={g.query}>
                    <td data-l="Search"><b>{g.query}</b></td>
                    <td data-l="Position">{g.pos.toFixed(1)}</td>
                    <td data-l="Clicks">{n0(g.clicks)}</td>
                    <td data-l="Times shown">{n0(g.impressions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tnote">Positions between 8 and 20 with many views are the quickest wins: a better title or a stronger section can move them to page one.</p>
        </div>
      )}

      <div>
        <div className="kw-list-head">
          <h3 className="rk-h">{r.keywords.length} related searches</h3>
          {r.keywords.length > 0 && <button type="button" className="kw-csv" data-gate onClick={() => download(csv, `keywords-${r.seed.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`)}>Download CSV</button>}
        </div>
        <div className="bl-tabs" role="group" aria-label="Filter keywords">
          {VIEWS.filter((v) => v === "all" || count(v) > 0).map((v) => (
            <button key={v} type="button" className={view === v ? "on" : ""} aria-pressed={view === v} onClick={() => { setView(v); setAll(false); }}>{VIEW_LABEL[v]} <b>{count(v)}</b></button>
          ))}
        </div>
        {list.length ? (
          <>
          <ul className="kw-list">
            {(all ? list : list.slice(0, SHOWN)).map((k) => (
              <li key={k.text}>
                <span className="kw-text">{k.text}</span>
                {view !== "questions" && <Chip tone={INTENT[k.intent].tone}>{INTENT[k.intent].label}</Chip>}
                <button type="button" className="kw-go" onClick={() => onSeed(k.text)} aria-label={`Research “${k.text}”`}>Research</button>
              </li>
            ))}
          </ul>
          {!all && list.length > SHOWN && <button type="button" className="kw-csv kw-more" onClick={() => setAll(true)}>Show all {list.length}</button>}
          </>
        ) : (
          <p className="tnote">Google suggested nothing more for this one. Try a shorter, more general topic.</p>
        )}
      </div>

      {r.top.length > 0 && (
        <details className="hdr-raw">
          <summary>Who ranks on page one ({r.top.length})</summary>
          <ol className="rk-list">
            {r.top.map((o) => (
              <li key={o.url}>
                <span className="rk-pos">{o.pos}</span>
                <span className="rk-hit"><a href={o.url} target="_blank" rel="noopener noreferrer">{o.title || o.host}</a><small>{o.host}</small></span>
              </li>
            ))}
          </ol>
        </details>
      )}

      <Ideas seed={r.seed} country={r.country} site={site} ctx={ctx} />
    </section>
  );
}

/** "Blog ideas": one AI call for posts built to beat page one, each with an outline, FAQ and tags to paste. */
function Ideas({ seed, country, site, ctx }: { seed: string; country: string; site: string; ctx: Ctx }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [res, setRes] = useState<IdeasReply | null>(null);
  const run = async () => {
    setBusy(true);
    setErr(null);
    const x = await callTool<IdeasReply>({ tool: "blog-ideas", query: seed, url: site, country, name: ctx?.name ?? "" });
    if (isProblem(x)) setErr(x);
    else setRes(x);
    setBusy(false);
  };
  return (
    <div className="rk-gap kw-ideas">
      <div className="rk-gap-head">
        <div>
          <h3 className="rk-h">Blog post ideas to rank for “{seed}”</h3>
          <p className="tnote">AI reads page one and what people ask, then plans posts that cover the same ground plus what the current results miss.{site ? "" : " Add your website above to get tags with your own address."}</p>
        </div>
        {!res && <button type="button" className="btn" onClick={run} disabled={busy || !site.trim()} aria-busy={busy} title={site.trim() ? undefined : "Add your website first"}>{busy ? "Writing ideas…" : "Get blog ideas"}</button>}
      </div>
      <ErrorNote p={err} />
      {busy && <Working label="Planning posts from page one and the questions people ask…" />}
      {res && (
        <>
          {res.mock && <p className="tnote"><b>Sample ideas:</b> add an OpenAI key to get real ones.</p>}
          <div className="kw-idea-list">
            {res.ideas.map((idea, i) => <IdeaCard key={idea.slug + i} idea={idea} site={{ origin: res.origin, name: res.name }} open={i === 0} />)}
          </div>
          <p className="tnote">Check every fact, price and claim before you publish. Then use the Google rank checker on the post&apos;s target search a few weeks after it goes live.</p>
        </>
      )}
    </div>
  );
}

function IdeaCard({ idea, site, open }: { idea: BlogIdea; site: { origin: string; name: string }; open: boolean }) {
  const [tab, setTab] = useState<"outline" | "tags" | "markdown">("outline");
  return (
    <details className="kw-idea" open={open}>
      <summary>
        <span className="kw-idea-t">{idea.title}</span>
        <span className="kw-idea-m"><Chip tone={INTENT[idea.intent].tone}>{INTENT[idea.intent].label}</Chip> {idea.keyword}</span>
      </summary>
      <p className="kw-angle">{idea.angle}</p>
      <p className="tnote"><b>Meta description:</b> {idea.metaDescription}</p>
      <div className="bl-tabs" role="group" aria-label="Show">
        {(["outline", "tags", "markdown"] as const).map((t) => (
          <button key={t} type="button" className={tab === t ? "on" : ""} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === "outline" ? "Outline" : t === "tags" ? "Tags + JSON-LD" : "Markdown"}</button>
        ))}
      </div>
      {tab === "outline" && (
        <div className="kw-outline">
          {idea.outline.map((s) => (
            <div key={s.h2}>
              <b>{s.h2}</b>
              {s.points.length > 0 && <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>}
            </div>
          ))}
          {idea.faq.length > 0 && (
            <div>
              <b>FAQ</b>
              <ul>{idea.faq.map((f) => <li key={f.q}><i>{f.q}</i> {f.a}</li>)}</ul>
            </div>
          )}
        </div>
      )}
      {tab === "tags" && <Output text={ideaTags(idea, site)} filename={`${idea.slug}-head.html`} />}
      {tab === "markdown" && <Output text={ideaMarkdown(idea)} filename={`${idea.slug}.md`} />}
    </details>
  );
}
