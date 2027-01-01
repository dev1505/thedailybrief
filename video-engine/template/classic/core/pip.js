/* Live Pip: the host of every film since 31 Dec 2026. The owner: "The mascot should move as per the situation along the screen so that it
   feels live and more lovely, it should also transform into other shapes … make something smart and more creative out of it and this
   should be reflected in all videos from now, i do not want to repeat these things everytime."
   One call in a theme does it all, and the gate check `pip` refuses a film without it:

     const pip = PIP.live(stage, { cuts, keep, pic, focus, cameo, end, pod, safe, size, z });

   cuts    [seconds]   the picture changes: Pip flies along with the change
   keep(t) [[x, y, w, h], …]  text on the screen at t: he never stands on it (and the gate reads from it how low the text goes)
   pic(t)  { slot, rect: [x, y, w, h], uv: [u0, v0, u1, v1] }  the picture on the screen; with images/calm.json he keeps off faces and busy places
   focus(t) [x, y]     where there is something to look at: his eyes go there
   cameo   { wowname: [{ at: "from|hush|hit|to", dt, x, y, s, thing }] }  his places inside a full-screen moment (none = he flies out and comes back)
   seat(t) { x, y, s }  a fixed place inside the line of words, for films where the picture must stay free (the owner, 1 Jan 2027: he must never block the scene)
   end     { t, like: [x, y], bell: [x, y], full: [x, y], s }  the last card: he presses Like as a thumb, rings the bell, becomes the play button (last: another thing, or "owl" to be himself again)
   pod     { a, b, rim, dark }  the colours of his glass ball
   returns { hits: { like, bell, full }, print(name, el, t, px), state(t), stats }: the theme lights its buttons at `hits`, print() leaves the thumb on its button

   He is the same owl as K.mascot, dot for dot: 16 x 16, the same colours, lids, beak. New is what he does: he flies in arcs on small wings of his
   own dots, looks where he is going and at what is being shown, hops on the stressed words, and turns into the thing that is being named
   (pip-things.js: about 150, each with its own movement and sound). No sparks, no bursts: his dots only re-arrange themselves.
   Everything is a pure function of time. Docs: docs/live-pip.md */
