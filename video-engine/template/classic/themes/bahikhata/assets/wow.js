/* Bahikhata: the four big moments of the KING account book. The theme draws them as folded paper in its own 3D scene; here are their names, silences and sounds.
   [wow popup ~3 hold=2.2 | HIT | FLOP]             two words lie flat in the book and slap upright on both sides of the poster
   [wow foldaway ~3.2 hold=3 | 194 77 73 …]         the posters fall on their backs, the money each day added stands up in their places, to scale
   [wow accordion ~4 hold=2.8 | A=1 | B=2 | C=3]    paper towers pulled out of the book like a concertina, to scale; the first one waits, the others pass it
   [wow petals ~9 hold=2.8 | NAME=250 … | 665]      a folded letter opens one flap for every name that is said; the sum stands up in the middle */
(() => { const S = (t, n, d, v) => E.cue(t, `wow:${n}:${d.toFixed(2)}`, v), base = { over: true, ring: false, shake: 0, flash: 0, caption: false, energy: () => 0, async make() { return { draw() {} }; } };
  WOW.add("popup", { ...base, build: 3, sound(w) { S(w.hush - 1.3, "riser", 1.2, 0.35); S(w.hit - 0.12, "sheet", 0.5, 0.5); S(w.hit + 0.04, "slab", 1, 0.7); S(w.hit + 0.20, "thud", 0.7, 0.5); } });
  WOW.add("foldaway", { ...base, build: 3.2, sound(w) { S(w.hush - 0.8, "riser", 0.75, 0.3); S(w.hit - 0.1, "flutter", 0.9, 0.6); S(w.hit + 0.42, "slab", 1.1, 0.7); S(w.hit + 0.5, "drop", 0.9, 0.3); } });
  WOW.add("accordion", { ...base, build: 4, sound(w) { S(w.from + 0.3, "flutter", 1.1, 0.35); S(w.hush - 1.0, "riser", 0.95, 0.35); S(w.hit - 0.05, "flutter", 1.3, 0.6); S(w.hit + 0.55, "lock", 0.5, 0.5); S(w.hit + 0.85, "impact", 1.1, 0.55); } });
  WOW.add("petals", { ...base, build: 9, sound(w) { S(w.hush - 0.7, "riser", 0.65, 0.3); S(w.hit - 0.05, "sheet", 0.5, 0.5); S(w.hit + 0.05, "impact", 1.1, 0.6); S(w.hit + 0.1, "bloom", 1.5, 0.35); } }); })();
