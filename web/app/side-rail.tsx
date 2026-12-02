"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";

export type RailItem = { id: string; label: string; hint?: string; icon?: ReactNode; badge?: ReactNode };

/** The purple left rail used by the admin panel and the account page: full height, flush to the left edge of the
    screen on desktop, a sticky strip that scrolls sideways on phones. The open section is marked with aria-current. */
export function RailLayout({
  label,
  title,
  items,
  active,
  onPick,
  links,
  children,
}: {
  label: string;
  title?: string;
  items: RailItem[];
  active: string;
  onPick: (id: string) => void;
  /** Links under the sections, at the bottom of the rail (desktop only). */
  links?: { href: string; label: string; icon?: ReactNode }[];
  children: ReactNode;
}) {
  return (
    <div className="rail-layout">
      <nav className="side-rail" aria-label={label}>
        {title && <p className="rail-h">{title}</p>}
        <ul>
          {items.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                className="rail-btn"
                aria-current={active === it.id ? "true" : undefined}
                onClick={(e) => {
                  onPick(it.id);
                  e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
                }}
              >
                {it.icon && <span className="rail-ico" aria-hidden="true">{it.icon}</span>}
                <span className="rail-txt">
                  {it.label}
                  {it.hint && <small>{it.hint}</small>}
                </span>
                {it.badge != null && <span className="rail-badge">{it.badge}</span>}
              </button>
            </li>
          ))}
        </ul>
        {links && links.length > 0 && (
          <div className="rail-foot">
            {links.map((l) => (
              <Link key={l.href} href={l.href}>
                {l.icon && <span className="rail-ico" aria-hidden="true">{l.icon}</span>}
                {l.label}
              </Link>
            ))}
          </div>
        )}
      </nav>
      <div className="rail-main">{children}</div>
    </div>
  );
}

/** Keeps --dash-head-h on <html> equal to the dashboard header's height, so the rail can sit right under it (the
    header wraps to two rows on laptop widths, so its height is measured rather than guessed). */
export function useHeadHeight() {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".dash-top");
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--dash-head-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--dash-head-h");
    };
  }, []);
}
