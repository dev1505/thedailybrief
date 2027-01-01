/* Signal flags: the big moments of the film about the other man in the plane. The theme draws them in its own sea and sky; here are their names, silences and sounds.
   [wow hoist ~3 hold=2.2 | EASTWOOD | ANDERSON]   flags of cloth on a rope spell a name; a gust lifts every flag and it falls back as the other name (same number of letters)
   [wow lastdrop ~3 hold=2.4 | RADIO | OXYGEN | FUEL]  the last needle in the cockpit falls to the pin and the lamps go out
   [wow shadowsea ~3.4 hold=2.8]                   from high above, a plane and its shadow come closer on the sea until they touch
   [wow emptysea ~4 hold=3.4]                      the same view by moonlight; the plane flies out of the light, and the sea is empty
   [wow missingman ~4 hold=3.8]                    four planes overhead, one climbs away, the gap stays */
(() => { const S = (t, n, d, v) => E.cue(t, `wow:${n}:${d.toFixed(2)}`, v), base = { over: true, ring: false, shake: 0, flash: 0, caption: false, energy: () => 0, async make() { return { draw() {} }; } };
  WOW.add("hoist", { ...base, build: 3, sound(w) { S(w.hush - 1.2, "riser", 1.1, 0.28); S(w.hit - 0.12, "whoosh", 1.1, 0.5); S(w.hit + 0.02, "flutter", 1.4, 0.75); S(w.hit + 0.75, "slab", 0.8, 0.45); } });
  WOW.add("lastdrop", { ...base, build: 3, sound(w) { S(w.from + 0.2, "winddown", Math.max(1.4, w.hush - w.from), 0.5); S(w.hit - 0.03, "click", 0.3, 0.7); S(w.hit + 0.05, "drop", 1.2, 0.55); } });
  WOW.add("shadowsea", { ...base, build: 3.4, sound(w) { S(w.hush - 1.5, "riser", 1.4, 0.32); S(w.hit - 0.04, "impact", 1.4, 0.75); S(w.hit + 0.05, "landwave", 2.2, 0.6); } });
  WOW.add("emptysea", { ...base, build: 4, sound(w) { S(w.from + 0.2, "winddown", Math.max(2, w.hush - w.from - 0.1), 0.4); S(w.hit, "drop", 2, 0.4); } });
  WOW.add("missingman", { ...base, build: 4, sound(w) { S(w.hush - 1.4, "riser", 1.3, 0.25); S(w.hit - 0.1, "whoosh", 1.6, 0.55); S(w.hit + 0.5, "bloom", 2.4, 0.4); } }); })();
