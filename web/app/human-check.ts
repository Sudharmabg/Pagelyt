"use client";

import { useCallback, useRef } from "react";

/* Cloudflare Turnstile for the home page's guest scans. `ready()` loads the script and draws the widget in the given
   box (call it when the visitor starts typing); it stays invisible unless Cloudflare needs the visitor to click.
   `token()` waits up to ~6 seconds for the check to finish and returns the one-time token (undefined without a site
   key: local development, where the server skips the check). `reset()` asks for a fresh token after each try. */

type Api = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void };
const api = () => (window as unknown as { turnstile?: Api }).turnstile;

export function useHumanCheck(box: React.RefObject<HTMLElement | null>) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const tok = useRef<string | undefined>(undefined);
  const wid = useRef<string | undefined>(undefined);

  const ready = useCallback(() => {
    if (!siteKey || wid.current) return;
    const draw = () => {
      const t = api();
      if (!t || !box.current || wid.current) return;
      wid.current = t.render(box.current, {
        sitekey: siteKey,
        appearance: "interaction-only",
        callback: (v: string) => { tok.current = v; },
        "expired-callback": () => { tok.current = undefined; },
        "error-callback": () => { tok.current = undefined; },
      });
    };
    if (api()) return draw();
    const existing = document.getElementById("cf-turnstile-js");
    if (existing) return void existing.addEventListener("load", draw, { once: true });
    const sc = document.createElement("script");
    sc.id = "cf-turnstile-js";
    sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    sc.async = true;
    sc.onload = draw;
    document.head.append(sc);
  }, [siteKey, box]);

  const token = useCallback(async () => {
    if (!siteKey) return undefined;
    ready();
    for (let i = 0; !tok.current && i < 40; i++) await new Promise((r) => setTimeout(r, 150));
    return tok.current;
  }, [siteKey, ready]);

  const reset = useCallback(() => {
    tok.current = undefined;
    if (wid.current) {
      try {
        api()?.reset(wid.current);
      } catch {
        wid.current = undefined;
      }
    }
  }, []);

  return { ready, token, reset };
}
