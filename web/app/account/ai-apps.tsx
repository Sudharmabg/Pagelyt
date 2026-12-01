"use client";

import { useEffect, useState } from "react";
import { CopyCode } from "../fix/copy-code";
import { SITE_URL } from "../site-config";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { track } from "@/lib/analytics";

/* AI apps (MCP): personal API keys that let Claude, Cursor, VS Code and other MCP clients read this account's reports
   and start scans through /api/mcp. A new key is shown once, with setup snippets that already contain it. */

type Key = { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null };
type Client = "claude-code" | "cursor" | "vscode" | "claude-desktop";

const MCP_URL = `${SITE_URL}/api/mcp`;
const CLIENTS: { id: Client; label: string }[] = [
  { id: "claude-code", label: "Claude Code" },
  { id: "cursor", label: "Cursor" },
  { id: "vscode", label: "VS Code" },
  { id: "claude-desktop", label: "Claude Desktop" },
];

function snippet(c: Client, key: string): { where: string; code: string } {
  const auth = `Bearer ${key}`;
  switch (c) {
    case "claude-code":
      return { where: "Run this in a terminal (--scope user makes it work in every project):", code: `claude mcp add --transport http --scope user pagelyt ${MCP_URL} --header "Authorization: ${auth}"` };
    case "cursor":
      return { where: "Add this to ~/.cursor/mcp.json:", code: JSON.stringify({ mcpServers: { pagelyt: { url: MCP_URL, headers: { Authorization: auth } } } }, null, 2) };
    case "vscode":
      return { where: "Add this to .vscode/mcp.json in your project (or your user MCP settings):", code: JSON.stringify({ servers: { pagelyt: { type: "http", url: MCP_URL, headers: { Authorization: auth } } } }, null, 2) };
    case "claude-desktop":
      return {
        where: "Add this to claude_desktop_config.json (Settings → Developer → Edit Config). It needs Node.js installed:",
        code: JSON.stringify({ mcpServers: { pagelyt: { command: "npx", args: ["-y", "mcp-remote", MCP_URL, "--header", "Authorization:${PAGELYT_AUTH}"], env: { PAGELYT_AUTH: auth } } } }, null, 2),
      };
  }
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Never");

async function call(method: "GET" | "POST" | "DELETE", path: string, body?: unknown) {
  const t = (await supabaseBrowser()?.auth.getSession())?.data.session?.access_token;
  const r = await fetch(path, { method, headers: { authorization: `Bearer ${t}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(typeof j.error === "string" ? j.error : "Something went wrong. Please try again.");
  return j;
}

export function AiApps() {
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [max, setMax] = useState(10);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<{ key: string; name: string } | null>(null);
  const [client, setClient] = useState<Client>("claude-code");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    call("GET", "/api/account/keys")
      .then((j) => {
        setKeys(j.keys as Key[]);
        setMax(Number(j.max) || 10);
      })
      .catch((e) => {
        setErr(e instanceof Error ? e.message : String(e));
        setKeys([]);
      });
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Give the key a name, such as the app you'll use it in.");
    setBusy("new");
    setErr("");
    try {
      const j = await call("POST", "/api/account/keys", { name: name.trim() });
      setFresh({ key: j.key as string, name: (j.info as Key).name });
      setKeys((k) => [j.info as Key, ...(k ?? [])]);
      setName("");
      track("mcp_key_created");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const revoke = async (k: Key) => {
    if (!window.confirm(`Revoke "${k.name}"? Any app using it stops working straight away. This can't be undone.`)) return;
    setBusy(k.id);
    setErr("");
    try {
      await call("DELETE", `/api/account/keys?id=${encodeURIComponent(k.id)}`);
      setKeys((all) => (all ?? []).filter((x) => x.id !== k.id));
      if (fresh && k.prefix && fresh.key.startsWith(k.prefix)) setFresh(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const s = snippet(client, fresh?.key ?? "YOUR_API_KEY");
  const full = keys !== null && keys.length >= max;

  return (
    <>
      <ConnectedApps />
      <section className="panel" aria-labelledby="acct-ai-h">
        <h2 id="acct-ai-h">API keys</h2>
        <p className="panel-note">For apps set up with a config file or command, such as Claude Code, Cursor, VS Code and Claude Desktop. Make one key per app so you can revoke them one at a time.</p>

        {fresh && (
          <div className="acct-ok" role="status">
            <p style={{ margin: "0 0 .5rem" }}><b>Your new key &ldquo;{fresh.name}&rdquo;.</b> Copy it now: for your security we won&rsquo;t show it again.</p>
            <CopyCode code={fresh.key} />
          </div>
        )}

        <form className="acct-add" onSubmit={create} noValidate>
          <label htmlFor="key-name" className="sr-only">Key name</label>
          <input id="key-name" className="fnd-search" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. Claude Code on my laptop" maxLength={60} disabled={full} />
          <button type="submit" className="dash-btn primary" disabled={busy === "new" || full}>{busy === "new" ? "Creating…" : "Create API key"}</button>
        </form>
        {full && <p className="lm-fine">You have {max} keys, the most allowed. Revoke one to make another.</p>}
        {err && <p className="lm-err" role="alert">{err}</p>}

        {keys === null ? (
          <p className="panel-note">Loading your keys…</p>
        ) : keys.length ? (
          <ul className="acct-scans" aria-label="Your API keys">
            {keys.map((k) => (
              <li key={k.id} className="ai-row ai-row-3">
                <span>
                  <b>{k.name}</b>
                  <br />
                  <small className="lm-fine nowrap-bits"><code>{k.prefix}…</code> · <span>made {when(k.created_at)}</span> · <span>last used {when(k.last_used_at)}</span></small>
                </span>
                <span />
                <button type="button" className="dash-btn ghost" onClick={() => void revoke(k)} disabled={busy === k.id}>{busy === k.id ? "Revoking…" : "Revoke"}</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="panel-note">No keys yet.</p>
        )}
      </section>

      <section className="panel" aria-labelledby="acct-ai-setup-h">
        <h2 id="acct-ai-setup-h">Set up your app</h2>
        <label className="as-f">
          App
          <select value={client} onChange={(e) => setClient(e.target.value as Client)}>
            {CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <p className="panel-note">{s.where}{fresh ? "" : " Replace YOUR_API_KEY with your key."}</p>
        <CopyCode code={s.code} />
        <p className="lm-fine">Keep keys private: anyone with one can read your reports.</p>
      </section>
    </>
  );
}

type App = { id: string; name: string; redirect_host: string; created_at: string; last_used_at: string | null };

/* One-click connectors (OAuth): how to add Pagelyt in Claude and ChatGPT, and the apps already connected, each with
   Disconnect. Connecting itself happens in the app, which sends the person to /oauth/authorize to approve. */
function ConnectedApps() {
  const [apps, setApps] = useState<App[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    call("GET", "/api/account/apps")
      .then((j) => setApps(j.apps as App[]))
      .catch((e) => {
        setErr(e instanceof Error ? e.message : String(e));
        setApps([]);
      });
  }, []);

  const disconnect = async (a: App) => {
    if (!window.confirm(`Disconnect ${a.name}? It loses access to your Pagelyt account straight away. You can connect it again later.`)) return;
    setBusy(a.id);
    setErr("");
    try {
      await call("DELETE", `/api/account/apps?id=${encodeURIComponent(a.id)}`);
      setApps((all) => (all ?? []).filter((x) => x.id !== a.id));
      track("mcp_app_disconnected");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="panel" aria-labelledby="acct-apps-h">
      <h2 id="acct-apps-h">AI apps (MCP)</h2>
      <p className="panel-note">
        Connect Claude, ChatGPT, Cursor or any app that supports MCP to your Pagelyt account. Then ask things like &ldquo;what&rsquo;s hurting my site&rsquo;s score?&rdquo; or &ldquo;rescan my site and list the quick fixes&rdquo;. Apps can read your reports, fix guides and Google insights, and start scans (same limits as the dashboard). They can&rsquo;t change your settings or delete anything.
      </p>
      <p className="lm-fine">Server URL: <code>{MCP_URL}</code></p>
      <ul className="consent-list">
        <li><b>Claude</b> (claude.ai and the desktop app): add a custom connector in Settings → Connectors, paste the server URL, then choose Connect.</li>
        <li><b>ChatGPT</b>: add a custom connector (developer mode) in Settings, paste the server URL and choose OAuth.</li>
        <li>You&rsquo;ll come to a Pagelyt page to approve. Apps stay connected until they go unused for 30 days.</li>
      </ul>

      <h3 style={{ margin: ".5rem 0 0", fontSize: "1rem" }}>Connected apps</h3>
      {err && <p className="lm-err" role="alert">{err}</p>}
      {apps === null ? (
        <p className="panel-note">Loading…</p>
      ) : apps.length ? (
        <ul className="acct-scans" aria-label="Connected apps">
          {apps.map((a) => (
            <li key={a.id} className="ai-row">
              <span>
                <b>{a.name}</b>
                <br />
                <small className="lm-fine nowrap-bits">{a.redirect_host} · <span>connected {when(a.created_at)}</span> · <span>last used {when(a.last_used_at)}</span></small>
              </span>
              <button type="button" className="dash-btn ghost" onClick={() => void disconnect(a)} disabled={busy === a.id}>{busy === a.id ? "Disconnecting…" : "Disconnect"}</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel-note">No apps connected yet.</p>
      )}
    </section>
  );
}
