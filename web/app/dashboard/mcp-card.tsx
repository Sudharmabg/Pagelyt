"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { track } from "@/lib/analytics";
import { OrbitArt } from "./action-modal";

/* "Connect Claude & ChatGPT": the MCP card at the end of the dashboard's "Do more with this report" grid, for the
   signed-in owner on every plan. It opens Account → AI apps (/account?tab=ai-apps). Once the account has a connected
   app or a working API key it says so and its button becomes "Manage". Built like the star cards (`.sx`). */

type Summary = { apps: string[]; keys: number };
const COLOR = "#5a46c8";

export function McpCard({ host, index }: { host: string; index: number }) {
  const [s, setS] = useState<Summary | null>(null);

  useEffect(() => {
    let off = false;
    void (async () => {
      const t = (await supabaseBrowser()?.auth.getSession())?.data.session?.access_token;
      if (!t) return;
      const r = await fetch("/api/account/apps?summary=1", { headers: { authorization: `Bearer ${t}` } }).catch(() => null);
      const j = r?.ok ? ((await r.json().catch(() => null)) as Summary | null) : null;
      if (!off && j && Array.isArray(j.apps)) setS({ apps: j.apps, keys: Number(j.keys) || 0 });
    })();
    return () => {
      off = true;
    };
  }, []);

  const connected = !!s && (s.apps.length > 0 || s.keys > 0);
  const names = s ? [...new Set(s.apps)] : [];
  const hook = !connected
    ? `Ask Claude or ChatGPT about ${host}`
    : names.length
      ? `${names.length > 2 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.join(" and ")} ${names.length === 1 ? "is" : "are"} connected`
      : `API key ready`;
  const text = connected ? "Ask your AI app about this report, or connect another." : "Your AI app reads this report and can start rescans.";

  return (
    <li style={{ ["--i" as string]: index }}>
      <Link
        href="/account?tab=ai-apps"
        className="sx"
        style={{ ["--xc" as string]: COLOR }}
        onClick={() => track("mcp_card_clicked", { state: connected ? "connected" : "new" })}
      >
        <span className="sx-art" aria-hidden="true">
          <OrbitArt icon="plug" ring={["chat", "ai", "list", "search"]} />
        </span>
        <span className="sx-body">
          <span className="sx-top">
            <span className="sx-name">Connect Claude &amp; ChatGPT</span>
            <span className="sx-tags">
              <span className="sx-tag">All plans</span>
            </span>
          </span>
          <b className="sx-hook">{hook}</b>
          <span className="sx-text">{text}</span>
          <span className="sx-cta">{connected ? "Manage" : "Connect"}<span className="sx-arrow" aria-hidden="true">→</span></span>
        </span>
      </Link>
    </li>
  );
}
