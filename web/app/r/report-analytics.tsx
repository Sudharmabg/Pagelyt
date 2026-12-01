import { change } from "@/lib/google/gsc-insights";
import { gtmAudit, gtmTotals, type GtmData } from "@/lib/google/gtm-insights";
import type { TrackingSummary } from "@/lib/scan/types";
import { channelRows, convertingPages, eventRows, findingsOnPath, ga4Drops, rate, stoppedKeyEvents, type Ga4Ai, type Ga4Data } from "@/lib/google/ga4-insights";
import type { Finding } from "@/lib/scan/types";

/* The Google Analytics section of the printed report (the owner's PDF only, never shared links): the last 28 days
   against the 28 before, channels, key events, pages that convert, pages that lost visits and the AI's insights when
   they were made. */

const n0 = (n: number) => Math.round(n).toLocaleString("en-GB");
const p0 = (n: number) => `${Math.round(n * 100)}%`;

function Delta({ now, before }: { now: number; before: number }) {
  const c = change(now, before);
  if (c == null || c === 0) return null;
  return <small className={c > 0 ? "up" : "down"}>{c > 0 ? "+" : ""}{c}%</small>;
}

/** `gtm`: the linked Tag Manager container, whose problems and warnings close the section (with `tracking`, what the scan saw on the homepage). */
export function ReportAnalytics({ d, ai, findings, gtm = null, tracking = null }: { d: Ga4Data; ai: Ga4Ai | null; findings: Finding[]; gtm?: GtmData | null; tracking?: TrackingSummary | null }) {
  const T = d.totals, P = d.prev;
  const chans = channelRows(d).slice(0, 6);
  const drops = ga4Drops(d, 6);
  const keys = eventRows(d).filter((e) => e.state === "live" || e.state === "stopped").slice(0, 6);
  const stopped = stoppedKeyEvents(d);
  const conv = convertingPages(d, 6);
  const checks = gtm ? gtmAudit(gtm, { ga4: d, tracking }).filter((c) => c.level !== "info") : [];
  const tt = gtm ? gtmTotals(gtm) : null;
  return (
    <section className="br-ai br-ga" aria-labelledby="br-ga-h">
      <h2 id="br-ga-h">Visitors, last 28 days</h2>
      <p className="br-note">From Google Analytics{d.name ? ` (${d.name})` : ""}, {d.range.start} to {d.range.end}, compared with the 28 days before.</p>
      <div className="br-ai-row">
        <div className="br-ai-big"><b>{n0(T.sessions)}</b><span>visits <Delta now={T.sessions} before={P.sessions} /></span></div>
        <div className="br-ai-p"><b>{n0(T.users)}</b><span>visitors <Delta now={T.users} before={P.users} /></span></div>
        <div className="br-ai-p"><b>{p0(rate(T.engaged, T.sessions))}</b><span>engaged visits</span></div>
        <div className="br-ai-p"><b>{n0(T.keyEvents)}</b><span>key events <Delta now={T.keyEvents} before={P.keyEvents} /></span></div>
      </div>

      {chans.length > 0 && (
        <table className="br-ga-t">
          <thead><tr><th>Channel</th><th>Visits</th><th>Share</th><th>Change</th><th>Engaged</th></tr></thead>
          <tbody>{chans.map((c) => <tr key={c.channel}><td>{c.channel}</td><td>{n0(c.sessions)}</td><td>{p0(c.share)}</td><td>{c.change == null ? "new" : `${c.change > 0 ? "+" : ""}${c.change}%`}</td><td>{p0(c.rate)}</td></tr>)}</tbody>
        </table>
      )}

      {keys.length > 0 && (
        <>
          <h3>Key events</h3>
          <table className="br-ga-t">
            <thead><tr><th>Event</th><th>Count</th><th>Before</th><th>Change</th></tr></thead>
            <tbody>{keys.map((e) => <tr key={e.name}><td>{e.name}</td><td>{n0(e.count)}</td><td>{n0(e.prevCount)}</td><td>{e.change == null ? (e.count ? "new" : "–") : `${e.change > 0 ? "+" : ""}${e.change}%`}</td></tr>)}</tbody>
          </table>
          {stopped.length > 0 && <p className="br-note">Stopped firing in these 28 days: {stopped.map((e) => e.name).join(", ")}. Check the tracking for {stopped.length === 1 ? "it" : "them"}.</p>}
        </>
      )}

      {conv.length > 0 && (
        <>
          <h3>Pages that convert</h3>
          <table className="br-ga-t">
            <thead><tr><th>Landing page</th><th>Visits</th><th>Key events</th><th>Rate</th><th>Issues on the page</th></tr></thead>
            <tbody>
              {conv.map((p) => {
                const on = findingsOnPath(p.path, findings);
                return <tr key={p.path}><td>{p.path}</td><td>{n0(p.sessions)}</td><td>{n0(p.keyEvents)}</td><td>{(p.rate * 100).toFixed(1)}%</td><td>{on.length ? on.slice(0, 2).map((f) => f.title).join("; ") + (on.length > 2 ? ` +${on.length - 2}` : "") : "None found"}</td></tr>;
              })}
            </tbody>
          </table>
        </>
      )}

      {drops.length > 0 && (
        <>
          <h3>Pages that lost visits</h3>
          <table className="br-ga-t">
            <thead><tr><th>Page</th><th>Before</th><th>Now</th><th>Mostly from</th><th>Issues on the page</th></tr></thead>
            <tbody>
              {drops.map((p) => {
                const on = findingsOnPath(p.path, findings);
                return <tr key={p.path}><td>{p.path}</td><td>{n0(p.prevSessions)}</td><td>{n0(p.sessions)}</td><td>{p.channel ?? "–"}</td><td>{on.length ? on.slice(0, 2).map((f) => f.title).join("; ") + (on.length > 2 ? ` +${on.length - 2}` : "") : "None found"}</td></tr>;
              })}
            </tbody>
          </table>
        </>
      )}

      {gtm && tt && (
        <>
          <h3>Tag Manager ({gtm.publicId})</h3>
          <p className="br-note">{tt.live} live tags ({tt.google} Google, {tt.events} GA4 event tags){tt.paused ? `, ${tt.paused} paused` : ""}{gtm.version?.at ? `; last published ${gtm.version.at.slice(0, 10)}` : gtm.version ? "" : "; never published"}{gtm.changes ? `; ${gtm.changes} unpublished changes` : ""}.</p>
          {checks.length ? (
            <table className="br-ga-t">
              <thead><tr><th>Check</th><th>What to do</th></tr></thead>
              <tbody>{checks.slice(0, 6).map((c) => <tr key={c.id + c.title}><td>{c.title}</td><td>{c.detail}</td></tr>)}</tbody>
            </table>
          ) : <p className="br-note">No problems found in the container.</p>}
        </>
      )}

      {ai?.insights.length ? (
        <>
          <h3>What the numbers say</h3>
          <ol className="br-ga-ins">
            {ai.insights.map((i) => (
              <li key={i.title}>
                <b>{i.title}</b>
                <p>{i.detail}</p>
                <p className="br-fix"><strong>Next step:</strong> {i.action}</p>
              </li>
            ))}
          </ol>
          <p className="br-note">Written by AI from the Analytics numbers above and this report. Check before acting.</p>
        </>
      ) : null}
    </section>
  );
}
