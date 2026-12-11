"use client";

import { useEffect, useRef } from "react";
import type { ToolContext } from "@/lib/scan/tools-context";
import type { Suggestion } from "@/lib/serp/suggest";
import { TOOLS_BY_SLUG, type ToolSlug } from "../tools/catalog";
import { ToolIcon } from "../tools/icons";
import { RankChecker } from "../tools/rank-checker";
import { KeywordTool } from "../tools/keyword-tool";
import { IndexChecker, SnippetChecker } from "../tools/google-page-tools";
import { RankAbout } from "../tools/rank-about";

/* ★ Google rankings (?view=rankings): the four live-Google tools as tabs, pre-filled for this site.
   The tab is ?rtab=<slug> in the address; the old ?view=<slug> links to these tools land here too. */

export const RANK_TABS = ["google-rank-checker", "keyword-research", "google-title-checker", "google-index-checker"] as const satisfies readonly ToolSlug[];
export type RankTab = (typeof RANK_TABS)[number];
export const isRankTab = (v: string | null | undefined): v is RankTab => !!v && (RANK_TABS as readonly string[]).includes(v);

const SHORT: Record<RankTab, string> = {
  "google-rank-checker": "Rank",
  "keyword-research": "Keywords",
  "google-title-checker": "Title & snippet",
  "google-index-checker": "On Google?",
};
const LINE: Record<RankTab, string> = {
  "google-rank-checker": "Type a search and see where you rank in Google's top 30, who's above you and what they do better.",
  "keyword-research": "Find what people search around a topic, how hard page one is, and AI blog ideas to win it.",
  "google-title-checker": "See the title and description Google really shows for a page, and whether it rewrote them.",
  "google-index-checker": "Check whether a page is on Google, and what could be keeping it out.",
};

export function Rankings({ ctx, tab, onTab, start, suggest }: { ctx: ToolContext; tab: RankTab; onTab: (t: RankTab) => void; start: { query: string; n: number } | null; suggest: Suggestion[] }) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const t = TOOLS_BY_SLUG.get(tab)!;
  // On phones the tabs are a sideways-scrolling strip: keep the open one fully in view.
  useEffect(() => {
    const el = tabs.current[RANK_TABS.indexOf(tab)];
    const strip = el?.parentElement;
    if (!el || !strip || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({ left: el.offsetLeft - (strip.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [tab]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + RANK_TABS.length) % RANK_TABS.length;
    onTab(RANK_TABS[j]);
    tabs.current[j]?.focus();
  };
  return (
    <div className="rkt">
      <div className="rkt-tabs" role="tablist" aria-label="Google rankings tools">
        {RANK_TABS.map((s, i) => (
          <button
            key={s}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`rkt-${s}`}
            aria-selected={tab === s}
            aria-controls="rkt-panel"
            tabIndex={tab === s ? 0 : -1}
            className="rkt-tab"
            onClick={() => onTab(s)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <ToolIcon slug={s} size={18} />
            <span>{SHORT[s]}</span>
          </button>
        ))}
      </div>
      <div className="tshell" id="rkt-panel" role="tabpanel" aria-labelledby={`rkt-${tab}`}>
        <div className="tshell-head">
          <span className="tshell-ic"><ToolIcon slug={tab} size={20} /></span>
          <b>{t.name}</b>
          <small>{LINE[tab]}</small>
        </div>
        <div className="tshell-body">
          <RankAbout slug={tab} name={t.name} />
          <div className="tools">
            <p className="tctx" role="status">Pre-filled for <b>{ctx.host}</b>. Each check uses live Google results; repeat checks within a week come from our saved copy.</p>
            {tab === "google-rank-checker" ? (
              <RankChecker key={start ? `q${start.n}` : "rank"} ctx={ctx} start={start?.query} suggest={suggest} />
            ) : tab === "keyword-research" ? (
              <KeywordTool ctx={ctx} />
            ) : tab === "google-title-checker" ? (
              <SnippetChecker ctx={ctx} />
            ) : (
              <IndexChecker ctx={ctx} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* Overview card: three searches worth checking (top Search Console searches when connected, else topics from the
   page titles), one click each, or type your own. Weekly tracking (Phase 4) will show here too. */
export function WhereYouRank({ host, ideas, gsc, onCheck, onOpen }: { host: string; ideas: Suggestion[]; gsc: boolean; onCheck: (q: string) => void; onOpen: (t: RankTab) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.current?.value.trim();
    if (q) onCheck(q.slice(0, 100));
  };
  return (
    <section className="panel wyr" aria-labelledby="wyr-h">
      <div className="wyr-head">
        <span className="wyr-ic" aria-hidden="true"><ToolIcon slug="google-rank-checker" size={22} /></span>
        <div>
          <h2 id="wyr-h">Where {host} ranks on Google</h2>
          <p>{ideas.length ? (gsc ? "Your top searches from Search Console. Check where you rank for each on live Google." : "Searches taken from your page titles. Check where you rank, or type your own.") : "Type a search your customers would use and see your position in Google's top 30."}</p>
        </div>
      </div>
      {ideas.length > 0 && (
        <ul className="wyr-list">
          {ideas.map((x, i) => (
            <li key={x.query} style={{ ["--i" as string]: i }}>
              <span className="wyr-q">
                <b>{x.query}</b>
                {x.from === "gsc" && x.position != null && <small>Search Console average: #{x.position} · {x.impressions?.toLocaleString("en-GB")} views</small>}
              </span>
              <button type="button" className="dash-btn" onClick={() => onCheck(x.query)}>Check <span aria-hidden="true">→</span></button>
            </li>
          ))}
        </ul>
      )}
      <form className="wyr-form" onSubmit={submit}>
        <label htmlFor="wyr-q" className="sr-only">A search to check</label>
        <input id="wyr-q" ref={input} type="text" maxLength={100} placeholder={ideas.length ? "Or type another search" : "e.g. best dentist in pune"} required />
        <button type="submit" className="dash-btn primary">Check rank</button>
      </form>
      <p className="wyr-more">
        <button type="button" onClick={() => onOpen("keyword-research")}>Find keyword ideas</button>
        <button type="button" onClick={() => onOpen("google-title-checker")}>What Google shows for your homepage</button>
        <button type="button" onClick={() => onOpen("google-index-checker")}>Is your homepage on Google?</button>
      </p>
    </section>
  );
}
