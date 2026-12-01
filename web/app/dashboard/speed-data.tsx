"use client";

import { useMemo } from "react";
import { Gauge, LineChart, ListChecks, Monitor, RefreshCw, Smartphone, Zap } from "lucide-react";
import { findingKey } from "@/lib/scan/score";
import type { Finding } from "@/lib/scan/types";
import { findingsOn } from "@/lib/google/gsc-insights";
import { CWV, LIMITS, METRICS, METRIC_NAMES, METRIC_SHORT, cwv, direction, felt, fmtMetric, latest, realImpact, trendOf, type CruxData, type CruxMetric, type CruxPage, type CruxRecord, type RealImpact } from "@/lib/google/crux-insights";
import { DataTable, FindingLink, FindingList, PageLink, PanelHead, n0, pct } from "./google-kit";
import { Busy, Skeleton } from "./google-data";
import type { GoogleState } from "./use-google";

/* The Speed tab in ★ Google data: real-user speed from the Chrome UX Report. The whole site on phones and desktops
   (pass or fail on Core Web Vitals, each metric's split of good / needs work / poor visits), about six months of
   weekly trend, the top pages' phone numbers and the speed issues real visitors feel. Needs no Google sign-in. */

const RATE_NAME = { good: "Good", ni: "Needs work", poor: "Poor" } as const;

export function SpeedTab({ g, findings }: { g: GoogleState; findings: Finding[] }) {
  const s = g.status!;
  const c = s.cruxCache;
  const d = c?.data ?? null;
  if (!s.cruxOn) return <p className="panel sec-empty">Real-user speed isn&rsquo;t set up on this server yet (see DEPLOY.md, Chrome UX Report).</p>;
  if (!d && (g.busy === "load" || g.busy === "refresh" || g.busy === "cruxrefresh" || !c)) return <Skeleton label="Loading real-user speed from Google…" />;
  return (
    <>
      {c?.error && <p className="panel gd-note bad" role="alert">{c.error}</p>}
      {d ? <SpeedView d={d} findings={findings} /> : <p className="panel sec-empty">No real-user speed numbers yet.</p>}
      <div className="gd-foot">
        <p className="panel-note">
          From the Chrome UX Report: what real Chrome visitors experienced, the 75th percentile over each 28-day window, updated weekly by Google. {c?.fetchedAt ? `Checked ${new Date(c.fetchedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.` : ""}
        </p>
        <button type="button" className="dash-btn" disabled={g.busy === "cruxrefresh"} onClick={() => void g.refreshCrux()}>
          <RefreshCw aria-hidden="true" /> {g.busy === "cruxrefresh" ? "Refreshing…" : "Refresh"}
        </button>
        {g.busy === "cruxrefresh" && <Busy label="Asking Google…" />}
      </div>
    </>
  );
}

