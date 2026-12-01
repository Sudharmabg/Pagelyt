"use client";

import { useMemo, useState } from "react";
import { BadgeCheck, Copy, Layers, MousePointerClick, Sparkle, Tag, TrendingDown, X } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/avara/ToggleGroupBlock";
import type { Finding } from "@/lib/scan/types";
import { brandSplit, change, cleanBrandTerms, competing, findingsOn, lookName, SCHEMA_FINDINGS, searchDrops, searchRises, type Competing, type GscData, type SearchMove } from "@/lib/google/gsc-insights";
import { DataTable, FindingList, PageLink, PanelHead, StatTiles, n0, pct } from "./google-kit";
import type { GoogleState } from "./use-google";

/* The extra Search Console angles in the Search tab: brand vs non-brand, pages competing for the same search,
   searches that lost or gained clicks, and rich result types. All calculated from the cached data (gsc-insights). */

export function SearchAngles({ d, findings, g }: { d: GscData; findings: Finding[]; g: GoogleState }) {
  const days = d.days ?? 28;
  const brand = g.brandTerms;
  return (
    <>
      <BrandPanel d={d} g={g} days={days} />
      <CompetingPanel d={d} brand={brand} days={days} />
      <MovesPanel d={d} findings={findings} days={days} />
      <LooksPanel d={d} findings={findings} days={days} />
    </>
  );
}

function BrandPanel({ d, g, days }: { d: GscData; g: GoogleState; days: number }) {
  const terms = g.brandTerms;
  const b = useMemo(() => brandSplit(d, terms), [d, terms]);
  const [edit, setEdit] = useState(false);
  const total = b.brand.clicks + b.other.clicks;
  const tiles = [
    { icon: BadgeCheck, label: "Brand clicks", value: n0(b.brand.clicks), ...(b.hasPrev ? { now: b.brand.clicks, before: b.brand.prevClicks } : {}), note: `${b.brand.searches.toLocaleString("en-GB")} ${b.brand.searches === 1 ? "search" : "searches"}`, tone: "#7b3fe0" },
    { icon: MousePointerClick, label: "Non-brand clicks", value: n0(b.other.clicks), ...(b.hasPrev ? { now: b.other.clicks, before: b.other.prevClicks } : {}), note: `${b.other.searches.toLocaleString("en-GB")} ${b.other.searches === 1 ? "search" : "searches"}`, tone: "var(--gd-s1)" },
    { icon: Layers, label: "Non-brand impressions", value: n0(b.other.impressions), ...(b.hasPrev ? { now: b.other.impressions, before: b.other.prevImpressions } : {}), tone: "#0f9d8a" },
    { icon: Tag, label: "Clicks from brand", value: total ? pct(b.brand.clicks / total) : "–", note: "of the searches Google names", tone: "#e8a10a" },
  ];
  return (
    <section className="panel" aria-label="Brand and non-brand searches">
      <PanelHead
        icon={Tag}
        title={<>Brand vs non-brand searches</>}
        note={<>Brand searches already know you. Non-brand clicks are the ones your SEO work wins, so that&rsquo;s the number to grow.{b.named < 0.95 && total > 0 ? <> Google names the search for {pct(b.named)} of clicks; the rest are hidden for privacy and can&rsquo;t be split.</> : null}</>}
      />
      {!terms.length && !edit ? (
        <div className="gd-track-cta">
          <p className="panel-note">We couldn&rsquo;t guess your brand name from the domain. Add the words people use to search for you by name.</p>
          <div><button type="button" className="dash-btn primary" onClick={() => setEdit(true)}>Add brand terms</button></div>
        </div>
      ) : (
        <>
          <StatTiles days={days} label="Brand vs non-brand" tiles={tiles} />
          {(b.brand.top.length > 0 || b.other.top.length > 0) && (
            <div className="gd-brand-top">
              <p><b>Top brand:</b> {b.brand.top.length ? b.brand.top.join(" · ") : "none yet"}</p>
              <p><b>Top non-brand:</b> {b.other.top.length ? b.other.top.join(" · ") : "none yet"}</p>
            </div>
          )}
        </>
      )}
      {edit ? (
        <BrandEditor g={g} onDone={() => setEdit(false)} />
      ) : (
        terms.length > 0 && (
          <p className="panel-note gd-brand-terms">
            Brand terms{g.status?.brandSaved ? "" : " (our guess)"}: {terms.map((t) => <code key={t}>{t}</code>)}{" "}
            <button type="button" className="fnd-link" onClick={() => setEdit(true)}>Edit</button>
          </p>
        )
      )}
    </section>
  );
}

