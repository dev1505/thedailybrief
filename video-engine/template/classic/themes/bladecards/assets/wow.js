/* Blade cards: this film's own four moments (9:16), from its world of playing cards and blades. No pieces, no dots, no sparks, no light bursts.
     [wow eightcut ~3 hold=2.1 | pic 101 | 8 SCENES | GONE]        eight blade strikes shear a full-screen poster into nine strips, silence, eight of them are thrown away;
                                                                 the strip with the eyes stays between the words
     [wow stepout ~3.4 hold=2.2 | pic 104 | pic 114 | 1:27]        a card spins in and lands; silence; the person on it (pic 114 = the same picture cut out) comes out of the frame, the number rises behind
     [wow divein ~2.6 hold=2.1 | pic 106 | pics 121 122 … | 0:46]  cards are dealt into the depth, silence, the camera dives past them into the last one
     [wow cleave ~3 hold=2.2 | 3:17 | 3:08 | pic 110 | FIRST VERSION | NEW VERSION]   the whole page with the old number is cut in two and falls away from the picture behind it */
WOW.look({ bg: "#14060a", lo: "#4a0a16", mid: "#c8102e", hi: "#fff6e4", ink: "#f8ecd4", accent: "#c8102e", font: "ArchivoVar", weight: 900, light: "none", flash: 0 });
(() => {
  const { lerp, clamp } = E, lin = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((x) => (x / 255) ** 2.2); }, RED = lin("#c8102e"), BLACK = lin("#14060a"), CREAM = lin("#f8ecd4"), HOT = lin("#ff4a3a"), W = 1080, H = 1920;
  const still = () => [0, 0, 0, 0], quiet = () => 0, io3 = (p) => ((p = clamp(p, 0, 1)), p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2), io5 = (p) => ((p = clamp(p, 0, 1)), p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2);
  const PROJ = "uniform vec2 res;const float D=1700.;vec4 see(vec3 p){float w=1.-p.z/D;return vec4((p.x-res.x*.5)/(res.x*.5),-(p.y-res.y*.5)/(res.y*.5),0.,w);}mat3 turn(vec3 r){float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y),e=cos(r.z),f=sin(r.z);return mat3(e,f,0.,-f,e,0.,0.,0.,1.)*mat3(c,0.,-d,0.,1.,0.,d,0.,c)*mat3(1.,0.,0.,0.,a,b,0.,-b,a);}\n";
  let ready = false; const kit = (G) => { if (ready) return; ready = true;
    /* any flat thing in space: pos = where its pivot stands on the screen (pixels) and how near it is */
    G.program("bc_quad", PROJ + "in vec2 a;uniform vec3 pos,rot;uniform vec2 size,piv;out vec2 uv;void main(){uv=a*.5+.5;vec3 q=turn(rot)*vec3((uv-piv)*size,0.);gl_Position=see(pos+q);}", "in vec2 uv;uniform sampler2D tx;uniform vec3 col;uniform float al,solid;out vec4 o;void main(){vec4 c=texture(tx,uv);float a=c.a*al;vec3 k=solid>.5?col:pow(c.rgb,vec3(2.2))*col;o=vec4(k*a,a);}");
    /* words that rise from behind an invisible line */
    G.program("bc_rise", PROJ + "in vec2 a;uniform vec3 pos;uniform vec2 size;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=see(pos+vec3((uv-.5)*size,0.));}", "in vec2 uv;uniform sampler2D tx;uniform float rise;uniform vec3 col;out vec4 o;void main(){float r=clamp(rise*1.35-uv.x*.35,0.,1.);r=1.-pow(1.-r,4.);vec2 u=vec2(uv.x,uv.y-(1.-r));float a=u.y<0.?0.:texture(tx,u).a;o=vec4(col*a,a);}");
    /* a blade: a bright wedge along the line through at with angle ang, p = how far it has run, k = how bright */
    G.program("bc_blade", G.FULL, "in vec2 uv;uniform vec2 res,at;uniform float ang,p,k,dir;out vec4 o;void main(){vec2 q=vec2(uv.x,1.-uv.y)*res-at;float c=cos(ang),s=sin(ang);vec2 l=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);l.x*=dir;float tip=mix(-1500.,1600.,p),b=tip-l.x;float w=mix(1.2,11.,smoothstep(1500.,60.,b))*smoothstep(0.,110.,b);float a=step(0.,b)*smoothstep(w,w*.35,abs(l.y))*smoothstep(2300.,100.,b);float g=step(0.,b)*exp(-abs(l.y)/34.)*smoothstep(1300.,0.,b)*.30;a=clamp(a+g,0.,1.)*k;o=vec4(vec3(1.,.96,.88)*a*1.25,a);}"); };
  const quad = (G, tx, pos, size, o = {}) => { G.use("bc_quad", { res: [W, H], tx, pos, size, rot: o.rot || [0, 0, 0], piv: o.piv || [0.5, 0.5], col: o.col || [1, 1, 1], al: o.a ?? 1, solid: o.solid ? 1 : 0 }); G.full(); };
  const blade = (G, at, ang, p, k, dir = 1) => { if (p <= 0 || k <= 0) return; G.use("bc_blade", { res: [W, H], at, ang, p, k, dir }); G.full(); };
  const face = (g, z, st = "condensed") => { g.font = `900 ${z}px ArchivoVar`; g.fontStretch = st; g.letterSpacing = `${-0.012 * z}px`; g.wordSpacing = `${0.03 * z}px`; };
  /** words cut exactly to their own capitals: as wide as o.w or as high as o.h */
  function label(G, s, o) { const c = document.createElement("canvas"), g = c.getContext("2d"); face(g, 100, o.st); const w0 = g.measureText(s).width, z = Math.min((o.w / w0) * 100, (o.h || 9e9) / 0.7), p = Math.ceil(z * 0.05); c.width = Math.ceil((w0 * z) / 100) + p * 2; c.height = Math.ceil(z * 0.7) + p * 2; face(g, z, o.st); g.fillStyle = "#fff"; g.fillText(s, p, p + z * 0.693); return { tx: G.texture(c), w: c.width, h: c.height, cv: c }; }
  const rise = (G, q, x, y, r, col, z = 0) => { if (r <= 0) return; G.use("bc_rise", { res: [W, H], tx: q.tx, pos: [x, y, z], size: [q.w, q.h], rise: r, col }); G.full(); };
  async function image(a) { const m = /^pic\s*(\d+)$/i.exec(a || ""), I = m && K.IMG[m[1]]; if (!I) throw new Error(`"${a}": write "pic 101", and list it under IMAGES`); const im = new Image(); im.src = I.src; await im.decode(); return im; }
  const cv = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; f(g, c); return c; };
  const heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s * 0.5); g.bezierCurveTo(x - s * 0.95, y - s * 0.12, x - s * 0.42, y - s * 0.72, x, y - s * 0.22); g.bezierCurveTo(x + s * 0.42, y - s * 0.72, x + s * 0.95, y - s * 0.12, x, y + s * 0.5); g.fill(); };
  /** the front of a playing card: a real photograph inside a cream border, with the letter in two corners */
  const front = (im, w, h, sx, sy, sw, sh, L) => cv(w, h, (g) => { const b = Math.round(w * 0.035), r = w * 0.055; g.fillStyle = "#f8ecd4"; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill(); g.save(); g.beginPath(); g.roundRect(b, b, w - 2 * b, h - 2 * b, r * 0.6); g.clip(); g.drawImage(im, sx, sy, sw, sh, b, b, w - 2 * b, h - 2 * b); g.restore(); if (L) for (const k of [0, 1]) { g.save(); if (k) { g.translate(w, h); g.rotate(Math.PI); } const z = w * 0.13; g.fillStyle = "#f8ecd4"; g.beginPath(); g.roundRect(b - 1, b - 1, z * 1.12, z * 1.85, [r * 0.6, 0, r * 0.6, 0]); g.fill(); g.fillStyle = "#c8102e"; face(g, z); g.textAlign = "center"; g.fillText(L, b + z * 0.5, b + z * 0.86); heart(g, b + z * 0.5, b + z * 1.36, z * 0.62); g.restore(); } });
  const back = (w, h) => cv(w, h, (g) => { const b = Math.round(w * 0.035), r = w * 0.055; g.fillStyle = "#f8ecd4"; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill(); g.beginPath(); g.roundRect(b, b, w - 2 * b, h - 2 * b, r * 0.6); g.clip(); g.fillStyle = "#2a070e"; g.fillRect(0, 0, w, h); g.strokeStyle = "#f8ecd4"; g.lineWidth = w * 0.006; const s = w / 9; for (let i = -20; i < 40; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s + h, h); g.moveTo(i * s, h); g.lineTo(i * s + h, 0); g.stroke(); } g.fillStyle = "#c8102e"; heart(g, w / 2, h / 2, w * 0.36); g.lineWidth = w * 0.016; g.beginPath(); g.roundRect(b * 2, b * 2, w - 4 * b, h - 4 * b, r * 0.4); g.stroke(); });
  const shade = (w, h, f) => cv(w + 160, h + 160, (g) => { g.filter = "blur(34px)"; f(g); });
  const blank = (G) => (G._bc1 ||= G.texture(cv(8, 8, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 8, 8); }))), ground = (G, col) => quad(G, blank(G), [W / 2, H / 2, 0], [W * 1.1, H * 1.1], { col, solid: true });

  /* ================= eightcut ================= */
  const CUTS = [0, 178, 352, 590, 800, 1005, 1215, 1430, 1670, 1920], EYES = 2, ORDER = [5, 2, 7, 4, 1, 8, 3, 6], SL = -0.075;
  const strike = (w, i) => w.from + 0.45 + (w.hush - 0.12 - w.from - 0.45) * (i / 7) ** 0.86;
  WOW.add("eightcut", { build: 3, ring: false, shake: 1.2, flash: 0, camera: still, energy: quiet, caption: false,
    sound(w, S) { for (let i = 0; i < 8; i++) S(strike(w, i) - 0.05, "slice", 0.42, 0.55 + 0.055 * i); S(w.from + 0.3, "riser", w.hush - w.from - 0.3, 0.35); S(w.hit, "slice", 0.9, 1.1); S(w.hit, "impact", 1.6, 1); S(w.hit, "whoosh", 0.9, 0.8); S(w.hit, "drop", 2, 0.7); S(w.hit + 0.42, "thud", 0.7, 0.6); },
    async make(w, G) {
      kit(G); const im = await image(w.args[0]), tx = G.texture(im), s = H / im.naturalHeight, A = label(G, w.args[1] || "8 SCENES", { w: 960 }), B = label(G, w.args[2] || "GONE", { w: 960, h: 380 }), { pr, sm, out5 } = G;
      G.program("bc_strip", PROJ + "in vec2 a;uniform vec2 yy;uniform float sl,ih;uniform vec3 off,rot;out vec2 uv;out float ed;void main(){float x=a.x*.5*1420.,v=a.y*.5+.5,cy=(yy.x+yy.y)*.5;vec2 p=vec2(x,mix(yy.x,yy.y,v)+sl*x);uv=vec2(x/ih+.5,p.y/res.y);ed=v;vec3 q=turn(rot)*vec3(x,p.y-cy,0.);gl_Position=see(vec3(res.x*.5,cy,0.)+off+q);}",
        "in vec2 uv;in float ed;uniform sampler2D tx;uniform float open,lit;uniform vec2 yy;out vec4 o;void main(){vec3 c=pow(texture(tx,uv).rgb,vec3(2.2))*lit;float d=min(ed,1.-ed)*(yy.y-yy.x);c=mix(c,vec3(1.,.90,.74),open*(1.-smoothstep(1.5,3.5,d)));o=vec4(c,1.);}");
      return { blur: (t) => (t > w.hit - 0.05 && t < w.hit + 0.8 ? 20 : 8), draw(t, x) {
        ground(G, RED); const hold = sm(pr(t, w.hush, w.hit)), done = (j) => G.out5(pr(t, strike(w, j), strike(w, j) + 0.16)), E8 = ORDER.map((b, j) => [b, done(j), j]);
        const one = (k) => { let ox = 0, oy = 0, open = 0; for (const [b, e, j] of E8) { const d = k < b ? -1 : 1; ox += d * e * (j % 2 ? -23 : 31); oy += d * e * 2.6; if (b === k || b === k + 1) open = Math.max(open, e); } ox -= 14; ox *= 1 - 0.15 * hold; let off = [ox, oy, 0], rot = [0, 0, 0], lit = 1;
          if (x > 0) { if (k === EYES) { const e = out5(x / 0.7); off = [ox * (1 - e), lerp(oy, 868 - (CUTS[k] + CUTS[k + 1]) / 2, e), 40 * e + 22 * x]; lit = 1 + 0.25 * e; } else { const d = k % 2 ? 1 : -1, y = Math.max(0, x - 0.02 * Math.abs(k - EYES)), p = y * y * 3.6 + y * 0.9; off = [ox + d * p * 1500, oy + (k - EYES) * p * 150, p * 900]; rot = [p * 0.9 * (k % 3 - 1), -d * p * 1.3, d * p * 0.5]; if (y > 0.95 || off[2] > 1500) return; } }
          G.use("bc_strip", { res: [W, H], tx, yy: [CUTS[k] - (k ? 0 : 90), CUTS[k + 1] + (k === 8 ? 90 : 0)], sl: SL, ih: im.naturalWidth * s, off, rot, open, lit }); G.full(); };
        if (x > 0.12) { rise(G, A, W / 2, 868 - 200 - A.h / 2, pr(x, 0.22, 0.75), CREAM); rise(G, B, W / 2, 868 + 200 + B.h / 2, pr(x, 0.4, 0.95), BLACK); }
        one(EYES); for (let k = 0; k < 9; k++) if (k !== EYES) one(k);
        for (let j = 0; j < 8; j++) { const y = t - strike(w, j) + 0.06; if (y > 0 && y < 0.32) blade(G, [W / 2, CUTS[ORDER[j]]], Math.atan(SL), y / 0.11, 1 - sm(pr(y, 0.1, 0.32)), j % 2 ? -1 : 1); }
      } };
    } });

  /* ================= stepout ================= */
  WOW.add("stepout", { build: 3.4, ring: false, shake: 0.8, flash: 0, camera: still, energy: quiet, caption: false,
    sound(w, S) { const n = land(w) - w.from; S(w.from + 0.1, "flutter", n - 0.1, 0.8); S(land(w), "thud", 0.6, 0.6); S(land(w), "click", 0.09, 0.6); S(land(w) + 0.1, "void", Math.max(0.5, w.hush - land(w) - 0.1), 0.6); S(w.hit - 0.08, "whoosh", 0.7, 0.9); S(w.hit, "impact", 1.4, 0.95); S(w.hit, "drop", 1.8, 0.6); S(w.hit + 0.3, "thud", 0.6, 0.45); },
    async make(w, G) {
      kit(G); const { pr, sm, out5, spring } = G, im = await image(w.args[0]), cut = await image(w.args[1]), iw = im.naturalWidth, ih = im.naturalHeight, cw = 712, k = cw / (iw - 330), chh = Math.round(ih * k), R = 1048, BOT = 1590, res = 1.24, F = G.texture(front(im, Math.round(cw * res), Math.round(chh * res), 330, 0, iw - 330, ih)), Bk = G.texture(back(Math.round(cw * res), Math.round(chh * res))), Cx = G.texture(cut), Sh = G.texture(shade(cw, chh, (g) => { g.fillRect(80, 80, cw, chh); })), sw = Math.round(iw * k), Cs = G.texture(shade(sw, chh, (g) => { g.filter = "blur(26px) brightness(0)"; g.drawImage(cut, 80, 80, sw, chh); })), Q = label(G, w.args[2] || "1:27", { w: 1000, h: 420 }), Dk = G.texture(cv(cw, chh, (g) => { const b = Math.round(cw * 0.035); g.fillStyle = "#14060a"; g.beginPath(); g.roundRect(b, b, cw - 2 * b, chh - 2 * b, cw * 0.033); g.fill(); }));
      const b = cw * 0.035;
      return { blur: (t) => (t < land(w) + 0.1 || (t > w.hit - 0.05 && t < w.hit + 0.5) ? 18 : 5), draw(t, x) {
        ground(G, RED); const p = pr(t, w.from + 0.05, land(w)), e = 1 - (1 - p) ** 2.6, after = Math.max(0, t - land(w)), sq = -0.05 * Math.exp(-7 * after) * Math.sin(after * 22) * (p >= 1 ? 1 : 0), hush = sm(pr(t, w.hush, w.hit)), ry = (1 - e) * Math.PI * 5 + 0.05 * Math.sin(t * 1.3) * sm(after) * (1 - hush), rz = (1 - e) * -1.6 + sq - 0.012 * (1 - hush), cx = lerp(1500, R - cw / 2, e), low = -270 * (1 - spring(x, 7, 11)) * (x > 0 ? 1 : 1), cy = lerp(2300, BOT - chh / 2 + low, e), z = lerp(500, 0, e) - 120 * Math.sin(Math.PI * p) , shown = Math.cos(ry) >= 0;
        if (x > 0) { const u = spring(x - 0.08, 6, 10); quad(G, Q.tx, [W / 2, lerp(BOT - chh / 2 - 200, 452, u), -30], [Q.w, Q.h], { col: CREAM, solid: true, a: x > 0.08 ? 1 : 0 }); }
        quad(G, Sh, [cx + 24, cy + 40, z - 5], [cw + 160, chh + 160], { rot: [0, ry, rz], a: 0.55, col: [0.02, 0, 0], solid: true });
        quad(G, shown ? F : Bk, [cx, cy, z], [shown ? cw : -cw, chh], { rot: [0, ry, rz] }); if (x > 0) quad(G, Dk, [cx, cy, z], [cw, chh], { a: 0.42 * out5(x / 0.4) });
        if (x > 0) { /* the person grows out of the lower right corner of the card, so that no cut edge of the picture ever shows */
          const u = spring(x, 7, 11), s = (1 - (2 * b) / cw) * (1 + 0.14 * u + 0.01 * x), px = R - b, py = BOT - b + low, sz = [sw * s, chh * s]; quad(G, Cs, [px + 80 * s - 30 * u, py + 80 * s + 34 * u, 0], [(sw + 160) * s, (chh + 160) * s], { piv: [1, 1], a: 0.5 * u, col: [0.02, 0, 0], solid: true }); quad(G, Cx, [px, py, 0], sz, { piv: [1, 1], a: sm(x / 0.05), col: Array(3).fill(1.06) });
          /* the frame's own lower and right border stay in front */ const c = CREAM; quad(G, blank(G), [R - b / 2, BOT - chh / 2 + low, 0], [b, chh - 40], { col: c, solid: true }); quad(G, blank(G), [R - cw / 2, BOT - b / 2 + low, 0], [cw - 60, b], { col: c, solid: true }); }
      } };
    } });
  const land = (w) => lerp(w.from, w.hush, 0.34);

  /* ================= divein ================= */
  const deal = (w, i, n) => w.from + 0.12 + (w.hush - 0.55 - w.from - 0.12) * (i / Math.max(1, n - 1));
  WOW.add("divein", { build: 2.6, ring: false, shake: 0.5, flash: 0, camera: still, energy: quiet, caption: false,
    sound(w, S) { const n = (w.args[1] || "").split(/\s+/).length - 1; for (let i = 0; i < n; i++) { S(deal(w, i, n), "flutter", 0.24, 0.45); S(deal(w, i, n) + 0.24, "click", 0.09, 0.4); } S(w.hush - 0.5, "void", 0.5, 0.7); S(w.hit - 0.02, "whoosh", 1.0, 1.15); S(w.hit + 0.1, "zip", 0.45, 0.6); S(w.hit + 0.56, "impact", 1.5, 0.9); S(w.hit + 0.56, "drop", 1.8, 0.7); },
    async make(w, G) {
      kit(G); const { pr, sm, out5, hash } = G, im = await image(w.args[0]), ids = (w.args[1] || "").split(/\s+/).slice(1), n = ids.length, LET = ["K", "Q", "J", "A", "10", "9", "8"], C = []; for (let i = 0; i < n; i++) { const p = await image("pic " + ids[i]); C.push(G.texture(front(p, 560, 784, 0, 0, p.naturalWidth, p.naturalHeight, LET[i % 7]))); }
      const tw = 1080, th = Math.round((tw * im.naturalHeight) / im.naturalWidth), TG = G.texture(front(im, 1160, Math.round((1160 * th) / tw), 0, 0, im.naturalWidth, im.naturalHeight)), Sh = G.texture(shade(500, 700, (g) => g.fillRect(80, 80, 500, 700))), Q = w.args[2] ? label(G, w.args[2], { w: 560, h: 260 }) : null, FAR = 3000;
      /* where each card hangs: a loose spiral round the way in; the last one waits at its end */
      const AT = [[-330, -430, -520], [350, -270, -900], [-350, 220, -1150], [340, 215, -760], [-60, -640, -1500], [250, -560, -1750], [-430, -90, -1950]].slice(0, n);
      return { blur: (t) => (t > w.hit - 0.05 && t < w.hit + 0.75 ? 26 : 7), draw(t, x) {
        ground(G, BLACK); const drift = 160 * sm(pr(t, w.from, w.hush)) - 50 * sm(pr(t, w.hush, w.hit)), dive = io5(clamp(x / 0.74, 0, 1)), cam = drift + (FAR - 110) * dive + 34 * Math.max(0, x - 0.74), roll = 0.05 * Math.sin((t - w.from) * 0.7) * (1 - dive), cx = W / 2, cy = lerp(760, 790, dive);
        const L = AT.map((p, i) => { const a = deal(w, i, n), e = 1 - (1 - pr(t, a, a + 0.42)) ** 3; return { i, e, z: p[2] + cam + (1 - e) * 1500, x: cx + p[0] * 1.5 + (1 - e) * (hash(i, 2) - 0.5) * 900 - roll * p[1], y: cy + p[1] * 1.35 + (1 - e) * 1500 + roll * p[0], r: [0.12 * Math.sin(t + i * 2), 0.35 * Math.sin(t * 0.8 + i * 1.7) + (1 - e) * 5, 0.16 * (hash(i, 5) - 0.5) + (1 - e) * 1.5] }; }).sort((a, b) => a.z - b.z);
        quad(G, TG, [cx, cy, -FAR + cam], [tw, th], { a: sm(pr(t, w.from + 0.1, w.from + 0.7)), col: Array(3).fill(lerp(0.75, 1, dive)), rot: [0, 0.10 * Math.sin(t * 0.9) * (1 - dive), 0] });
        for (const c of L) if (c.e > 0 && c.z < 1450) { const a = 1 - sm(pr(c.z, 900, 1430)), lit = lerp(0.35, 1, sm(pr(c.z, -2100, -300))); quad(G, Sh, [c.x + 14, c.y + 26, c.z - 3], [660, 860], { rot: c.r, a: 0.6 * a, col: [0, 0, 0], solid: true }); quad(G, C[c.i], [c.x, c.y, c.z], [500, 700], { rot: c.r, a, col: Array(3).fill(lit) }); }
        if (Q && x > 0.55) rise(G, Q, W / 2, 1625, pr(x, 0.6, 1.05), HOT);
      } };
    } });

  /* ================= cleave ================= */
  WOW.add("cleave", { build: 3, ring: false, shake: 0.9, flash: 0, camera: still, energy: quiet, caption: false,
    sound(w, S) { S(w.from + 0.4, "thud", 0.6, 0.5); S(w.from + 0.8, "void", Math.max(0.6, w.hush - w.from - 0.8), 0.5); S(w.hit - 0.1, "slice", 1.1, 1.3); S(w.hit, "impact", 1.4, 0.9); S(w.hit + 0.18, "whoosh", 1.0, 0.8); S(w.hit + 0.62, "thud", 0.8, 0.8); S(w.hit + 0.62, "drop", 1.6, 0.6); },
    async make(w, G) {
      kit(G); const { pr, sm, out5, spring } = G, im = await image(w.args[2]), Px = G.texture(im), A = label(G, w.args[0] || "3:17", { w: 960 }), B = label(G, w.args[1] || "3:08", { w: 960 }), a1 = label(G, w.args[3] || "FIRST VERSION", { w: 620 }), b1 = label(G, w.args[4] || "NEW VERSION", { w: 560 });
      const YN = 800, ANG = -0.46, C0 = [W / 2, YN], put = (g, q, y, col) => { const c = cv(q.w, q.h, (k) => { k.drawImage(q.cv, 0, 0); k.globalCompositeOperation = "source-in"; k.fillStyle = col; k.fillRect(0, 0, q.w, q.h); }); g.drawImage(c, (W - q.w) / 2, y - q.h / 2); };
      const sheet = (full) => cv(W, H, (g) => { g.fillStyle = "#f8ecd4"; g.fillRect(0, 0, W, H); if (full) { put(g, a1, YN - A.h / 2 - 90, "#c8102e"); put(g, A, YN, "#14060a"); } }), S0 = G.texture(sheet(false)), S1 = G.texture(sheet(true)), s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
      G.program("bc_half", PROJ + "in vec2 a;uniform vec3 off,rot;uniform vec2 at;out vec2 q;void main(){q=(a*1.1+.5)*res;vec3 p=turn(rot)*vec3(q-at,0.);gl_Position=see(vec3(at,0.)+off+p);}",
        "in vec2 q;uniform sampler2D tx;uniform vec2 res,at;uniform float ang,side,open;out vec4 o;void main(){vec2 d=q-at;float v=(-sin(ang)*d.x+cos(ang)*d.y)*side;if(v<0.)discard;vec3 c=pow(texture(tx,clamp(q/res,.002,.998)).rgb,vec3(2.2));c=mix(c,vec3(.578,.005,.027),open*(1.-smoothstep(9.,11.,v)));c=mix(c,vec3(1.,.95,.85),open*(1.-smoothstep(2.,3.5,v)));o=vec4(c,1.);}".replace("uniform vec2 res,at;", "uniform vec2 res,at;"));
      return { blur: (t) => (t > w.hit - 0.12 && t < w.hit + 1 ? 18 : 5), draw(t, x) {
        if (x > -0.02) { const z = 1.09 - 0.06 * out5(x / 1.4) + 0.008 * Math.max(0, x), iw = im.naturalWidth * s * z, ih = im.naturalHeight * s * z; quad(G, Px, [W / 2, H / 2 - 40, 0], [iw, ih], { piv: [clamp(PX(im), 0.3, 0.7), 0.5], col: Array(3).fill(lerp(0.3, 1, sm((x - 0.1) / 0.7))) }); quad(G, (G._bc2 ||= G.texture(cv(4, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, "rgba(0,0,0,0)"); q.addColorStop(0.55, "rgba(0,0,0,.8)"); q.addColorStop(1, "rgba(0,0,0,.96)"); g.fillStyle = q; g.fillRect(0, 0, 4, 256); }))), [W / 2, 1390, 0], [W * 1.1, 1140], { col: BLACK, solid: true }); rise(G, b1, W / 2, 1150, pr(x, 0.75, 1.2), HOT); rise(G, B, W / 2, 1150 + 80 + B.h / 2, pr(x, 0.6, 1.15), CREAM); }
        const slip = 26 * out5(x / 0.12), e = io3(pr(x, 0.1, 0.98)), n = [-Math.sin(ANG), Math.cos(ANG)], l = [Math.cos(ANG), Math.sin(ANG)];
        if (e < 1) for (const d of [-1, 1]) { const push = d * (e * 1750 + (x > 0 ? 5 : 0)), sl = x > 0 ? d * (slip + e * 260) : 0; G.use("bc_half", { res: [W, H], tx: x > -0.02 || t > w.from + 1.1 ? S1 : S0, at: C0, ang: ANG, side: d, open: x > 0 ? 1 : 0, off: [n[0] * push + l[0] * sl, n[1] * push + l[1] * sl, e * 520], rot: [d * e * 0.5, -d * e * 0.35, d * e * 0.3] }); G.full(); }
        if (t < w.from + 1.1 + 0.05 && x < -0.02) { rise(G, A, W / 2, YN, pr(t, w.from + 0.35, w.from + 0.95), BLACK); rise(G, a1, W / 2, YN - A.h / 2 - 90, pr(t, w.from + 0.5, w.from + 1.05), RED); }
        const y = t - w.hit + 0.1; if (y > 0 && y < 0.42) blade(G, C0, ANG, y / 0.13, 1 - sm(pr(y, 0.13, 0.42)), -1);
      } };
    } });
  const PX = () => 0.5;
})();