function SpeedView({ d, findings }: { d: CruxData; findings: Finding[] }) {
  const speed = useMemo(() => findings.map((f) => ({ f, i: realImpact(f, d) })).filter((x): x is { f: Finding; i: RealImpact } => !!x.i), [findings, d]);
  const noSite = !d.site.phone && !d.site.desktop;
  return (
    <>
      <section className="panel" aria-label="Core Web Vitals for real visitors">
        <PanelHead icon={Gauge} title={<>Core Web Vitals, real visitors</>} note={<>Google ranks pages on these numbers from real Chrome visitors, not on a lab test. A site passes when LCP, INP and CLS are all &ldquo;good&rdquo; for 75% of visits.</>} />
        {noSite ? (
          <p className="panel-note">Google doesn&rsquo;t have enough Chrome visits to {d.origin} to publish real-user numbers yet. Until it does, the lab test in the report&rsquo;s Speed section is the best guide.</p>
        ) : (
          <div className="gd-cwv-grid">
            <Verdict rec={d.site.phone} icon={Smartphone} label="Phones" />
            <Verdict rec={d.site.desktop} icon={Monitor} label="Desktops" />
          </div>
        )}
      </section>

      {d.site.phone && (
        <section className="panel" aria-label="Six-month trend">
          <PanelHead icon={LineChart} title={<>Trend on phones</>} note={<>Each point is a 28-day window, a week apart. The dashed lines are Google&rsquo;s &ldquo;good&rdquo; and &ldquo;poor&rdquo; limits.</>} />
          <div className="gd-cwv-trends">
            {METRICS.map((m) => <Trend key={m} rec={d.site.phone!} m={m} />)}
          </div>
        </section>
      )}

      <PagesPanel d={d} findings={findings} />

      <section className="panel" aria-label="Speed issues real visitors feel">
        <PanelHead icon={Zap} title={<>Speed issues real visitors feel</>} note={<>This report&rsquo;s speed issues, matched with the real-user metric each one affects. Fix the ones marked first: those are the ones slowing down real visits.</>} />
        <DataTable
          rows={speed}
          rowKey={(x) => findingKey(x.f)}
          file="speed-issues-real-users"
          limit={10}
          cols={[
            { label: "Issue", get: (x) => x.f.title, cell: (x) => <FindingLink f={x.f} />, wrap: true },
            { label: "Metric", get: (x) => METRIC_SHORT[x.i.metric], cell: (x) => <span title={METRIC_NAMES[x.i.metric]}>{METRIC_SHORT[x.i.metric]}</span> },
            { label: "Whole site", get: (x) => x.i.site, cell: (x) => (x.i.site ? <Rated r={x.i.site} /> : "–") },
            { label: "Measured pages over “good”", get: (x) => x.i.failing, cell: (x) => (x.i.measured ? `${x.i.failing} of ${x.i.measured}` : "–"), cls: (x) => (x.i.failing ? "bad" : undefined) },
            { label: "Real visitors feel it", get: (x) => (felt(x.i) ? 1 : 0), cell: (x) => (felt(x.i) ? <span className="gd-pill bad">Yes</span> : <span className="gd-pill ok">Not now</span>) },
          ]}
          sort={{ col: 4 }}
          empty={<p className="panel-note">This report has no open speed issues.</p>}
        />
      </section>
    </>
  );
}

function Rated({ r }: { r: "good" | "ni" | "poor" }) {
  return <span className={`gd-pill ${r === "good" ? "ok" : r === "poor" ? "bad" : ""}`}>{RATE_NAME[r]}</span>;
}

