/*
 * Layout-recipe fixture (news plan §5, §15 step 4): one scene per recipe, built only from the recipe API
 * (K.recipe → K.zoneBox → K.fitText, K.revealLine / K.revealWords). `video-maker check-layout` must PASS on it.
 * Not a template: it lives under test/fixtures so the theme picker never sees it. The "Pip's Street" template
 * (next phase) uses the same calls with its own art.
 */
(async function () {
  const { set, anim } = E;
  const { B, h, LINES } = K;
  const stage = document.getElementById("stage");
  const SC = B.fixture.scenes; // [{ id, recipe, sign, small?, image?, image2?, cards? }]
  const layers = [];
  const fits = [];
  for (const sc of SC) {
    const blk = K.T(sc.id);
    const rcp = K.recipe(sc.recipe);
    const layer = h("div", "fx-scene", stage);
    layer.dataset.scene = sc.id;
    set(layer, { visibility: "hidden" }, 0);
    set(layer, { visibility: "visible" }, blk.start);
    set(layer, { visibility: "hidden" }, blk.end);
    for (const zn of ["image", "image2"]) {
      if (!rcp.zones[zn] || !sc[zn]) continue;
      const z = K.zoneBox(layer, rcp, zn, "fx-frame");
      const img = h("img", "fx-img", z);
      img.src = K.IMG[sc[zn]].src;
    }
    const sz = K.zoneBox(layer, rcp, "sign", "fx-sign");
    if (sc.cards) {
      sz.classList.add("fx-cards");
      // the cards share the sign zone: side by side in 16:9, stacked in 9:16 (sizes from the zone, not guessed)
      const zr = rcp.zones.sign, n = sc.cards.length, gap = K.VERTICAL ? 12 : 24, pad = K.VERTICAL ? 8 : 20;
      const cw = K.VERTICAL ? zr.w : (zr.w - gap * (n - 1)) / n;
      const ch = K.VERTICAL ? (zr.h - gap * (n - 1)) / n : zr.h;
      sc.cards.forEach((c, i) => {
        const card = h("div", "fx-card", sz);
        Object.assign(card.style, { position: "absolute", left: (K.VERTICAL ? 0 : i * (cw + gap)) + "px", top: (K.VERTICAL ? i * (ch + gap) : 0) + "px", width: cw + "px", height: ch + "px", padding: pad + "px" });
        const tx = h("div", "fx-card-tx", card, K.esc(c));
        fits.push(() => K.fitText(tx, { w: cw - 2 * pad, h: ch - 2 * pad }, "small", { pad: 0 }));
      });
    } else {
      const tx = h("div", "fx-sign-tx", sz);
      const line = LINES[blk.lines[0].id];
      const spans = K.tokens(tx, { tokens: line.tokens }, "tok");
      fits.push(() => {
        const r = K.fitText(tx, sz, rcp.meta.sign && rcp.meta.sign.size === "small" ? "small" : "big");
        K.revealLine(tx, blk.start);
        K.revealWords(spans, line.tokens, { from: 0.35 });
        return r;
      });
    }
    layers.push({ sc, rcp, layer, blk });
  }
  // one Pip for the whole video, standing in each scene's pip zone
  const pipLayer = h("div", "fx-pip", stage);
  const host = K.mascot(pipLayer, { size: K.VERTICAL ? 180 : 170, halo: false });

  await K.ready();
  window.__fitResults = fits.map((f) => f());
  // Pip stands in the free part of its zone: K.mascotSpot subtracts the scene's other zones (face-off's pip zone
  // touches the image and the vs board in the plan's table)
  const pipPx = Math.round((K.VERTICAL ? 180 : 170) * 0.72);
  for (const { rcp, blk } of layers) {
    const used = Object.entries(rcp.zones).filter(([k]) => !["pip", "pip_walk", "brand", "caption"].includes(k)).map(([, r]) => r);
    const spot = K.mascotSpot(used, { zone: rcp.zones.pip, size: pipPx + 8 });
    host.place(Math.max(0, blk.start - 0.01), 0.01, spot.x, spot.y, 1);
  }
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
