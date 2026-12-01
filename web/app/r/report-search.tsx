import { brandSplit, change, competing, lookName, searchDrops, type GscData } from "@/lib/google/gsc-insights";
import { gaPath } from "@/lib/google/ga4-insights";

/* The Google Search section of the printed report (the owner's PDF only, never shared links): the last 28 days
   against the 28 before, brand vs non-brand, pages competing for the same search, searches that lost clicks and rich
   result types. */

const n0 = (n: number) => Math.round(n).toLocaleString("en-GB");
const p0 = (n: number) => `${Math.round(n * 100)}%`;

function Delta({ now, before }: { now: number; before: number }) {
  const c = change(now, before);
  if (c == null || c === 0) return null;
  return <small className={c > 0 ? "up" : "down"}>{c > 0 ? "+" : ""}{c}%</small>;
}

export function ReportSearch({ d, brand }: { d: GscData; brand: string[] }) {
  const T = d.totals;
  const b = brand.length ? brandSplit(d, brand) : null;
  const comp = competing(d, brand, 5);
  const lost = searchDrops(d, 6);
  const looks = (d.appearance ?? []).filter((a) => a.clicks || a.impressions).slice(0, 6);
  return (
    <section className="br-ai br-ga" aria-labelledby="br-gsc-h">
      <h2 id="br-gsc-h">Google Search, last 28 days</h2>
      <p className="br-note">From Google Search Console, {d.range.start} to {d.range.end}, compared with the 28 days before.</p>
      <div className="br-ai-row">
        <div className="br-ai-big"><b>{n0(T.clicks)}</b><span>clicks <Delta now={T.clicks} before={T.prevClicks} /></span></div>
        <div className="br-ai-p"><b>{n0(T.impressions)}</b><span>impressions <Delta now={T.impressions} before={T.prevImpressions} /></span></div>
        {b && <div className="br-ai-p"><b>{n0(b.other.clicks)}</b><span>non-brand clicks {b.hasPrev && <Delta now={b.other.clicks} before={b.other.prevClicks} />}</span></div>}
        {b && <div className="br-ai-p"><b>{n0(b.brand.clicks)}</b><span>brand clicks {b.hasPrev && <Delta now={b.brand.clicks} before={b.brand.prevClicks} />}</span></div>}
      </div>
      {b && <p className="br-note">Brand searches are those containing {brand.join(", ")}. Non-brand clicks show what your SEO work wins.{b.named < 0.95 ? ` Google names the search for ${p0(b.named)} of clicks.` : ""}</p>}

      {comp.length > 0 && (
        <>
          <h3>Pages competing for the same search</h3>
          <table className="br-ga-t">
            <thead><tr><th>Search</th><th>Impressions</th><th>Pages (share)</th></tr></thead>
            <tbody>{comp.map((c) => <tr key={c.query}><td>{c.query}</td><td>{n0(c.impressions)}</td><td>{c.pages.map((p) => `${gaPath(p.url)} ${p0(p.share)}${p.url === c.main ? " (main)" : ""}`).join(", ")}</td></tr>)}</tbody>
          </table>
          <p className="br-note">Keep one page per search: merge the others into the main page, link them to it, or re-focus them on another search.</p>
        </>
      )}

      {lost.length > 0 && (
        <>
          <h3>Searches that lost clicks</h3>
          <table className="br-ga-t">
            <thead><tr><th>Search</th><th>Before</th><th>Now</th><th>Position</th><th>Page</th></tr></thead>
            <tbody>{lost.map((m) => <tr key={m.query}><td>{m.query}</td><td>{n0(m.prevClicks)}</td><td>{n0(m.clicks)}</td><td>{m.prevPosition ? m.prevPosition.toFixed(1) : "–"} → {m.position ? m.position.toFixed(1) : "–"}</td><td>{m.page ? gaPath(m.page) : "–"}</td></tr>)}</tbody>
          </table>
        </>
      )}

      {looks.length > 0 && (
        <>
          <h3>Rich results</h3>
          <table className="br-ga-t">
            <thead><tr><th>Type</th><th>Clicks</th><th>Change</th><th>Impressions</th></tr></thead>
            <tbody>{looks.map((a) => { const c = change(a.clicks, a.prevClicks); return <tr key={a.key}><td>{lookName(a.key)}</td><td>{n0(a.clicks)}</td><td>{c == null ? "new" : `${c > 0 ? "+" : ""}${c}%`}</td><td>{n0(a.impressions)}</td></tr>; })}</tbody>
          </table>
        </>
      )}
    </section>
  );
}