function Verdict({ rec, icon: Icon, label }: { rec: CruxRecord | null; icon: React.ElementType; label: string }) {
  const v = cwv(rec);
  return (
    <div className="gd-cwv">
      <div className="gd-cwv-h">
        <Icon aria-hidden="true" />
        <b>{label}</b>
        {v == null ? <span className="gd-pill mute">Not enough data</span> : v.pass ? <span className="gd-pill ok">Passes</span> : <span className="gd-pill bad">Fails: {v.failing.map((m) => METRIC_SHORT[m]).join(", ")}</span>}
      </div>
      {rec && (
        <ul className="gd-cwv-list">
          {METRICS.map((m) => {
            const l = latest(rec, m);
            if (!l) return null;
            const t = trendOf(rec, m);
            const dir = t ? direction(m, t.now, t.month) : null;
            const good = l.good ?? 0, poor = l.poor ?? 0, ni = Math.max(0, 1 - good - poor);
            return (
              <li key={m}>
                <span className="gd-cwv-m" title={METRIC_NAMES[m]}>{METRIC_SHORT[m]}{CWV.includes(m) ? "" : <small> extra</small>}</span>
                <b className={`gd-cwv-v ${l.rating}`}>{fmtMetric(m, l.p75)}</b>
                <span className="gd-cwv-bar" role="img" aria-label={`${pct(good)} good, ${pct(ni)} needs work, ${pct(poor)} poor`}>
                  <i className="good" style={{ width: `${good * 100}%` }} />
                  <i className="ni" style={{ width: `${ni * 100}%` }} />
                  <i className="poor" style={{ width: `${poor * 100}%` }} />
                </span>
                <span className={`gd-cwv-d ${dir ?? ""}`}>{dir === "worse" ? "↑ worse" : dir === "better" ? "↓ better" : dir === "same" ? "steady" : ""}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** One metric's weekly 75th percentile as a small line chart with the good / poor limits. */
function Trend({ rec, m }: { rec: CruxRecord; m: CruxMetric }) {
  const s = rec.metrics[m];
  const l = latest(rec, m);
  if (!s || !l) return null;
  const W = 300, H = 90, P = 6;
  const vals = s.p75;
  const [good, poor] = LIMITS[m];
  const max = Math.max(poor * 1.1, ...vals.filter((v): v is number => v != null));
  const x = (i: number) => P + (i / Math.max(1, vals.length - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  let path = "";
  vals.forEach((v, i) => {
    if (v == null) return;
    path += `${path && vals[i - 1] != null ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
  });
  const first = rec.dates.find((_, i) => vals[i] != null);
  return (
    <figure className="gd-cwv-trend">
      <figcaption>
        <span title={METRIC_NAMES[m]}>{METRIC_SHORT[m]}</span>
        <b className={`gd-cwv-v ${l.rating}`}>{fmtMetric(m, l.p75)}</b>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${METRIC_NAMES[m]} on phones from ${first ?? "the first week"} to ${l.date}: now ${fmtMetric(m, l.p75)}`}>
        <line className="lim good" x1={P} x2={W - P} y1={y(good)} y2={y(good)} />
        <line className="lim poor" x1={P} x2={W - P} y1={y(poor)} y2={y(poor)} />
        <path d={path} className={`ln ${l.rating}`} />
        <circle cx={x(vals.length - 1 - [...vals].reverse().findIndex((v) => v != null))} cy={y(l.p75)} r="3.5" className={`dot ${l.rating}`} />
      </svg>
      <p className="gd-cwv-dates"><span>{first ?? ""}</span><span>{l.date}</span></p>
    </figure>
  );
}

function PagesPanel({ d, findings }: { d: CruxData; findings: Finding[] }) {
  const speedOn = (url: string) => findingsOn(url, findings).filter((f) => f.module === "performance");
  const cell = (m: CruxMetric) =>
    function MetricCell(p: CruxPage) {
      const l = latest(p.rec, m);
      return l ? <b className={`gd-cwv-v ${l.rating}`}>{fmtMetric(m, l.p75)}</b> : "–";
    };
  const measured = d.pages.filter((p) => p.rec).length;
  return (
    <section className="panel" aria-label="Top pages for real visitors">
      <PanelHead
        icon={ListChecks}
        title={<>Top pages on phones</>}
        note={<>{d.pagesFrom === "search" ? "Your most-clicked pages in Google Search" : "The homepage and the pages the scan crawled (connect Search Console to use your most-clicked pages instead)"}. Google has its own numbers for {measured} of {d.pages.length}; the rest get too few Chrome visits and are judged on the whole site&rsquo;s numbers.</>}
      />
      <DataTable
        rows={d.pages}
        rowKey={(p) => p.url}
        file="real-user-speed-pages"
        limit={10}
        sort={d.pagesFrom === "search" ? { col: 1 } : undefined}
        cols={[
          { label: "Page", get: (p) => p.url, cell: (p) => <PageLink url={p.url} /> },
          ...(d.pagesFrom === "search" ? [{ label: "Clicks", get: (p: CruxPage) => p.clicks, cell: (p: CruxPage) => n0(p.clicks) }] : []),
          { label: "Core Web Vitals", get: (p) => { const v = cwv(p.rec); return v == null ? null : v.pass ? 1 : 0; }, cell: (p) => { const v = cwv(p.rec); return v == null ? <span className="gd-pill mute">Not enough data</span> : v.pass ? <span className="gd-pill ok">Passes</span> : <span className="gd-pill bad">Fails</span>; } },
          { label: "LCP", get: (p) => latest(p.rec, "lcp")?.p75 ?? null, cell: cell("lcp") },
          { label: "INP", get: (p) => latest(p.rec, "inp")?.p75 ?? null, cell: cell("inp") },
          { label: "CLS", get: (p) => latest(p.rec, "cls")?.p75 ?? null, cell: cell("cls") },
          { label: "Speed issues on it", get: (p) => speedOn(p.url).length, cell: (p) => <FindingList list={speedOn(p.url)} />, wrap: true, noSort: true },
        ]}
        empty={<p className="panel-note">No pages to check yet.</p>}
      />
    </section>
  );
}
