"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Issue } from "@/lib/tools/email-auth";
import { ogReport, suggestTags, type ImageCheck, type ImageSize, type OgPreview, type SocialTags } from "@/lib/tools/og";
import { callTool, Chip, ErrorNote, isProblem, Verdict, Working, type Problem } from "./checkers";
import { Field, Output, type Ctx } from "./tools";

/* Open Graph checker: our server fetches the page and the og:image's headers; the browser loads the image to
   learn its real size, grades everything (lib/tools/og.ts) and draws how the link looks on each app. */

type OgReply = { tags: SocialTags; image: ImageCheck | null; status: number };
const LEVEL = { error: ["bad", "Error"], warn: ["warn", "Warning"], info: ["na", "Note"] } as const;

/** The image's pixel size as the browser sees it: undefined while loading, null if it won't load. */
function useImageSize(src: string | null) {
  const [s, setS] = useState<{ src: string; size: ImageSize | null } | null>(null);
  useEffect(() => {
    if (!src) return;
    let off = false;
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.onload = () => !off && setS({ src, size: img.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : null });
    img.onerror = () => !off && setS({ src, size: null });
    img.src = src;
    return () => {
      off = true;
    };
  }, [src]);
  if (!src) return null;
  return s?.src === src ? s.size : undefined;
}

function Pic({ p, ok, className }: { p: OgPreview; ok: boolean; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return p.image && ok ? <img className={className} src={p.image} alt="" referrerPolicy="no-referrer" loading="lazy" /> : <span className={`${className} ogp-noimg`}>No image</span>;
}

const cut = (s: string | null, n: number) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s ?? "");

function Previews({ p, ok }: { p: OgPreview; ok: boolean }) {
  const title = p.title ?? p.domain;
  return (
    <div className="ogp-grid">
      <figure className="ogp">
        <figcaption>Facebook</figcaption>
        <div className="ogp-card ogp-fb">
          <Pic p={p} ok={ok} className="ogp-img" />
          <div className="ogp-meta">
            <small>{p.domain.toUpperCase()}</small>
            <b>{cut(title, 88)}</b>
            {p.description && <span>{cut(p.description, 110)}</span>}
          </div>
        </div>
      </figure>
      <figure className="ogp">
        <figcaption>X (Twitter){p.card === "summary" ? " · small card" : ""}</figcaption>
        {p.card === "summary" ? (
          <div className="ogp-card ogp-x-sm">
            <Pic p={p} ok={ok} className="ogp-img" />
            <div className="ogp-meta">
              <small>{p.domain}</small>
              <b>{cut(title, 70)}</b>
              {p.description && <span>{cut(p.description, 100)}</span>}
            </div>
          </div>
        ) : (
          <div className="ogp-x">
            <div className="ogp-card">
              <Pic p={p} ok={ok} className="ogp-img" />
              <span className="ogp-x-title">{cut(title, 70)}</span>
            </div>
            <small>From {p.domain}</small>
          </div>
        )}
      </figure>
      <figure className="ogp">
        <figcaption>LinkedIn</figcaption>
        <div className="ogp-card ogp-li">
          <Pic p={p} ok={ok} className="ogp-img" />
          <div className="ogp-meta">
            <b>{cut(title, 100)}</b>
            <small>{p.domain}</small>
          </div>
        </div>
      </figure>
      <figure className="ogp">
        <figcaption>WhatsApp</figcaption>
        <div className="ogp-wa">
          <div className="ogp-card">
            <Pic p={p} ok={ok} className="ogp-img" />
            <div className="ogp-meta">
              <b>{cut(title, 80)}</b>
              {p.description && <span>{cut(p.description, 90)}</span>}
              <small>{p.domain}</small>
            </div>
          </div>
          <span className="ogp-wa-link">https://{p.domain}</span>
        </div>
      </figure>
    </div>
  );
}

