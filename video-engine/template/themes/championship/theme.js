/* Championship: a fan debate ("who is the biggest …?") staged as a global awards-meets-title-fight night.
   Black-and-gold stage with sweeping spotlights and saffron / magenta / electric-blue accents (rolled per video).
   Zones (16:9, never shared):
     header      y 40–104        show badge + spinning globe badge, the round pill, round pips
     arena       x 96–1246, y 124–930   the pictures, always whole (contain over their own blurred copy): one picture
                 with its fighter plate under it, two fighter cards with a VS between them, or the verdict podium
                 (champion picture above, podium steps under it)
     strip       x 96–1246, y 948–1032  key lines only (karaoke), the subscribe button at the end
     right       x 1290–1824     the "now" card (y 124–424: the number / contender / round on screen now) and the
                 belts board (y 388–832: one belt per category, the winner written in when it is decided); before the
                 first round and in the outro a spinning globe with fan pins and the "comment your country" card
     corner      x 1290–1824, y 806–1036  the host's ring corner (Pip, crowned, on a contrasting ring)
   A ROUND bumper (full screen, ring bell) opens every section; a twist line gets a spotlight on the arena.
   Pictures change every 5–7 s (owner rule) and never come back within 30 s while others are free.
   Shorts/Reels run on the shared vertical engine in the "championship" skin (themes/vertical). */
