"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, BellRing, CalendarRange, ChartColumn, FileText, Hourglass, Link2, ListOrdered, MousePointerClick, Sparkles, Target, TrendingDown, Users } from "lucide-react";
import { findingKey } from "@/lib/scan/score";
import { MODULE_NAMES, type Finding } from "@/lib/scan/types";
import { byVisits, channelRows, conversionsMap, convertingPages, eventRows, findingsOnPath, ga4Drops, keyEventCandidates, lowEngagement, noConversions, rate, stoppedKeyEvents, unusedKeyEvents, visitsMap, type ConvRow, type EventRow, type Ga4Data, type Visits } from "@/lib/google/ga4-insights";
import { change } from "@/lib/google/gsc-insights";
import { Busy, GoogleMark, Skeleton, Steps } from "./google-data";
import { DataTable, FindingLink, FindingList, PageLink, SplitBars, StatTiles, deviceName, n0, type Col, GuideLink, PanelHead, AiMark } from "./google-kit";
import type { AiInsights, GoogleState } from "./use-google";
import type { TrackingSummary } from "@/lib/scan/types";
import { TrackingSetup } from "./tracking-setup";

/* The Analytics tab of ★ Google data: Connect Google Analytics, pick the GA4 property, then the 28-day report,
   visitors, engagement and key events per issue, landing pages that convert (and busy ones that don't), every event
   with key events first, the drop detective (pages that lost visits, through which channel, with the issues found on
   them), busy pages that don't hold visitors, and the Tracking setup section (tracking-setup.tsx: the homepage's tags and
   the Tag Manager container), which shows whether or not Analytics is connected. */

