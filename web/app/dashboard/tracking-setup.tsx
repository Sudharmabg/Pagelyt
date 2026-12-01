"use client";

import { useEffect, useMemo, useState } from "react";
import { BellRing, CalendarClock, CircleCheck, CirclePause, FilePen, Link2, Tags } from "lucide-react";
import { KIND_NAMES, gtmAudit, gtmTotals, type GtmCheck, type GtmData, type GtmTag } from "@/lib/google/gtm-insights";
import type { TrackingSummary } from "@/lib/scan/types";
import { Busy, GoogleMark } from "./google-data";
import { DataTable, PanelHead, type Col } from "./google-kit";
import type { GoogleState } from "./use-google";

/* The Tracking setup section of the Analytics tab: what the scan saw on the homepage (Tag Manager containers, GA4 and
   Ads IDs in the page code, Consent Mode, old Universal Analytics, other analytics tools), then, with Tag Manager
   connected (read-only), the linked container's live version checked against Analytics, Google Ads and the homepage. */

const NOTICE: Record<string, { text: string; bad?: boolean }> = {
  connected: { text: "Tag Manager is connected. Pagelyt now reads this site's container, refreshed once a day." },
  pick: { text: "Tag Manager is connected. Pick the container for this site below." },
  noproperty: { text: "Google is connected, but this Google account can't see any Tag Manager containers. Connect the Google account that has the site's Tag Manager.", bad: true },
  cancelled: { text: "Tag Manager wasn't connected: the consent screen was closed or access was declined.", bad: true },
  scope: { text: "Tag Manager wasn't connected: the Tag Manager permission was unticked. Connect again and leave it ticked.", bad: true },
  plan: { text: "Google data comes with the Professional and Business plans.", bad: true },
  failed: { text: "Tag Manager couldn't be connected just now. Please try again.", bad: true },
};

type Scan = { id: string; host: string; tracking?: TrackingSummary | null };

export function TrackingSetup({ g, scan, notice }: { g: GoogleState; scan: Scan; notice: string | null }) {
  const s = g.status!;
  const note = notice && NOTICE[notice];
  const c = s.gtmCache;
  return (
    <section className="panel" aria-labelledby="gd-track-h">
      <PanelHead id="gd-track-h" icon={Tags} title={<>Tracking setup</>} note={<>What your homepage loads to measure visitors, and{s.gtm && s.gtmContainer ? " what your Tag Manager container does" : " (with Tag Manager connected) what each tag in your container does"}, checked against your Analytics and Ads numbers.</>} />
      {note && <p className={`panel gd-note${note.bad ? " bad" : ""}`} role="status"><span>{note.text}</span></p>}
      <OnPage t={scan.tracking} gtm={g.gtm} />

      {!s.gtm ? (
        <div className="gd-track-cta">
          <p className="panel-note">
            <b>Connect Google Tag Manager</b> to see every tag in your container, which ones never fire, GA4 events that never reach Analytics, key events no tag sends, tags without consent settings and changes you haven&rsquo;t published.
          </p>
          <button type="button" className="dash-btn gd-btn" onClick={() => void g.connect(scan.id, "gtm")} disabled={g.busy === "connect"}>
            <GoogleMark />{g.busy === "connect" ? "Opening Google…" : "Connect Tag Manager"}
          </button>
          <p className="gd-fine">Read-only: Pagelyt can&rsquo;t change or publish anything in your container.</p>
        </div>
      ) : !s.gtmContainer ? (
        <GtmPicker g={g} host={scan.host} />
      ) : !c?.data ? (
        g.busy === "gtmrefresh" || g.busy === "refresh" || g.busy === "link" || g.busy === "load" ? <div className="panel-note" role="status"><Busy label="Reading your Tag Manager container…" /></div> : <p className="panel-note">{c?.error ?? "No Tag Manager data yet."}</p>
      ) : (
        <>
          {c.error && <p className="panel gd-note bad" role="alert"><span>{c.error} Showing the container as it was on {new Date(c.fetchedAt).toLocaleDateString("en-GB")}.</span></p>}
          <Container d={c.data} g={g} tracking={scan.tracking ?? null} />
        </>
      )}
      {s.gtm && s.gtmContainer && <Footer g={g} host={scan.host} fetchedAt={c?.fetchedAt} />}
    </section>
  );
}

const CONSENT: Record<NonNullable<TrackingSummary["consent"]>, string> = {
  page: "Set in the page code",
  container: "Set in Tag Manager",
  tool: "Likely set by your consent tool",
};

