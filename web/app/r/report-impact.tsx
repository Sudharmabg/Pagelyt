import { fmtMetric, METRIC_SHORT, type CruxData } from "@/lib/google/crux-insights";
import { fmtPct, fmtPerDay, impactSummary, impacts, MIN_DAYS, STATE_LABEL, WINDOW, type Change, type ImpactData } from "@/lib/google/impact-insights";
import { gaPath } from "@/lib/google/ga4-insights";

/* The fix-impact section of the printed report (the owner's PDF only, never shared links): each issue marked as
   fixed, with its pages' numbers per day before and after the fix next to the whole site's change. */

const day = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const cell = (c: Change | null) => (c ? `${fmtPerDay(c.before)} → ${fmtPerDay(c.after)} (${fmtPct(c.pct)}${c.site != null ? `; site ${fmtPct(c.site)}` : ""})` : "–");

export function ReportImpact({ d, crux }: { d: ImpactData; crux: CruxData | null }) {
  const list = impacts(d, crux).slice(0, 15);
  if (!list.length) return null;
  const s = impactSummary(list);
  const ga = !!d.ga4End, gs = !!d.gscEnd;
  return (
    <section className="br-ai br-ga" aria-labelledby="br-fx-h">
      <h2 id="br-fx-h">Results of fixes</h2>
      <p className="br-note">Each issue marked as fixed in the last 120 days: per day on its pages, the {WINDOW} days before the fix against the days since (at least {MIN_DAYS} before it is judged). &ldquo;Site&rdquo; is the whole site&rsquo;s change over the same days.</p>
      <div className="br-ai-row">
        <div className="br-ai-big"><b>{s.total}</b><span>fixes tracked</span></div>
        <div className="br-ai-p"><b>{s.better}</b><span>helped</span></div>
        <div className="br-ai-p"><b>{s.worse}</b><span>dropped</span></div>
        <div className="br-ai-p"><b>{s.measuring}</b><span>still measuring</span></div>
      </div>
      <table className="br-ga-t">
        <thead>
          <tr><th>Issue</th><th>Fixed</th><th>Result</th>{gs && <th>Google clicks a day</th>}{ga && <th>Visits a day</th>}<th>Other</th></tr>
        </thead>
        <tbody>
          {list.map((i) => (
            <tr key={i.fix.key}>
              <td>{i.fix.title}<br /><small>{i.sitewide ? "whole site" : i.fix.pages.slice(0, 3).map(gaPath).join(", ") + (i.fix.pages.length > 3 ? ` +${i.fix.pages.length - 3}` : "")}</small></td>
              <td>{day(i.fix.fixedAt)}</td>
              <td>{i.state === "measuring" ? `Measuring (${i.daysAfter} days)` : STATE_LABEL[i.state]}{i.fix.stillFound ? "; still found in the latest scan" : ""}</td>
              {gs && <td>{cell(i.clicks)}</td>}
              {ga && <td>{cell(i.sessions)}</td>}
              <td>{[i.position && `position ${i.position.before.toFixed(1)} → ${i.position.after.toFixed(1)}`, i.keyEvents && `key events ${fmtPct(i.keyEvents.pct)}`, i.speed && `${METRIC_SHORT[i.speed.metric]} ${fmtMetric(i.speed.metric, i.speed.before)} → ${fmtMetric(i.speed.metric, i.speed.after)}`].filter(Boolean).join("; ") || "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