const p0 = (n: number) => `${Math.round(n * 100)}%`;
/** Conversion rates are small: one decimal under 10%. */
const p1 = (n: number) => (n < 0.1 ? `${(n * 100).toFixed(1)}%` : p0(n));
const dur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`);

const NOTICE: Record<string, { text: string; bad?: boolean }> = {
  connected: { text: "Google Analytics is connected. Pagelyt now reads this site's visitor numbers, refreshed once a day." },
  pick: { text: "Google Analytics is connected. Pick the property for this site below." },
  noproperty: { text: "Google is connected, but this Google account has no Google Analytics 4 properties. Connect the Google account that has the site's Analytics.", bad: true },
  cancelled: { text: "Google Analytics wasn't connected: the consent screen was closed or access was declined.", bad: true },
  scope: { text: "Google Analytics wasn't connected: the Analytics permission was unticked. Connect again and leave it ticked.", bad: true },
  plan: { text: "Google data comes with the Professional and Business plans.", bad: true },
  failed: { text: "Google Analytics couldn't be connected just now. Please try again.", bad: true },
};

type Props = { g: GoogleState; scan: { id: string; url: string; host: string; tracking?: TrackingSummary | null }; findings: Finding[]; notice: string | null; gtmNotice?: string | null };

export function AnalyticsTab({ g, scan, findings, notice, gtmNotice = null }: Props) {
  const s = g.status!;
  const track = <TrackingSetup g={g} scan={scan} notice={gtmNotice} />;
  const note = notice && NOTICE[notice];
  const head = (
    <>
      {note && <p className={`panel gd-note${note.bad ? " bad" : ""}`} role="status">{note.text}</p>}
      {g.error && <p className="panel gd-note bad" role="alert">{g.error}</p>}
    </>
  );

  if (!s.connected || !s.ga4)
    return (
      <>
        {head}
        <section className="panel gd-connect">
          <PanelHead icon={ChartColumn} title={<>Connect Google Analytics</>} note={<>See how many real visitors each problem in this report reaches, which pages are losing visitors and why, and let AI read your numbers and tell you what to do next.</>} />
          <Steps at={0} />
          <ul className="sc-items gd-gets2">
            <li style={{ ["--i" as string]: 0 }}><span className="sc-ic" aria-hidden="true"><Users /></span><span><b>Visitors per issue</b><small>Visits and engagement on the pages each finding affects</small></span></li>
            <li style={{ ["--i" as string]: 1 }}><span className="sc-ic" aria-hidden="true"><TrendingDown /></span><span><b>Drop detective</b><small>Pages that lost visitors, the channel that fell and what&rsquo;s wrong on them</small></span></li>
            <li style={{ ["--i" as string]: 2 }}><span className="sc-ic" aria-hidden="true"><CalendarRange /></span><span><b>28-day report</b><small>Visits, engagement and channels against the month before, in your PDF too</small></span></li>
            <li style={{ ["--i" as string]: 3 }}><span className="sc-ic" aria-hidden="true"><Sparkles /></span><span><b>AI insights</b><small>Plain-English findings from your Analytics, each with a next step</small></span></li>
          </ul>
          <div className="sc-foot">
            <button type="button" className="dash-btn primary gd-btn" onClick={() => void g.connect(scan.id, "ga4")} disabled={g.busy === "connect"}>
              <GoogleMark />{g.busy === "connect" ? "Opening Google…" : s.connected ? "Add Google Analytics access" : "Connect Google Analytics"}
            </button>
          </div>
          <p className="gd-fine">Read-only: Pagelyt can&rsquo;t change anything in your Google account. Disconnect any time from your account page.</p>
          <p className="gd-fine">New to Google Analytics? <GuideLink product="ga4">Read our setup guide</GuideLink></p>
        </section>
        {track}
      </>
    );

  if (!s.ga4Property) return <>{head}<Ga4Picker g={g} host={scan.host} />{track}</>;

  const c = g.inRange.ga4;
  if (g.inRange.loading || (!c?.data && (g.busy === "refresh" || g.busy === "ga4refresh" || g.busy === "link"))) return <>{head}<Skeleton label="Fetching your Google Analytics numbers…" /></>;
  if (!c?.data)
    return (
      <>
        {head}
        <p className="panel sec-empty">{c?.error ?? "No Google Analytics data yet."}</p>
        <Footer g={g} fetchedAt={undefined} />
        {track}
      </>
    );

  return (
    <>
      {head}
      {c.error && <p className="panel gd-note bad" role="alert">{c.error} Showing the numbers from {new Date(c.fetchedAt).toLocaleDateString("en-GB")}.</p>}
      <Ga4View d={c.data} findings={findings} />
      {track}
      <Footer g={g} fetchedAt={c.fetchedAt} />
    </>
  );
}

function Ga4Picker({ g, host }: { g: GoogleState; host: string }) {
  const props = g.status?.ga4Properties;
  const [pick, setPick] = useState("");
  const { loadProps } = g;
  useEffect(() => {
    if (!props) void loadProps("ga4");
  }, [props, loadProps]);
  return (
    <section className="panel">
      <PanelHead icon={Link2} title={<>Which Google Analytics property is {host}?</>} />
      <Steps at={1} />
      {!props ? (
        <div className="panel-note" role="status"><Busy label="Loading your Analytics properties…" /></div>
      ) : props.length === 0 ? (
        <p className="panel-note">This Google account ({g.status?.email}) can&rsquo;t see any Google Analytics 4 properties. Ask the site&rsquo;s Analytics admin to add it with Viewer access, or disconnect from your account page and connect the Google account that has it.</p>
      ) : (
        <form className="gd-pick" onSubmit={(e) => { e.preventDefault(); if (pick) void g.link(pick, "ga4"); }}>
          <label>
            <span className="sr-only">Google Analytics property</span>
            <select value={pick} onChange={(e) => setPick(e.target.value)} required>
              <option value="">Choose a property…</option>
              {props.map((p) => <option key={p.property} value={p.property}>{p.name}{p.account ? ` (${p.account})` : ""}</option>)}
            </select>
          </label>
          <button type="submit" className="dash-btn primary" disabled={!pick || g.busy === "link"}>{g.busy === "link" ? "Linking…" : "Use this property"}</button>
        </form>
      )}
    </section>
  );
}

function Footer({ g, fetchedAt }: { g: GoogleState; fetchedAt?: string }) {
  const [changing, setChanging] = useState(false);
  const s = g.status!;
  return (
    <>
      <p className="gd-foot">
        <span>Google Analytics · {s.ga4Name ?? s.ga4Property}{s.email ? ` · ${s.email}` : ""}{fetchedAt ? ` · updated ${new Date(fetchedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : ""}</span>
        <button type="button" className="fnd-link" onClick={() => void (g.days === 28 ? g.refresh(true, "ga4") : g.setDays(g.days, true))} disabled={g.busy === "ga4refresh" || g.busy === "range"}>{g.busy === "ga4refresh" || g.busy === "range" ? "Refreshing…" : "Refresh now"}</button>
        <button type="button" className="fnd-link" onClick={() => setChanging((v) => !v)}>{changing ? "Keep this property" : "Change property"}</button>
        <GuideLink product="ga4">Tips</GuideLink>
      </p>
      {changing && <Ga4Picker g={g} host={s.ga4Name ?? "this site"} />}
    </>
  );
}

