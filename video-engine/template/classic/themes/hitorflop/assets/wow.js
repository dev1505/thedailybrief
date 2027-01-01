/* Marigold: the three big moments of KING. The theme draws them in its own 3D scene; here are their names, silences and sounds.
   [wow onedge ~3.4 hold=2 | HIT | FLOP]            a coin is tossed for the question, hangs in the silence, slams down and stays on its edge
   [wow fromtheside ~3.4 hold=3 | 194 77 73 …]      posters slap in front of one another, then the pile turns: each is as thick as the money it added
   [wow hisshadow ~3 hold=2.5 | KING | A=1 | B=2]   the light goes down, the shadow of a word on the wall becomes the man himself */
(() => { const S = (t, n, d, v) => E.cue(t, `wow:${n}:${d.toFixed(2)}`, v), base = { over: true, ring: false, shake: 0, flash: 0, caption: false, energy: () => 0, async make() { return { draw() {} }; } };
  WOW.add("onedge", { ...base, build: 3.4, sound(w) { S(w.from + 0.3, "spin", Math.max(1, w.hush - w.from - 0.35), 0.4); S(w.hit - 0.02, "impact", 1, 0.6); S(w.hit + 0.1, "drop", 0.9, 0.35); } });
  WOW.add("fromtheside", { ...base, build: 3.4, sound(w) { S(w.hush - 0.9, "riser", 0.85, 0.35); S(w.hit - 0.16, "whoosh", 0.5, 0.5); S(w.hit + 0.16, "slab", 1.1, 0.7); } });
  WOW.add("hisshadow", { ...base, build: 3, sound(w) { S(w.from + 0.2, "winddown", 1.2, 0.3); S(w.hit - 0.05, "thud", 1, 0.6); S(w.hit, "bloom", 1.4, 0.4); } }); })();
