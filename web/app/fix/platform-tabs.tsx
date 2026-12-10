"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { GuidePlatform } from "@/lib/scan/guides-search";
import { CopyCode } from "./copy-code";

/** The fix for each common setup (Nginx, Apache, Cloudflare, WordPress…), one tab each, with a copy button. Every panel
    is in the HTML (hidden ones only hidden), so search engines and AI tools read the code for every platform. */
export function PlatformTabs({ platforms }: { platforms: GuidePlatform[] }) {
  const [at, setAt] = useState(0);
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern, selection follows focus).
  const onKey = (e: KeyboardEvent) => {
    const last = platforms.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(to);
    tabs.current[to]?.focus();
  };

  return (
    <div className="ptabs">
      <div className="ptabs-list" role="tablist" aria-label="Your platform" onKeyDown={onKey}>
        {platforms.map((p, i) => (
          <button
            key={p.name}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-t${i}`}
            aria-controls={`${base}-p${i}`}
            aria-selected={i === at}
            tabIndex={i === at ? 0 : -1}
            onClick={() => setAt(i)}
          >
            {p.name}
          </button>
        ))}
      </div>
      {platforms.map((p, i) => (
        <div key={p.name} role="tabpanel" id={`${base}-p${i}`} aria-labelledby={`${base}-t${i}`} hidden={i !== at} className="ptabs-panel">
          {p.where && <p className="ptabs-where">{p.where}</p>}
          {p.code && <CopyCode code={p.code} />}
          {p.note && <p className="ptabs-note">{p.note}</p>}
        </div>
      ))}
    </div>
  );
}
