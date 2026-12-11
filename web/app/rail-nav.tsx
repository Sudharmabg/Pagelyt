"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/** Dots and previous / next arrows under a row of cards that swipes sideways (one card per swipe on phones).
    Shows only while the row actually overflows, so where the cards all fit it renders nothing.
    The row itself keeps native touch scrolling and scroll snapping; this only follows it and moves it.
    With `auto` (ms) it also steps forward on its own, looping back to the start, with a pause button. It holds
    still while the row is off screen, the tab is hidden, the pointer is over it, something in it has focus,
    for a few seconds after the visitor scrolls it themselves, and always under reduced motion. */
export function RailNav({ rail, count, label, auto }: { rail: RefObject<HTMLElement | null>; count: number; label: string; auto?: number }) {
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  /* positions the row can actually reach: when several cards show at once, the last few never reach the left edge */
  const [stops, setStops] = useState(count);
  const [paused, setPaused] = useState(false);
  const [reduce, setReduce] = useState(false);
  const atRef = useRef(0);
  const stopsRef = useRef(count);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const measure = () => {
      setOn(el.scrollWidth > el.clientWidth + 4);
      const first = el.children[0] as HTMLElement | undefined;
      const step = Math.max(1, first ? first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0") : el.clientWidth);
      const perView = Math.max(1, Math.round((el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft || "0") * 2 + parseFloat(getComputedStyle(el).columnGap || "0")) / step));
      const n = Math.max(1, count - perView + 1);
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      const i = end ? n - 1 : Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / step)));
      stopsRef.current = n;
      atRef.current = i;
      setStops(n);
      setAt(i);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [rail, count]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setReduce(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const go = (i: number) => {
    const el = rail.current;
    const card = el?.children[Math.max(0, Math.min(count - 1, i))] as HTMLElement | undefined;
    if (!el || !card) return;
    const left = el.scrollLeft + card.getBoundingClientRect().left - el.getBoundingClientRect().left - parseFloat(getComputedStyle(el).paddingLeft || "0");
    el.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  /* auto-advance */
  useEffect(() => {
    const el = rail.current;
    if (!auto || !on || paused || reduce || !el) return;
    let hold = 0; // timestamp until which the visitor's own scrolling keeps it still
    let over = false;
    let seen = true;
    const busy = () => over || !seen || document.hidden || el.contains(document.activeElement) || Date.now() < hold;
    const tick = window.setInterval(() => {
      if (busy()) return;
      go(atRef.current >= stopsRef.current - 1 ? 0 : atRef.current + 1);
    }, auto);
    const enter = () => { over = true; };
    const leave = () => { over = false; };
    const touched = () => { hold = Date.now() + auto * 2; };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.25 });
    io.observe(el);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerdown", touched, { passive: true });
    el.addEventListener("touchstart", touched, { passive: true });
    el.addEventListener("wheel", touched, { passive: true });
    return () => {
      window.clearInterval(tick);
      io.disconnect();
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerdown", touched);
      el.removeEventListener("touchstart", touched);
      el.removeEventListener("wheel", touched);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, on, paused, reduce, rail]);

  if (!on || count < 2) return null;
  return (
    <div className="rail-nav" role="group" aria-label={label}>
      <button type="button" className="rail-arr" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous card">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <span className="rail-dots">
        {Array.from({ length: stops }, (_, i) => (
          <button key={i} type="button" className={i === at ? "on" : undefined} onClick={() => go(i)} aria-label={`Card ${i + 1} of ${count}`} aria-current={i === at ? "true" : undefined} />
        ))}
      </span>
      <button type="button" className="rail-arr" onClick={() => go(at + 1)} disabled={at >= stops - 1} aria-label="Next card">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
      {auto && !reduce ? (
        <button type="button" className="rail-arr rail-play" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? "Play the carousel" : "Pause the carousel"}>
          {paused ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12" /></svg>
          )}
        </button>
      ) : null}
    </div>
  );
}
