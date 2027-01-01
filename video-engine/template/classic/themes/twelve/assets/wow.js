/* Twelve letters: the two big moments. The theme draws them itself in its own scene; here are only their names, silences and sounds.
   [wow foil ~3.1 hold=2]    a flat foil hangs over the crowd, breathes, and is a full shining letter on the first beat of the song
   [wow gather ~1.6 hold=2]  twelve flat foils rise over a lake and fill at the same instant: the greeting */
(() => { const S = (t, n, d, v) => E.cue(t, `wow:${n}:${d}`, v), base = { over: true, ring: false, shake: 0, flash: 0, caption: false, energy: () => 0, async make() { return { draw() {} }; } };
  WOW.add("foil", { ...base, build: 3.1, sound(w) { S(w.from + 0.3, "inflate", Math.max(1, w.hush - w.from - 0.35), 0.5); S(w.hit - 0.02, "foilpop", 0.9, 0.75); } });
  WOW.add("gather", { ...base, build: 1.6, sound(w) { S(w.from, "inflate", Math.max(0.9, w.hush - w.from - 0.05), 0.45); S(w.hit - 0.02, "foilpop", 1.1, 0.9); } }); })();
