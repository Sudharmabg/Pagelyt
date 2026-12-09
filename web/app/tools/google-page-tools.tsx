"use client";

import Link from "next/link";
import { useState } from "react";
import { COUNTRIES, countryOf, guessCountry } from "@/lib/serp/country";
import { samePage, type LookupReport } from "@/lib/serp/lookup-core";
import { callTool, Chip, ErrorNote, isProblem, Verdict, Working, type Problem } from "./checkers";
import { Field, type Ctx } from "./tools";

/* Two tools on one lookup (`page-lookup`: a site: search for the page beside its own tags, lib/serp/lookup.ts):
   - SnippetChecker: the title and description Google actually shows, against the page's own tags.
   - IndexChecker: is the page in Google's results, what could keep it out, and which other pages of the site are. */

type Inspection = { verdict: string; coverage: string | null; lastCrawl: string | null; googleCanonical: string | null };
type Reply = { report: LookupReport; inspection: Inspection | null; gscConnected: boolean };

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

/** The form and request both tools share. */
function useLookup(ctx: Ctx) {
  const [url, setUrl] = useState(ctx?.url ?? "");
  const [country, setCountry] = useState(() => guessCountry(ctx?.host ?? ""));
  const [picked, setPicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [res, setRes] = useState<Reply | null>(null);
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await callTool<Reply>({ tool: "page-lookup", url, country });
    if (isProblem(r)) setErr(r);
    else setRes(r);
    setBusy(false);
  };
  const form = (button: string, working: string) => (
    <form className="tform" onSubmit={run}>
      <div className="rk-row">
        <Field label="Page to check">{(id) => <input id={id} type="text" inputMode="url" placeholder="https://example.com/page" value={url} onChange={(e) => { setUrl(e.target.value); if (!picked) setCountry(guessCountry(hostOf(e.target.value))); }} required />}</Field>
        <Field label="Google in">
          {(id) => (
            <select id={id} value={country} onChange={(e) => { setCountry(e.target.value); setPicked(true); }}>
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          )}
        </Field>
        <button className="btn" type="submit" disabled={busy} aria-busy={busy}>{busy ? working : button}</button>
      </div>
    </form>
  );
  return { busy, err, res, form };
}

function Checked({ r, snippet }: { r: LookupReport; snippet?: boolean }) {
  return (
    <p className="tnote">
      {r.engine === "brave" ? <><b>From Brave Search</b>, our backup while this month&apos;s Google checks are used up; Google may differ. </> : null}
      Checked {r.stale ? <b>on {day(r.fetchedAt)} (saved result: this month&apos;s free checks are used up)</b> : day(r.fetchedAt)} with a <code>site:</code> search in {countryOf(r.country).name}.{snippet ? " Google can show a different title or snippet for different searches; this is the one for your page's own address." : ""}
    </p>
  );
}

function Others({ r, title }: { r: LookupReport; title: string }) {
  if (!r.others.length) return null;
  return (
    <details className="hdr-raw" open={!r.result}>
      <summary>{title} ({r.others.length})</summary>
      <ol className="rk-list">
        {r.others.map((o) => (
          <li key={o.url}>
            <span className="rk-pos">{o.pos}</span>
            <span className="rk-hit"><a href={o.url} target="_blank" rel="noopener noreferrer">{o.title || path(o.url)}</a><small>{path(o.url)}</small></span>
          </li>
        ))}
      </ol>
    </details>
  );
}

/* ---------------- Google title & snippet checker ---------------- */
const TITLE_LABEL = { same: ["ok", "Used as written"], "brand-added": ["ok", "Site name added"], cut: ["warn", "Cut off"], rewritten: ["bad", "Rewritten"] } as const;
const DESC_LABEL = { same: ["ok", "Your description"], partial: ["warn", "Mixed with page text"], replaced: ["warn", "Page text instead"], "no-meta": ["warn", "No meta description"] } as const;