/** The top AI insights on the Overview, once they exist. */
export function AiOverviewCard({ ai, onOpen }: { ai: AiInsights; onOpen: () => void }) {
  const top = [...ai.insights].sort((a, b) => ({ high: 0, medium: 1, low: 2 })[a.priority] - ({ high: 0, medium: 1, low: 2 })[b.priority]).slice(0, 3);
  return (
    <section className="panel gd-ai gd-ai-card" aria-labelledby="gd-ai-card-h">
      <div className="gd-ai-top">
        <AiMark /><h2 id="gd-ai-card-h">What your Analytics says</h2>
        <button type="button" className="fnd-link" onClick={onOpen}>All insights <span aria-hidden="true">→</span></button>
      </div>
      <ul className="gd-ins gd-ins-mini">
        {top.map((i) => (
          <li key={i.title} className={`p-${i.priority}`}>
            <h3>{i.title}</h3>
            <p className="gd-ins-do"><b>Next step:</b> {i.action}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}


const coverOf = (x: Visits) => (x.scope === "site" ? "whole site" : x.scope === "homepage" ? "homepage" : `${x.pages} page${x.pages === 1 ? "" : "s"}`);
const chg = (c: number | null) => (c == null ? "new" : `${c > 0 ? "+" : ""}${c}%`);
const chgCls = (c: number | null) => (c == null ? undefined : c <= -20 ? "bad" : c >= 20 ? "good" : undefined);

function Ga4View({ d, findings }: { d: Ga4Data; findings: Finding[] }) {
  const days = d.days ?? 28;
  const v = useMemo(() => visitsMap(findings, d, findingKey), [findings, d]);
  const ranked = useMemo(() => byVisits(findings, v, findingKey).filter((f) => (v.get(findingKey(f))?.sessions ?? 0) > 0), [findings, v]);
  const chans = useMemo(() => channelRows(d), [d]);
  const dr = useMemo(() => ga4Drops(d, 30), [d]);
  const low = useMemo(() => lowEngagement(d, 20), [d]);
  const conv = useMemo(() => conversionsMap(findings, d, findingKey), [findings, d]);
  const T = d.totals, P = d.prev;
  const visits = (f: Finding) => v.get(findingKey(f))!;
  const convOf = (f: Finding) => conv?.get(findingKey(f)) ?? 0;

  const issueCols: Col<Finding>[] = [
    { label: "Issue", get: (f) => f.title, cell: (f) => <FindingLink f={f} />, wrap: true },
    { label: "Area", get: (f) => MODULE_NAMES[f.module] },
    { label: "Visits", get: (f) => visits(f).sessions, cell: (f) => <b>{n0(visits(f).sessions)}</b> },
    { label: "Engaged", get: (f) => rate(visits(f).engaged, visits(f).sessions), cell: (f) => p0(rate(visits(f).engaged, visits(f).sessions)), cls: (f) => (rate(visits(f).engaged, visits(f).sessions) < 0.4 ? "bad" : undefined) },
    ...(conv ? [{ label: "Key events", get: (f: Finding) => convOf(f), cell: (f: Finding) => n0(convOf(f)) }] : []),
    { label: "Covers", get: (f) => coverOf(visits(f)) },
  ];
  const pageCols: Col<Ga4Data["pages"][number]>[] = [
    { label: "Page", get: (p) => p.path, cell: (p) => <PageLink url={p.path} /> },
    { label: "Visits", get: (p) => p.sessions, cell: (p) => <b>{n0(p.sessions)}</b> },
    { label: "Change", get: (p) => change(p.sessions, p.prevSessions), cell: (p) => chg(change(p.sessions, p.prevSessions)), cls: (p) => chgCls(change(p.sessions, p.prevSessions)) },
    { label: "Engaged", get: (p) => rate(p.engaged, p.sessions), cell: (p) => p0(rate(p.engaged, p.sessions)) },
    { label: "Page views", get: (p) => p.views, cell: (p) => n0(p.views) },
    { label: "Issues", get: (p) => findingsOnPath(p.path, findings).length, cls: (p) => (findingsOnPath(p.path, findings).length ? "bad" : undefined) },
  ];

  return (
    <>
      <section className="panel gd-totals" aria-label={`Visitors, last ${days} days`}>
        <PanelHead icon={Users} title={<>Visitors, last {days} days</>} note={<>{d.range.start} to {d.range.end}, against the {days} days before.{d.name ? ` Property: ${d.name}.` : ""}</>} />
        <StatTiles
          days={days}
          label={`Visitors, last ${days} days`}
          tiles={[
            { icon: MousePointerClick, label: "Visits", value: n0(T.sessions), now: T.sessions, before: P.sessions, spark: d.daily.map((x) => x.sessions), tone: "var(--gd-s2)" },
            { icon: Users, label: "Visitors", value: n0(T.users), now: T.users, before: P.users, note: `${n0(T.newUsers)} new`, spark: d.daily.map((x) => x.users), tone: "#7b3fe0" },
            { icon: Activity, label: "Engaged visits", value: p0(rate(T.engaged, T.sessions)), now: rate(T.engaged, T.sessions), before: rate(P.engaged, P.sessions), note: `was ${p0(rate(P.engaged, P.sessions))}`, tone: "#0f9d8a" },
            { icon: Hourglass, label: "Average visit", value: dur(T.avgDuration), now: T.avgDuration, before: P.avgDuration, tone: "#e8a10a" },
            { icon: FileText, label: "Page views", value: n0(T.views), now: T.views, before: P.views, tone: "var(--gd-s1)" },
            { icon: Target, label: "Key events", value: n0(T.keyEvents), now: T.keyEvents, before: P.keyEvents, tone: "var(--gd-s3)" },
          ]}
        />
        {(d.devices?.length || d.countries?.length) ? (
          <div className="gd-splits">
            <SplitBars title="Visits by device" unit="visits" rows={(d.devices ?? []).map((x) => ({ key: deviceName(x.key), value: x.sessions }))} />
            <SplitBars title="Visits by country" unit="visits" rows={(d.countries ?? []).map((x) => ({ key: x.key, value: x.sessions }))} />
          </div>
        ) : null}
        <h3 className="gd-sub">Where visits come from</h3>
        <DataTable
          rows={chans}
          rowKey={(c) => c.channel}
          file={`channels-${days}d`}
          sort={{ col: 1 }}
          limit={8}
          cols={[
            { label: "Channel", get: (c) => c.channel },
            { label: "Visits", get: (c) => c.sessions, cell: (c) => <b>{n0(c.sessions)}</b> },
            { label: "Share", get: (c) => c.share, cell: (c) => p0(c.share) },
            { label: "Change", get: (c) => c.change, cell: (c) => chg(c.change), cls: (c) => chgCls(c.change) },
            { label: "Engaged", get: (c) => c.rate, cell: (c) => p0(c.rate) },
          ]}
        />
      </section>

      <section className="panel" aria-label="Issues by visitors">
        <PanelHead icon={ListOrdered} title={<>Issues ranked by the visitors they reach</>} note={<>Visits over {days} days on the pages each issue affects, and how many were engaged (10+ seconds, 2+ pages or a key event).{conv ? " Key events count the conversions from visits that started on those pages." : ""} Site-wide issues count the whole site. Click an issue to open it.</>} />
        <DataTable rows={ranked} cols={issueCols} file={`issues-by-visitors-${days}d`} sort={{ col: 2 }} limit={10} rowKey={findingKey} empty={<p className="panel-note">None of this report&rsquo;s open issues are on pages with Analytics visits.</p>} />
      </section>

      {d.landings && <Conversions d={d} findings={findings} />}
      {d.events && <Events d={d} />}

      <section className="panel" aria-label="Top pages">
        <PanelHead icon={FileText} title={<>Top pages</>} note={<>Your busiest pages. Click a page for its searches, visits, ad spend and issues.</>} />
        <DataTable rows={d.pages} cols={pageCols} file={`top-pages-visits-${days}d`} sort={{ col: 1 }} limit={10} rowKey={(p) => p.path} empty={<p className="panel-note">No page visits in this window.</p>} />
      </section>

      <section className="panel" aria-label="Drop detective">
        <PanelHead icon={TrendingDown} title={<>Drop detective: pages that lost visitors</>} note={<>Down at least 30% on the {days} days before, with the channel that lost the most visits and the issues this scan found on the same page.</>} />
        <DataTable
          rows={dr}
          rowKey={(p) => p.path}
          file={`lost-visitors-${days}d`}
          limit={10}
          cols={[
            { label: "Page", get: (p) => p.path, cell: (p) => <PageLink url={p.path} /> },
            { label: "Before", get: (p) => p.prevSessions, cell: (p) => n0(p.prevSessions) },
            { label: "Now", get: (p) => p.sessions, cell: (p) => n0(p.sessions), cls: () => "bad" },
            { label: "Lost mostly from", get: (p) => (p.channel ? `${p.channel} (−${n0(p.channelLost)})` : null), cell: (p) => (p.channel ? `${p.channel} (−${n0(p.channelLost)})` : "–") },
            { label: "Issues on this page", get: (p) => findingsOnPath(p.path, findings).map((f) => f.title).join("; "), cell: (p) => <FindingList list={findingsOnPath(p.path, findings)} />, wrap: true, noSort: true },
          ]}
          empty={<p className="panel-note">No page lost 30% or more of its visits.</p>}
        />
      </section>

      {low.length > 0 && (
        <section className="panel" aria-label="Low engagement">
          <PanelHead icon={Hourglass} title={<>Busy pages that don&rsquo;t hold visitors</>} note={<>Pages with 50+ visits where far fewer visits are engaged than on the rest of the site ({p0(rate(T.engaged, T.sessions))}).</>} />
          <DataTable
            rows={low}
            rowKey={(p) => p.path}
            file={`low-engagement-${days}d`}
            limit={10}
            cols={[
              { label: "Page", get: (p) => p.path, cell: (p) => <PageLink url={p.path} /> },
              { label: "Visits", get: (p) => p.sessions, cell: (p) => n0(p.sessions) },
              { label: "Engaged", get: (p) => p.rate, cell: (p) => p0(p.rate), cls: () => "bad" },
              { label: "Issues on this page", get: (p) => findingsOnPath(p.path, findings).map((f) => f.title).join("; "), cell: (p) => <FindingList list={findingsOnPath(p.path, findings)} />, wrap: true, noSort: true },
            ]}
          />
        </section>
      )}
    </>
  );
}

/* ---------- Conversions: landing pages whose visits make key events, and busy ones that make none ---------- */

function Conversions({ d, findings }: { d: Ga4Data; findings: Finding[] }) {
  const days = d.days ?? 28;
  const rows = useMemo(() => convertingPages(d, 100), [d]);
  const none = useMemo(() => noConversions(d, 20), [d]);
  const cand = useMemo(() => keyEventCandidates(d), [d]);
  const issues = (p: ConvRow) => findingsOnPath(p.path, findings);
  const siteRate = rate(d.totals.keyEvents, d.totals.sessions);
  const cols: Col<ConvRow>[] = [
    { label: "Landing page", get: (p) => p.path, cell: (p) => <PageLink url={p.path} /> },
    { label: "Visits", get: (p) => p.sessions, cell: (p) => n0(p.sessions) },
    { label: "Key events", get: (p) => p.keyEvents, cell: (p) => <b>{n0(p.keyEvents)}</b> },
    { label: "Rate", get: (p) => p.rate, cell: (p) => p1(p.rate), cls: (p) => (p.sessions >= 50 && p.rate < siteRate / 2 ? "bad" : p.rate > siteRate * 1.5 ? "good" : undefined) },
    { label: "Change", get: (p) => p.change, cell: (p) => chg(p.change), cls: (p) => chgCls(p.change) },
    { label: "Issues", get: (p) => issues(p).length, cell: (p) => <FindingList list={issues(p)} />, cls: (p) => (issues(p).length ? "bad" : undefined), wrap: true },
  ];
  return (
    <section className="panel" aria-label="Pages that convert">
      <PanelHead icon={Target} title={<>Pages that convert</>} note={<>Landing pages ranked by the key events their visits went on to make over {days} days (the conversion can happen on any page later in the visit).{siteRate ? ` Site average: ${p1(siteRate)} key events per visit.` : ""}</>} />
      {d.totals.keyEvents === 0 && d.prev.keyEvents === 0 ? (
        <p className="panel gd-note" role="status">
          <span>
            No conversions are tracked yet, so Pagelyt can&rsquo;t tell which pages bring in leads or sales. Mark the actions that matter as key events in Google Analytics (Admin, Events, then the star next to the event).
            {cand.length > 0 && <> Your own events that look like good candidates: {cand.map((e, i) => <span key={e.name}>{i ? ", " : ""}<b>{e.name}</b> ({n0(e.count)})</span>)}.</>}{" "}
            <GuideLink product="ga4">How to set them up</GuideLink>
          </span>
        </p>
      ) : (
        <DataTable rows={rows} cols={cols} file={`pages-that-convert-${days}d`} sort={{ col: 2 }} limit={10} rowKey={(p) => p.path} empty={<p className="panel-note">No landing page led to a key event in this window.</p>} />
      )}
      {none.length > 0 && (
        <>
          <h3 className="gd-sub">Busy landing pages with no key events</h3>
          <p className="panel-note">100+ visits started here and none went on to convert. A clearer next step, or fixing the issues on the page, is usually the quickest win.</p>
          <DataTable
            rows={none}
            rowKey={(p) => p.path}
            file={`no-conversions-${days}d`}
            sort={{ col: 1 }}
            limit={5}
            cols={[
              { label: "Landing page", get: (p) => p.path, cell: (p) => <PageLink url={p.path} /> },
              { label: "Visits", get: (p) => p.sessions, cell: (p) => <b>{n0(p.sessions)}</b> },
              { label: "Engaged", get: (p) => rate(p.engaged, p.sessions), cell: (p) => p0(rate(p.engaged, p.sessions)) },
              { label: "Issues on this page", get: (p) => issues(p).map((f) => f.title).join("; "), cell: (p) => <FindingList list={issues(p)} />, wrap: true, noSort: true },
            ]}
          />
        </>
      )}
    </section>
  );
}

/* ---------- Events: every GA4 event, key events first, and key events that stopped firing ---------- */

function Events({ d }: { d: Ga4Data }) {
  const days = d.days ?? 28;
  const rows = useMemo(() => eventRows(d), [d]);
  const stopped = useMemo(() => stoppedKeyEvents(d), [d]);
  const unused = useMemo(() => unusedKeyEvents(d), [d]);
  const names = (list: EventRow[], before = false) => list.map((e, i) => <span key={e.name}>{i ? ", " : ""}<b>{e.name}</b>{before ? ` (${n0(e.prevCount)} the ${days} days before)` : ""}</span>);
  const cols: Col<EventRow>[] = [
    { label: "Event", get: (e) => e.name, cell: (e) => <code>{e.name}</code>, wrap: true },
    { label: "Key event", get: (e) => (e.key ? "yes" : "no"), cell: (e) => (e.state === "stopped" ? <span className="gd-pill bad">Stopped</span> : e.state === "unused" ? <span className="gd-pill">Never fired</span> : e.key ? <span className="gd-pill ok">Key event</span> : "–") },
    { label: "Count", get: (e) => e.count, cell: (e) => <b>{n0(e.count)}</b>, cls: (e) => (e.state === "stopped" ? "bad" : undefined) },
    { label: "Change", get: (e) => change(e.count, e.prevCount), cell: (e) => (e.count === 0 && e.prevCount === 0 ? "–" : chg(change(e.count, e.prevCount))), cls: (e) => chgCls(change(e.count, e.prevCount)) },
    { label: "Users", get: (e) => e.users, cell: (e) => n0(e.users) },
    { label: "Top page", get: (e) => e.topPage, cell: (e) => (e.topPage ? <PageLink url={e.topPage} /> : "–") },
  ];
  return (
    <section className="panel" aria-label="Events">
      <PanelHead icon={BellRing} title={<>Events</>} note={<>Everything Google Analytics recorded on the site over {days} days, against the {days} days before. Key events are the ones marked as conversions in your property.</>} />
      {stopped.length > 0 && (
        <p className="panel gd-note bad" role="status">
          <span>
            {stopped.length === 1 ? "A key event stopped firing" : `${stopped.length} key events stopped firing`}: {names(stopped, true)}. Tracking that stops suddenly usually means a changed form, button or tag. Check {stopped.length === 1 ? "it" : "them"} before trusting the conversion numbers.
          </span>
        </p>
      )}
      {unused.length > 0 && (
        <p className="panel-note">
          Set up as key {unused.length === 1 ? "event" : "events"} but never fired: {names(unused)}. Google Analytics adds some of these by default, so this isn&rsquo;t a fault. Unmark any you don&rsquo;t use.
        </p>
      )}
      <DataTable rows={rows} cols={cols} file={`events-${days}d`} limit={12} rowKey={(e) => e.name} empty={<p className="panel-note">No events recorded in this window.</p>} />
    </section>
  );
}