(() => {
  const { clamp, lerp } = E, D = window.__DATA || {}, TAU = Math.PI * 2, V = K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080;
  const sm = (p) => ((p = clamp(p, 0, 1)), p * p * (3 - 2 * p)), s5 = (p) => ((p = clamp(p, 0, 1)), p * p * p * (p * (6 * p - 15) + 10)), out3 = (p) => 1 - (1 - clamp(p, 0, 1)) ** 3;
  const bump = (p) => (p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p)), strip = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, "");
  const hex = (c) => { const n = parseInt(c.replace("#", ""), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const COL = { B: ["#2f62e6", "#4a78ee"], L: ["#dbe5ff", "#c3d3fc"], W: ["#ffd24d", "#ffdf7a"], P: ["#1b1916", "#1b1916"], A: ["#f2a93b", "#e8962a"] }, MORPH = 0.56, OUTLINE = "#050d0a";
  const DONE = [];

  /* ---------- what a thing does: s = seconds since it is there. x, y in its own width; all of them begin at rest ---------- */
  const damp = (s, f, k) => Math.sin(TAU * f * s) * Math.exp(-k * s) * sm(s / 0.08);
  const ACTS = {
    press: (s) => { const u = bump(s / 0.42), d = sm((s - 0.30) / 0.10) * (1 - sm((s - 0.46) / 0.35)); return { r: -0.30 * u, y: -0.30 * u + 0.10 * d, sy: 1 - 0.12 * d, sx: 1 + 0.10 * d }; },
    ring: (s) => ({ r: 0.42 * damp(s, 2.3, 1.5), pv: -0.46 }),
    tap: (s) => { const d = bump(s / 0.2) + 0.8 * bump((s - 0.30) / 0.2); return { sy: 1 - 0.13 * d, sx: 1 + 0.08 * d, y: 0.05 * d, pv: 0.5 }; },
    swing: (s) => ({ r: 0.40 * damp(s, 0.95, 0.7), pv: -0.46 }),
    flip: (s) => { const p = clamp(s / 0.95, 0, 1), land = bump((s - 0.95) / 0.22); return { y: -1.05 * 4 * p * (1 - p) + 0.05 * land, spin: TAU * 3 * (1 - (1 - p) ** 1.5), sy: 1 - 0.12 * land, sx: 1 + 0.08 * land }; },
    sway: (s) => ({ r: 0.15 * Math.sin(TAU * 0.62 * s) * sm(s / 0.5), y: -0.03 * Math.sin(TAU * 1.24 * s) * sm(s / 0.5) }),
    glow: (s) => ({ glow: s < 0.34 ? (Math.sin(s * 61) > 0.1 ? 0.6 : 0.05) * sm(s / 0.05) : 0.72 + 0.28 * Math.sin(TAU * 0.8 * s), y: -0.05 * sm(s / 0.4) }),
    open: (s) => { const p = s5((s - 0.18) / 0.5); return { lid: p, sy: 1 - 0.10 * bump(s / 0.26), sx: 1 + 0.06 * bump(s / 0.26), pv: 0.5, out: out3((s - 0.42) / 0.55) }; },
    clap: (s) => { const f = (a) => (s < a ? 0 : s < a + 0.22 ? sm((s - a) / 0.22) : 1 - sm((s - a - 0.22) / 0.07)); return { jaw: 0.62 * f(0.02), sy: 1 - 0.07 * bump((s - 0.30) / 0.2), pv: 0.5 }; },
    spin: (s) => ({ r: TAU * s5(s / 0.95) + 0.07 * Math.sin(TAU * 0.6 * (s - 0.95)) * sm((s - 0.95) / 0.4) }),
    stamp: (s) => { const u = sm(s / 0.20) * (1 - sm((s - 0.24) / 0.10)), d = bump((s - 0.34) / 0.24); return { sx: 1 + 0.62 * u + 0.08 * d, sy: 1 + 0.62 * u - 0.10 * d, r: -0.16 * sm(s / 0.34), y: -0.10 * u }; },
    wobble: (s) => ({ r: 0.24 * damp(s, 1.7, 1.3), pv: 0.45 }),
    drop: (s) => { const u = sm(s / 0.16), p = clamp((s - 0.16) / 0.26, 0, 1), b = bump((s - 0.42) / 0.26); return { y: -0.55 * u * (1 - p * p) - 0.12 * b, sy: 1 - 0.12 * bump((s - 0.40) / 0.12), pv: 0.5 }; },
    drive: (s) => ({ x: 0.55 * Math.sin(TAU * 0.28 * s) * sm(s / 0.4), y: -0.02 * Math.abs(Math.sin(TAU * 3.1 * s)) * sm(s / 0.4), r: -0.05 * sm(s / 0.4) }),
    fly: (s) => ({ x: 0.42 * Math.sin(TAU * 0.36 * s) * sm(s / 0.4), y: -0.22 * Math.sin(TAU * 0.72 * s) * sm(s / 0.4), r: 0.20 * Math.cos(TAU * 0.36 * s) * sm(s / 0.4) }),
    sweep: (s) => ({ x: 0.40 * Math.sin(TAU * 0.42 * s) * sm(s / 0.4), y: 0.16 * Math.sin(TAU * 0.84 * s) * sm(s / 0.4), r: 0.10 * Math.sin(TAU * 0.42 * s) }),
    beat: (s) => { const q = (s % 0.95) / 0.95, d = bump(q / 0.16) + 0.6 * bump((q - 0.22) / 0.16); return { sx: 1 + 0.13 * d, sy: 1 + 0.13 * d }; },
    float: (s) => ({ y: -0.12 * Math.sin(TAU * 0.42 * s) * sm(s / 0.4), r: 0.09 * Math.sin(TAU * 0.31 * s) }),
    shake: (s) => { const g = s % 1.15, on = sm(g / 0.06) * (1 - sm((g - 0.5) / 0.12)); return { r: 0.13 * Math.sin(TAU * 11 * s) * on, x: 0.02 * Math.sin(TAU * 13 * s) * on }; },
    grow: (s) => { const p = s5(s / 0.5); return { sy: 1 + 0.22 * bump(p) + 0.08 * p, sx: 1 - 0.08 * bump(p) + 0.08 * p, pv: 0.5 }; },
    pop: (s) => { const d = Math.exp(-5 * s) * Math.sin(TAU * 2.2 * s); return { sx: 1 + 0.26 * d, sy: 1 + 0.26 * d }; },
  };
  const SOUND = { press: ["click", 0.5, 0.36], ring: ["ding", 0.42, 0.1], tap: ["blip", 0.3, 0.04], flip: ["ding", 0.3, 0.06], glow: ["blip", 0.35, 0.3], open: ["pop", 0.4, 0.4], clap: ["clap", 0.55, 0.26], stamp: ["thump", 0.35, 0.3], drop: ["pop", 0.35, 0.4], shake: ["blip", 0.25, 0.05], spin: ["swoosh", 0.16, 0.1], pop: ["pop", 0.35, 0] };

  /* ---------- dots: the owl and the things, both as lists sorted from the top left corner to the bottom right ---------- */
  const sorted = (a) => a.sort((p, q) => p.d - q.d || p.y - q.y), C = {}, OWN = (D.pip && D.pip.own) || {}, THINGS = { ...(window.PIP_THINGS || {}), ...OWN };
  function owlDots(dark) { const g = dark ? 1.45 : 1; return sorted(K.SHAPES.owl.flatMap((row, r) => row.split("").map((ch, c) => (ch === "." ? null : { r, c, ch, x: (c - 7.5) / 16, y: (r - 7.5) / 16, d: (r + c) / 30, rad: 0.43 / 16, col: hex(COL[ch][(r + c) % 2]).map((v) => Math.min(255, v * g)) })).filter(Boolean))); }
  function thing(n) {
    if (C[n]) return C[n]; const T = THINGS[n]; if (!T) throw new Error(`[pip ${n}]: Pip can't turn into that. See template/classic/core/pip-things.js`);
    const rows = T.g.split("/"), G = rows.length, dots = sorted(rows.flatMap((row, r) => row.split("").map((ch, c) => (ch === "." ? null : { r, c, x: (c - (G - 1) / 2) / G, y: (r - (G - 1) / 2) / G, d: (r + c) / (2 * G - 2), rad: 0.47 / G, col: hex(T.p[ch]) })).filter(Boolean)));
    const Z = 560, cell = Z / (G + 3), paint = (sel, tint) => { const c = document.createElement("canvas"); c.width = c.height = Z; const g = c.getContext("2d"); for (const [rad, dk] of [[0.98, 1], [0.47, 0]]) for (const p of sel) { g.fillStyle = tint || (dk ? OUTLINE : css(p.col)); g.beginPath(); g.arc((p.c + 2) * cell, (p.r + 2) * cell, cell * rad, 0, TAU); g.fill(); } return c; };
    const cut = { gift: 9, clapper: 9 }[n] ?? Math.round(G * 0.38), k = { dots, G, act: T.a, unit: (G + 3) / G, all: paint(dots), dark: paint(dots, "#1c1408") };
    if (T.a === "open" || T.a === "clap") { k.cut = (cut - G / 2) / G; k.lid = paint(dots.filter((p) => p.r < cut)); k.low = paint(dots.filter((p) => p.r >= cut)); }
    return (C[n] = k);
  }

  function live(stage, o = {}) {
    const S = o.size || (V ? 236 : 196), pod = { a: "#ffffff", b: "#e6eaf3", rim: "#151412", dark: false, ...(o.pod || {}) }, TH = 1.16, total = K.total, OWL = owlDots(pod.dark);
    const cv = document.createElement("canvas"), Q = Math.round(S * 3.6); cv.width = cv.height = Q; cv.className = "pip-live see-through qa-skip"; cv.style.cssText = `position:absolute;left:0;top:0;width:${Q}px;height:${Q}px;z-index:${o.z || 960};pointer-events:none;will-change:transform`; stage.appendChild(cv); const g = cv.getContext("2d");
    // the phone app lays its own things over a Short: the title and the sound at the bottom, the buttons on the right
    const safe = o.safe || (V ? { x0: 54, x1: 1026, y0: 150, y1: 1462, notch: [930, 1050] } : { x0: 60, x1: 1860, y0: 60, y1: 960 });
    const L = Object.values(D.timeline.blocks).flatMap((b) => b.lines).sort((a, b) => a.start - b.start), WM = ((window.WOW && WOW.marks) || []), cameo = o.cameo || {}, keep = o.keep || (() => []), CALM = (D.pip && D.pip.calm) || {}, endT = o.end ? o.end.t : Infinity;

    /* ---------- where he can stand: a price for every place, from the text, the picture below him and where he was ---------- */
    const calmAt = (t, x, y) => { const p = o.pic && o.pic(t); if (!p) return 0; const c = CALM[p.slot]; if (!c) return 0; const u = lerp(p.uv[0], p.uv[2], (x - p.rect[0]) / p.rect[2]), v = lerp(p.uv[1], p.uv[3], (y - p.rect[1]) / p.rect[3]); if (u < 0 || v < 0 || u > 1 || v > 1) return 8; const f = c.f[clamp(Math.round((p.time ?? t) * c.fps), 0, c.f.length - 1)]; return f[Math.min(c.h - 1, (v * c.h) | 0) * c.w + Math.min(c.w - 1, (u * c.w) | 0)]; };
    const RING = [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]], over = (r, x, y, R) => { const dx = x - clamp(x, r[0], r[0] + r[2]), dy = y - clamp(y, r[1], r[1] + r[3]), d = Math.hypot(dx, dy); return d < R ? 1 - d / R + (d === 0 ? 1 : 0) : 0; };
    const inside = (x, y, R) => x - R >= safe.x0 && x + R <= safe.x1 && y - R >= safe.y0 && y + R <= safe.y1 && !(safe.notch && x + R > safe.notch[0] && y + R > safe.notch[1]);
    function spot(a, z, was) {
      const R = S / 2 + 8, ts = []; for (let t = a; t <= z + 0.01; t += Math.max(0.35, (z - a) / 7)) ts.push(Math.min(t, total - 0.05)); const texts = ts.map((t) => keep(t)); let best = null;
      for (let y = safe.y0 + R; y <= safe.y1 - R + 1; y += 34) for (let x = safe.x0 + R; x <= safe.x1 - R + 1; x += 34) {
        if (!inside(x, y, R)) continue; let c = 0;
        for (let i = 0; i < ts.length; i++) { for (const r of texts[i]) c += (900 * over(r, x, y, R + 46)) / ts.length; let m = 0, q = 0; for (const [u, v] of RING) { const k = calmAt(ts[i], x + u * S, y + v * S); m = Math.max(m, k); q += k / RING.length; } c += (0.9 * q + 1.2 * m) / ts.length; }
        c += 55 * (1 - Math.abs(x - W / 2) / (W / 2)); // rather at the side than in the middle
        was.slice(-4).forEach((p, i, A) => { const d = Math.hypot(x - p.x, y - p.y), k = (i + 1) / A.length; if (i === A.length - 1) c += d < 330 ? 95 * (1 - d / 330) + 30 : Math.max(0, d - 900) * 0.05; else c += d < 240 ? 38 * k : 0; });
        if (!best || c < best.c) best = { x, y, c };
      }
      return best || { x: safe.x0 + R, y: safe.y0 + R, c: 0 };
    }

    /* ---------- the plan: when he flies where ---------- */
    const wowAt = (t, a = 0.3, b = 0.1) => WM.find((w) => t > w.from - a && t < w.to + b), beats = [], put = (t, k) => { if (t > 0.6 && t < Math.min(total - 1.2, endT - 0.7) && !wowAt(t) && !WM.some((w) => t >= w.to && t < w.to + 1.3) && beats.every((b) => Math.abs(b - t) > (k || 2.7))) beats.push(t); };
    (o.cuts || []).forEach((t) => put(t, 1.9)); L.forEach((l) => put(l.start - 0.12)); L.forEach((l) => { if (l.end - l.start > 4.6) { const m = l.tokens.find((k, i) => i && k.s > l.start + 2.1 && /[.,:!?]$/.test(l.tokens[i - 1].w)) || l.tokens.find((k) => k.s > l.start + 2.6); if (m) put(m.s - 0.1); } }); beats.sort((a, b) => a - b);
    // no long wait anywhere: where nothing happens for 6 s he moves by himself
    for (let i = 0; i <= beats.length; i++) { const a = i ? beats[i - 1] : 0.2, z = i < beats.length ? beats[i] : Math.min(endT, total); if (z - a > 6.4) { const m = (a + z) / 2; if (!wowAt(m)) { beats.splice(i, 0, m); i--; } } }
    const stops = []; // { t: he leaves for it, x, y, s: his size, thing? }
    const off = (p) => ({ x: p.x < W / 2 ? -S : W + S, y: clamp(p.y - 160, 120, H - 500), s: 1 }), first = beats.length ? Math.min(beats[0], WM[0] ? WM[0].from : 1e9) : total, opened = WM[0] && WM[0].from <= 0.5;
    const plan = []; if (!opened) plan.push({ t: -2, a: 0, z: first }); beats.forEach((t, i) => { const w = WM.find((w) => w.from > t), z = Math.min(beats[i + 1] ?? total, w ? w.from - 0.2 : 1e9, endT); plan.push({ t, a: t + 0.7, z }); });
    WM.forEach((w) => { const cs = cameo[w.name]; if (cs) cs.forEach((c) => plan.push({ t: w[c.at || "from"] + (c.dt || 0), fix: c })); else { plan.push({ t: Math.max(-2, w.from - 0.35), fix: "off" }); } plan.push({ t: w.to - 0.05, a: w.to + 0.7, z: Math.min(...beats.filter((b) => b > w.to + 0.5), ...WM.filter((x) => x.from > w.to).map((x) => x.from - 0.2), endT, total), back: true }); });
    plan.sort((a, b) => a.t - b.t); for (const p of plan) { if (p.t >= endT - 0.35) continue; const last = stops[stops.length - 1]; if (p.fix === "off") stops.push({ t: p.t, ...off(last || { x: W, y: 400 }), out: true }); else if (p.fix) stops.push({ t: p.t, x: p.fix.x, y: p.fix.y, s: p.fix.s || 1, thing: p.fix.thing, inside: p.fix.inside, act: p.fix.act, cameo: true }); else if (o.seat && o.seat(Math.max(0, p.a))) { const q = o.seat(Math.max(0, p.a)); stops.push({ t: p.t, x: q.x, y: q.y, s: q.s || 1 }); } else if (p.z - p.a > 0.5 || !last) { const q = spot(Math.max(0, p.a), Math.max(p.a + 0.3, p.z), stops.filter((s) => !s.out && !s.cameo)); stops.push({ t: p.t, x: q.x, y: q.y, s: 1, c: q.c }); } }
    const hits = {}; if (o.end) { const room = total - 0.25 - endT, k = Math.min(1, room / 2.9), e = o.end, z = e.s || 0.62; stops.push({ t: endT - 0.30, x: e.like[0], y: e.like[1], s: z, thing: "like" }); hits.like = endT + 0.72 * k; stops.push({ t: endT + 0.98 * k, x: e.bell[0], y: e.bell[1], s: z, thing: "bell" }); hits.bell = endT + 1.55 * k; stops.push({ t: endT + 1.95 * k, x: e.full[0], y: e.full[1], s: e.fs || 0.8, thing: e.last || "play" }); hits.full = endT + 2.45 * k; }
    // every flight: an arc, longer ways a little longer, never into the next one
    const trips = []; stops.forEach((q, i) => { if (!i) return; const p = stops[i - 1], d = Math.hypot(q.x - p.x, q.y - p.y), next = stops[i + 1], T = Math.min(clamp(0.5 + d / 1900, 0.55, 0.98), next ? Math.max(0.42, next.t - q.t - 0.05) : 9), up = i % 2 ? 0.26 : 0.16; q.t1 = q.t + T; const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 - (o.lift && Math.abs(q.x - p.x) > 300 ? Math.max(o.lift, up * d + 24) : up * d + 24), // lift: from one side to the other he flies over the words, never across them
      side = (i % 3 === 0 ? -1 : 1) * 0.10 * (q.y - p.y); trips.push({ i, t0: q.t, t1: q.t + T, p, q, cx: mx + side, cy: Math.max(q.out || p.out ? 60 : safe.y0 + S * 0.42, my), d }); });
    const along = (r, t) => { const p = clamp((t - r.t0) / (r.t1 - r.t0), 0, 1), e = s5((p - 0.06) / 0.94) - 0.030 * bump(p / 0.24) + 0.022 * bump((p - 0.80) / 0.20), a = (1 - e) ** 2, b = 2 * (1 - e) * e, c = e * e; return { x: a * r.p.x + b * r.cx + c * r.q.x, y: a * r.p.y + b * r.cy + c * r.q.y, s: lerp(r.p.s, r.q.s, sm(p)), p }; };
    const tripAt = (t) => { for (let i = trips.length - 1; i >= 0; i--) if (t >= trips[i].t0) return trips[i]; return null; };
    const at = (t) => { const r = tripAt(t), b = r ? along(r, t) : { x: stops[0].x, y: stops[0].y, s: stops[0].s, p: 1 }, h = (r ? sm((t - r.t1) / 0.6) : 1) * (o.end && t > endT ? 0.15 : 1); return { x: b.x + 8 * h * Math.sin(t * 1.13), y: b.y + 7 * h * Math.sin(t * 1.71 + 1), s: b.s, fly: r && t < r.t1 ? bump(b.p) ** 0.6 : 0, trip: r }; };

    /* ---------- what he turns into, and when ---------- */
    const wants = []; for (const l of L) { let s = ""; const map = l.tokens.map((k) => { const i = s.length; s += strip(k.w) + " "; return [i, k]; }), when = (i) => { let r = l.tokens[0]; for (const [j, k] of map) if (j <= i) r = k; return r; };
      for (const n in THINGS) { const w = THINGS[n].w; if (!w) continue; const m = new RegExp(`(?:^|[^\\p{L}])(${w})(?![\\p{L}])`, "iu").exec(s); if (m) { const k = when(m.index + m[0].length - m[1].length); wants.push({ thing: n, t: k.s, l, w: (k.em ? 3 : 0) + (OWN[n] ? 2 : 0) + Math.min(2, m[1].length / 6) }); } } }
    const marks = (D.pip && D.pip.marks) || [], quiet = new Set(marks.filter((m) => m.off).map((m) => m.line)), HOLD = 1.9, GAPT = 3.3, busy = (t) => WM.some((w) => t > w.from - 0.6 && t < w.to + 0.5), list = [];
    stops.forEach((q) => { if (q.thing) list.push({ thing: q.thing, inside: q.inside, act: q.act, t: q.cameo ? q.t + 0.42 : q.t + 0.12, fixed: true, stop: q }); }); marks.filter((m) => !m.off).forEach((m) => list.push({ thing: m.thing, inside: m.inside, act: m.act, t: m.t, fixed: true }));
    wants.sort((a, b) => b.w - a.w || a.t - b.t).forEach((q) => { if (quiet.has(q.l.id) || busy(q.t) || q.t > endT - 1.6 || q.t < 0.5) return; if (list.some((x) => x.thing === q.thing || Math.abs(x.t - q.t) < GAPT)) return; list.push({ thing: q.thing, t: q.t }); }); list.sort((a, b) => a.t - b.t);
    const morphs = [{ t: -9, n: "owl" }], stay = {}; list.forEach((q, i) => { if (q.thing === "owl") { morphs.push({ t: q.t - 0.24, n: "owl" }); return; } const t = q.t - 0.24, nx = list[i + 1], T = thing(q.thing), lineEnd = Math.max(...L.filter((l) => l.start <= q.t).map((l) => l.end), 0), w = q.stop && q.stop.cameo ? null : WM.find((w) => w.from > q.t); let z = q.stop && !q.stop.cameo ? (q.thing === "play" ? 1e9 : nx ? nx.t - 0.24 : 1e9) : Math.min(Math.max(q.t + HOLD, Math.min(lineEnd + 0.5, q.t + 2.9)), w ? Math.max(q.t + 0.9, w.from - 0.55) : 1e9, q.stop ? (stops[stops.indexOf(q.stop) + 1] || { t: 1e9 }).t : 1e9);
      const mo = { t, n: q.thing, act: q.act || T.act, inside: q.inside, s0: t + MORPH * 0.62 }; if (q.thing === "like" && hits.like) { mo.act = "press"; mo.s0 = hits.like - 0.40; } if (q.thing === "bell" && hits.bell) mo.s0 = hits.bell - 0.02; const was = morphs[morphs.length - 1]; if (was.n === mo.n) { if (mo.act !== was.act || mo.inside) { mo.s0 = t + 0.1; mo.same = true; morphs.push(mo); } } else morphs.push(mo); if (q.inside) { const t2 = t + 1.75; morphs.push({ t: t2, n: q.inside, act: thing(q.inside).act, s0: t2 + MORPH, reveal: true }); z = Math.max(z, t2 + 1.7); } if (nx && (nx.t - 0.24 - z < 0.9 || (nx.thing === q.thing && nx.t - q.t < 4))) return; if (z < total - 0.4) morphs.push({ t: z, n: "owl" });
    }); morphs.sort((a, b) => a.t - b.t);
    const morphAt = (t) => { let k = morphs.length - 1; while (k && morphs[k].t > t) k--; return k; };
    if (!o.silent) { const hush = (t) => WM.some((w) => t > w.hush - 0.25 && t < w.hit + 0.5); morphs.slice(1).forEach((m) => { if (hush(m.t) || m.t < 0) return; if (!m.same) E.cue(m.t + 0.05, "morph", m.n === "owl" ? 0.12 : 0.26); const s = SOUND[m.act]; if (s && !hush(m.s0 + s[2])) E.cue(m.s0 + s[2], s[0], s[1] * 0.6); }); trips.forEach((r) => { if (r.t0 > 0 && !hush(r.t0) && r.d > 200) E.cue(r.t0 + 0.05, "swoosh", 0.07); }); }

    /* ---------- drawing ---------- */
    const em = L.flatMap((l) => l.tokens.filter((k) => k.em).slice(0, 1).map((k) => k.s)), looks = (t) => { const r = tripAt(t), a = at(t); if (r && t < r.t1 + 0.1 && t > r.t0 - 0.16) { const d = Math.hypot(r.q.x - r.p.x, r.q.y - r.p.y) || 1; return [(r.q.x - r.p.x) / d, (r.q.y - r.p.y) / d]; } const since = r ? t - r.t1 : t, f = o.focus && o.focus(t); if (f && since % 4.2 < 2.3) { const d = Math.hypot(f[0] - a.x, f[1] - a.y) || 1; return [(f[0] - a.x) / d, (f[1] - a.y) / d]; } return [0.3, 0.2]; };
    const look = (t) => { let x = 0, y = 0; for (let i = 0; i < 5; i++) { const q = looks(t - i * 0.035); x += q[0] / 5; y += q[1] / 5; } return [x, y]; };
    const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    function ball(R, a) { // his glass ball
      g.save(); g.globalAlpha *= a; g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 30; g.shadowOffsetY = 12; const q = g.createRadialGradient(0, -R * 0.26, R * 0.05, 0, 0, R); q.addColorStop(0, pod.a); q.addColorStop(1, pod.b); g.fillStyle = q; dot(0, 0, R); g.shadowColor = "transparent"; g.lineWidth = Math.max(3, R * 0.045); g.strokeStyle = pod.rim; g.beginPath(); g.arc(0, 0, R - g.lineWidth / 2, 0, TAU); g.stroke();
      if (pod.dark) { const h = g.createLinearGradient(0, -R, 0, -R * 0.2); h.addColorStop(0, "rgba(255,255,255,.20)"); h.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = h; g.beginPath(); g.ellipse(0, -R * 0.52, R * 0.62, R * 0.32, 0, 0, TAU); g.fill(); } g.restore();
    }
    function wings(R, f, t) { // small wings of his own blue dots, only while he flies
      if (f < 0.02) return; const c = (S * 0.72) / 16, k = pod.dark ? 1.45 : 1, A = COL.B.map((h) => css(hex(h).map((v) => Math.min(255, v * k)))), B = COL.L.map((h) => css(hex(h))), flap = Math.sin(t * TAU * 6.2); for (const sd of [-1, 1]) { g.save(); g.translate(sd * R * 0.80, -R * 0.02); g.rotate(sd * (0.16 - 0.62 * flap)); g.scale(sd * f, f); for (const pass of [1, 0]) for (let r = 0; r < 6; r++) for (let q = 0; q < 8 - r * 1.15; q++) { const x = (q + 0.35 * r) * c, y = (r - 2 - q * 0.42) * c; g.fillStyle = pass ? OUTLINE : r > 3 || q > 6 - r ? B[(q + r) % 2] : A[(q + r) % 2]; dot(x, y, c * (pass ? 0.92 : 0.45)); } g.restore(); }
    }
    function owl(t, lk) { const u = S * 0.72, c = u / 16, r0 = c * 0.43; for (const p of OWL) { const ch = p.ch; g.fillStyle = css(ch === "P" ? OWL.eye : p.col); dot(p.x * u, p.y * u, r0); }
      // the pupils go where he looks
      g.fillStyle = "#1b1916"; for (const cx of [4.5, 11.5]) for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) dot((cx - 0.3 + a - 7.5 + lk[0] * 1.0) * c, (6.3 + b - 7.5 + lk[1] * 0.8) * c, r0 * 1.04);
      const settled = t - morphs[morphAt(t)].t > 0.7, blink = (t % 3.9 > 3.74 || (t % 11.3 > 11.05 && t % 11.3 < 11.17)) && settled; if (blink) { g.fillStyle = css(hex("#2f62e6").map((v) => Math.min(255, v * (pod.dark ? 1.45 : 1)))); for (const x of [-6.4, 1.4]) { g.beginPath(); g.roundRect(x * c, -3.4 * c, 5 * c, 3.6 * c, c); g.fill(); } }
      if (K.talking(t) && Math.sin(t * TAU * 5.2) > -0.15) { g.fillStyle = "#8a3d12"; g.beginPath(); g.roundRect(-c, 0.6 * c, 2 * c, 1.3 * c, 3); g.fill(); }
    }
    { const y = hex(COL.W[0]); OWL.eye = y.map((v) => Math.min(255, v * (pod.dark ? 1.45 : 1))); }
    function shape(T, m, t, u, f = 1) { const s = Math.max(0, t - m.s0), a = (ACTS[m.act] || ACTS.pop)(s), pv = (a.pv || 0) * u, z = u * T.unit, one = (v) => 1 + ((v ?? 1) - 1) * f; g.translate((a.x || 0) * u * f * (o.seat && /^(fly|drive|sweep)$/.test(m.act) ? 0.22 : 1), (a.y || 0) * u * f); /* beside the words (seat) he must not drift over their first letters */ g.translate(0, pv); g.rotate((((a.r || 0) + Math.PI) % TAU - Math.PI) * f); g.scale(one(a.sx), one(a.sy)); g.translate(0, -pv); return { a, z, s }; }
    function solid(T, m, t, u) {
      const { a, z } = shape(T, m, t, u); if (a.glow) { const q = g.createRadialGradient(0, -u * 0.12, u * 0.08, 0, -u * 0.12, u * 0.95); q.addColorStop(0, `rgba(255,226,130,${0.62 * a.glow})`); q.addColorStop(1, "rgba(255,210,90,0)"); g.fillStyle = q; dot(0, -u * 0.12, u * 0.95); }
      g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 22; g.shadowOffsetY = 10; const im = (c, x = 0, y = 0) => g.drawImage(c, x - z / 2, y - z / 2, z, z);
      if (a.spin !== undefined && a.y) { const c = Math.cos(a.spin), th = Math.sin(a.spin) * u * 0.07, k = Math.max(0.04, Math.abs(c)); g.save(); g.scale(1, k); im(T.dark, 0, th / k); g.shadowColor = "transparent"; for (let i = 1; i < 6; i++) im(T.dark, 0, (th * (1 - i / 5)) / k); im(T.all); g.restore(); return; }
      if (T.lid && (a.lid > 0 || a.jaw > 0)) { const h = T.cut * u; if (m.inside && a.out > 0) { const N = thing(m.inside), q = u * N.unit * lerp(0.35, 0.92, a.out); g.save(); g.globalAlpha *= sm(a.out * 4); g.translate(0, h - a.out * u * 0.62); g.rotate(0.18 * Math.sin(t * 3.4) * a.out); g.drawImage(N.all, -q / 2, -q / 2, q, q); g.restore(); } im(T.low); g.save(); if (a.jaw !== undefined) { g.translate(-u * 0.44, h); g.rotate(-a.jaw); g.translate(u * 0.44, -h); } else { g.translate(u * 0.30 * a.lid, -u * (m.inside ? 0.40 : 0.30) * a.lid); g.translate(0, h); g.rotate(0.62 * a.lid); g.translate(0, -h); } im(T.lid); g.restore(); return; }
      im(T.all);
    }
    function between(A, B, p, t, m, prev) { // his dots change places: from the top left to the bottom right, on small curves
      const N = Math.max(A.dots.length, B.dots.length), a1 = A.ball ? 0 : 1, b1 = B.ball ? 0 : 1, P = []; for (let i = 0; i < N; i++) { const a = A.dots[((i * A.dots.length) / N) | 0], b = B.dots[((i * B.dots.length) / N) | 0], q = s5((p - 0.36 * b.d) / 0.64), w = bump(q), x = lerp(a.x * A.u, b.x * B.u, q), y = lerp(a.y * A.u, b.y * B.u, q), an = 0.85 * w * (i % 2 ? 1 : 0.55), c = Math.cos(an), s = Math.sin(an), e = 1 + 0.10 * w; P.push([(x * c - y * s) * e, (x * s + y * c) * e, lerp(a.rad * A.u, b.rad * B.u, q), lerp(a.col[0], b.col[0], q), lerp(a.col[1], b.col[1], q), lerp(a.col[2], b.col[2], q), lerp(a1, b1, q)]); }
      g.fillStyle = OUTLINE; for (const d of P) if (d[6] > 0.02) dot(d[0], d[1], d[2] * lerp(1, 2.05, d[6])); for (const d of P) { g.fillStyle = `rgb(${d[3] | 0},${d[4] | 0},${d[5] | 0})`; dot(d[0], d[1], d[2]); }
    }
    const set = (n) => (n === "owl" ? { dots: OWL, u: S * 0.72, ball: true } : { dots: thing(n).dots, u: S * TH, T: thing(n) });
    function state(t) { const a = at(t), k = morphAt(t), m = morphs[k]; return { x: a.x, y: a.y, s: a.s * S, fly: a.fly, n: t - m.t < MORPH && k && !m.same ? `${morphs[k - 1].n}>${m.n}` : m.n }; }
    let shown = null;
    function draw(t) {
      const a = at(t), out = a.x < -S * 0.8 || a.x > W + S * 0.8; if (out !== shown) { cv.style.visibility = out ? "hidden" : "visible"; shown = out; } if (out) return;
      const b = at(t + 0.02), c = at(t - 0.02), vx = (b.x - c.x) / 0.04, vy = (b.y - c.y) / 0.04, v = Math.hypot(vx, vy), k = morphAt(t), m = morphs[k], prev = morphs[Math.max(0, k - 1)], p = k && !m.same ? clamp((t - m.t) / MORPH, 0, 1) : 1, x = Math.round(a.x - Q / 2), y = Math.round(a.y - Q / 2); cv.style.transform = `translate(${x}px,${y}px)`;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Q, Q); g.translate(a.x - x, a.y - y); g.scale(a.s, a.s);
      // a hop on the stressed word, a breath in between, the body leans into the flight and stretches a little
      const hop = em.reduce((h, e) => { const q = (t - e) / 0.42; return q > 0 && q < 1 ? Math.max(h, 4 * q * (1 - q)) : h; }, 0) * (1 - Math.min(1, a.fly * 3)), sq = em.reduce((h, e) => Math.max(h, bump((t - e + 0.09) / 0.12), 0.8 * bump((t - e - 0.40) / 0.16)), 0), owlish = m.n === "owl" ? p : prev.n === "owl" ? 1 - p : 0;
      g.translate(0, -hop * S * 0.17 * owlish); const st = clamp(v / 9000, 0, 0.15) * a.fly, an = Math.atan2(vy, vx); g.rotate(an); g.scale(1 + st, 1 - st * 0.8); g.rotate(-an); g.rotate(clamp(vx / 4200, -0.30, 0.30) * a.fly + 0.035 * Math.sin(t * 0.9) * owlish); { const q = 0.10 * sq * owlish + 0.012 * Math.sin(t * 2.4); g.translate(0, S * 0.5); g.scale(1 + q * 0.7, 1 - q); g.translate(0, -S * 0.5); }
      const R = S / 2, sp = K.talking(t) ? 1 : 0; if (owlish > 0) { if (sp && owlish > 0.95 && a.fly < 0.05) for (const j of [0, 0.5]) { const ph = (t * 0.9 + j) % 1; g.strokeStyle = pod.ring || pod.rim; g.globalAlpha = 0.5 * (1 - ph); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, R * (1.03 + ph * 0.24), 0, TAU); g.stroke(); g.globalAlpha = 1; } wings(R, a.fly * owlish, t); const e = owlish >= 1 ? 1 : m.n === "owl" ? s5(p) + 0.10 * bump(p) : 1 - s5(p * 1.25); if (e > 0.02) ball(R * e, Math.min(1, e * 1.6)); }
      if (m.reveal && p < 1) { const q = s5(p), N = thing(m.n), z = S * TH * N.unit * lerp(0.92, 1, q), h = thing(prev.n).cut * S * TH; g.save(); g.translate(0, S * 0.5 * q); g.scale(1 - q, 1 - q); if (q < 0.98) solid(thing(prev.n), { ...prev, inside: null }, t, S * TH); g.restore(); g.save(); g.translate(0, (h - S * TH * 0.62) * (1 - q)); g.rotate(0.18 * Math.sin(t * 3.4) * (1 - q)); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 22; g.shadowOffsetY = 10; g.drawImage(N.all, -z / 2, -z / 2, z, z); g.restore(); }
      else if (p >= 1) { if (m.n === "owl") owl(t, look(t)); else solid(thing(m.n), m, t, S * TH); } else { const q = m.n === "owl" ? prev : m; if (q.n !== "owl") shape(thing(q.n), q, t, S * TH, m.n === "owl" ? 1 - s5(p) : 1); between(set(prev.n), set(m.n), p, t, m, prev); }
    }
    E.hook(draw);

    /* ---------- what the gate reads ---------- */
    const real = trips.filter((r) => r.t0 > 0 && r.d > 150 && !r.q.out), change = [0, ...real.map((r) => r.t1), ...morphs.slice(1).filter((m) => m.n !== "owl").map((m) => m.t), total].sort((x, y) => x - y), away = (a, z) => WM.filter((w) => !cameo[w.name]).reduce((s, w) => s + Math.max(0, Math.min(z, w.to) - Math.max(a, w.from)), 0); let low = 0, text = 0, on = 0; for (let t = 0; t < total; t += 0.25) { const q = at(t); if (q.x > 0 && q.x < W) { low = Math.max(low, q.y + (S * q.s) / 2); } for (const r of keep(t)) { text = Math.max(text, r[1] + r[3]); for (let i = 0; i < 1; i++) if (over(r, q.x, q.y, (S * q.s) / 2) > 0.12 && !q.fly && t < endT) on += 0.25; } }
    const stats = { size: Math.round(S), trips: real.length, things: morphs.filter((m) => m.n !== "owl" && !m.same).map((m) => [m.n, +m.t.toFixed(2)]), still: +Math.max(...change.slice(1).map((z, i) => z - change[i] - away(change[i], z))).toFixed(1), low: Math.round(low), text: Math.round(text), over: on, end: hits.full ? { like: +hits.like.toFixed(2), bell: +hits.bell.toFixed(2), full: +hits.full.toFixed(2) } : null, stops: stops.map((q) => ({ t: +q.t.toFixed(2), x: Math.round(q.x), y: Math.round(q.y), s: q.s, out: !!q.out, c: q.c && +q.c.toFixed(0) })) };
    // what he pressed keeps his mark: a small still copy of the thing, for a button
    const print = (n, el, t, px) => { const c = document.createElement("canvas"), T = thing(n); c.width = c.height = 240; c.getContext("2d").drawImage(T.all, 0, 0, 240, 240); c.style.cssText = `width:${px}px;height:${px}px`; el.appendChild(c); E.set(c, { opacity: 0 }, 0); E.set(c, { opacity: 1 }, t); return c; };
    window.__pip = stats; const api = { hits, print, state, stats, stops, morphs, draw, el: cv }; DONE.push(api); return api;
  }

  /** text of ordinary page elements that reaches below y (for the gate: the app covers the bottom of a Short) */
  const below = (y) => { const out = []; for (const e of document.querySelectorAll("#stage *")) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (r.width && r.bottom > y && r.top < H && c.visibility !== "hidden" && +c.opacity > 0.05) { let q = e, op = 1; while (q && q.id !== "stage") { op *= +getComputedStyle(q).opacity; q = q.parentElement; } if (op > 0.05) out.push([e.textContent.trim().slice(0, 30), Math.round(r.bottom)]); } } return out; };
  for (const n in OWN) if (!ACTS[OWN[n].a]) throw new Error(`Pip's own thing ${n}: no movement called ${OWN[n].a}`);
  window.PIP = { live, ACTS, thing, below, THINGS, all: DONE };
})();