export function SnippetChecker({ ctx }: { ctx: Ctx }) {
  const { busy, err, res, form } = useLookup(ctx);
  const r = res?.report;
  const c = r?.compare;
  return (
    <div className="tcheck">
      {form("Compare with Google", "Asking Google…")}
      <ErrorNote p={err} />
      {busy && !res && <Working label="Finding your page on Google and reading its tags…" />}
      {r && (
        <section className="tres rk" aria-label="Title and snippet results" aria-live="polite">
          {!r.meta.ok && <p className="terr" role="alert">{r.meta.error}. We can still show what Google has.</p>}
          {r.result && c ? (
            <Verdict tone={c.title === "rewritten" ? "bad" : c.title === "cut" || c.description !== "same" ? "warn" : "ok"} title={c.title === "rewritten" ? "Google rewrote your title" : c.title === "cut" ? "Google cuts your title short" : c.description !== "same" ? "Your title shows; the description doesn't" : "Google shows your title and description"}>
              <span className="tres-url">{path(r.result.url)}</span>
            </Verdict>
          ) : r.result ? (
            <Verdict tone="warn" title="Google shows this page, but we couldn't read its tags"><span className="tres-url">{path(r.result.url)}</span></Verdict>
          ) : (
            <Verdict tone="bad" title="Google didn't show this page">
              It may not be indexed yet, so there&apos;s no title or snippet to compare. <Link href="/tools/google-index-checker">Check why with the index checker</Link>.
            </Verdict>
          )}
          <Checked r={r} snippet />
          {r.result && (
            <div className="gp-cmp">
              <div className="gp-card gp-google">
                <span className="gp-k">Google shows</span>
                <small className="gp-url">{path(r.result.url)}</small>
                <b className="gp-title">{r.result.title || "(no title)"}</b>
                <span className="gp-desc">{r.result.snippet || "(no snippet)"}</span>
                {c && <span className="gp-chips"><Chip tone={TITLE_LABEL[c.title][0]}>Title: {TITLE_LABEL[c.title][1]}</Chip><Chip tone={DESC_LABEL[c.description][0]}>{DESC_LABEL[c.description][1]}</Chip></span>}
              </div>
              <div className="gp-card">
                <span className="gp-k">Your page&apos;s tags</span>
                <small className="gp-url">&lt;title&gt; · {r.meta.title.length} characters</small>
                <b className="gp-title">{r.meta.title || "(no title tag)"}</b>
                <span className="gp-desc">{r.meta.description || "(no meta description)"}</span>
                {r.meta.h1 && <small className="gp-h1">H1: {r.meta.h1}</small>}
              </div>
            </div>
          )}
          {c && (
            <ul className="tissues rk-points">
              {c.notes.map((n) => <li key={n.text}><Chip tone={n.tone}>{n.tone === "ok" ? "Fine" : n.tone === "bad" ? "Fix" : "Improve"}</Chip> {n.text}</li>)}
            </ul>
          )}
          {c && c.title !== "same" && c.title !== "brand-added" && <p className="tnote">Rewrite the title in the <Link href="/tools/serp-preview">search preview tool</Link> to see how it fits, then check again after Google has recrawled the page (often a few days to a few weeks).</p>}
          <Others r={r} title="Other pages of your site in the same results" />
        </section>
      )}
    </div>
  );
}

/* ---------------- Is my page on Google? ---------------- */
export function IndexChecker({ ctx }: { ctx: Ctx }) {
  const { busy, err, res, form } = useLookup(ctx);
  const r = res?.report;
  const insp = res?.inspection;
  const checks: { tone: "ok" | "warn" | "bad" | "na"; label: string; text: string }[] = [];
  if (r) {
    const m = r.meta;
    checks.push(m.ok ? { tone: "ok", label: "Loads", text: `The page answers ${m.status ?? 200}.` } : { tone: "bad", label: "Doesn't load", text: `${m.error ?? "We couldn't load it"}. Google can't index a page it can't load.` });
    if (m.ok && !samePage(m.url, r.url)) checks.push({ tone: "warn", label: "Redirects", text: `This address redirects to ${path(m.url)}. Google indexes the address it ends up on, so check and link to that one.` });
    if (m.ok) {
      checks.push(m.noindex ? { tone: "bad", label: "noindex", text: "The page tells search engines not to index it (a robots meta tag or X-Robots-Tag header). Remove noindex if it should be on Google." } : { tone: "ok", label: "Indexable", text: "No noindex tag or header." });
      if (m.canonical) {
        let abs = m.canonical;
        try {
          abs = new URL(m.canonical, m.url).href;
        } catch {
          /* keep as written */
        }
        checks.push(samePage(abs, m.url) ? { tone: "ok", label: "Canonical", text: "Points to itself." } : { tone: "warn", label: "Canonical elsewhere", text: `Its canonical tag points to ${path(abs)}, so Google is asked to index that page instead.` });
      }
    }
    if (insp) {
      const ok = insp.verdict === "PASS";
      checks.push({ tone: ok ? "ok" : "bad", label: "Search Console", text: `${ok ? "Google says this page is indexed" : "Google says this page isn't indexed"}${insp.coverage ? ` (${insp.coverage})` : ""}${insp.lastCrawl ? `. Last crawled ${day(insp.lastCrawl)}` : ""}.${insp.googleCanonical && m.ok && !samePage(insp.googleCanonical, m.url) ? ` Google chose ${path(insp.googleCanonical)} as the main version.` : ""}` });
    } else if (!res?.gscConnected) checks.push({ tone: "na", label: "Search Console", text: "Connect Google Search Console to your Pagelyt site to see Google's own index status for your pages." });
  }
  const on = !!r?.result;
  return (
    <div className="tcheck">
      {form("Check Google", "Searching Google…")}
      <ErrorNote p={err} />
      {busy && !res && <Working label="Searching Google for your page…" />}
      {r && (
        <section className="tres rk" aria-label="Index results" aria-live="polite">
          <Verdict tone={on ? "ok" : "bad"} title={on ? "This page is on Google" : "Google didn't show this page"}>
            {on ? <>Google shows it as: <b>{r.result!.title}</b></> : <>A <code>site:</code> search for <span className="tres-url">{path(r.url)}</span> didn&apos;t return it.</>}
          </Verdict>
          <Checked r={r} />
          <ul className="tissues rk-points">
            {checks.map((x) => <li key={x.label}><Chip tone={x.tone}>{x.label}</Chip> {x.text}</li>)}
          </ul>
          {!on && (
            <div className="gp-next">
              <b>Next steps</b>
              <ol>
                <li>New page? Google can take days to weeks. In Search Console, use URL Inspection → Request indexing.</li>
                <li>Add the page to your sitemap and link to it from pages that are already on Google.</li>
                <li>Make sure it has enough of its own content; Google skips thin or duplicate pages.</li>
              </ol>
              <p className="tnote"><code>site:</code> results are a quick sample, not a full list. Search Console is the only exact answer.</p>
            </div>
          )}
          <Others r={r} title={on ? "Other pages of your site Google shows" : "Pages of your site Google does show"} />
        </section>
      )}
    </div>
  );
}
