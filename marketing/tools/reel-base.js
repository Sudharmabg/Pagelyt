/* Pagelyt reel runtime: timing, scene fades, voice, captions and the recorder contract (window.setT / DURATION / VOICE).
   In a reel:
     <script src="voice/words.js"></script>            (from marketing/tools/tts.py; skip for silent-only reels)
     <script src="../../tools/captions.js"></script>
     <script src="../../tools/reel-base.js"></script>
     <script>
       const R = Reel.setup({ scenes: ["sc1", …], silent: [2.6, 3.2, …] });   // silent = scene lengths for ?silent
       R.on("sc1", (u, len) => { … });   // u = seconds since the scene started, len = scene length
       R.start();
     </script>
   Options: autoIn: true gives every scene after the first a staggered entrance for its .block children (mark a child
   data-own to animate it yourself). Query: ?silent (no voice, `silent` lengths) · ?captions (word-by-word captions) · ?nosfx · &play (watch in a browser).
   Sound effects (marketing/media/sfx): R.sfx("sting", "sc1", 1.2, .5) plays sting.wav 1.2 s into scene sc1 (voice cuts only).
   Kinetic hook text: const W = Reel.words($("h1")) once, then Reel.slam(W, u, start, step) in the scene handler.
   Count-up: Reel.count($("n"), u, a, b, 0, 200, (n) => Math.round(n)). */
(function () {
  const $ = (id) => document.getElementById(id);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ramp = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const out = (x) => 1 - Math.pow(1 - x, 3);
  const back = (x) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const lerp = (a, b, x) => a + (b - a) * x;
  /** fade + rise an element in over [a, a + d] of local time */
  const pop = (el, u, a, d = .4, dy = 40) => { const q = out(ramp(u, a, a + d)); el.style.opacity = q; el.style.transform = `translateY(${(1 - q) * dy}px)`; return q; };
  const popScale = (el, u, a, d = .4) => { const q = ramp(u, a, a + d); el.style.opacity = clamp(q * 1.6); el.style.transform = `scale(${lerp(.8, 1, back(q))})`; return q; };

  /** split an element's text into word spans (keeps inner tags like <em> as their own words) */
  const words = (el) => { const spans = [];
    const walk = (node, wrap) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) { const parts = n.textContent.split(/(\s+)/); const frag = document.createDocumentFragment();
        parts.forEach((p) => { if (!p.trim()) { frag.appendChild(document.createTextNode(p)); return; } const sp = document.createElement("span"); sp.textContent = p; sp.style.display = "inline-block"; frag.appendChild(sp); spans.push(sp); });
        n.replaceWith(frag); }
      else if (n.nodeType === 1 && n.tagName !== "BR") walk(n); });
    walk(el); return spans; };
  /** kinetic type: each word slams in (scale down from big + fade), one every `step` seconds from `start` */
  const slam = (spans, u, start = 0, step = .12, d = .28) => spans.forEach((sp, i) => { const q = ramp(u, start + i * step, start + i * step + d);
    sp.style.opacity = clamp(q * 2); sp.style.transform = `scale(${lerp(1.4, 1, back(q))}) translateY(${(1 - q) * -14}px)`; });
  /** count a number from `from` to `to` between local times a and b */
  const count = (el, u, a, b, from, to, fmt = (n) => Math.round(n).toLocaleString("en-US")) => { const v = lerp(from, to, ease(ramp(u, a, b))); el.textContent = fmt(v); return v; };

  function setup({ scenes, silent, voiceDir = "voice", lead = .2, gap = .25, endHold = .7, captionsTop = 1610, autoIn = false, sfxDir = "../../media/sfx" }) {
    const Q = location.search, SILENT = Q.includes("silent") || !window.VOICE_DATA, CAPTIONS = Q.includes("captions") && !SILENT, NOSFX = SILENT || Q.includes("nosfx");
    const S = {}, VOICE = [], handlers = {};
    let at = 0;
    scenes.forEach((id, i) => {
      const a = i === 0 ? 0 : at - .2;
      const len = SILENT ? silent[i] : lead + window.VOICE_DATA[i].len + gap;
      if (!SILENT) VOICE.push({ src: `${voiceDir}/v${i + 1}.mp3`, at: a + lead });
      S[id] = [a, a + len + (i === scenes.length - 1 ? endHold : .2)];
      at = a + len + .2;
    });
    const last = scenes[scenes.length - 1];
    const DURATION = Math.round((S[last][1] - .3) * 10) / 10;
    let cap = null;

    function setT(t) {
      const arcs = $("arcs");
      if (arcs) {
        const mid = t > S[scenes[0]][1] - .3 && t < S[last][0] + .3;
        arcs.style.transform = `translate(${Math.sin(t / 5) * 30}px, ${mid ? 330 : 0}px)`;
        arcs.style.opacity = mid ? .3 : 1;
      }
      scenes.forEach((id) => {
        const [a, b] = S[id], el = $(id);
        const vin = a === 0 ? 1 : out(ramp(t, a, a + .35)), vout = id === last ? 1 : 1 - ramp(t, b - .3, b);
        const v = Math.min(vin, vout);
        el.style.opacity = v; el.style.transform = `translateY(${(1 - vin) * 40}px)`;
        if (v > 0 && autoIn && a > 0) {
          // staggered entrance for the block's direct children (skip ones marked data-own, which animate themselves)
          [...el.querySelectorAll(":scope > .block > *")].filter((c) => !c.hasAttribute("data-own")).forEach((c, i) => {
            const q = out(ramp(t - a, .05 + i * .1, .5 + i * .1));
            c.style.opacity = q; c.style.transform = `translateY(${(1 - q) * 50}px) scale(${lerp(.95, 1, q)})`;
          });
        }
        if (v > 0 && handlers[id]) handlers[id](t - a, b - a);
      });
      if (cap) cap.update(t, VOICE);
    }

    return {
      S, VOICE, DURATION, SILENT,
      on(id, fn) { handlers[id] = fn; return this; },
      /** a sound effect `at` seconds into scene `id` (voice cuts only; skipped with ?silent or ?nosfx) */
      sfx(name, id, at = 0, vol = .5) { if (!NOSFX && S[id]) VOICE.push({ src: `${sfxDir}/${name}.wav`, at: S[id][0] + at, vol }); return this; },
      start() {
        if (CAPTIONS && window.Captions) cap = Captions.mount($("stage"), { top: captionsTop });
        window.setT = setT; window.DURATION = DURATION; window.VOICE = VOICE;
        setT(0);
        if (Q.includes("play")) {
          VOICE.forEach((v) => { const a = new Audio(v.src); a.volume = Math.min(1, v.vol ?? 1); setTimeout(() => a.play().catch(() => {}), v.at * 1000); });
          const t0 = performance.now();
          (function f() { setT(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(f); })();
        }
      },
    };
  }

  window.Reel = { setup, $, clamp, ramp, ease, out, back, lerp, pop, popScale, words, slam, count };
})();
