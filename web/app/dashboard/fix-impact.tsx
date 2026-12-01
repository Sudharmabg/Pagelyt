"use client";

import { useMemo, useState } from "react";
import { CircleCheckBig, RefreshCw, TriangleAlert } from "lucide-react";
import { fmtMetric, METRIC_SHORT } from "@/lib/google/crux-insights";
import { MIN_DAYS, STATE_LABEL, WINDOW, fmtPct, fmtPerDay, impactSummary, impacts, type Change, type Impact, type ImpactData } from "@/lib/google/impact-insights";
import { MODULE_NAMES, type ModuleKey } from "@/lib/scan/types";
import { PanelHead, pathOf } from "./google-kit";
import type { GoogleState } from "./use-google";

/* "Did your fixes work?" on the Overview of ★ Google data: each issue the owner marked as fixed, with its pages'
   Google clicks, visits and key events per day in the 28 days before the fix against the days since, next to the
   whole site's change over the same days (so a site-wide rise or a holiday dip isn't credited to the fix), the
   average position, and real-user speed for speed fixes. A small chart per fix shows the days around it. */

const fmtDay = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const STATE_PILL = { better: "ok", worse: "bad", flat: "mute", measuring: "", nodata: "mute" } as const;

export function FixImpact({ g }: { g: GoogleState }) {
  const d = g.impact;
  const list = useMemo(() => (d ? impacts(d, g.crux) : []), [d, g.crux]);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!d || !list.length) return null;
  const s = impactSummary(list);
  const linked = !!(d.gscEnd || d.ga4End);
  const shown = all ? list : list.slice(0, 5);
  const refresh = async () => {
    setBusy(true);
    await g.reloadImpact(true);
    setBusy(false);
  };
  return (
    <section className="panel gd-fx" aria-labelledby="gd-fx-h">
      <PanelHead
        id="gd-fx-h"
        icon={CircleCheckBig}
        title={<>Did your fixes work?</>}
        note={<>Each issue you marked as fixed, on its own pages: the {WINDOW} days before the fix against the days since, per day. &ldquo;Site&rdquo; is the whole site over the same days, so you see the fix&rsquo;s own effect. Give each fix at least {MIN_DAYS} days{linked ? "" : "; connect Search Console or Analytics to measure clicks and visits"}.</>}
      />
      <ul className="gd-fx-sum" aria-label="Summary">
        <li><b>{s.total}</b><span>fixes tracked</span></li>
        <li className="ok"><b>{s.better}</b><span>helped</span></li>
        <li className={s.worse ? "bad" : ""}><b>{s.worse}</b><span>dropped</span></li>
        <li><b>{s.measuring}</b><span>still measuring</span></li>
        {d.gscEnd && s.extraClicksPerDay !== 0 && (
          <li className={s.extraClicksPerDay > 0 ? "ok" : "bad"}>
            <b>{s.extraClicksPerDay > 0 ? "+" : "−"}{fmtPerDay(Math.abs(s.extraClicksPerDay))}</b>
            <span>Google clicks a day over the site&rsquo;s trend</span>
          </li>
        )}
      </ul>
      {g.impactError && <p className="gd-note bad" role="alert">{g.impactError}</p>}
      <ol className="gd-fx-list">
        {shown.map((i) => <FixCard key={i.fix.key} i={i} d={d} />)}
      </ol>
      <div className="gd-foot">
        {list.length > 5 && <button type="button" className="fnd-link" onClick={() => setAll((v) => !v)} aria-expanded={all}>{all ? "Show fewer" : `Show all ${list.length} fixes`}</button>}
        <span>{g.impactAt ? `Checked ${new Date(g.impactAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.` : ""} Only fixes marked in the last 120 days.</span>
        <button type="button" className="dash-btn" disabled={busy} onClick={() => void refresh()}>
          <RefreshCw aria-hidden="true" /> {busy ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    </section>
  );
}

function Metric({ label, c, unit }: { label: string; c: Change | null; unit: string }) {
  if (!c) return null;
  const tone = c.lift != null ? (c.lift >= 10 ? "up" : c.lift <= -10 ? "down" : "") : c.pct != null ? (c.pct >= 10 ? "up" : c.pct <= -10 ? "down" : "") : "";
  return (
    <div className="gd-fx-m">
      <dt>{label}</dt>
      <dd>
        <b>{fmtPerDay(c.before)} → {fmtPerDay(c.after)}</b> <small>{unit}/day</small>
        <span className={`gd-fx-pct ${tone}`}>{fmtPct(c.pct)}</span>
        {c.site != null && <small className="gd-fx-site">site {fmtPct(c.site)}</small>}
      </dd>
    </div>
  );
}