(async function () {
  const { anim, set, loop, hook, cue, clamp } = E;
  const { B, T, LINES, total, IMG, h, esc, icon } = K;
  const HI_TR = { Round: "राउंड", Championship: "चैंपियनशिप", "Plot twist": "प्लॉट ट्विस्ट", "Final verdict": "फैसला", Contender: "दावेदार", Champion: "चैंपियन", "Opening bell": "पहली घंटी", "Your vote": "आपका वोट", "Comment your country": "अपना देश कमेंट करें", Subscribe: "सब्सक्राइब", Subscribed: "सब्सक्राइब्ड", "Title fight": "टाइटल फाइट", "Your call": "आप तय करें", "No single winner": "कोई एक विजेता नहीं" };
  const tr = (s) => (B.lang === "hi" && HI_TR[s] ? HI_TR[s] : K.tr(s));
  const stage = K.$("#stage");
  const has = (s) => !!(s && IMG[s]);
  const plain = (s) => String(s ?? "").replace(/\*\*/g, "").replace(/~/g, "").trim();
  const fold = (s) => plain(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  /* ---------- per-video look ---------- */
  const PAL = K.pick("ch-pal", [
    ["#ff9933", "#ff2e88", "#2e9bff"],
    ["#2e9bff", "#ff9933", "#ff2e88"],
    ["#ff2e88", "#2e9bff", "#ff9933"],
  ]);
  const BEAMS = K.pick("ch-beams", ["cross", "fan", "twin"]);
  document.documentElement.classList.add("ch-beams-" + BEAMS);
  ["--c1", "--c2", "--c3"].forEach((v, k) => document.documentElement.style.setProperty(v, PAL[k]));

  /* ---------- brief lines by id ---------- */
  const BL = {};
  (function walk(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach(walk);
    if (typeof o.id === "string" && typeof o.text === "string" && !BL[o.id]) BL[o.id] = o;
    Object.values(o).forEach(walk);
  })(B);
  const slotsOf = (id) => [].concat(BL[id]?.slot ?? []).map(String).filter(has);
  const lineText = (l) => plain(BL[l.id]?.text ?? l.tokens.map((t) => t.w).join(" ")).replace(/,(?=\d)/g, "");
  const numKey = (big) => (String(big).replace(/,(?=\d)/g, "").match(/\d+(\.\d+)?/) || [null])[0];
  function says(l, big) {
    const k = numKey(big);
    const txt = lineText(l);
    if (k) return new RegExp(`(^|[^\\d.])${k.replace(".", "\\.")}(?![\\d])`).test(txt);
    const w = plain(big);
    return w.length >= 4 && txt.toLowerCase().includes(w.toLowerCase());
  }
  const isCount = (big) => /^[^\d]{0,3}[\d,]*\.?\d+[^\d]{0,12}$/.test(String(big).trim());

  /* ---------- the contenders: section people, versus names and the hero (when it is a name) ---------- */
  const PEOPLE = [];
  // a versus name ("A vs B") may be a film or a team, not a face: its pictures only label the VS cards and stand
  // in for a winner without a picture of their own (vsSlots), never a fighter plate under a lone picture
  const addP = (name, role, slot, fromVs = false) => {
    name = plain(name);
    if (!name || name.length > 40) return null;
    let p = PEOPLE.find((q) => fold(q.name) === fold(name));
    if (!p) PEOPLE.push((p = { name, role: "", slots: [], vsSlots: [] }));
    if (role && !p.role) p.role = plain(role);
    const list = fromVs ? p.vsSlots : p.slots;
    if (slot != null && has(String(slot)) && !list.includes(String(slot))) list.push(String(slot));
    return p;
  };
  B.sections.forEach((s) => (s.visual?.people || []).forEach((p) => addP(p.name, p.role, p.slot)));
  Object.values(BL).forEach((l) => {
    if (!l.vs) return;
    const sl = [].concat(l.slot ?? []).map(String);
    [].concat(l.vs).forEach((n, q) => addP(n, "", sl[q], true));
  });
  const [heroName, heroPics] = String(B.hero || "").split("|");
  const HERO_SLOTS = (heroPics || "").split(",").map((x) => x.trim()).filter(has);
  if (heroName && /^(\p{Lu}[\p{L}'.-]*)(\s+(of|the|de|van|von|\p{Lu}[\p{L}'.-]*))*$/u.test(heroName.trim()) && heroName.trim().split(/\s+/).length <= 4) {
    const hp = addP(heroName, "", null);
    if (hp && !hp.slots.length) HERO_SLOTS.forEach((s) => hp.slots.includes(s) || hp.slots.push(s));
  }
  // the people the pictures show ("Tom Cruise at Cannes 2025", "Zoe Saldaña portrait"), when the narration says the full name
  {
    const said = " " + fold(Object.values(BL).map((l) => l.text).join(" ")).replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ") + " ";
    Object.entries(B.images || {}).forEach(([slot, im]) => {
      const label = String((im && (im.label || im.desc)) || "").replace(/^scene\s*\d+\s*:\s*/i, "");
      const m = /^((?:\p{Lu}[\p{L}'.-]+)(?:\s+\p{Lu}[\p{L}'.-]+){1,3})/u.exec(label);
      if (!m || !has(slot)) return;
      const n = fold(m[1]).replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
      if (said.includes(" " + n + " ")) addP(m[1], "", slot);
    });
  }
  const firstNames = PEOPLE.map((p) => fold(p.name).split(/\s+/)[0]);
  function names(text, p) {
    const t = " " + fold(text).replace(/[^\p{L}\p{N}\s]/gu, " ") + " ";
    const n = fold(p.name).replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
    if (t.includes(" " + n + " ")) return true;
    const ws = n.split(/\s+/);
    if (ws.length >= 3 && t.includes(" " + ws.map((w) => w[0]).join("") + " ")) return true; // "SRK"
    if (ws.length > 1) {
      const last = ws[ws.length - 1];
      if (last.length >= 4 && t.includes(" " + last + " ")) return true;
      if (ws[0].length >= 4 && firstNames.filter((f) => f === ws[0]).length === 1 && t.includes(" " + ws[0] + " ")) return true;
    }
    return false;
  }
  /** the contender a line names first ("Tom Cruise? Shah Rukh Khan? …" → Tom Cruise) */
  function firstNamed(text) {
    const f = fold(text);
    let best = null;
    let at = Infinity;
    PEOPLE.forEach((p) => {
      if (!names(text, p)) return;
      const ws = fold(p.name).split(/\s+/);
      const i = Math.min(...[fold(p.name), ws[ws.length - 1], ws[0], ws.length >= 3 ? ws.map((w) => w[0]).join("") : null].filter(Boolean).map((k) => f.indexOf(k)).filter((x) => x >= 0));
      if (i < at) ((at = i), (best = p));
    });
    return best;
  }
  const PERSON_OF = new Map();
  PEOPLE.forEach((p) => p.slots.forEach((s) => PERSON_OF.has(s) || PERSON_OF.set(s, p)));
  /* country tag from the contender's role ("India · Pathaan") */
  const COUNTRIES = [
    ["IND", /\b(india|indian|bollywood|tollywood|kollywood|hindi|mumbai)\b/i],
    ["USA", /\b(usa|u\.s\.?|united states|american?|hollywood)\b/i],
    ["UK", /\b(uk|u\.k\.|british|england|english|london|scotland|scottish|wales|welsh)\b/i],
    ["HK", /\bhong kong\b/i],
    ["CHN", /\b(china|chinese)\b/i],
    ["JPN", /\b(japan|japanese)\b/i],
    ["KOR", /\b(korea|korean)\b/i],
    ["CAN", /\b(canada|canadian)\b/i],
    ["AUS", /\b(australia|australian)\b/i],
    ["FRA", /\b(france|french)\b/i],
    ["NGA", /\b(nigeria|nigerian|nollywood)\b/i],
    ["BRA", /\b(brazil|brazilian)\b/i],
    ["MEX", /\b(mexico|mexican)\b/i],
    ["DOM", /\bdominican\b/i],
    ["ESP", /\b(spain|spanish)\b/i],
    ["ITA", /\b(italy|italian)\b/i],
    ["GER", /\b(germany|german)\b/i],
    ["PAK", /\b(pakistan|pakistani)\b/i],
    ["UAE", /\b(uae|dubai|emirati)\b/i],
    ["EGY", /\b(egypt|egyptian)\b/i],
    ["TUR", /\b(turkey|turkish|türkiye)\b/i],
  ];
  const countryOf = (p) => (p && p.role ? (COUNTRIES.find(([, re]) => re.test(p.role)) || [null])[0] : null);
  // the stat is the role as written; a leading country ("India · Pathaan") is already on the tag
  const statOf = (p) => {
    if (!p || !p.role) return "";
    const r = p.role.trim();
    const m = /^([\p{L} .]+?)\s*(?:[·|,:–-]\s*|$)(.*)$/u.exec(r);
    if (m && COUNTRIES.some(([, re]) => re.test(m[1]) && m[1].replace(re, "").trim() === "")) return m[2].trim();
    return r;
  };

  /* ---------- blocks ---------- */
  const ORDER = ["hook", "boot", "intro", "workspace", "prep", "board", ...B.sections.map((_, i) => `sec-${i}`), "recap", "outro"];
  const BLKS = ORDER.filter((id) => T(id)).map((id) => ({ id, b: T(id) }));
  const nextStart = (id) => {
    const k = ORDER.indexOf(id);
    for (let j = k + 1; j < ORDER.length; j++) if (T(ORDER[j])) return T(ORDER[j]).start;
    return total;
  };
  const blkAt = (t) => {
    let cur = BLKS[0];
    for (const x of BLKS) if (x.b.start <= t + 1e-6) cur = x;
    return cur;
  };
  const secIdx = (id) => (/^sec-(\d+)$/.exec(id || "") || [])[1];
  // rounds count the sections; a twist section opens on a "plot twist" bumper instead (unless its title calls it a round)
  let rn = 0;
  const ROUND = B.sections.map((s) => (s.kind === "twist" && !/^\s*(round|\d+[.)])/i.test(plain(s.title?.text || "")) ? null : ++rn));
  const NROUNDS = rn;
  const SEC = B.sections.map((s, i) => {
    const blk = T(`sec-${i}`);
    if (!blk) return null;
    const S = blk.start;
    const E1 = nextStart(`sec-${i}`);
    const tLine = LINES[s.title.id];
    const xs = (s.lines || []).map((l) => LINES[l.id]).filter((l) => l && l.tokens.length);
    const first = xs.length ? xs[0].start : E1;
    const chapEnd = xs.length ? clamp((tLine ? tLine.end : S + 1.1) + 0.35, S + 1.2, Math.max(S + 1.2, first - 0.1)) : Math.min(E1, S + 1.6);
    return { s, i, blk, S, E1, tLine, xs, chapEnd, round: ROUND[i] };
  });

  /* ---------- who wins each category (belt): the contender the section's lines are about, the twist line and
     "wins / leads / number one" lines counting most; else the section's number ---------- */
  const WIN_RE = /\b(win|wins|won|lead|leads|leading|crown|crowned|number one|no\.? ?1|top|tops|belongs|champion|biggest|beats?|first place|rules?)\b/i;
  const isTwistLine = (s, l, k) => {
    const b = BL[l.id] || {};
    const i = B.sections.indexOf(s);
    return b.cue === "twist" || b.mood === "twist" || (s.kind === "twist" && ROUND[i] == null && k === 0 && !(s.lines || []).some((x) => x.cue === "twist"));
  };
  const twistLines = new Set();
  B.sections.forEach((s) => (s.lines || []).forEach((l, k) => isTwistLine(s, l, k) && twistLines.add(l.id)));
  // "here's the plot twist": the reveal is the next line (within three) that names a contender
  B.sections.forEach((s) => {
    const ls = s.lines || [];
    ls.forEach((l, k) => {
      if (!/\b(plot twist|the twist|here'?s the catch|the surprise)\b/i.test(plain(l.text))) return;
      const r = ls.slice(k + 1, k + 4).find((x) => PEOPLE.some((p) => names(plain(x.text), p)));
      if (r) twistLines.add(r.id);
    });
  });
  // the recap usually says who takes which category ("For leading-role box office, Zoe Saldaña leads"): a recap line
  // sharing a word with the category's label and naming one contender awards that belt
  const STOP = new Set(["the", "and", "for", "of", "a", "an", "to", "in", "on", "who", "what", "power", "round", "one", "two", "three", "test", "with", "is", "vs"]);
  const recapLines = [...(B.takeaways || []), ...((T("recap") || {}).lines || []).map((l) => BL[l.id] || { text: l.tokens.map((x) => x.w).join(" ") })].map((l) => plain(l.text || l)).filter(Boolean);
  const keysOf = (s) => fold(`${s.label || ""} ${s.title?.text || ""}`).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length >= 4 && !STOP.has(w));
  const hitsKeys = (tx, keys) => {
    const f = " " + fold(tx).replace(/[^\p{L}\p{N}\s]/gu, " ") + " ";
    return keys.some((k) => f.includes(" " + k + " ") || f.includes(" " + k.replace(/s$/, "") + " "));
  };
  // a recap line that names one contender but no category's words goes to the category whose people rows list them
  const recapOwner = new Map(); // recap line → section
  recapLines.forEach((tx) => {
    const who = PEOPLE.filter((p) => names(tx, p));
    if (who.length !== 1) return;
    const exact = B.sections.find((s) => hitsKeys(tx, keysOf(s)));
    const listed = B.sections.find((s) => (s.visual?.people || []).some((pp) => fold(pp.name) === fold(who[0].name)));
    if (exact || listed) recapOwner.set(tx, exact || listed);
  });
  /** the contenders the recap gives a category (exact category words first, then its listed people), in recap order */
  function recapWinners(s) {
    const out = [];
    recapLines.forEach((tx) => {
      if (recapOwner.get(tx) !== s) return;
      const p = PEOPLE.find((q) => names(tx, q));
      if (p && !out.includes(p)) out.push(p);
    });
    return out;
  }
  const shortName = (p) => {
    const ws = p.name.split(/\s+/);
    return ws.length >= 3 ? ws.map((w) => w[0]).join("").toUpperCase() : p.name;
  };
  function winnerOf(s) {
    const rw = recapWinners(s);
    if (rw.length === 1) return { name: rw[0].name, p: rw[0] };
    if (rw.length > 1) return { name: rw.map(shortName).join(" · "), p: rw[0], ps: rw };
    const score = new Map();
    const ls = s.lines || [];
    ls.forEach((l, k) => {
      const tx = plain(l.text);
      PEOPLE.forEach((p) => {
        if (!names(tx, p)) return;
        let v = 1;
        if (twistLines.has(l.id)) v += 3;
        if (WIN_RE.test(tx)) v += 2;
        if (k === ls.length - 1) v += 0.5;
        score.set(p, (score.get(p) || 0) + v);
      });
    });
    (s.visual?.people || []).forEach((pp, k) => {
      const p = PEOPLE.find((q) => fold(q.name) === fold(pp.name));
      if (p) score.set(p, (score.get(p) || 0) + (k === 0 ? 0.6 : 0.2));
    });
    const best = [...score.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) return { name: best[0].name, p: best[0] };
    const v = s.visual || {};
    const big = v.big || (v.stats && v.stats[0] && v.stats[0].big) || (v.facts && v.facts[0] && v.facts[0].value);
    return big ? { name: plain(big), p: null } : { name: tr("Your call"), p: null, open: true };
  }
  const BELTS = SEC.filter(Boolean).map((x) => ({ x, label: plain(x.s.label || x.s.title.text), win: winnerOf(x.s), at: Math.max(x.chapEnd + 1, x.E1 - 1.6) }));
  // the champion: most belts, then the twist's winner, then the first belt
  const CHAMP = (() => {
    const c = new Map();
    BELTS.forEach((bt) => bt.win && bt.win.p && c.set(bt.win.p, (c.get(bt.win.p) || 0) + (bt.x.s.kind === "twist" ? 1.5 : 1)));
    const best = [...c.entries()].sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
  })();
  // the overall verdict comes from the script: one named winner only when the recap does not say otherwise and
  // every decided category went to the same contender
  const NO_SINGLE_RE = /\bno (scientifically proven |clear |single |one )*(single |clear )?(winner|answer|champion)\b|\bthere is no single\b|\bit depends\b|\byou decide\b/i;
  const VERDICT = (() => {
    const open = recapLines.some((tx) => NO_SINGLE_RE.test(tx));
    const ws = new Set(BELTS.flatMap((bt) => (bt.win ? bt.win.ps || (bt.win.p ? [bt.win.p] : []) : [])));
    return { single: !open && ws.size === 1 ? [...ws][0] : null };
  })();

  await K.ready();

  /* =====================================================================================
     layers
     ===================================================================================== */
  const PZ = { x: 96, y: 124, w: 1150, h: 806 };
  const STRIP = { x: 96, y: 948, w: 1150, h: 84 };
  const RC = { x: 1290, w: 534 };
  const NOW = { y: 116, h: 240 };
  const BOARD = { y: 366, h: 432 };
  const POD = { x: 1557, y: 922 };
  const place = (el, x, y, w, hh) => {
    if (x != null) el.style.left = Math.round(x) + "px";
    if (y != null) el.style.top = Math.round(y) + "px";
    if (w != null) el.style.width = Math.round(w) + "px";
    if (hh != null) el.style.height = Math.round(hh) + "px";
    return el;
  };

  const bg = h("div", "ch-bg see-through qa-skip", stage);
  h("div", "ch-curtain", bg);
  h("div", "ch-beam b1", bg);
  h("div", "ch-beam b2", bg);
  h("div", "ch-beam b3", bg);
  h("div", "ch-floor", bg);
  K.particles(bg, { n: 34, kind: "spark", min: 2, max: 6, colors: ["#f5c542", "#ffffff", PAL[0]], period: 8, drift: 160, rise: 200, seed: "ch-dust" });
  const arenaGlow = place(h("div", "ch-arena-glow see-through qa-skip", stage), PZ.x - 14, PZ.y - 14, PZ.w + 28, PZ.h + 28);
  const arena = place(h("div", "ch-arena", stage), PZ.x, PZ.y, PZ.w, PZ.h);
  const fx = place(h("div", "ch-fx see-through qa-skip", stage), PZ.x, PZ.y, PZ.w, PZ.h - 104); // the photos, not the plates
  const spot = h("div", "ch-spot", fx);
  const sweep = h("div", "ch-sweep", fx);
  const strip = place(h("div", "ch-strip", stage), STRIP.x, STRIP.y, STRIP.w, STRIP.h);
  h("div", "ch-bulbs see-through qa-skip", strip);
  const right = h("div", "ch-right", stage);
  const corner = place(h("div", "ch-corner see-through qa-skip", stage), POD.x - 150, POD.y - 120, 300, 240);
  corner.innerHTML = `<div class="ch-mat"></div><svg class="ch-ringc" viewBox="0 0 300 300"><circle cx="150" cy="150" r="138" fill="none" stroke-width="8" stroke-dasharray="26 16" stroke-linecap="round"/><circle cx="150" cy="150" r="122" fill="none" stroke-width="3" stroke-dasharray="4 10" stroke-linecap="round"/></svg>`;
  const hostLayer = h("div", "ch-hostlayer", stage);
  const host = K.mascot(hostLayer, { size: 230 });
  const head = h("div", "ch-head", stage);
  const bumpers = h("div", "ch-bumpers", stage);
  const pops = h("div", "ch-pops see-through qa-skip", stage);
  K.setRoot(stage);

  /* ---------- time gates (display none outside their windows) ---------- */
  const GATE = new Map();
  const gate = (el, a, b) => {
    if (!GATE.has(el)) GATE.set(el, []);
    GATE.get(el).push([a, b]);
  };
  const FL = [];
  const flashAt = (t, peak = 0.5, d = 0.3) => FL.push([t, peak, d]);
  const flash = h("div", "ch-flash see-through qa-skip", stage);

  /* ---------- the spinning globe with fan pins ---------- */
  const PINS = [
    [78, 21], [-98, 38], [-1, 52], [-47, -15], [8, 9], [55, 24], [139, 36], [114, 22], [106, -6], [-102, 22], [31, 30], [151, -33], [-79, 44], [13, 52], [-74, 4], [37, -1], [100, 14], [-3, 40],
  ];
  function globe(parent, size, t0, o = {}) {
    const R = size / 2 - 6;
    const c = size / 2;
    const el = h("div", "ch-globe see-through qa-skip " + (o.cls || ""), parent);
    el.style.width = el.style.height = size + "px";
    const par = [-60, -30, 0, 30, 60].map((la) => {
      const y = c - R * Math.sin((la * Math.PI) / 180);
      const hw = R * Math.cos((la * Math.PI) / 180);
      return `<line x1="${(c - hw).toFixed(1)}" x2="${(c + hw).toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    }).join("");
    const mer = [0, 1, 2, 3, 4, 5].map(() => `<path class="mer" d=""/>`).join("");
    const pins = PINS.map(() => `<g class="pin"><circle class="pr" r="9"/><circle class="pd" r="7"/></g>`).join("");
    el.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><defs><radialGradient id="chg${size}" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#2a3a7a"/><stop offset=".55" stop-color="#121a3d"/><stop offset="1" stop-color="#05060f"/></radialGradient></defs>
      <circle cx="${c}" cy="${c}" r="${R}" fill="url(#chg${size})"/><g class="grid">${par}${mer}</g><circle class="rim" cx="${c}" cy="${c}" r="${R}" fill="none"/><g class="pins">${pins}</g></svg>`;
    const merEls = [...el.querySelectorAll(".mer")];
    const pinEls = [...el.querySelectorAll(".pin")];
    const per = o.period || 18;
    const step = o.step ?? 0.55;
    hook((t) => {
      const rot = ((t / per) * 360) % 360;
      merEls.forEach((m, k) => {
        const lam = (((k * 30 + rot) % 180) * Math.PI) / 180; // 0..π: the front half sweeps across
        const rx = Math.abs(R * Math.cos(lam));
        const sweepF = Math.cos(lam) > 0 ? 0 : 1;
        m.setAttribute("d", `M${c},${c - R} A${rx.toFixed(1)},${R} 0 0 ${sweepF} ${c},${c + R}`);
      });
      pinEls.forEach((g, k) => {
        const [lon, lat] = PINS[k];
        const l = ((lon + rot) * Math.PI) / 180;
        const p = (lat * Math.PI) / 180;
        const front = Math.cos(l) * Math.cos(p);
        const x = c + R * Math.cos(p) * Math.sin(l);
        const y = c - R * Math.sin(p);
        const on = t >= t0 + k * step;
        const age = t - (t0 + k * step);
        const pulse = on ? 1 + 0.9 * ((age % 1.6) / 1.6) : 1;
        g.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)})`);
        g.style.opacity = front > 0.05 ? (on ? 1 : 0.28) : 0;
        g.classList.toggle("on", on);
        g.firstChild.setAttribute("r", (9 * pulse).toFixed(1));
        g.firstChild.style.opacity = on ? (1 - (age % 1.6) / 1.6).toFixed(2) : 0;
      });
    });
    return el;
  }

  /* ---------- header: badge, show name, round pill per block, round pips ---------- */
  const badge = h("div", "ch-badge", head);
  globe(badge, 64, 0, { period: 12, step: 99 });
  const show = h("div", "ch-show", head, esc(tr("Championship")));
  const pips = h("div", "ch-pips see-through qa-skip", head);
  const pipEls = Array.from({ length: Math.max(1, NROUNDS) }, () => h("i", "", pips));
  const pills = [];
  const pill = (text, a, b, cls = "") => {
    const p = h("div", "ch-pill " + cls, head, `<span>${esc(text)}</span>`);
    gate(p, a, b);
    anim(p, [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], a, 0.35);
    pills.push(p);
    return p;
  };
  BLKS.forEach((x, k) => {
    const a = x.b.start;
    const b = BLKS[k + 1] ? BLKS[k + 1].b.start : total + 1;
    const si = secIdx(x.id);
    if (si != null) {
      const S = SEC[si];
      pill(`${S.round ? `${tr("Round")} ${S.round} · ` : `${tr("Plot twist")} · `}${plain(S.s.label || S.s.title.text)}`, a, b, S.round ? "" : "twist");
    } else if (x.id === "recap") pill(tr("Final verdict"), a, b, "gold");
    else if (x.id === "outro") pill(tr("Your vote"), a, b, "gold");
    else if (k === 0) pill(tr("Opening bell"), a, BLKS.find((y) => secIdx(y.id) != null)?.b.start ?? b);
  });

  /* =====================================================================================
     the arena: picture shots, a new picture every 5–7 s
     ===================================================================================== */
  const allLines = BLKS.flatMap((x) => x.b.lines.map((l) => ({ l, blk: x.id })));
  const asks = allLines.map(({ l, blk }) => ({ t: l.start, end: l.end, pics: slotsOf(l.id), vs: BL[l.id]?.vs ? [].concat(BL[l.id].vs) : null, blk, id: l.id })).filter((x) => x.pics.length || x.vs);
  const GLOBAL = [...new Set([...HERO_SLOTS, ...(B.gallery || []).map(String), ...Object.keys(IMG)])].filter(has);
  // the arena is hidden under each section's bumper: picture spans run between bumpers (and restart at the recap and outro)
  const spans = [];
  {
    const cuts = [];
    SEC.forEach((x) => x && cuts.push([x.S, x.chapEnd]));
    ["recap", "outro"].forEach((id) => T(id) && cuts.push([T(id).start, T(id).start]));
    cuts.sort((a, b) => a[0] - b[0]);
    let t = 0;
    cuts.forEach(([a, b]) => {
      if (a - t >= 5) (spans.push([t, a]), (t = b));
      else if (spans.length) ((spans[spans.length - 1][1] = a), (t = b));
      else t = b;
    });
    if (total - t >= 5 || !spans.length) spans.push([t, total]);
    else spans[spans.length - 1][1] = total;
  }
  const BLOCK_STARTS = new Set(BLKS.map((x) => x.b.start));
  const CANDS = [...new Set([...BLKS.map((x) => x.b.start), ...allLines.map(({ l }) => Math.max(0, l.start - 0.1))])].sort((a, b) => a - b);
  const cutSpan = (t0, t1) => {
    const out = [t0];
    let t = t0;
    for (;;) {
      const rest = t1 - t;
      if (rest <= 8.5) break;
      let ideal = t + 6;
      let lo = t + 5.2;
      let hi = Math.min(t + 7.2, t1 - 5.2);
      if (rest < 12.4) {
        ideal = t + rest / 2;
        lo = Math.max(t + 5.2, ideal - 1);
        hi = Math.min(t1 - 5.2, ideal + 1.2);
        if (hi < lo) break;
      }
      const score = (x) => Math.abs(x - ideal) - (BLOCK_STARTS.has(x) ? 1.0 : 0);
      const c = CANDS.filter((x) => x >= lo && x <= hi).sort((a, b) => score(a) - score(b))[0];
      t = c != null ? c : ideal;
      out.push(t);
    }
    return out;
  };
  const shotsPlan = [];
  spans.forEach(([a0, b0]) => {
    const cs = cutSpan(a0, b0);
    cs.forEach((a, k) => shotsPlan.push({ a, b: cs[k + 1] != null ? cs[k + 1] : b0 }));
  });
  const lastOn = new Map(); // slot → when it last left the screen
  let prevMain = null;
  const recent = (p, a) => a - (lastOn.get(p) ?? -99) < 30;
  const heroFirst = (arr) => [...arr.filter((p) => HERO_SLOTS.includes(p)), ...arr.filter((p) => !HERO_SLOTS.includes(p))];
  const secPool = (si) => {
    const s = B.sections[si];
    if (!s) return [];
    const v = s.visual || {};
    return [...(s.lines || []).flatMap((l) => slotsOf(l.id)), ...(v.people || []).map((p) => String(p.slot)), v.slot, v.image].map((x) => (x == null ? null : String(x))).filter(has);
  };
  function choose(cands, a, avoid = []) {
    const ok = (p) => p && has(p) && p !== prevMain && !avoid.includes(p);
    return cands.find((p) => ok(p) && !recent(p, a)) || null;
  }
  // the podium: the champion's belt on the top step, then the other belts won by a contender, one step each
  // the podium: one step per category (up to three), the open ones as "Your call"; with a single overall winner
  // their belt takes the centre, else the categories stay in running order
  const PODIUM = (() => {
    const list = BELTS.filter((bt) => bt.win).slice(0, 3);
    if (VERDICT.single) {
      const i = list.findIndex((bt) => bt.win.p === VERDICT.single);
      if (i > 0) list.unshift(...list.splice(i, 1));
    }
    return list;
  })();
  const picsOfP = (p) => (p ? (p.slots.length ? p.slots : p.vsSlots) : []);
  const winPics = (w) => (w ? (w.ps || (w.p ? [w.p] : [])).flatMap(picsOfP) : []);
  const podSlots = [...new Set(PODIUM.flatMap((bt) => winPics(bt.win)))];
  // movie runs: a poster opens the video, comes back once a round and closes it (news plan §7 shot list)
  const POSTERS = Object.keys(IMG).filter((k) => /poster/i.test(String(IMG[k].src || "")) || /\bposter\b/i.test(String((B.images || {})[k]?.label || "")));
  const posterWant = new Set();
  {
    const firstIn = (t0, t1) => shotsPlan.findIndex((sp) => sp.a >= t0 - 0.01 && sp.a < t1);
    if (POSTERS.length) {
      posterWant.add(0);
      SEC.forEach((x) => x && posterWant.add(firstIn(x.chapEnd + 3, x.E1)));
      if (T("outro")) posterWant.add(firstIn(T("outro").start, total));
    }
  }
  const shots = shotsPlan.map((sp, si0) => {
    const { a, b } = sp;
    const x = blkAt(a + 0.05);
    const si = secIdx(x.id);
    const win = asks.filter((q) => q.t >= a - 0.3 && q.t < b - 1.0);
    const ongoing = asks.filter((q) => q.t < a - 0.3 && q.end > a + 1.5);
    const named = [...ongoing, ...win].flatMap((q) => q.pics);
    const pool = si != null ? secPool(+si) : x.id === "recap" ? podSlots : [];
    let shot = { a, b, blk: x.id, si: si != null ? +si : null, type: "single" };
    if (x.id === "recap" && PODIUM.length) {
      shot.type = "podium";
      shot.slot = choose([...named, ...podSlots, ...GLOBAL], a) || choose(GLOBAL, a - 30) || GLOBAL[0];
    } else {
      const vsq = win.find((q) => q.vs && q.vs.length >= 2 && q.pics.length >= 2 && q.pics[0] !== q.pics[1]);
      const ppl = si != null ? (B.sections[si].visual?.people || []).filter((p) => has(String(p.slot))) : [];
      const firstOfSec = si != null && SEC[si] && Math.abs(a - SEC[si].chapEnd) < 0.2;
      let pair = null;
      if (vsq) pair = vsq.pics.slice(0, 2).map((sl, q) => ({ slot: sl, name: vsq.vs[q] }));
      else if (firstOfSec && ppl.length >= 2) pair = ppl.slice(0, 2).map((p) => ({ slot: String(p.slot), name: p.name }));
      if (pair && !(pair.every((c) => !recent(c.slot, a) || c.slot === prevMain) && pair[0].slot !== pair[1].slot)) pair = null;
      if (pair) {
        if (pair[0].slot === prevMain) pair.reverse();
        if (pair[0].slot === prevMain) pair = null;
      }
      if (pair) {
        shot.type = "pair";
        shot.cards = pair;
        shot.slot = pair[0].slot;
      } else {
        shot.slot = choose([...(posterWant.has(si0) ? POSTERS : []), ...heroFirst(named), ...heroFirst(pool), ...GLOBAL], a) || [...GLOBAL].sort((p, q) => (lastOn.get(p) ?? -99) - (lastOn.get(q) ?? -99)).find((p) => p !== prevMain) || prevMain;
      }
    }
    if (!shot.slot) return null;
    (shot.cards || [{ slot: shot.slot }]).forEach((c) => lastOn.set(c.slot, b));
    prevMain = shot.slot;
    return shot;
  }).filter(Boolean);

  /* ---------- building blocks ---------- */
  function photo(parent, slot, a, b, cls = "") {
    const im = K.image(slot, parent, "ch-ph " + cls);
    if (im) K.kenBurns(im, a, Math.max(1, b - a + 0.4));
    return im;
  }
  const FLAG = {
    IND: "linear-gradient(#ff9933 0 33%, #fff 33% 66%, #138808 66%)",
    USA: "repeating-linear-gradient(#b22234 0 14%, #fff 14% 28%)",
    UK: "linear-gradient(90deg, transparent 42%, #c8102e 42% 58%, transparent 58%), linear-gradient(transparent 38%, #c8102e 38% 62%, transparent 62%), #012169",
    HK: "#de2910",
    CHN: "#de2910",
    JPN: "radial-gradient(circle, #bc002d 0 30%, #fff 31%)",
    KOR: "radial-gradient(circle, #cd2e3a 0 28%, #fff 29%)",
    CAN: "linear-gradient(90deg, #d52b1e 0 25%, #fff 25% 75%, #d52b1e 75%)",
    AUS: "#012169",
    FRA: "linear-gradient(90deg, #0055a4 0 33%, #fff 33% 66%, #ef4135 66%)",
    NGA: "linear-gradient(90deg, #008751 0 33%, #fff 33% 66%, #008751 66%)",
    BRA: "radial-gradient(circle, #002776 0 22%, #ffdf00 23% 45%, #009c3b 46%)",
    MEX: "linear-gradient(90deg, #006847 0 33%, #fff 33% 66%, #ce1126 66%)",
    DOM: "linear-gradient(90deg, transparent 44%, #fff 44% 56%, transparent 56%), linear-gradient(transparent 40%, #fff 40% 60%, transparent 60%), linear-gradient(90deg, #002d62 50%, #ce1126 50%)",
    ESP: "linear-gradient(#aa151b 0 25%, #f1bf00 25% 75%, #aa151b 75%)",
    ITA: "linear-gradient(90deg, #009246 0 33%, #fff 33% 66%, #ce2b37 66%)",
    GER: "linear-gradient(#000 0 33%, #dd0000 33% 66%, #ffce00 66%)",
    PAK: "linear-gradient(90deg, #fff 0 25%, #01411c 25%)",
    UAE: "linear-gradient(90deg, #ff0000 0 25%, transparent 25%), linear-gradient(#00732f 0 33%, #fff 33% 66%, #000 66%)",
    EGY: "linear-gradient(#ce1126 0 33%, #fff 33% 66%, #000 66%)",
    TUR: "#e30a17",
  };
  /** a fighter plate: country tag (or seed number), name, one stat */
  function plate(parent, p, nameText, seed, o = {}) {
    const el = h("div", "ch-plate " + (o.cls || ""), parent);
    const code = countryOf(p);
    const tag = h("div", "ch-tag" + (code ? "" : " seed"), el);
    if (code) {
      const fl = h("i", "ch-flag see-through qa-skip", tag);
      fl.style.background = FLAG[code] || "var(--gold)";
    }
    h("b", "", tag, esc(code || `#${seed}`));
    const tx = h("div", "ch-plate-tx", el);
    const nm = h("div", "ch-plate-n", tx, esc(nameText));
    const st = statOf(p);
    const sm = st && o.stat !== false ? h("div", "ch-plate-s", tx, esc(st)) : null;
    return { el, nm, sm, tag };
  }
  const fits = [];
  function singleShot(sh, k) {
    const el = place(h("div", "ch-shot single", arena), 0, 0, PZ.w, PZ.h);
    const p = PERSON_OF.get(sh.slot) || null;
    const ph = h("div", "ch-frame", el);
    const PH = p ? PZ.h - 104 : PZ.h;
    place(ph, 0, 0, PZ.w, PH);
    photo(ph, sh.slot, sh.a, sh.b);
    if (p) {
      const pl = plate(el, p, p.name, PEOPLE.indexOf(p) + 1);
      place(pl.el, 0, PH + 16, PZ.w, 88);
      fits.push(() => {
        K.fit(pl.nm, { maxW: pl.sm ? 560 : 900, maxH: 52, max: 46, min: 36 });
        if (pl.sm) K.fit(pl.sm, { maxW: PZ.w - 170 - pl.nm.offsetWidth - 60, maxH: 48, max: 38, min: 36 });
        if (pl.sm && pl.sm.scrollWidth > pl.sm.clientWidth + 2) pl.sm.style.display = "none";
      });
      anim(pl.el, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], sh.a + 0.2, 0.4);
    }
    return el;
  }
  function pairShot(sh) {
    const el = place(h("div", "ch-shot pair", arena), 0, 0, PZ.w, PZ.h);
    const GAP = 170;
    const cw = Math.floor((PZ.w - GAP) / 2);
    const who = sh.cards.map((c) => (c.name && PEOPLE.find((pp) => fold(pp.name) === fold(c.name))) || PERSON_OF.get(c.slot) || null);
    const anyStat = who.some((p) => statOf(p));
    const PLH = anyStat ? 152 : 104;
    const PH = PZ.h - PLH - 14;
    sh.cards.forEach((c, q) => {
      const p = who[q];
      const card = place(h("div", "ch-fcard " + (q ? "b" : "a"), el), q ? cw + GAP : 0, 0, cw, PZ.h);
      const ph = place(h("div", "ch-frame", card), 0, 0, cw, PH);
      photo(ph, c.slot, sh.a, sh.b);
      const nm = c.name || (p && p.name) || "";
      const pl = plate(card, p, nm, (p ? PEOPLE.indexOf(p) : q) + 1, { cls: "stack" });
      place(pl.el, 0, PH + 14, cw, PLH);
      fits.push(() => {
        K.fit(pl.nm, { maxW: cw - 150, maxH: pl.sm ? 54 : 100, max: 46, min: 36 });
        if (pl.sm) K.fit(pl.sm, { maxW: cw - 150, maxH: 48, max: 38, min: 36 });
        if (pl.sm && (pl.sm.scrollWidth > pl.sm.clientWidth + 2 || pl.sm.scrollHeight > 50)) pl.sm.style.display = "none";
      });
      anim(card, [{ opacity: 0 }, { opacity: 1 }], sh.a + q * 0.08, 0.4, { ease: "out" }); // fades in place: never past the safe edge, never small text
    });
    const vs = place(h("div", "ch-vs", el, "VS"), cw, Math.round(PH / 2 - 70), GAP, 140);
    anim(vs, [{ opacity: 0, scale: 1.5, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], sh.a + 0.4, 0.3, { ease: "out" });
    cue(sh.a + 0.4, "boom", 0.55);
    flashAt(sh.a + 0.4, 0.25, 0.2);
    return el;
  }
  const podEls = [];
  function podiumShot(sh) {
    const el = place(h("div", "ch-shot podium", arena), 0, 0, PZ.w, PZ.h);
    const PH = 520;
    const ph = place(h("div", "ch-frame champ", el), 0, 0, PZ.w, PH);
    photo(ph, sh.slot, sh.a, sh.b);
    const order = PODIUM.length >= 3 ? [1, 0, 2] : PODIUM.length === 2 ? [1, 0] : [0];
    const SW = 360;
    const GAP = 35;
    const x0 = Math.round((PZ.w - (order.length * SW + (order.length - 1) * GAP)) / 2);
    const HS = [272, 226, 190];
    order.forEach((r, q) => {
      const bt = PODIUM[r];
      const hh = HS[r];
      const st = place(h("div", "ch-step r" + (r + 1), el), x0 + q * (SW + GAP), PZ.h - hh, SW, hh);
      h("i", "ch-medal see-through qa-skip", st); // a belt, not a rank: each step is its own category
      const nm = h("div", "ch-step-n" + (bt.win.open ? " open" : ""), st, esc(bt.win.ps ? bt.win.name : bt.win.p ? bt.win.p.name : bt.win.name));
      const lb = h("div", "ch-step-l", st, esc(bt.label));
      fits.push(() => {
        K.fit(nm, { maxW: SW - 30, maxH: r === 0 ? 100 : 52, max: r === 0 ? 48 : 42, min: 36 });
        K.fit(lb, { maxW: SW - 30, maxH: 46, max: 36, min: 36 });
        if (lb.scrollWidth > SW - 28 || lb.scrollHeight > 48) lb.style.display = "none";
      });
      const lit = winPics(bt.win).includes(sh.slot);
      st.classList.toggle("lit", !!lit);
      anim(st, [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], sh.a + 0.15 + q * 0.12, 0.45, { ease: "out" });
      podEls.push(st);
    });
    return el;
  }
  shots.forEach((sh, k) => {
    const el = sh.type === "pair" ? pairShot(sh) : sh.type === "podium" ? podiumShot(sh) : singleShot(sh, k);
    const a = k === 0 ? 0 : sh.a;
    gate(el, a, sh.b);
    if (k > 0) {
      anim(el, [{ opacity: 0.2, scale: 0.985 }, { opacity: 1, scale: 1 }], sh.a, 0.35, { ease: "out" });
      cue(sh.a, "whoosh", 0.25);
    }
  });

  /* =====================================================================================
     the right column: now card, belts board, globe
     ===================================================================================== */
  /* ---------- the now card: what is being said right now (a number, a contender, the round) ---------- */
  const facts = [];
  (B.facts || []).forEach((f) => f && f.big && facts.push({ big: f.big, small: f.small, tone: f.tone }));
  B.sections.forEach((s) => {
    const v = s.visual || {};
    (v.stats || []).forEach((st) => st && st.big && facts.push({ big: st.big, small: st.small, tone: st.tone, si: s }));
    if (s.kind === "twist" && v.big) facts.push({ big: v.big, small: v.small, tone: v.tone, si: s });
  });
  const cardsPlan = [];
  const usedFacts = new Set();
  BLKS.forEach((x, k) => {
    if (x.id === "outro") return;
    const bEnd = BLKS[k + 1] ? BLKS[k + 1].b.start : total;
    const si = secIdx(x.id);
    const S = si != null ? SEC[si] : null;
    const def =
      S ? { kicker: S.round ? `${tr("Round")} ${S.round}` : tr("Plot twist"), big: plain(S.s.label || S.s.title.text), small: plain(S.s.visual?.kicker || ""), tone: S.round ? "" : "twist" }
      : x.id === "recap" ? (VERDICT.single ? { kicker: tr("Final verdict"), big: VERDICT.single.name, tone: "gold" } : { kicker: tr("Final verdict"), big: tr("Your call"), small: tr("No single winner"), tone: "gold" })
      : { kicker: tr("Title fight"), big: plain(B.topic) };
    const a0 = S ? S.chapEnd : x.b.start;
    cardsPlan.push({ a: a0, b: bEnd, ...def, key: "def" + x.id });
    x.b.lines.forEach((l) => {
      const a = Math.max(a0, l.start - 0.1);
      if (a >= bEnd - 0.8) return;
      let c = null;
      if (x.id === "recap") {
        // the verdict: each contender the recap names, with the belt they took (no single "champion" claim)
        // a contender is shown with the category the recap gives them, never as "the" winner unless the script says so
        const p = firstNamed(lineText(l));
        const bt = p && BELTS.find((b) => b.win && (b.win.ps || [b.win.p]).includes(p));
        if (NO_SINGLE_RE.test(lineText(l))) cardsPlan.push({ a, b: bEnd, kicker: tr("Final verdict"), big: tr("Your call"), small: tr("No single winner"), tone: "gold", key: "open", line: l });
        else if (p) cardsPlan.push({ a, b: bEnd, kicker: tr("Contender"), big: p.name, small: bt ? bt.label : "", tone: "", key: "v" + p.name, line: l });
        return;
      }
      if (twistLines.has(l.id) && S) {
        const w = BELTS.find((bt) => bt.x === S)?.win;
        const v = S.s.visual || {};
        const who = firstNamed(lineText(l)) || (w && w.p) || null;
        const f = facts.find((ff, q) => !usedFacts.has(q) && numKey(ff.big) && says(l, ff.big));
        if (f) usedFacts.add(facts.indexOf(f));
        c = { kicker: tr("Plot twist"), big: who ? who.name : plain(v.big || v.kicker || S.s.label), small: who ? plain(f ? f.big : v.big || "") : plain(v.small || ""), tone: "twist", twist: true };
      }
      if (!c) {
        const f = facts.find((ff, q) => !usedFacts.has(q) && numKey(ff.big) && says(l, ff.big));
        if (f) {
          usedFacts.add(facts.indexOf(f));
          c = { kicker: S ? (S.round ? `${tr("Round")} ${S.round}` : tr("Plot twist")) : tr("Title fight"), big: plain(f.big), small: plain(f.small || ""), tone: f.tone || "", count: isCount(f.big) };
        }
      }
      if (!c) {
        const p = firstNamed(lineText(l));
        if (p) c = { kicker: tr("Contender"), big: p.name, small: statOf(p), tone: "" };
      }
      if (c) cardsPlan.push({ a, b: bEnd, ...c, key: c.big + "|" + c.kicker, line: l });
    });
  });
  cardsPlan.sort((p, q) => p.a - q.a);
  for (let k = 0; k < cardsPlan.length; k++) if (cardsPlan[k + 1]) cardsPlan[k].b = Math.min(cardsPlan[k].b, cardsPlan[k + 1].a);
  // a card shows at least 1.6 s; the same card twice in a row stays up
  const cardsShown = [];
  cardsPlan.forEach((c) => {
    const prev = cardsShown[cardsShown.length - 1];
    if (prev && prev.key === c.key && Math.abs(prev.b - c.a) < 0.05) return void (prev.b = c.b);
    if (c.b - c.a < 1.6 && prev && Math.abs(prev.b - c.a) < 0.05 && !c.twist) return void (prev.b = c.b);
    cardsShown.push({ ...c });
  });
  const nowEls = cardsShown.map((c) => {
    const el = place(h("div", "ch-now" + (c.tone ? " " + c.tone : ""), right), RC.x, NOW.y, RC.w, NOW.h);
    const k = h("div", "ch-kick", el, esc(c.kicker));
    const big = h("div", "ch-big" + (c.count ? " num" : ""), el, esc(c.big));
    const sm = c.small ? h("div", "ch-small", el, esc(c.small)) : null;
    fits.push(() => {
      K.fit(k, { maxW: RC.w - 80, maxH: 46, max: 36, min: 36 });
      K.fit(big, { maxW: RC.w - 56, maxH: sm ? 112 : 160, max: c.count ? 104 : 76, min: 40 });
      if (sm) K.fit(sm, { maxW: RC.w - 56, maxH: 90, max: 40, min: 36 });
      if (sm && sm.scrollHeight > 92) sm.style.display = "none";
      // the whole card stays inside its box: the small line goes first, then the big line gets smaller
      const inner = () => [k, big, sm].filter((e) => e && e.style.display !== "none").reduce((a, e) => a + e.offsetHeight, 0) + 14 * 2 + 36;
      if (sm && inner() > NOW.h) K.fit(sm, { maxW: RC.w - 56, maxH: 46, max: 36, min: 36 });
      if (sm && (inner() > NOW.h || sm.scrollHeight > 48)) sm.style.display = "none";
      if (inner() > NOW.h) K.fit(big, { maxW: RC.w - 56, maxH: NOW.h - 36 - 28 - k.offsetHeight - 6, max: 64, min: 36 });
    });
    gate(el, c.a, c.b);
    anim(el, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], c.a, 0.3, { ease: "out" });
    anim(big, [{ opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1 }], c.a + 0.08, 0.3, { ease: "out" });
    if (c.count) K.countUp(big, c.big, c.a + 0.1, 0.8);
    if (c.twist) {
      cue(c.a, "thump", 0.9);
      flashAt(c.a + 0.05, 0.55, 0.35);
      host.react(c.a + 0.15, "wow");
      const tEnd = Math.min(c.b, (c.line ? c.line.end : c.a + 3) + 1.2);
      // the spotlight closes in on the arena (the picture stays whole: the dark edge only dims what is round it)
      anim(spot, [{ opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1 }], c.a, 0.6, { ease: "out" });
      anim(spot, [{ opacity: 1 }, { opacity: 0 }], tEnd, 0.5, { fill: "forwards" });
      anim(sweep, [{ opacity: 0, translate: "-120% 0" }, { opacity: 1, translate: "0 0", offset: 0.5 }, { opacity: 0, translate: "120% 0" }], c.a, 1.0, { ease: "inOut" });
      K.burst(pops, RC.x + RC.w / 2, NOW.y + NOW.h / 2, c.a + 0.15, { n: 26, dist: 260, colors: ["#ff2e88", "#f5c542", "#ffffff", "#2e9bff"], sound: false });
    } else if (c.tone === "gold") cue(c.a, "chime", 0.6);
    else cue(c.a, "pop", 0.35);
    return el;
  });
  void nowEls;

  /* ---------- the belts board ---------- */
  const firstSec = SEC.find(Boolean);
  const boardA = firstSec ? firstSec.S : total;
  const boardB = T("outro") ? T("outro").start : total + 1;
  const board = place(h("div", "ch-board", right), RC.x, BOARD.y, RC.w, BOARD.h);
  const rowsB = BELTS.slice(0, 4);
  const rh = Math.floor((BOARD.h - (rowsB.length - 1) * 6) / Math.max(1, rowsB.length));
  const beltRows = rowsB.map((bt, k) => {
    const row = place(h("div", "ch-belt", board), 0, k * (rh + 6), RC.w, rh);
    h("i", "ch-belt-ic see-through qa-skip", row);
    const btx = h("div", "ch-belt-tx", row);
    const lb = h("div", "ch-belt-l", btx, esc(bt.label));
    const wq = h("div", "ch-belt-wq", btx);
    const wn = h("div", "ch-belt-w", wq, esc(bt.win ? (bt.win.ps ? bt.win.name : bt.win.p ? bt.win.p.name : bt.win.name) : "—"));
    const q = h("div", "ch-belt-q", wq, "?");
    const two = rh >= 100;
    row.classList.toggle("one", !two);
    fits.push(() => {
      if (two) {
        K.fit(lb, { maxW: RC.w - 110, maxH: 42, max: 36, min: 36 });
        K.fit(wn, { maxW: RC.w - 110, maxH: 44, max: 40, min: 36 });
        if (wn.scrollWidth > RC.w - 108 && bt.win && bt.win.p) (wn.textContent = bt.win.p.name.split(/\s+/).slice(-1)[0]), K.fit(wn, { maxW: RC.w - 110, maxH: 44, max: 40, min: 36 });
        if (lb.scrollWidth > RC.w - 108) lb.textContent = bt.label.split(/\s+/).slice(0, 2).join(" ");
      } else {
        K.fit(wn, { maxW: RC.w - 110, maxH: 44, max: 38, min: 36 });
        lb.style.display = "none";
      }
    });
    set(wn, { opacity: 0 }, 0);
    set(q, { opacity: 1 }, 0);
    if (bt.win) {
      set(q, { opacity: 0 }, bt.at);
      anim(wn, [{ opacity: 0, translate: "30px 0", scale: 1.2 }, { opacity: 1, translate: "0 0", scale: 1 }], bt.at, 0.4, { ease: "out" });
      set(row, { "--won": 0 }, 0);
      set(row, { "--won": 1 }, bt.at);
      cue(bt.at, "chime", 0.55);
      host.react(bt.at + 0.1, "yay");
      K.burst(pops, RC.x + RC.w - 80, BOARD.y + k * (rh + 6) + rh / 2, bt.at + 0.05, { n: 16, dist: 150, colors: ["#f5c542", "#ffffff", PAL[0]], sound: false });
    }
    // the live category glows while its round runs
    set(row, { "--live": 0 }, 0);
    set(row, { "--live": 1 }, bt.x.S);
    set(row, { "--live": 0 }, bt.x.E1);
    return row;
  });
  void beltRows;
  gate(board, boardA, boardB);
  anim(board, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], boardA, 0.45, { ease: "out" });

  /* ---------- the globe before the first round: fans lighting up round the world ---------- */
  if (boardA > 1) {
    const g = globe(right, 340, 0.6, { period: 16, step: Math.max(0.25, Math.min(0.7, (boardA - 1) / PINS.length)) });
    place(g, RC.x + (RC.w - 340) / 2, BOARD.y + 40);
    gate(g, 0, boardA);
    anim(g, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], 0.2, 0.6, { ease: "out" });
  }

  /* =====================================================================================
     the strip: key lines only (karaoke)
     ===================================================================================== */
  const keyLine = (l, blk) => {
    const b = BL[l.id] || {};
    if (blk === "outro") return false;
    if (twistLines.has(l.id)) return true;
    if (b.mood === "punch" || b.mood === "hook" || b.cue === "punch") return true;
    if (blk === "hook") return true;
    return l.tokens.some((t) => t.em);
  };
  function chunks(tokens, maxChars = 34, maxWords = 6) {
    const out = [];
    let cur = [];
    let len = 0;
    tokens.forEach((tk, i) => {
      if (cur.length && (len + 1 + tk.w.length > maxChars || cur.length >= maxWords)) (out.push(cur), (cur = []), (len = 0));
      cur.push(tk);
      len += (cur.length > 1 ? 1 : 0) + tk.w.length;
      if (/[.!?]$/.test(tk.w) && i < tokens.length - 1 && cur.length >= 2) (out.push(cur), (cur = []), (len = 0));
    });
    if (cur.length) out.push(cur);
    if (out.length > 1 && out[out.length - 1].length === 1) out[out.length - 2].push(...out.pop());
    return out;
  }
  const capWins = [];
  allLines.forEach(({ l, blk }, idx) => {
    if (!keyLine(l, blk)) return;
    const nextL = allLines[idx + 1] ? allLines[idx + 1].l.start : total;
    const gs = chunks(l.tokens);
    gs.forEach((g, j) => {
      const a = j === 0 ? l.start - 0.12 : g[0].s - 0.08;
      const b = gs[j + 1] ? gs[j + 1][0].s - 0.08 : Math.min(nextL - 0.1, l.end + 0.5);
      if (b - a < 0.3) return;
      // a bumper covers the strip: no caption under it
      if (SEC.some((x) => x && a < x.chapEnd && b > x.S)) return;
      const el = h("div", "ch-cap", strip);
      const spansW = g.map((tk, i) => {
        const sp = h("span", "w" + (tk.em ? " em" : ""), el);
        sp.textContent = tk.w;
        if (i < g.length - 1) el.appendChild(document.createTextNode(" "));
        return sp;
      });
      fits.push(() => K.fit(el, { maxW: STRIP.w - 60, maxH: 70, max: 46, min: 36 }));
      gate(el, a, b);
      anim(el, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], a, 0.18);
      spansW.forEach((sp, i) => anim(sp, [{ opacity: 0.5 }, { opacity: 1 }], g[i].s - 0.04, 0.1, { ease: "linear" }));
      capWins.push([a, b]);
    });
  });

  // the strip panel shows only while it carries a key line (and the subscribe button in the outro)
  {
    const ws = capWins.map(([a, b]) => [a - 0.15, b + 0.15]);
    if (T("outro")) ws.push([T("outro").start + 0.2, total + 1]);
    ws.sort((p, q) => p[0] - q[0]);
    const merged = [];
    ws.forEach((w) => (merged.length && w[0] - merged[merged.length - 1][1] < 1.2 ? (merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], w[1])) : merged.push([...w])));
    merged.forEach(([a, b]) => {
      gate(strip, a, b);
      anim(strip, [{ opacity: 0, scale: "0.96 0.8" }, { opacity: 1, scale: "1 1" }], a, 0.2, { ease: "out" });
    });
  }

  /* =====================================================================================
     bumpers: ROUND n with the ring bell (full screen), a plot-twist bumper for a twist section
     ===================================================================================== */
  pipEls.forEach((p) => set(p, { "--on": 0 }, 0));
  SEC.forEach((x) => {
    if (!x) return;
    const { S, chapEnd, s, round } = x;
    const el = h("div", "ch-bumper" + (round ? "" : " twist"), bumpers);
    h("div", "ch-rays see-through qa-skip", el);
    ["r1", "r2", "r3"].forEach((c) => h("div", "ch-rope see-through qa-skip " + c, el));
    const bell = h("div", "ch-bell see-through qa-skip", el, `<svg viewBox="0 0 120 120"><path d="M60 14c-20 0-32 16-32 38v18l-10 14h84L92 70V52c0-22-12-38-32-38Z" fill="#f5c542" stroke="#7a5a10" stroke-width="4"/><circle cx="60" cy="96" r="10" fill="#f5c542" stroke="#7a5a10" stroke-width="4"/><rect x="54" y="4" width="12" height="12" rx="4" fill="#7a5a10"/></svg>`);
    const inn = h("div", "ch-bump-in", el);
    const k = h("div", "ch-bump-k", inn, esc(round ? `${tr("Round")} ${round}` : tr("Plot twist")));
    const t = h("div", "ch-bump-t", inn, esc(plain(s.title.text || s.label)));
    fits.push(() => {
      K.fit(k, { maxW: 1320, maxH: 230, max: 200, min: 90 });
      K.fit(t, { maxW: 1400, maxH: 200, max: 84, min: 44 });
    });
    const a = S - 0.3;
    gate(el, a, chapEnd + 0.3);
    anim(el, [{ clipPath: "inset(0 50% 0 50%)" }, { clipPath: "inset(0 0% 0 0%)" }], a, 0.3, { ease: "inOut" });
    anim(el, [{ clipPath: "inset(0 0% 0 0%)" }, { clipPath: "inset(50% 0% 50% 0%)" }], chapEnd - 0.02, 0.3, { ease: "in", fill: "forwards" });
    set(inn, { opacity: 0 }, 0);
    anim(k, [{ scale: 1.25, opacity: 0 }, { scale: 1, opacity: 1 }], S + 0.02, 0.22, { ease: "out" });
    anim(t, [{ translate: "0 30px", opacity: 0 }, { translate: "0 0", opacity: 1 }], S + 0.2, 0.3, { ease: "out" });
    set(inn, { opacity: 1 }, S + 0.02);
    set(inn, { opacity: 0 }, chapEnd - 0.04);
    bell.style.transformOrigin = "50% 8%";
    anim(bell, [{ rotate: "0deg" }, { rotate: "24deg" }, { rotate: "-20deg" }, { rotate: "14deg" }, { rotate: "-8deg" }, { rotate: "0deg" }], S, 1.1, { ease: "out" });
    cue(S, "chime", 1);
    cue(S + 0.02, "boom", round ? 0.7 : 0.9);
    cue(S + 0.35, "chime", 0.6);
    flashAt(S, 0.6, 0.3);
    host.hop(S + 0.2);
    if (round) pipEls.forEach((p, q) => q < round && set(p, { "--on": 1 }, S));
  });

  /* =====================================================================================
     outro: the globe again, "comment your country", subscribe
     ===================================================================================== */
  const OU = T("outro");
  if (OU) {
    const a = OU.start;
    const g = globe(right, 248, a + 0.3, { period: 14, step: 0.3 });
    place(g, RC.x + (RC.w - 248) / 2, NOW.y + 2);
    gate(g, a, total + 1);
    anim(g, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], a + 0.1, 0.5, { ease: "out" });
    const cc = place(h("div", "ch-comment", right), RC.x, BOARD.y, RC.w, BOARD.h);
    const ck = h("div", "ch-kick", cc, `${icon("comment")}<span>${esc(tr("Comment"))}</span>`);
    const ct = h("div", "ch-comment-t", cc, esc(tr("Comment your country")));
    const ql0 = OU.lines.find((l) => /\?/.test(lineText(l)));
    const cq = ql0 ? h("div", "ch-comment-q", cc, esc(plain(BL[ql0.id]?.text || lineText(ql0)).replace(/\s*(comment|tell me|let me know)[^?]*$/i, "").trim())) : null;
    const chips = h("div", "ch-chips", cc);
    const CC = ["India", "USA", "Brazil", "Nigeria", "UK", "Japan"];
    const per = Math.max(1.2, (total - a - 1) / 3);
    const chipEls = [0, 1, 2].map((q) => {
      const c = h("div", "ch-chip", chips);
      h("i", "ch-pin see-through qa-skip", c);
      const sp = h("span", "", c, esc(CC[(q * 2) % CC.length]));
      return { c, sp };
    });
    fits.push(() => {
      K.fit(ct, { maxW: RC.w - 56, maxH: 110, max: 48, min: 36 });
      if (cq) K.fit(cq, { maxW: RC.w - 56, maxH: 138, max: 40, min: 36 });
      if (cq && cq.scrollHeight > 140) cq.style.display = "none";
      // the card hugs its content at the bottom of the column; the globe above it grows into the room left
      const ch = Math.min(BOARD.h, [...cc.children].filter((e) => e.style.display !== "none").reduce((a2, e) => a2 + e.offsetHeight + 18, 0) + 40 - 18);
      place(cc, null, BOARD.y + BOARD.h - ch, null, ch);
      const gs = Math.round(Math.max(248, Math.min(400, BOARD.y + BOARD.h - ch - 16 - NOW.y)));
      g.style.transform = `scale(${(gs / 248).toFixed(3)})`;
      g.style.transformOrigin = "50% 0";
      K.fit(ck, { maxW: RC.w - 80, maxH: 46, max: 36, min: 36 });
    });
    chipEls.forEach(({ c, sp }, q) => {
      hook((t) => {
        const k = Math.max(0, Math.floor((t - a) / per));
        const s = CC[(q * 2 + k) % CC.length];
        if (sp.textContent !== s) sp.textContent = s;
      });
      anim(c, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], a + 0.6 + q * 0.25, 0.35, { ease: "spring" });
      cue(a + 0.6 + q * 0.25, "pop", 0.35);
    });
    gate(cc, a, total + 1);
    anim(cc, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], a + 0.15, 0.4, { ease: "out" });
    // subscribe on the word
    const lastL = OU.lines[OU.lines.length - 1];
    const toks = OU.lines.flatMap((l) => l.tokens);
    const st = toks.find((x) => /subscri|सब्सक्राइब/i.test(x.w));
    const subT = st ? st.s : lastL ? lastL.end - 0.8 : total - 1.5;
    const btn = h("div", "ch-sub", strip, `<span class="lbl"><span class="off">${esc(tr("Subscribe"))}</span><span class="on">${icon("check")} ${esc(tr("Subscribed"))}</span></span><i class="bell">${icon("bellring")}</i>`);
    gate(btn, a + 0.3, total + 1);
    anim(btn, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], a + 0.3, 0.4, { ease: "spring" });
    const on = K.$(".on", btn);
    const off = K.$(".off", btn);
    set(on, { opacity: 0 }, 0);
    set(on, { opacity: 1 }, subT + 0.12);
    set(off, { opacity: 1 }, 0);
    set(off, { opacity: 0 }, subT + 0.12);
    anim(btn, [{ scale: 1 }, { scale: 0.88, offset: 0.3 }, { scale: 1.08, offset: 0.65 }, { scale: 1 }], subT, 0.5);
    loop(K.$(".bell", btn), [{ rotate: "0deg" }, { rotate: "18deg" }, { rotate: "-14deg" }, { rotate: "0deg" }], subT + 0.3, 0.9, { iterations: 3 });
    cue(subT + 0.1, "chime", 0.9);
    host.react(subT + 0.15, "love");
    const ql = OU.lines.find((l) => /\?|comment/i.test(lineText(l)));
    if (ql) host.react(ql.start + 0.3, "hmm");
  }

  /* ---------- host: in its ring corner ---------- */
  host.place(0, 0.001, POD.x, POD.y, 1);
  host.assemble(0.4);
  const ringc = K.$(".ch-ringc", corner);
  loop(ringc, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 16, { ease: "linear" });

  /* ---------- measure, then the gates + flash ---------- */
  fits.forEach((f) => f());
  K.fit(show, { maxW: 340, maxH: 60, max: 44, min: 36 });
  pills.forEach((p) => K.fit(K.$("span", p), { maxW: 1824 - 560 - 180 - 60, maxH: 56, max: 38, min: 36 }));
  pills.forEach((p) => {
    const sp = K.$("span", p);
    if (sp.scrollWidth > 1824 - 560 - 180 - 56) sp.textContent = sp.textContent.split(" · ")[0];
  });
  loop(K.$(".ch-beam.b1", bg), [{ rotate: "-14deg" }, { rotate: "10deg" }], 0, 7, { direction: "alternate" });
  loop(K.$(".ch-beam.b2", bg), [{ rotate: "12deg" }, { rotate: "-10deg" }], 0, 9, { direction: "alternate" });
  loop(K.$(".ch-beam.b3", bg), [{ rotate: "-6deg" }, { rotate: "8deg" }], 0, 11, { direction: "alternate" });
  loop(arenaGlow, [{ opacity: 0.55 }, { opacity: 1 }], 0, 2.4, { direction: "alternate" });
  hook((t) => {
    for (const [el, ws] of GATE) {
      const d = ws.some(([a, b]) => t >= a && t < b) ? "" : "none";
      if (el.style.display !== d) el.style.display = d;
    }
    let f = 0;
    for (const [a, p, d] of FL) if (t >= a && t < a + d) f = Math.max(f, p * (1 - (t - a) / d));
    flash.style.opacity = f.toFixed(3);
  });
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
