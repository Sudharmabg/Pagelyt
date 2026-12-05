"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/* A number that counts up from zero the first time it scrolls into view. The server renders the final number
   (so it reads right without JavaScript); screen readers always get the plain number. */
export function CountUp({ n, suffix = "" }: { n: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useIso(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    el.textContent = "0" + suffix;
    let raf = 0;
    const run = () => {
      const t0 = performance.now();
      const dur = 1400;
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 4);
        el.textContent = Math.round(n * eased) + suffix;
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        run();
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [n, suffix]);
  return (
    <>
      <span className="sr-only">
        {n}
        {suffix}
      </span>
      <span ref={ref} aria-hidden="true">
        {n}
        {suffix}
      </span>
    </>
  );
}

/* The journey timeline: its line fills as the reader scrolls through it (`--p`, 0 to 1), and each stop lights
   up once the line reaches it. Under reduced motion the line is simply full. */
export function Timeline({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) {
      el.style.setProperty("--p", "1");
      el.querySelectorAll("li").forEach((li) => li.classList.add("on"));
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const mark = window.innerHeight * 0.62;
      const p = Math.max(0, Math.min(1, (mark - r.top) / r.height));
      el.style.setProperty("--p", p.toFixed(4));
      el.querySelectorAll<HTMLElement>("li").forEach((li) => {
        li.classList.toggle("on", li.getBoundingClientRect().top + 14 < mark);
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <ol className="ab-tl" ref={ref}>
      {children}
    </ol>
  );
}