function Issues({ list }: { list: Issue[] }) {
  if (!list.length) return null;
  return (
    <ul className="tissues">
      {list.map((i) => (
        <li key={i.text}>
          <Chip tone={LEVEL[i.level][0]}>{LEVEL[i.level][1]}</Chip> {i.text}
          {i.fix && <small>{i.fix}</small>}
        </li>
      ))}
    </ul>
  );
}

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function OgChecker({ ctx }: { ctx: Ctx }) {
  const [url, setUrl] = useState(ctx?.url ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Problem | null>(null);
  const [res, setRes] = useState<OgReply | null>(null);
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await callTool<OgReply>({ tool: "og", url });
    if (isProblem(r)) setErr(r);
    else setRes(r);
    setBusy(false);
  };
  const first = useMemo(() => (res ? ogReport(res.tags, res.image, null) : null), [res]);
  const loaded = useImageSize(first?.preview.image ?? null);
  const rep = useMemo(() => (res ? ogReport(res.tags, res.image, loaded ?? null) : null), [res, loaded]);
  const errors = rep?.issues.filter((i) => i.level === "error").length ?? 0;
  const warns = rep?.issues.filter((i) => i.level === "warn").length ?? 0;

  return (
    <div className="tcheck">
      <form className="tform trow" onSubmit={run}>
        <Field label="Page to check">{(id) => <input id={id} type="text" inputMode="url" placeholder="https://example.com/page" value={url} onChange={(e) => setUrl(e.target.value)} required />}</Field>
        <button className="btn" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Reading tags…" : "Check tags"}</button>
      </form>
      <ErrorNote p={err} />
      {busy && !res && <Working label="Loading the page and its share image…" />}
      {res && rep && (
        <section className="tres" aria-label="Open Graph results" aria-live="polite">
          <Verdict tone={rep.verdict} big={<>{Object.keys(res.tags.og).length}<small> og tags</small></>} title={rep.verdict === "ok" ? "Links to this page share well" : rep.verdict === "warn" ? "Shares work, with things to improve" : "Shares of this page look broken or plain"}>
            {errors || warns ? `${errors ? `${errors} error${errors === 1 ? "" : "s"}` : ""}${errors && warns ? ", " : ""}${warns ? `${warns} warning${warns === 1 ? "" : "s"}` : ""}. ` : ""}
            <span className="tres-url">{res.tags.url}</span>
          </Verdict>
          <Previews p={rep.preview} ok={loaded !== null && (!res.image || (res.image.status > 0 && res.image.status < 400))} />
          {rep.preview.image && (
            <ul className="tfacts">
              <li><Chip tone={loaded ? "ok" : loaded === null ? "bad" : "na"}>{loaded ? `${loaded.w} × ${loaded.h}` : loaded === null ? "Won't load" : "Loading…"}</Chip> Image size{!loaded && rep.size ? ` (tags say ${rep.size.w} × ${rep.size.h})` : ""}</li>
              {res.image && res.image.status > 0 && <li><Chip tone={res.image.status < 400 ? "ok" : "bad"}>HTTP {res.image.status}</Chip> {res.image.type.split(";")[0] || "No type"}{res.image.bytes != null ? ` · ${kb(res.image.bytes)}` : ""}</li>}
            </ul>
          )}
          <p className="tnote">Previews are close approximations: each app changes its layout from time to time and caches what it saw for a while.</p>
          <Issues list={rep.issues} />
          {rep.verdict !== "ok" && (
            <div className="pad-top">
              <p className="tnote"><b>Suggested tags</b> for this page&apos;s &lt;head&gt;. We kept what you already have and filled the gaps; replace any placeholder text.</p>
              <Output text={suggestTags(res.tags, rep.size)} filename="open-graph-tags.html" />
            </div>
          )}
          {res.tags.tags.length > 0 && (
            <details className="hdr-raw" open={rep.verdict === "ok"}>
              <summary>Social tags found ({res.tags.tags.length})</summary>
              <div className="crawl-wrap">
                <table className="crawl tstack tstack-kv">
                  <thead>
                    <tr><th>Tag</th><th>Value</th></tr>
                  </thead>
                  <tbody>
                    {res.tags.tags.map((t, k) => (
                      <tr key={k}>
                        <td><b>{t.key}</b></td>
                        <td className="mono">{t.value || <small>(empty)</small>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          <p className="tnote">Changed your tags? Apps cache previews, so use each one&apos;s sharing debugger to refresh, or <Link href="/fix/no-og">read the Open Graph guide</Link>.</p>
        </section>
      )}
    </div>
  );
}
