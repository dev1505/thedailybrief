/*
 * Timeline engine. Every visual change is a paused Web Animation or a pure function of time,
 * so any frame can be reproduced exactly by seeking. Nothing depends on wall-clock time.
 */
(function () {
  const EASE = {
    out: "cubic-bezier(.22,1,.36,1)",
    outSoft: "cubic-bezier(.33,1,.68,1)",
    inOut: "cubic-bezier(.65,0,.35,1)",
    in: "cubic-bezier(.55,0,1,.45)",
    spring: "cubic-bezier(.34,1.56,.64,1)",
    springSoft: "cubic-bezier(.25,1.35,.5,1)",
    linear: "linear",
  };

  const anims = [];
  const hooks = [];
  const cues = [];
  const seen = new WeakMap();

  function propsOf(kf) {
    const s = new Set();
    for (const f of kf) for (const k of Object.keys(f)) if (k !== "offset" && k !== "easing" && k !== "composite") s.add(k);
    return [...s];
  }

  /** Animate `el` from keyframes starting at absolute time t (seconds) for dur seconds. */
  function anim(el, kf, t, dur, o = {}) {
    if (!el) return null;
    if (Array.isArray(el) || el instanceof NodeList) {
      return [...el].map((e, i) => anim(e, kf, t + (o.stagger || 0) * i, dur, o));
    }
    const props = propsOf(kf);
    let known = seen.get(el);
    if (!known) seen.set(el, (known = new Set()));
    const fresh = props.every((p) => !known.has(p));
    props.forEach((p) => known.add(p));
    const a = el.animate(kf, {
      duration: Math.max(1, dur * 1000),
      delay: t * 1000,
      fill: o.fill || (fresh ? "both" : "forwards"),
      easing: EASE[o.ease] || o.ease || EASE.out,
      iterations: o.iterations || 1,
      direction: o.direction || "normal",
    });
    a.pause();
    if (a.persist) a.persist();
    anims.push(a);
    return a;
  }

  /** Instant style change at time t. */
  function set(el, style, t) {
    return anim(el, [style, style], t, 0.001, { ease: "linear", fill: "forwards" });
  }

  /** Infinite ambient loop (bob, pulse, shimmer). */
  function loop(el, kf, t, period, o = {}) {
    return anim(el, kf, t, period, { ...o, iterations: Infinity, ease: o.ease || "inOut", fill: o.fill || "both" });
  }

  function hook(fn) {
    hooks.push(fn);
  }

  function cue(t, type, gain = 1) {
    cues.push({ t: Math.max(0, +t.toFixed(3)), type, gain });
  }

  let current = -1;
  function seek(t) {
    current = t;
    const ms = t * 1000;
    for (let i = 0; i < anims.length; i++) anims[i].currentTime = ms;
    for (let i = 0; i < hooks.length; i++) hooks[i](t);
  }

  function frame() {
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }

  /* ---------- small math helpers shared by the stage ---------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const prog = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
  function rand(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }

  window.E = { anim, set, loop, hook, cue, seek, frame, cues, anims, EASE, clamp, lerp, easeInOut, easeOut, prog, rand, now: () => current };
})();