function BrandEditor({ g, onDone }: { g: GoogleState; onDone: () => void }) {
  const [list, setList] = useState<string[]>(g.brandTerms);
  const [text, setText] = useState("");
  const busy = g.busy === "brand";
  const add = () => {
    const next = cleanBrandTerms([...list, ...text.split(",")]);
    setList(next);
    setText("");
  };
  const save = async (terms: string[] | null) => {
    await g.saveBrand(terms);
    onDone();
  };
  return (
    <div className="gd-brand-edit">
      <p className="panel-note">A search counts as brand when it contains any of these (spaces don&rsquo;t matter, so &ldquo;page lyt&rdquo; matches &ldquo;pagelyt&rdquo;). Add product names and common misspellings too.</p>
      <ul className="gd-terms" aria-label="Brand terms">
        {list.map((t) => (
          <li key={t}>
            <code>{t}</code>
            <button type="button" aria-label={`Remove ${t}`} onClick={() => setList(list.filter((x) => x !== t))}><X /></button>
          </li>
        ))}
      </ul>
      <form className="gd-brand-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a term, or several with commas" aria-label="New brand term" maxLength={200} />
        <button type="submit" className="dash-btn" disabled={!text.trim()}>Add</button>
      </form>
      <div className="gd-brand-actions">
        <button type="button" className="dash-btn primary" disabled={busy} onClick={() => void save(list.length ? list : null)}>{busy ? "Saving…" : "Save"}</button>
        {g.status?.brandSaved && <button type="button" className="dash-btn" disabled={busy} onClick={() => void save(null)}>Use our guess</button>}
        <button type="button" className="fnd-link" disabled={busy} onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

function CompetingPanel({ d, brand, days }: { d: GscData; brand: string[]; days: number }) {
  const rows = useMemo(() => competing(d, brand, 50), [d, brand]);
  return (
    <section className="panel" aria-label="Pages competing for the same search">
      <PanelHead
        icon={Copy}
        title={<>Pages competing for the same search</>}
        note={<>Searches where two or more of your pages each take 10% or more of the impressions, so Google keeps switching between them and neither ranks as well as one strong page would. Keep the main page (most clicks) for that search. Then merge the others into it, point them to it with a link, or re-focus them on a different search.</>}
      />
      <DataTable<Competing>
        rows={rows}
        rowKey={(c) => c.query}
        file={`competing-pages-${days}d`}
        sort={{ col: 1 }}
        limit={8}
        cols={[
          { label: "Search", get: (c) => c.query, wrap: true },
          { label: "Impressions", get: (c) => c.impressions, cell: (c) => n0(c.impressions) },
          { label: "Clicks", get: (c) => c.clicks, cell: (c) => <b>{n0(c.clicks)}</b> },
          {
            label: "Pages (share of impressions, position)",
            get: (c) => c.pages.map((p) => `${p.url} ${Math.round(p.share * 100)}%`).join("; "),
            cell: (c) => (
              <ul className="gd-compete">
                {c.pages.map((p) => (
                  <li key={p.url}>
                    <PageLink url={p.url} /> <span className="gd-pill mute">{Math.round(p.share * 100)}% · pos {p.position.toFixed(1)}</span>
                    {p.url === c.main && <span className="gd-pill ok">main</span>}
                  </li>
                ))}
              </ul>
            ),
            wrap: true,
            noSort: true,
          },
        ]}
        empty={<p className="panel-note">No non-brand search is split across several of your pages. Good: each search has one clear page.</p>}
      />
    </section>
  );
}

function MovesPanel({ d, findings, days }: { d: GscData; findings: Finding[]; days: number }) {
  const [view, setView] = useState<"lost" | "rising">("lost");
  const lost = useMemo(() => searchDrops(d, 50), [d]);
  const rising = useMemo(() => searchRises(d, 50), [d]);
  if (!d.searches) return null; // older cache: shows after the next refresh
  const rows = view === "lost" ? lost : rising;
  const pos = (m: SearchMove) => `${m.prevPosition ? m.prevPosition.toFixed(1) : "–"} → ${m.position ? m.position.toFixed(1) : "–"}`;
  return (
    <section className="panel" aria-label="Searches that lost or gained clicks">
      <PanelHead icon={TrendingDown} title={<>Searches that lost or gained clicks</>} note={<>Each search against the {days} days before, with the page it lands on and the issues on that page. A lower position usually means a competitor moved up or the page changed.</>}>
        <ToggleGroup variant="segmented" size="sm" aria-label="Lost or rising" value={view} onValueChange={(v) => v && setView(v as "lost" | "rising")}>
          <ToggleGroupItem value="lost">Lost ({lost.length})</ToggleGroupItem>
          <ToggleGroupItem value="rising">Rising ({rising.length})</ToggleGroupItem>
        </ToggleGroup>
      </PanelHead>
      <DataTable<SearchMove>
        key={view}
        rows={rows}
        rowKey={(m) => m.query}
        file={`searches-${view}-${days}d`}
        limit={10}
        cols={[
          { label: "Search", get: (m) => m.query, wrap: true },
          { label: "Before", get: (m) => m.prevClicks, cell: (m) => n0(m.prevClicks) },
          { label: "Now", get: (m) => m.clicks, cell: (m) => n0(m.clicks), cls: () => (view === "lost" ? "bad" : "good") },
          { label: "Change", get: (m) => change(m.clicks, m.prevClicks), cell: (m) => { const c = change(m.clicks, m.prevClicks); return c == null ? "new" : `${c > 0 ? "+" : ""}${c}%`; } },
          { label: "Position", get: (m) => m.position || null, cell: pos },
          { label: "Page", get: (m) => m.page, cell: (m) => (m.page ? <PageLink url={m.page} /> : "–") },
          { label: "Issues on that page", get: (m) => (m.page ? findingsOn(m.page, findings).length : 0), cell: (m) => (m.page ? <FindingList list={findingsOn(m.page, findings)} /> : "–"), wrap: true, noSort: true },
        ]}
        empty={<p className="panel-note">{view === "lost" ? "No search lost 30% or more of its clicks (with at least 5 to lose)." : "No search gained 50% or more (with at least 5 clicks now)."}</p>}
      />
    </section>
  );
}

function LooksPanel({ d, findings, days }: { d: GscData; findings: Finding[]; days: number }) {
  const schema = useMemo(() => findings.filter((f) => SCHEMA_FINDINGS.includes(f.id)), [findings]);
  if (!d.appearance) return null;
  const rows = d.appearance.filter((a) => a.clicks || a.impressions);
  if (!rows.length && !schema.length) return null;
  return (
    <section className="panel" aria-label="Rich results">
      <PanelHead icon={Sparkle} title={<>Rich results</>} note={<>Search results that show extras like review stars, FAQs or video, which Google builds from your structured data. They usually get more clicks than a plain blue link.</>} />
      {rows.length ? (
        <DataTable
          rows={rows}
          rowKey={(a) => a.key}
          file={`rich-results-${days}d`}
          sort={{ col: 1 }}
          cols={[
            { label: "Type", get: (a) => lookName(a.key) },
            { label: "Clicks", get: (a) => a.clicks, cell: (a) => <b>{n0(a.clicks)}</b> },
            { label: "Change", get: (a) => change(a.clicks, a.prevClicks), cell: (a) => { const c = change(a.clicks, a.prevClicks); return c == null ? "new" : `${c > 0 ? "+" : ""}${c}%`; }, cls: (a) => { const c = change(a.clicks, a.prevClicks); return c == null ? undefined : c <= -30 ? "bad" : c >= 30 ? "good" : undefined; } },
            { label: "Impressions", get: (a) => a.impressions, cell: (a) => n0(a.impressions) },
            { label: "Click rate", get: (a) => (a.impressions ? a.clicks / a.impressions : 0), cell: (a) => (a.impressions ? pct(a.clicks / a.impressions) : "–") },
          ]}
        />
      ) : (
        <p className="panel-note">None of your results show as a rich result yet.</p>
      )}
      {schema.length > 0 && (
        <div className="gd-looks-fix">
          <p className="panel-note"><b>Structured data issues from this scan</b>, which can stop rich results from showing:</p>
          <FindingList list={schema} />
        </div>
      )}
    </section>
  );
}
