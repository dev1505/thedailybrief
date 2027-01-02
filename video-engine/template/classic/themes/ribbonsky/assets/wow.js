/* Ribbon sky: the big moments of the film about the pilot who pushed his friend's jet. The theme draws them in its own sky; here are their names, silences and sounds.
   [wow crackline ~2.6 hold=1.6]    behind the front window: steel leans on the glass, and the glass breaks into lines
   [wow fallshort ~3.4 hold=2]      a cream ribbon glides down towards the border and ends forty miles before it
   [wow hookdown ~3 hold=2.2]       under the tail, a steel hook as long as a man drops and locks
   [wow touch ~3 hold=2.6]          the tip of the hook comes down on the front window of the jet behind, and both become one
   [wow lastengine ~3 hold=2.4]     four engines are counted, and three of them go out
   [wow crossline ~3.2 hold=2.6]    two jets cross a dashed line, and the colour comes back into the land
   [wow onewindow ~4 hold=2.6]      from the two jets straight down to a prison wall, where one window is lit
   [wow secondpush ~4.4 hold=3]     the two ribbons draw a wheelchair and a friend, and the hands find the handles */
(() => { const S = (t, n, d, v) => E.cue(t, `wow:${n}:${d.toFixed(2)}`, v), base = { over: true, ring: false, shake: 0, flash: 0, caption: false, energy: () => 0, async make() { return { draw() {} }; } };
  const add = (n, build, sound) => WOW.add(n, { ...base, build, sound });
  add("crackline", 2.6, (w) => { S(w.hush - 1.7, "riser", 1.6, 0.3); S(w.hit - 0.02, "crack", 0.9, 0.95); S(w.hit + 0.16, "glass", 1.3, 0.32); });
  add("fallshort", 3.4, (w) => { S(w.from + 0.3, "winddown", Math.max(1.5, w.hush - w.from - 0.2), 0.45); S(w.hit - 0.02, "drop", 1.5, 0.6); });
  add("hookdown", 3, (w) => { S(w.hush - 1.3, "riser", 1.2, 0.28); S(w.hit - 0.06, "slab", 0.9, 0.85); S(w.hit + 0.02, "impact", 1.1, 0.5); });
  add("touch", 3, (w) => { S(w.hush - 1.6, "riser", 1.5, 0.3); S(w.hit - 0.02, "thud", 0.7, 0.8); S(w.hit + 0.05, "glass", 0.8, 0.14); S(w.hit + 0.4, "bloom", 2.4, 0.42); });
  add("lastengine", 3, (w) => { [0, 0.45, 0.9, 1.35].forEach((d, i) => S(w.from + d, "click", 0.3, 0.45 + i * 0.05)); S(w.hit - 0.02, "drop", 1.9, 0.7); S(w.hit + 0.02, "winddown", 1.6, 0.4); });
  add("crossline", 3.2, (w) => { S(w.hush - 1.6, "riser", 1.5, 0.32); S(w.hit - 0.1, "whoosh", 1.4, 0.55); S(w.hit + 0.02, "bloom", 2.8, 0.62); });
  add("onewindow", 4, (w) => { S(w.from + 0.4, "winddown", Math.max(1.8, w.hush - w.from - 0.3), 0.42); S(w.hit - 0.02, "click", 0.35, 0.8); S(w.hit + 0.04, "drop", 2.2, 0.42); });
  add("secondpush", 4.4, (w) => { S(w.from + 0.2, "flutter", 1.6, 0.30); S(w.hush - 1.4, "riser", 1.3, 0.24); S(w.hit - 0.02, "slab", 0.7, 0.38); S(w.hit + 0.05, "bloom", 3, 0.55); }); })();
