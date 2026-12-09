"use client";

import { toast } from "./toast";
import { TableModal } from "./table-modal";
import { CopyButton } from "@/components/avara/CopyButtonBlock";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GUIDES } from "@/lib/scan/guides";
import { findingKey } from "@/lib/scan/score";
import { EFFORT_LABEL, effortOf } from "@/lib/scan/effort";
import { criteriaOf, criterionUrl, wcagTag } from "@/lib/scan/wcag";
import { evidenceText, MODULE_NAMES, type Finding, type PageTable, type Severity } from "@/lib/scan/types";
import type { Traffic } from "@/lib/google/gsc-insights";
import type { Visits } from "@/lib/google/ga4-insights";
import { money, type AdSpend } from "@/lib/google/ads-insights";
import { felt, METRIC_NAMES, METRIC_SHORT, type RealImpact } from "@/lib/google/crux-insights";
import { fmtPct, STATE_LABEL, type Impact } from "@/lib/google/impact-insights";

const FIRST_ROWS = 10;

const pathOf = (u: string) => {
  try {
    const x = new URL(u);
    return x.pathname + x.search || "/";
  } catch {
    return u;
  }
};
const safeHref = (u: string) => (/^https?:\/\//i.test(u) ? u : undefined);

/* Every page a finding affects: the first 10, then "Show all N pages" opens the full list in a modal. */
function PagesTable({ t, title }: { t: PageTable; title: string }) {
  const [all, setAll] = useState(false);
  const n = t.rows.length;
  const table = (rows: PageTable["rows"]) => (
    <div className="fpt-wrap">
      <table>
        <caption className="sr-only">Pages affected: {title}</caption>
        <thead>
          <tr>
            <th scope="col" className="fpt-n">#</th>
            <th scope="col">Page</th>
            {t.cols.map((c) => <th scope="col" key={c}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.url}-${i}`}>
              <td className="fpt-n">{i + 1}</td>
              <td className="fpt-page">
                {safeHref(r.url) ? <a href={r.url} target="_blank" rel="noopener noreferrer nofollow">{pathOf(r.url)}</a> : pathOf(r.url)}
              </td>
              {r.cells.map((c, j) => <td key={j}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <div className="fpt">
      {table(t.rows.slice(0, FIRST_ROWS))}
      {n > FIRST_ROWS && (
        <>
          <button type="button" className="fnd-link fpt-more" aria-haspopup="dialog" onClick={() => setAll(true)}>
            Show all {n} pages
          </button>
          <TableModal open={all} onClose={() => setAll(false)} title="Pages affected" note={`${title}. All ${n} pages.`}>
            <div className="fpt">{table(t.rows)}</div>
          </TableModal>
        </>
      )}
    </div>
  );
}

const compact = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));

const LABEL: Record<Severity, string> = { high: "Important", medium: "Worth fixing", low: "Minor" };
const SEV_TIP: Record<Severity, string> = {
  high: "Affects visitors or search engines right now. Fix these first.",
  medium: "A clear gain, but not urgent.",
  low: "Polish for when you have time.",
};

const GROUPS: { sev: Severity; title: string; hint: string }[] = [
  { sev: "high", title: "Fix these first", hint: "These affect visitors or search engines right now." },
  { sev: "medium", title: "Worth improving", hint: "Clear gains, but not urgent." },
  { sev: "low", title: "Minor polish", hint: "Nice to have when you have time." },
];

/* The finding's full detail in a side sheet (a bottom sheet on phones): a native modal <dialog>, so focus,
   Escape and the page behind are handled by the browser. Closes on the backdrop too, with a slide-out. */
function FindingDrawer({
  f,
  fixed,
  onToggleFixed,
  copyText,
  onClose,
}: {
  f: Finding;
  fixed: boolean;
  onToggleFixed?: () => void;
  copyText: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const close = () => {
    const d = ref.current;
    if (!d || d.classList.contains("out")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onClose();
    d.classList.add("out");
    window.setTimeout(onClose, 240);
  };
  return (
    <dialog
      ref={ref}
      className="fdr"
      aria-labelledby="fdr-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="fdr-in">
        <header className="fdr-head">
          <span className={`sev sev-${f.severity}`}>{LABEL[f.severity]}</span>
          <span className="fm">{MODULE_NAMES[f.module]}</span>
          <button type="button" className="fdr-x" aria-label="Close" onClick={close}>×</button>
        </header>
        <h2 id="fdr-title" className="fdr-t">{f.title}</h2>
        <section className="fdr-sec">
          <h3>Why it matters</h3>
          <p>{f.why}</p>
        </section>
        <section className="fdr-sec fdr-fix">
          <h3>How to fix</h3>
          <p>{f.fix}</p>
        </section>
        {f.module === "accessibility" && (
          <section className="fdr-sec">
            <h3>WCAG 2.2</h3>
            {criteriaOf(f).length ? (
              <ul className="fdr-wcag">
                {criteriaOf(f).map((c) => (
                  <li key={c.id}>
                    <span className="wc-id">{c.id}</span>
                    <a href={criterionUrl(c)} target="_blank" rel="noopener noreferrer">{c.name}<span className="sr-only"> (W3C explanation, opens in a new tab)</span></a>
                    <span className={`wc-pill l-${c.level.toLowerCase()}`}>Level {c.level}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Not a WCAG requirement, but a best practice that makes the page easier to use with a screen reader or keyboard.</p>
            )}
          </section>
        )}
        {f.pages?.rows.length ? (
          <section className="fdr-sec">
            <h3>Pages affected ({f.pages.rows.length})</h3>
            <PagesTable t={f.pages} title={f.title} />
          </section>
        ) : f.evidence ? (
          <section className="fdr-sec">
            <h3>Evidence</h3>
            <code className="fdr-ev">{f.evidence}</code>
          </section>
        ) : null}
        <footer className="fdr-foot">
          {onToggleFixed && (
            <button type="button" className={`btn${fixed ? " ghost" : ""}`} onClick={() => { onToggleFixed(); close(); }}>
              {fixed ? "Reopen this issue" : "Mark as fixed"}
            </button>
          )}
          <CopyButton value={copyText} variant="outline" label="Copy for my developer" onCopy={(_, ok) => toast(ok ? "Fix copied for your developer" : "Your browser blocked copying", ok ? undefined : { tone: "err" })} />
          {GUIDES[f.id] && (
            <Link className="fnd-link" href={`/fix/${f.id}`} target="_blank">Step-by-step guide</Link>
          )}
          <GoogleCheckLink id={f.id} onGo={close} />
        </footer>
      </div>
    </dialog>
  );
}

/* Findings a live-Google check can confirm: the tool and its button text. In the dashboard it opens the tool in
   ★ Google rankings (?view=<slug>); elsewhere the public tool page. */
const GOOGLE_CHECK: Record<string, { slug: string; label: string }> = {
  noindex: { slug: "google-index-checker", label: "Check if it's on Google" },
  "crawl-noindex-in-sitemap": { slug: "google-index-checker", label: "Check if it's on Google" },
  "no-title": { slug: "google-title-checker", label: "See what Google shows" },
  "title-length": { slug: "google-title-checker", label: "See what Google shows" },
  "no-description": { slug: "google-title-checker", label: "See what Google shows" },
  "description-length": { slug: "google-title-checker", label: "See what Google shows" },
};
function GoogleCheckLink({ id, onGo }: { id: string; onGo: () => void }) {
  const path = usePathname();
  const c = GOOGLE_CHECK[id];
  if (!c) return null;
  const inDash = path?.startsWith("/dashboard/");
  return <Link className="fnd-link" href={inDash ? `?view=${c.slug}` : `/tools/${c.slug}`} target={inDash ? undefined : "_blank"} onClick={inDash ? onGo : undefined}>{c.label}</Link>;
}

/** On a fixed finding: how its pages did since the fix (Google clicks, else visits, else real-user speed). */
function AfterBadge({ i }: { i: Impact }) {
  const c = i.clicks ?? i.sessions ?? i.keyEvents;
  const what = i.clicks ? "Google clicks" : i.sessions ? "visits" : "key events";
  const tone = i.state === "better" ? " up" : i.state === "worse" ? " down" : "";
  const text = i.state === "measuring" ? `Measuring · ${i.daysAfter} day${i.daysAfter === 1 ? "" : "s"}` : i.basis === "speed" && i.speed ? `${STATE_LABEL[i.state]} · ${METRIC_SHORT[i.speed.metric]}` : c ? `${what} ${fmtPct(c.pct)} since fix` : STATE_LABEL[i.state];
  const tip = c ? `Per day on its pages, ${i.daysAfter} days since the fix against the 28 days before: ${what} ${fmtPct(c.pct)}${c.site != null ? `, whole site ${fmtPct(c.site)}` : ""}` : "Since you marked it fixed";
  return <span className={`trf after${tone}`} data-tip={tip}>{text}</span>;
}

/* Plain-language list. The headline and "why it matters" are always visible;
   the title or "How to fix" opens the full detail in a side sheet. */
function Item({
  f,
  fixed,
  onToggleFixed,
  showModule,
  index,
  gain,
  traffic,
  visits,
  spend,
  real,
  after,
}: {
  f: Finding;
  fixed: boolean;
  onToggleFixed?: (key: string) => void;
  showModule: boolean;
  index: number;
  gain?: number;
  /** Google clicks and impressions on the pages this finding affects (Search Console connected). */
  traffic?: Traffic;
  /** Google Analytics visits on the pages this finding affects (Analytics connected). */
  visits?: Visits;
  /** Google Ads spend landing on the pages this finding affects (Google Ads connected). */
  spend?: AdSpend;
  /** Real-user speed (Chrome UX Report) for a speed finding: shown when real visitors feel it. */
  real?: RealImpact;
  /** What happened on its pages since it was marked as fixed (Google data fix impact). */
  after?: Impact;
}) {
  const [open, setOpen] = useState(false);
  const k = findingKey(f);

  const wc = criteriaOf(f);
  const fixText = `${f.title}${wc.length ? `\nWCAG 2.2: ${wc.map((c) => `${c.id} ${c.name} (Level ${c.level})`).join("; ")}` : ""}\nWhy it matters: ${f.why}\nHow to fix: ${f.fix}${evidenceText(f) ? `\nEvidence:${f.pages?.rows.length ? "\n" : " "}${evidenceText(f)}` : ""}`;

  return (
    <li data-k={k} className={`fnd sev-${f.severity}${fixed ? " is-fixed" : ""}`} style={{ ["--i" as string]: index }}>
      <div className="fnd-row">
        {onToggleFixed && (
          <label className="fnd-check" title={fixed ? "Marked as fixed" : "Mark as fixed"}>
            <input type="checkbox" checked={fixed} onChange={() => onToggleFixed(k)} />
            <span className="sr-only">Mark “{f.title}” as fixed</span>
          </label>
        )}
        <div className="fnd-body">
          <div className="fnd-top">
            <span className="sev" data-tip={SEV_TIP[f.severity]}>{LABEL[f.severity]}</span>
            {gain ? <span className="gain" data-tip="Points this adds to your overall score once fixed">+{gain} pt{gain === 1 ? "" : "s"}</span> : null}
            <span className={`eff eff-${effortOf(f)}`} data-tip="Rough effort to fix">{EFFORT_LABEL[effortOf(f)]}</span>
            {wcagTag(f) && <span className={`wcag-tag${wc.length ? "" : " bp"}`} data-tip={wc.length ? wc.map((c) => `${c.id} ${c.name} (${c.level})`).join(" · ") : "Best practice, not a WCAG requirement"}>{wcagTag(f)}</span>}
            {showModule && <span className="fm">{MODULE_NAMES[f.module]}</span>}
            {traffic && traffic.impressions > 0 && (
              <span className="trf" data-tip={`Google Search, last 28 days, on ${traffic.scope === "site" ? "the whole site" : traffic.scope === "homepage" ? "the homepage" : `the ${traffic.pages} affected page${traffic.pages === 1 ? "" : "s"}`}: ${traffic.clicks.toLocaleString("en-GB")} clicks, ${traffic.impressions.toLocaleString("en-GB")} impressions`}>
                {compact(traffic.clicks)} Google clicks{traffic.scope === "site" ? " · site-wide" : ""}
              </span>
            )}
            {visits && visits.sessions > 0 && (
              <span className="trf vis" data-tip={`Google Analytics, last 28 days, on ${visits.scope === "site" ? "the whole site" : visits.scope === "homepage" ? "the homepage" : `the ${visits.pages} affected page${visits.pages === 1 ? "" : "s"}`}: ${visits.sessions.toLocaleString("en-GB")} visits, ${Math.round((visits.engaged / visits.sessions) * 100)}% engaged`}>
                {compact(visits.sessions)} visits{visits.scope === "site" ? " · site-wide" : ""}
              </span>
            )}
            {spend && spend.cost >= 1 && spend.scope !== "site" && (
              <span className="trf ads" data-tip={`Google Ads, last 28 days: ${money(spend.cost, spend.currency, 2)} of ad spend and ${spend.clicks.toLocaleString("en-GB")} ad clicks landing on ${spend.scope === "homepage" ? "the homepage" : `the ${spend.pages} affected page${spend.pages === 1 ? "" : "s"}`}`}>
                {money(spend.cost, spend.currency)} ad spend
              </span>
            )}
            {real && felt(real) && (
              <span className="trf real" data-tip={`Chrome UX Report, real visitors on phones, last 28 days: ${METRIC_NAMES[real.metric]} ${real.measured ? `is over Google's "good" limit on ${real.failing} of the ${real.measured} measured page${real.measured === 1 ? "" : "s"}` : ""}${real.measured && real.site ? "; " : ""}${real.site ? `the whole site is rated ${real.site === "ni" ? "needs improvement" : real.site}` : ""}`}>
                {METRIC_SHORT[real.metric]} slow for real users{real.measured ? ` · ${real.failing}/${real.measured} pages` : ""}
              </span>
            )}
            {fixed && after && after.state !== "nodata" && <AfterBadge i={after} />}
          </div>
          <h3 className="ft">
            <button type="button" className="ft-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>{f.title}</button>
          </h3>
          <p className="fwhy">{f.why}</p>
          <button type="button" className="fnd-link" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            How to fix <span aria-hidden="true">→</span>
          </button>
          {open && (
            <FindingDrawer
              f={f}
              fixed={fixed}
              onToggleFixed={onToggleFixed ? () => onToggleFixed(k) : undefined}
              copyText={fixText}
              onClose={() => setOpen(false)}
            />
          )}
        </div>
      </div>
    </li>
  );
}

export function Findings({
  findings,
  title = "What to fix first",
  fixed,
  onToggleFixed,
  grouped = false,
  gains,
  traffic,
  visits,
  spend,
  real,
  after,
}: {
  findings: Finding[];
  title?: string;
  fixed?: Set<string>;
  onToggleFixed?: (key: string) => void;
  gains?: Map<string, number>;
  traffic?: Map<string, Traffic>;
  visits?: Map<string, Visits>;
  spend?: Map<string, AdSpend>;
  real?: Map<string, RealImpact>;
  after?: Map<string, Impact>;
  /** Group by priority with plain-English headings (used on single-area views). */
  grouped?: boolean;
}) {
  const item = (f: Finding, i: number, showModule: boolean) => (
    <Item key={findingKey(f)} f={f} index={i} fixed={!!fixed?.has(findingKey(f))} onToggleFixed={onToggleFixed} showModule={showModule} gain={fixed?.has(findingKey(f)) ? undefined : gains?.get(findingKey(f))} traffic={traffic?.get(findingKey(f))} visits={visits?.get(findingKey(f))} spend={spend?.get(findingKey(f))} real={real?.get(findingKey(f))} after={after?.get(findingKey(f))} />
  );

  if (!grouped) {
    return (
      <section className="findings" aria-label={title}>
        <div className="fnd-head"><h2>{title}</h2></div>
        <ul>{findings.map((f, i) => item(f, i, true))}</ul>
      </section>
    );
  }

  return (
    <div className="findings-grouped">
      {GROUPS.map((g) => {
        const list = findings.filter((f) => f.severity === g.sev);
        if (!list.length) return null;
        return (
          <section key={g.sev} className="findings" aria-label={g.title}>
            <div className="fnd-head">
              <h2>{g.title}</h2>
              <span className="fnd-hint">{g.hint}</span>
            </div>
            <ul>{list.map((f, i) => item(f, i, false))}</ul>
          </section>
        );
      })}
    </div>
  );
}
