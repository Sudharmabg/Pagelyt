import { CWV, cwv, direction, failingPages, felt, fmtMetric, latest, METRIC_NAMES, METRIC_SHORT, METRICS, realImpact, trendOf, type CruxData, type CruxRecord } from "@/lib/google/crux-insights";
import { gaPath } from "@/lib/google/ga4-insights";
import { findingKey } from "@/lib/scan/score";
import type { Finding } from "@/lib/scan/types";

/* The real-user speed section of the printed report (the owner's PDF only, never shared links): Core Web Vitals from
   the Chrome UX Report for the whole site on phones and desktops, top pages that fail, and the speed issues real
   visitors feel. */

const RATE = { good: "good", ni: "needs work", poor: "poor" } as const;

function Verdict({ rec, label }: { rec: CruxRecord | null; label: string }) {
  const v = cwv(rec);
  return (
    <div className="br-ai-p">
      <b>{v == null ? "No data" : v.pass ? "Pass" : "Fail"}</b>
      <span>{label}{v && !v.pass ? ` · ${v.failing.map((m) => METRIC_SHORT[m]).join(", ")}` : ""}</span>
    </div>
  );
}

export function ReportSpeed({ d, findings }: { d: CruxData; findings: Finding[] }) {
  const rows = METRICS.map((m) => ({ m, phone: latest(d.site.phone, m), desktop: latest(d.site.desktop, m), t: trendOf(d.site.phone, m) })).filter((r) => r.phone || r.desktop);
  const fail = failingPages(d).slice(0, 8);
  const measured = d.pages.filter((p) => p.rec).length;
  const feel = findings.map((f) => ({ f, i: realImpact(f, d) })).filter((x) => felt(x.i)).slice(0, 8);
  const date = rows.find((r) => r.phone)?.phone?.date ?? rows[0]?.desktop?.date;
  if (!rows.length && !measured) return null;
  return (
    <section className="br-ai br-ga" aria-labelledby="br-speed-h">
      <h2 id="br-speed-h">Real-user speed</h2>
      <p className="br-note">From the Chrome UX Report: the 75th percentile of real Chrome visits over the 28 days to {date || "the latest week"}. Core Web Vitals pass when {CWV.map((m) => METRIC_SHORT[m]).join(", ")} are all good.</p>
      <div className="br-ai-row">
        <Verdict rec={d.site.phone} label="Phones" />
        <Verdict rec={d.site.desktop} label="Desktops" />
        {d.pages.length > 0 && <div className="br-ai-p"><b>{fail.length} of {measured}</b><span>top pages fail on phones</span></div>}
      </div>

      {rows.length > 0 && (
        <table className="br-ga-t">
          <thead><tr><th>Metric</th><th>Phones</th><th>Desktops</th><th>Phones vs a month ago</th></tr></thead>
          <tbody>
            {rows.map(({ m, phone, desktop, t }) => {
              const dir = t ? direction(m, t.now, t.month) : null;
              return (
                <tr key={m}>
                  <td>{METRIC_NAMES[m]}</td>
                  <td>{phone ? `${fmtMetric(m, phone.p75)} (${RATE[phone.rating]})` : "–"}</td>
                  <td>{desktop ? `${fmtMetric(m, desktop.p75)} (${RATE[desktop.rating]})` : "–"}</td>
                  <td>{dir == null ? "–" : dir === "same" ? "About the same" : dir === "better" ? `Better (was ${fmtMetric(m, t!.month)})` : `Worse (was ${fmtMetric(m, t!.month)})`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {fail.length > 0 && (
        <>
          <h3>Top pages that fail on phones</h3>
          <table className="br-ga-t">
            <thead><tr><th>Page</th>{d.pagesFrom === "search" && <th>Google clicks</th>}<th>Failing</th></tr></thead>
            <tbody>{fail.map((p) => <tr key={p.url}><td>{gaPath(p.url)}</td>{d.pagesFrom === "search" && <td>{Math.round(p.clicks).toLocaleString("en-GB")}</td>}<td>{p.failing.map((m) => `${METRIC_SHORT[m]} ${fmtMetric(m, latest(p.rec, m)?.p75)}`).join(", ")}</td></tr>)}</tbody>
          </table>
        </>
      )}

      {feel.length > 0 && (
        <>
          <h3>Speed issues real visitors feel</h3>
          <table className="br-ga-t">
            <thead><tr><th>Issue</th><th>Metric</th><th>Real-user evidence</th></tr></thead>
            <tbody>{feel.map(({ f, i }) => <tr key={findingKey(f)}><td>{f.title}</td><td>{METRIC_SHORT[i!.metric]}</td><td>{i!.measured ? `Slow on ${i!.failing} of ${i!.measured} measured pages` : `Site ${i!.site ? RATE[i!.site] : "–"} on phones`}</td></tr>)}</tbody>
          </table>
        </>
      )}
    </section>
  );
}