function FixCard({ i, d }: { i: Impact; d: ImpactData }) {
  const f = i.fix;
  const area = Object.hasOwn(MODULE_NAMES, f.module) ? MODULE_NAMES[f.module as ModuleKey] : f.module;
  return (
    <li className={`gd-fx-card ${i.state}`}>
      <div className="gd-fx-top">
        <div>
          <h3>{f.title}</h3>
          <p className="gd-fx-meta">
            Fixed {fmtDay(f.fixedAt)} · {area} · {i.sitewide ? "whole site" : f.pages.length === 1 ? pathOf(f.pages[0]) : `${f.pages.length} pages`}
            {i.state === "measuring" && ` · ${i.daysAfter} of ${MIN_DAYS}+ days so far`}
          </p>
        </div>
        <span className={`gd-pill ${STATE_PILL[i.state]}`}>{STATE_LABEL[i.state]}</span>
      </div>
      {f.stillFound && <p className="gd-fx-warn"><TriangleAlert aria-hidden="true" /> Still found in the latest scan. Check the fix went live, then scan again.</p>}
      <div className="gd-fx-body">
        <dl className="gd-fx-ms">
          <Metric label="Google clicks" c={i.clicks} unit="" />
          <Metric label="Visits" c={i.sessions} unit="" />
          <Metric label="Key events" c={i.keyEvents} unit="" />
          {i.position && (
            <div className="gd-fx-m">
              <dt>Average position</dt>
              <dd><b>{i.position.before.toFixed(1)} → {i.position.after.toFixed(1)}</b> <span className={`gd-fx-pct ${i.position.after < i.position.before - 0.5 ? "up" : i.position.after > i.position.before + 0.5 ? "down" : ""}`}>{i.position.after < i.position.before ? "higher" : i.position.after > i.position.before ? "lower" : "same"}</span></dd>
            </div>
          )}
          {i.speed && (
            <div className="gd-fx-m">
              <dt>{METRIC_SHORT[i.speed.metric]}, real users{i.speed.page ? "" : " (site)"}</dt>
              <dd><b>{fmtMetric(i.speed.metric, i.speed.before)} → {fmtMetric(i.speed.metric, i.speed.after)}</b> <span className={`gd-fx-pct ${i.speed.dir === "better" ? "up" : i.speed.dir === "worse" ? "down" : ""}`}>{i.speed.dir ?? ""}</span></dd>
            </div>
          )}
          {!i.clicks && !i.sessions && !i.keyEvents && !i.speed && <p className="panel-note">{d.gscEnd || d.ga4End ? "No Google clicks or visits on these pages around the fix yet." : "Connect Search Console or Analytics to measure this fix."}</p>}
        </dl>
        <FixChart i={i} d={d} />
      </div>
    </li>
  );
}

/* Daily clicks (or visits) on the fix's pages from 28 days before to 28 days after, with the fix day marked and the
   before / after averages as flat lines. */
const W = 260, H = 64, PAD = 4;

function FixChart({ i, d }: { i: Impact; d: ImpactData }) {
  const useClicks = !!i.clicks;
  const useVisits = !useClicks && !!i.sessions;
  if (!useClicks && !useVisits) return null;
  const days = i.sitewide ? d.site : i.fix.days;
  const fix = i.fix.fixedAt.slice(0, 10);
  const end = (useClicks ? d.gscEnd : d.ga4End) ?? fix;
  const start = new Date(Date.parse(`${fix}T00:00:00Z`) - WINDOW * 86_400_000).toISOString().slice(0, 10);
  const last = new Date(Math.min(Date.parse(`${fix}T00:00:00Z`) + WINDOW * 86_400_000, Date.parse(`${end}T00:00:00Z`))).toISOString().slice(0, 10);
  const span = Math.round((Date.parse(`${last}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
  if (span < 2) return null;
  const val = new Map(days.map((x) => [x.date, useClicks ? x.clicks : x.sessions]));
  const pts = Array.from({ length: span + 1 }, (_, k) => {
    const date = new Date(Date.parse(`${start}T00:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10);
    return { date, v: val.get(date) ?? 0 };
  });
  const max = Math.max(1, ...pts.map((p) => p.v));
  const x = (k: number) => PAD + (k / span) * (W - PAD * 2);
  const y = (v: number) => H - PAD - (v / max) * (H - PAD * 2 - 6);
  const fk = pts.findIndex((p) => p.date === fix);
  const c = useClicks ? i.clicks! : i.sessions!;
  const line = pts.map((p, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const label = `${useClicks ? "Google clicks" : "Visits"} a day on these pages: ${fmtPerDay(c.before)} in the ${WINDOW} days before the fix, ${fmtPerDay(c.after)} since`;
  return (
    <figure className="gd-fx-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {fk >= 0 && <rect x={x(fk)} y={0} width={W - PAD - x(fk)} height={H} className="gd-fx-after" />}
        <path d={line} fill="none" className="gd-fx-line" vectorEffect="non-scaling-stroke" />
        {fk > 0 && <line x1={x(0)} x2={x(fk)} y1={y(c.before)} y2={y(c.before)} className="gd-fx-avg" />}
        {fk >= 0 && <line x1={x(fk)} x2={x(span)} y1={y(c.after)} y2={y(c.after)} className="gd-fx-avg after" />}
        {fk >= 0 && <line x1={x(fk)} x2={x(fk)} y1={0} y2={H} className="gd-scanline" />}
      </svg>
      <figcaption>{useClicks ? "Google clicks" : "Visits"} a day · fix on {fmtDay(fix)}</figcaption>
    </figure>
  );
}

/** Fix dates for the trend chart's markers: day → titles. */
export function fixMarks(d: ImpactData | null): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const f of d?.fixes ?? []) {
    const day = f.fixedAt.slice(0, 10);
    m.set(day, [...(m.get(day) ?? []), f.title]);
  }
  return m;
}