/** What the scan saw on the homepage. */
function OnPage({ t, gtm }: { t?: TrackingSummary | null; gtm: GtmData | null }) {
  if (!t) return <p className="panel-note">Scan the site again to see what it loads: this report was made before Pagelyt checked the tracking setup.</p>;
  const seenGa4 = (t.gtagSeen ?? []).filter((x) => x.startsWith("G-"));
  // The connected container's live version has no Google tag, so a gtag.js load can only be the page's own code.
  const noGoogleTag = !!gtm?.version && gtmTotals(gtm).google === 0;
  const ids = (xs: string[]) => (xs.length ? xs.map((x, i) => <span key={x}>{i ? ", " : ""}<code>{x}</code></span>) : "None found");
  const rows: [string, React.ReactNode][] = [
    ["Google Tag Manager", t.gtm.length ? t.gtm.map((c, i) => (
      <span key={c.id}>{i ? "; " : ""}<code>{c.id}</code>{c.read ? (c.ga4.length || c.ads.length ? <> sends to {[...c.ga4, ...c.ads].map((x, j) => <span key={x}>{j ? ", " : ""}<code>{x}</code></span>)}</> : " (no GA4 or Ads tag in it)") : ""}</span>
    )) : "None found"],
    ["GA4 in the page code", t.ga4.length ? ids(t.ga4) : seenGa4.length ? <>{ids(seenGa4)} {noGoogleTag ? "(your container has no Google tag, so the page code loads it)" : "(loaded by Tag Manager or the page code)"}</> : t.gtag ? "gtag.js loads, no GA4 ID set in the page" : "None found"],
    ...(t.ads.length ? [["Google Ads in the page code", ids(t.ads)] as [string, React.ReactNode]] : []),
    // Red only when every container was read: a default set by a script or an unread container can't be seen.
    ["Consent Mode", t.consent ? CONSENT[t.consent] : t.gtm.some((c) => c.consent) ? CONSENT.container : t.gtm.every((c) => c.read) && !t.gtagSeen?.length ? <span className="bad-text">Not found</span> : "Not in the page HTML (a script or your container may set it)"],
    ...(t.ua.length ? [["Old Universal Analytics", <span key="ua" className="bad-text">{t.ua.join(", ")} (collects nothing since July 2024)</span>] as [string, React.ReactNode]] : []),
    ["Other analytics", t.other.length ? t.other.join(", ") : "None found"],
  ];
  return (
    <div className="crawl-wrap">
      <table className="crawl gd-t gd-track">
        <caption className="sr-only">Found on the homepage</caption>
        <tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td className="gd-wrap">{v}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function Container({ d, g, tracking }: { d: GtmData; g: GoogleState; tracking: TrackingSummary | null }) {
  // Checked against the 28-day Analytics and Ads numbers (the container has no date window).
  const ga4 = g.status?.ga4Cache?.data ?? null;
  const ads = g.status?.adsCache?.data ?? null;
  const checks = useMemo(() => gtmAudit(d, { ga4, ads, tracking }), [d, ga4, ads, tracking]);
  const t = gtmTotals(d);
  const at = d.version?.at ? new Date(d.version.at) : null;
  const tiles = [
    { icon: CircleCheck, label: "Live tags", value: String(t.live), note: `${t.google} Google · ${t.live - t.google} other` },
    { icon: BellRing, label: "GA4 event tags", value: String(t.events) },
    { icon: CirclePause, label: "Paused", value: String(t.paused) },
    { icon: CalendarClock, label: "Last published", value: !d.version ? "Never" : at ? at.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : `v${d.version.id}`, note: d.version ? `Version ${d.version.id}${d.version.name ? `: ${d.version.name}` : ""}` : undefined },
    { icon: FilePen, label: "Unpublished changes", value: d.changes == null ? "–" : String(d.changes) },
  ];
  const cols: Col<GtmTag>[] = [
    { label: "Tag", get: (x) => x.name, wrap: true },
    { label: "Type", get: (x) => KIND_NAMES[x.kind], cell: (x) => (x.vendor ? `${KIND_NAMES[x.kind]} · ${x.vendor}` : KIND_NAMES[x.kind]) },
    { label: "Sends", get: (x) => x.event ?? x.tagId ?? "", cell: (x) => (x.event || x.tagId ? <code>{[x.event, x.tagId].filter(Boolean).join(" → ")}</code> : "–"), wrap: true },
    { label: "Triggers", get: (x) => x.triggers, cls: (x) => (!x.paused && x.triggers === 0 ? "bad" : undefined) },
    { label: "Consent", get: (x) => x.consent, cell: (x) => (x.google ? "Built in" : x.consent === "needed" ? "Required" : x.consent === "notNeeded" ? "Not needed" : "Not set") },
    { label: "Status", get: (x) => (x.paused ? 1 : 0), cell: (x) => (x.paused ? <span className="gd-pill">Paused</span> : <span className="gd-pill ok">Live</span>) },
  ];
  return (
    <>
      <h3 className="gd-track-h">Tag Manager · <code>{d.publicId}</code> {d.name}</h3>
      <div className="gd-tiles-wrap">
        <ul className="gd-tiles" aria-label="Tag Manager container" data-n={tiles.length}>
          {tiles.map((x, i) => (
            <li key={x.label} style={{ ["--tc" as string]: "var(--gd-s1)", ["--i" as string]: i }}>
              <div className="gd-tile-top"><span className="gd-tile-ic" aria-hidden="true"><x.icon /></span><span className="gd-tile-l">{x.label}</span></div>
              <b className="gd-tile-v">{x.value}</b>
              {x.note && <span className="gd-tile-note">{x.note}</span>}
            </li>
          ))}
        </ul>
      </div>
      <Checks checks={checks} />
      {d.tags.length > 0 && <DataTable rows={d.tags} cols={cols} file={`gtm-${d.publicId}`} sort={{ col: 5, desc: false }} limit={12} rowKey={(x) => x.id} title="Tags in the live version" />}
    </>
  );
}

function Checks({ checks }: { checks: GtmCheck[] }) {
  if (!checks.length) return <p className="panel gd-note" role="status"><span>No problems found in the container: every live tag has a trigger, nothing is sent twice and the events it sends reach Analytics.</span></p>;
  return (
    <ul className="gd-checks">
      {checks.map((c) => (
        <li key={c.id + c.title} className={`gd-check ${c.level}`}>
          <span className={`gd-pill${c.level === "bad" ? " bad" : c.level === "info" ? " mute" : ""}`}>{c.level === "bad" ? "Fix" : c.level === "warn" ? "Check" : "Note"}</span>
          <div>
            <b>{c.title}</b>
            <p>{c.detail}</p>
            {c.tags?.length ? <p className="gd-check-tags">{c.tags.slice(0, 12).map((x, i) => <span key={x + i}>{i ? ", " : ""}{x}</span>)}{c.tags.length > 12 ? ` and ${c.tags.length - 12} more` : ""}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function GtmPicker({ g, host }: { g: GoogleState; host: string }) {
  const list = g.status?.gtmContainers;
  const [pick, setPick] = useState("");
  const { loadProps } = g;
  useEffect(() => {
    if (!list) void loadProps("gtm");
  }, [list, loadProps]);
  return (
    <div className="gd-track-pick">
      <h3 className="gd-track-h"><Link2 aria-hidden="true" /> Which Tag Manager container is {host}?</h3>
      {!list ? (
        <div className="panel-note" role="status"><Busy label="Loading your Tag Manager containers…" /></div>
      ) : list.length === 0 ? (
        <p className="panel-note">This Google account ({g.status?.email}) can&rsquo;t see any Tag Manager web containers. Ask the container&rsquo;s admin to add it with Read access, or connect the Google account that has it.</p>
      ) : (
        <form className="gd-pick" onSubmit={(e) => { e.preventDefault(); if (pick) void g.link(pick, "gtm"); }}>
          <label>
            <span className="sr-only">Tag Manager container</span>
            <select value={pick} onChange={(e) => setPick(e.target.value)} required>
              <option value="">Choose a container…</option>
              {list.map((c) => <option key={c.path} value={c.path}>{c.publicId} · {c.name}{c.account ? ` (${c.account})` : ""}</option>)}
            </select>
          </label>
          <button type="submit" className="dash-btn primary" disabled={!pick || g.busy === "link"}>{g.busy === "link" ? "Linking…" : "Use this container"}</button>
        </form>
      )}
    </div>
  );
}

function Footer({ g, host, fetchedAt }: { g: GoogleState; host: string; fetchedAt?: string }) {
  const [changing, setChanging] = useState(false);
  const s = g.status!;
  return (
    <>
      <p className="gd-foot">
        <span>Tag Manager · {s.gtmPublicId ?? ""} {s.gtmName ?? ""}{fetchedAt ? ` · updated ${new Date(fetchedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : ""}</span>
        <button type="button" className="fnd-link" onClick={() => void g.refresh(true, "gtm")} disabled={g.busy === "gtmrefresh"}>{g.busy === "gtmrefresh" ? "Refreshing…" : "Refresh now"}</button>
        <button type="button" className="fnd-link" onClick={() => setChanging((v) => !v)}>{changing ? "Keep this container" : "Change container"}</button>
      </p>
      {changing && <GtmPicker g={g} host={host} />}
    </>
  );
}
