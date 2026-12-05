"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ModuleKey } from "@/lib/scan/types";
import { Arrow } from "../arrow";
import { ChipRail } from "../chip-rail";
import { AreaIcon } from "../dashboard/icons";

export type PostCard = { slug: string; tag: string; title: string; lead: string; mins: number };
type Topic = { tag: string; id: string; area: string; intro: string };

/* The /blog directory: search box, topic chips, then each topic's posts under its own heading (anchor #<topic id>).
   Every card is in the server HTML; filtering only hides them, so search engines and no-JS visitors see the full list. */
export function BlogBrowser({ posts, topics }: { posts: PostCard[]; topics: Topic[] }) {
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("all");
  const query = q.trim().toLowerCase();
  const shown = useMemo(
    () => new Set(posts.filter((p) => (topic === "all" || p.tag === topic) && (!query || `${p.title} ${p.lead} ${p.tag}`.toLowerCase().includes(query))).map((p) => p.slug)),
    [posts, topic, query]
  );

  return (
    <div className="tb">
      <label className="tb-search">
        <span className="sr-only">Search the blog</span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input type="search" placeholder="Search posts, e.g. llms.txt, Core Web Vitals, DMARC" value={q} onChange={(e) => setQ(e.target.value)} />
        {q && (
          <button type="button" className="tb-clear" onClick={() => setQ("")} aria-label="Clear search">
            ×
          </button>
        )}
      </label>
      <div className="tb-bar">
        <ChipRail label="Filter by topic" active={topic}>
          <button type="button" className="tb-chip" aria-pressed={topic === "all"} onClick={() => setTopic("all")}>
            All posts <small>{posts.length}</small>
          </button>
          {topics.map((t) => (
            <button key={t.id} type="button" className={`tb-chip ga-${t.area}`} aria-pressed={topic === t.tag} onClick={() => setTopic(t.tag)}>
              {t.tag}
              <small>{posts.filter((p) => p.tag === t.tag).length}</small>
            </button>
          ))}
        </ChipRail>
      </div>

      <p className="sr-only" role="status">{shown.size} posts shown</p>
      {shown.size === 0 && (
        <p className="tb-empty">
          No post matches &ldquo;{q}&rdquo;.{" "}
          <button type="button" onClick={() => { setQ(""); setTopic("all"); }}>Show all posts</button>
        </p>
      )}

      {topics.map((t) => {
        const list = posts.filter((p) => p.tag === t.tag);
        const n = list.filter((p) => shown.has(p.slug)).length;
        if (!n) return null;
        return (
          <section key={t.id} id={t.id} className={`tb-group ga-${t.area}`} aria-labelledby={`topic-${t.id}`}>
            <div className="tb-head">
              <span className="tb-head-ic" aria-hidden="true">
                <AreaIcon k={t.area as ModuleKey} size={22} />
              </span>
              <span className="tb-head-tx">
                <h2 id={`topic-${t.id}`}>{t.tag}</h2>
                <p>{t.intro}</p>
              </span>
              <span className="tb-count">{n} {n === 1 ? "post" : "posts"}</span>
            </div>
            <ul className="gb-grid" key={`${topic}|${query}`}>
              {list.map((p, k) => (
                <li key={p.slug} hidden={!shown.has(p.slug)} style={{ ["--i" as string]: k }}>
                  <Link href={`/blog/${p.slug}`} className="gb-card">
                    <b>{p.title}</b>
                    <span className="gb-txt">{p.lead}</span>
                    <span className="gb-meta">
                      <span>{p.mins} min read</span>
                    </span>
                    <span className="gb-go">
                      Read the post <Arrow />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
