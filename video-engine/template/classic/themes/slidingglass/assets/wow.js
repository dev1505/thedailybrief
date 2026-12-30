/* Sliding glass: this film's own five moments, each made of the film's real footage and photographs. No pieces, no dots, no sparks, no light bursts.
     [wow glassdoor ~3 hold=2.2 | clip 30 | pic 31 | BULLETPROOF]   a heavy glass door slides across the open balcony; through it stands today, in the same pose.
                                                                   It stops in front of the hand, silence, it slams shut; the word rises
     [wow asleep ~5 hold=2.4 | FANS | FAST ASLEEP | pic 35 | pic 12]  letters climb the real railing (pic 35, cut out), stand on it, silence, drop asleep one after another
     [wow switchon ~3 hold=2.6 | pic 32 | lamps 0.31 0.07, 0.56 0.11 | THERE HE WAS]   a night photograph: its own ceiling lamps (place of each: 0..1 from the left and top) click on one by one, all go out, silence, the whole room lights up
     [wow inside ~3 hold=2.4 | clip 13 | THANK YOU / FOR ALL / THE LOVE]  the crowd fills the screen; the walls close in, and the crowd lives on inside the letters
     [wow upstairs ~3 hold=2.6 | clip 66 | pic 34 | HIS PARENTS]   the camera pushes at the ceiling, silence, goes up through the floor and arrives one storey higher
   "clip N" = the moving footage of slot N, exactly as the page shows it. 9:16: the picture has the top 1240 pixels, words stand under it. */
WOW.look({ bg: "#1a0c2a", lo: "#3b1c52", mid: "#ffb03b", hi: "#fff1d6", ink: "#fff8ee", accent: "#ffb03b", font: "ArchivoVar", weight: 850, light: "pool", flash: 0 });
(() => {
  const { lerp, clamp } = E, hash = (i, k = 1) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const LIB = `uniform vec2 res,area;uniform float T,x;uniform vec3 cMid,cHi,cInk;const vec3 PLUM=vec3(.0105,.0038,.0235);
    float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
    vec3 lin(vec3 c){return pow(c,vec3(2.2));}
    /* a picture that fills the area; f = the point of it that stays in view, z = zoom */
    vec2 cov(vec2 p,vec2 im,vec2 f,float z){float s=max(area.x/im.x,area.y/im.y)*z;vec2 w=im*s,o=clamp(area*.5-f*w,area-w,vec2(0.));return (p-o)/w;}
    /* under words: the picture sinks into the film's plum */
    vec3 foot(vec3 c,vec2 p,float a){float h=area.y;return res.y>res.x?c:mix(c,PLUM*.8,a*smoothstep(h*.66,h*.97,p.y));}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
    vec3 under(vec2 p){return PLUM*(1.15-.35*clamp((p.y-area.y)/max(1.,res.y-area.y),0.,1.));}\n`;
  const QUAD = "in vec2 a;uniform vec2 res;uniform vec4 box;uniform float rot;uniform vec2 piv;out vec2 uv;void main(){uv=a*.5+.5;vec2 p=(uv-piv)*box.zw;float c=cos(rot),s=sin(rot);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+box.xy;gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.);}";
  let ready = false;
  const kit = (G) => { if (ready) return; ready = true;
    /* words that rise from behind an invisible line, a little later from left to right */
    G.program("sg_word", QUAD, "in vec2 uv;uniform sampler2D tx;uniform float rise,al;uniform vec3 col;out vec4 o;void main(){float r=clamp(rise*1.45-uv.x*.45,0.,1.);r=1.-pow(1.-r,4.);vec2 u=vec2(uv.x,uv.y-(1.-r));float a=u.y<0.?0.:texture(tx,u).a;a*=al;o=vec4(col*a,a);}");
    G.program("sg_pic", QUAD, "in vec2 uv;uniform sampler2D tx;uniform vec3 col;uniform float al;out vec4 o;void main(){vec4 c=texture(tx,uv);float a=c.a*al;o=vec4(pow(c.rgb,vec3(2.2))*col*a,a);}"); };
  const area = (G) => (G.V ? [1080, 1240] : [1920, 1080]), base = (G, x) => ({ res: [G.W, G.H], area: area(G), T: G.lightU().T, x, cMid: G.C.mid, cHi: G.C.hi, cInk: G.C.ink });
  /** the footage or photograph of a slot as a texture; footage follows the page's own clip, frame for frame */
  async function source(G, a) {
    const m = /^(clip|pic)\s*(\d+)$/i.exec(a || ""); if (!m) throw new Error(`"${a}": write "clip 30" or "pic 31"`); const I = K.IMG[m[2]]; if (!I) throw new Error(`picture ${m[2]} is not in the script`); const im = new Image(); im.src = I.src; await im.decode(); const gl = G.gl, tx = G.texture(im); let last = im;
    return { im, w: im.naturalWidth, h: im.naturalHeight, get tx() { const f = m[1].toLowerCase() === "clip" && K.clipFrame ? K.clipFrame(m[2], G.lightU().T) : null; if (f && f !== last) { last = f; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f); gl.generateMipmap(gl.TEXTURE_2D); } return tx; } };
  }
  const word = (G, q, cx, cy, rise, col, al = 1) => { G.use("sg_word", { res: [G.W, G.H], box: [cx, cy, q.w, q.h], rot: 0, piv: [0.5, 0.5], tx: q.tx, rise, al, col }); G.full(); };
  /** words on one or more lines ("/"), tightly set, with a clear gap between words */
  function label(G, s, o) { const L = s.split("/").map((q) => q.trim()), c = document.createElement("canvas"), g = c.getContext("2d"), set = (z) => { g.font = `900 ${z}px ArchivoVar`; g.wordSpacing = `${z * 0.16}px`; g.letterSpacing = `${-z * 0.012}px`; }; set(100); const z = Math.floor(Math.min((o.w / Math.max(...L.map((q) => g.measureText(q).width))) * 100, o.h / L.length / 0.98, o.max || 420)), pad = Math.ceil(z * 0.12); set(z); c.width = Math.ceil(Math.max(...L.map((q) => g.measureText(q).width))) + pad * 2; c.height = Math.ceil(z * 0.96 * L.length) + pad * 2; set(z); g.fillStyle = "#fff"; g.textAlign = "center"; L.forEach((q, i) => g.fillText(q, c.width / 2, pad + z * 0.96 * i + z * 0.82)); return { tx: G.texture(c), w: c.width, h: c.height, cv: c, size: z }; }
  const still = () => [0, 0, 0, 0], opaque = (G, f) => { G.gl.disable(G.gl.BLEND); f(); G.gl.enable(G.gl.BLEND); };

  /* ================= glassdoor ================= */
  WOW.add("glassdoor", { build: 3, ring: false, shake: 1.1, flash: 0, camera: still, energy: () => 0.1,
    sound(w, S) { const n = w.hush - w.from; S(w.from + 0.25, "sheet", n - 0.25, 1); S(w.hit - 0.12, "zip", 0.14, 0.4); S(w.hit, "lock", 1.9, 1.15); S(w.hit, "impact", 1.3, 0.7); S(w.hit + 0.1, "muffled", Math.max(1.4, w.to - w.hit + 0.2), 1); },
    async make(w, G) {
      kit(G); const { V, W, H, pr, sm, out5, C } = G, A = await source(G, w.args[0]), B = await source(G, w.args[1]), q = w.args[2] ? label(G, w.args[2], { w: V ? 960 : 1560, h: V ? 400 : 230, max: V ? 250 : 230, weight: 900 }) : null;
      G.program("sg_door", G.FULL, LIB + `in vec2 uv;uniform sampler2D A,B;uniform vec2 iA,iB;uniform float d,sweep,ft;out vec4 o;
        void main(){vec2 p=vec2(uv.x,1.-uv.y)*res;if(p.y>area.y){o=vec4(under(p),1.);return;}float e=p.x-d;
          vec3 a=lin(texture(A,cov(p,iA,vec2(.5),1.)).rgb);a*=1.-.55*exp(min(e,0.)/95.)*step(e,0.);
          float z=1.+.03*(1.-exp(-1.1*max(x,0.)));float r=e-74.;vec2 q=p;q.x-=34.*exp(-max(r,0.)/70.);
          vec3 b=lin(texture(B,cov(q,iB,vec2(.5,.42),z)).rgb)+.09*lin(texture(B,cov(q+vec2(13.,-5.),iB,vec2(.5,.42),z)).rgb);b*=vec3(.90,1.0,.955);
          /* daylight on the pane: two soft slanted bands that slide with the door, and one that runs over it when it has shut */
          float u=(e+p.y*.42);float band=exp(-pow((u-430.)/90.,2.))*.6+exp(-pow((u-610.)/34.,2.))*.45+exp(-pow((u-1420.)/150.,2.))*.4;float sw=exp(-pow((p.x+p.y*.42-sweep)/120.,2.))+.5*exp(-pow((p.x+p.y*.42-sweep+230.)/36.,2.));b+=vec3(.80,1.,.96)*(.10*band+.17*sw);
          /* the front edge: thick laminated glass, green in its depth, held in a dark rail */
          float k=clamp(e/58.,0.,1.);vec3 g=mix(vec3(.030,.135,.105),vec3(.30,.72,.60),pow(.5+.5*sin(k*18.8+.8),2.));g=mix(g,vec3(.75,1.,.93),exp(-pow((e-3.)/3.,2.))+.55*exp(-pow((e-56.)/2.5,2.)));g*=.62+.38*lum(lin(textureLod(A,cov(vec2(d-120.+k*90.,p.y),iA,vec2(.5),1.),4.).rgb))*2.;
          vec3 rail=vec3(.012,.010,.016)+vec3(.16,.15,.18)*exp(-pow((e-61.)/2.,2.));vec3 c=a;c=mix(c,g,step(0.,e));c=mix(c,rail,step(58.,e));c=mix(c,b*(1.-.35*exp(-max(r,0.)/26.)),step(74.,e));o=vec4(foot(c,p,ft),1.);}`);
      const stop = V ? 860 : 1500, X = (t) => (t < w.hush ? lerp(W + 90, stop, 0.5 - 0.5 * Math.cos(Math.PI * pr(t, w.from + 0.35, w.hush - 0.05))) : t < w.hit ? lerp(stop - 1.5 * Math.sin((t - w.hush) * 40) * Math.exp(-14 * (t - w.hush)), -96, pr(t, w.hit - 0.13, w.hit) ** 2.1) : -96);
      return { blur: (t) => (Math.abs(t - w.hit) < 0.18 ? 22 : 6), draw(t, x) { opaque(G, () => { G.use("sg_door", { ...base(G, x), A: A.tx, B: B.tx, iA: [A.w, A.h], iB: [B.w, B.h], d: X(t), sweep: lerp(-500, W + 1100, sm((x - 0.15) / 1.5)), ft: 1 }); G.full(); }); if (q && x > 0) word(G, q, W / 2, V ? 1262 + q.h / 2 : 905, pr(x, 0.12, 0.95), C.mid); } };
    } });

  /* ================= asleep ================= */
  WOW.add("asleep", { build: 5, ring: false, shake: 0.25, flash: 0, camera: still, energy: () => 0.1,
    sound(w, S) { const n = w.hush - w.from, N = (w.args[0] || "FANS").length; for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) S(climb(w, i, k), "clunk", 0.4, 0.14 + 0.05 * hash(i * 4 + k)); for (let i = 0; i < N; i++) S(w.hit + 0.16 * i, "thud", 0.7, i ? 0.62 : 0.85); S(w.hit + 0.16 * N + 0.25, "snore", Math.max(1.6, w.to - w.hit - 0.16 * N), 0.9); },
    async make(w, G) {
      kit(G); const { V, W, H, pr, sm, out5, C } = G, R = await source(G, w.args[2] || "pic 35"), N = w.args[3] ? await source(G, w.args[3]) : null, s = w.args[0] || "FANS", size = V ? 330 : 430, gl = G.gl;
      /* each letter cut exactly to its own ink, so that it can stand and lie on the rail */
      const L = [...s].map((ch) => { const f = `900 ${size}px ArchivoVar`, c = document.createElement("canvas"), g = c.getContext("2d"); g.font = f; const m = g.measureText(ch), l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent; c.width = Math.ceil(l + r) + 4; c.height = Math.ceil(a + d) + 4; g.font = f; g.fillStyle = "#fff"; g.fillText(ch, l + 2, a + 2); return { tx: G.texture(c), w: c.width, h: c.height }; }), zz = G.text("Z", { max: V ? 90 : 110, weight: 900 });
      const gap = V ? 20 : 74, cell = Math.max(...L.map((q) => q.h)) + gap, x0 = W / 2 - (cell * L.length) / 2 + gap / 2, top = V ? 1010 : 800, rw = V ? 1700 : W, rh = (rw * R.h) / R.w, q2 = w.args[1] ? label(G, w.args[1], { w: V ? 940 : 1200, h: V ? 300 : 210, max: V ? 190 : 200, lines: V ? 2 : 1, weight: 900 }) : null;
      G.program("sg_night", G.FULL, LIB + `in vec2 uv;uniform sampler2D N;uniform vec2 iN;uniform float hasN;out vec4 o;void main(){vec2 p=vec2(uv.x,1.-uv.y)*res;vec3 c=PLUM*mix(1.9,.8,uv.y);if(hasN>.5){vec2 s=p*vec2(1.,1.);vec3 n=lin(textureLod(N,vec2(s.x/res.x,s.y/res.y*1.05),2.2).rgb);c=mix(PLUM*.9,n*vec3(.42,.30,.55),.85*smoothstep(0.,.5,1.-uv.y));}o=vec4(c,1.);}`);
      const quad = (tx, box, piv, rot, col, al = 1) => { G.use("sg_pic", { res: [W, H], box, piv, rot, tx, col, al }); G.full(); };
      return { blur: (t) => (t > w.hit - 0.05 && t < w.hit + 1 ? 10 : 6), draw(t, x) {
        opaque(G, () => { G.use("sg_night", { ...base(G, x), N: N ? N.tx : R.tx, iN: N ? [N.w, N.h] : [1, 1], hasN: N ? 1 : 0 }); G.full(); });
        const rail = () => quad(R.tx, [W / 2, top - 8, rw, rh], [0.5, 0], 0, [0.15, 0.10, 0.215]);
        rail(); L.forEach((q, i) => {
          const tz = w.hit + 0.16 * i, f = clamp((t - tz) / 0.24, 0, 1), hit = t - tz - 0.24, on = pull(w, i, t), left = x0 + cell * i + (cell - gap - q.w) / 2, sway = (t < tz ? 1 : 0) * (0.045 * Math.sin(t * 2.1 + i * 1.7) * sm(pr(t, w.hush - 0.9, w.hush)) + (1 - on.p) * 0.11 * Math.sin(on.k * Math.PI + i)), breathe = hit > 0 ? 0.028 * Math.sin(hit * 2.5 + i * 0.5) * sm(hit) : 0;
          /* asleep: it falls over its right foot and lies on its side */
          const a = f ** 2.2 * (Math.PI / 2) - (hit > 0 && hit < 0.5 ? 0.09 * Math.exp(-9 * hit) * Math.abs(Math.sin(hit * 18)) : 0), y = top + (1 - on.y) * (H - top + q.h + 40), w0 = q.w * (1 + (f > 0 ? breathe : 0)), px = lerp(left + q.w, x0 + cell * i + (cell - gap) / 2 - q.h / 2, sm(f));
          const col = C.ink.map((v, k) => 0.74 * v * lerp(1, [0.62, 0.56, 0.72][k], sm(hit / 0.8)));
          G.use("sg_pic", { res: [W, H], box: [px, y, w0, q.h], piv: [1, 1], rot: 0, tx: q.tx, col, al: 1 }); if (a > 0 || sway) G.use("sg_pic", { res: [W, H], box: a > 0 ? [px, y, w0, q.h] : [left + q.w / 2, y, q.w, q.h], piv: a > 0 ? [1, 1] : [0.5, 1], rot: a > 0 ? a : sway, tx: q.tx, col, al: 1 }); else G.use("sg_pic", { res: [W, H], box: [left + q.w / 2, y, q.w, q.h], piv: [0.5, 1], rot: 0, tx: q.tx, col, al: 1 }); G.full();
          for (let k = 0; k < 3; k++) { const v = hit - 0.5 - k * 0.85 - i * 0.12, u = v / 2.6; if (v > 0 && u < 1) word(G, { tx: zz.tx, w: zz.w * (0.35 + 0.5 * u), h: zz.h * (0.35 + 0.5 * u) }, x0 + cell * (i + 0.72) + 26 * Math.sin(v * 2 + i), top - q.w - 24 - 96 * u, 1, C.mid, sm(u * 6) * (1 - sm((u - 0.55) / 0.45)) * 0.9); }
        });
        if (q2 && x > 0) word(G, q2, W / 2, V ? 420 : 205, pr(x, 0.95, 1.8), C.mid);
      } };
    } });
  const climb = (w, i, k) => { const n = w.hush - 0.75 - w.from - 0.5; return w.from + 0.5 + n * (0.09 * i + 0.73 * (k / 4) + 0.02 * hash(i * 5 + k, 3)); };
  /** how far a letter has climbed: four pulls, each slips back a little; the last one is a jump onto the rail */
  const pull = (w, i, t) => { const A = [0.18, 0.36, 0.55, 1]; let y = 0, k = 0; for (let j = 0; j < 4; j++) { const a = climb(w, i, j), e = clamp((t - a) / 0.42, 0, 1), from = j ? A[j - 1] - 0.03 : 0; if (t < a) break; k = j + 1; if (j === 3) { const s = e * e * (3 - 2 * e); y = lerp(from, 1, s) + 0.10 * Math.sin(Math.PI * s) * (1 - 0); } else { const s = 1 - (1 - e) ** 3; y = lerp(from, A[j], s) - 0.03 * clamp((t - a - 0.45) / 0.3, 0, 1); } } return { y, k, p: clamp(y, 0, 1) }; };

  /* ================= switchon ================= */
  WOW.add("switchon", { build: 3, ring: false, shake: 0.2, flash: 0, camera: still, energy: () => 0.1,
    sound(w, S) { lampTimes(w, w.args.find((a) => /^lamps/i.test(a))?.split(",").length || 3).forEach((t, k) => S(t, "lamp", 0.35, 0.5 + 0.3 * hash(k, 3))); S(w.hush - 0.02, "clunk", 0.4, 0.45); S(w.hit, "clunk", 0.8, 0.9); S(w.hit, "lamp", 0.9, 1.3); S(w.hit + 0.02, "bloom", Math.max(2, w.to - w.hit + 0.4), 1); },
    async make(w, G) {
      kit(G); const { V, W, H, pr, sm, C } = G, A = await source(G, w.args[0]), [aw, ah] = area(G);
      const P = (w.args.find((a) => /^lamps/i.test(a)) || "lamps 0.3 0.1, 0.6 0.1, 0.8 0.2").replace(/^lamps\s*/i, "").split(",").map((p) => p.trim().split(/\s+/).map(Number)).slice(0, 7), on = lampTimes(w, P.length), q = w.args[2] ? label(G, w.args[2], { w: V ? 960 : 1500, h: V ? 400 : 200, max: V ? 220 : 200 }) : null;
      const s = Math.max(aw / A.w, ah / A.h), ox = clamp(aw / 2 - 0.5 * A.w * s, aw - A.w * s, 0), oy = clamp(ah / 2 - 0.42 * A.h * s, ah - A.h * s, 0), AT = P.map(([x, y]) => [x * A.w * s + ox, y * A.h * s + oy]);
      G.program("sg_lamps", G.FULL, LIB + `in vec2 uv;uniform sampler2D A;uniform vec2 iA;uniform vec4 L[7];uniform float all,ft;out vec4 o;
        void main(){vec2 p=vec2(uv.x,1.-uv.y)*res;if(p.y>area.y){o=vec4(under(p),1.);return;}float z=1.+.035*(1.-exp(-.8*max(x,0.)));vec3 c=lin(texture(A,cov(p,iA,vec2(.5,.42),z)).rgb);float v=lum(c),hot=smoothstep(.72,.95,v);
          float li=0.,co=0.;for(int i=0;i<7;i++){float d=length((p-L[i].xy)*vec2(1.,1.35));li+=L[i].z*(.60*exp(-d*d/(2.*120.*120.))+.10*exp(-d/260.));co+=L[i].z*exp(-d*d/(2.*34.*34.));}
          vec3 night=c*vec3(.0085,.0070,.0175)*(1.-.6*hot);vec3 lit=c*(vec3(1.,.88,.70)*li*.62+co*1.6*hot);vec3 dark=night+lit;
          vec3 day=c*(1.+.75*exp(-5.5*max(x,0.)))+vec3(1.,.82,.55)*hot*.8*exp(-3.*max(x,0.));o=vec4(foot(mix(dark,day,all),p,mix(.85,ft,all)),1.);}`);
      const flick = (y) => (y < 0 ? 0 : y < 0.05 ? 0.9 : y < 0.09 ? 0.15 : 1 + 0.7 * Math.exp(-9 * (y - 0.09)));
      return { blur: 3, draw(t, x) { const off = t < w.hush ? 1 : 0, L = new Float32Array(28); for (let i = 0; i < 7; i++) { const p = AT[i] || [-9999, -9999]; L.set([p[0], p[1], i < P.length ? off * flick(t - on[i]) : 0, 0], i * 4); } opaque(G, () => { G.use("sg_lamps", { ...base(G, x), A: A.tx, iA: [A.w, A.h], "L[0]": L, ft: q ? 0.9 * sm(pr(x, 0.4, 1.1)) : 0, all: x < 0 ? 0 : 1 }); G.full(); }); if (q && x > 0) word(G, q, W / 2, V ? 1262 + q.h / 2 : 915, pr(x, 0.7, 1.5), C.mid); } };
    } });
  const lampTimes = (w, n) => Array.from({ length: n }, (_, k) => w.from + 0.85 + (w.hush - 0.25 - w.from - 0.85) * (k / (n - 1)) ** 0.85);

  /* ================= inside ================= */
  WOW.add("inside", { build: 3, ring: false, shake: 0.6, flash: 0, camera: still, energy: () => 0.1,
    sound(w, S) { const n = w.hush - w.from; S(w.from + 0.2, "murmur", n - 0.1, 1); S(w.hit - 0.34, "whoosh", 0.7, 0.7); S(w.hit, "impact", 1.6, 0.95); S(w.hit, "drop", 2.2, 0.7); S(w.hit + 0.05, "murmur", Math.max(1.6, w.to - w.hit + 0.3), 1.1); },
    async make(w, G) {
      kit(G); const { V, W, H, pr, sm } = G, A = await source(G, w.args[0]), q = label(G, w.args[1] || "THANK YOU", { w: V ? 1000 : 1740, h: V ? 1100 : 930, max: 420, weight: 900 }), cy = V ? 760 : 520;
      /* the middle of the fattest stroke near the centre: the camera begins inside it */
      const k = 6, cw = Math.floor(q.w / k), ch = Math.floor(q.h / k), c = document.createElement("canvas"); c.width = cw; c.height = ch; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(q.cv, 0, 0, cw, ch); const D = g.getImageData(0, 0, cw, ch).data, M = new Float32Array(cw * ch); for (let i = 0; i < M.length; i++) M[i] = D[i * 4 + 3] > 200 ? 1e3 : 0;
      for (let y = 1; y < ch; y++) for (let x = 1; x < cw - 1; x++) { const i = y * cw + x; if (M[i]) M[i] = Math.min(M[i], M[i - 1] + 1, M[i - cw] + 1, M[i - cw - 1] + 1.41, M[i - cw + 1] + 1.41); } for (let y = ch - 2; y >= 0; y--) for (let x = cw - 2; x > 0; x--) { const i = y * cw + x; if (M[i]) M[i] = Math.min(M[i], M[i + 1] + 1, M[i + cw] + 1, M[i + cw + 1] + 1.41, M[i + cw - 1] + 1.41); }
      let best = [-1, 0, 0]; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const v = Math.min(M[y * cw + x], 60) - 0.012 * Math.hypot(x - cw / 2, y - ch / 2); if (M[y * cw + x] > 0 && v > best[0]) best = [v, x, y]; }
      const an = [(best[1] + 0.5) * k, (best[2] + 0.5) * k], r = Math.max(8, M[best[2] * cw + best[1]] * k), S0 = (Math.hypot(W, H) / 2 / r) * 1.5, S1 = S0 * 0.5, home = [W / 2 - q.w / 2 + an[0], cy - q.h / 2 + an[1]];
      G.program("sg_inside", G.FULL, LIB + `in vec2 uv;uniform sampler2D A,W_;uniform vec2 iA,iW,an,at;uniform float s,gain;out vec4 o;
        void main(){vec2 p=vec2(uv.x,1.-uv.y)*res,q=((p-at)/s+an)/iW;float i=q.x<0.||q.y<0.||q.x>1.||q.y>1.?0.:texture(W_,q).a;i=smoothstep(.5-.5/max(s,1.)*0.-.35,.5+.35,i);
          float sc=max(res.x/iA.x,res.y/iA.y)*1.02;vec2 im=iA*sc;vec3 c=lin(texture(A,(p-(res-im)*.5)/im).rgb);vec3 wall=PLUM*(1.25-.45*p.y/res.y)+c*vec3(.022,.014,.03)*smoothstep(6.,1.,s);float ls=smoothstep(8.,1.,s);vec3 in_=mix(c,c*1.25+vec3(.125,.080,.045)*(1.-smoothstep(.0,.35,lum(c))),ls);o=vec4(mix(wall,in_,i),1.);
          if(res.x>res.y&&s>6.)o.rgb=mix(o.rgb,PLUM,.72*smoothstep(res.y*.74,res.y*.98,p.y));}`);
      const Z = (t) => { const x = t - w.hit; if (t < w.hush) return Math.exp(lerp(Math.log(S0), Math.log(S1), sm(pr(t, w.from, w.hush)))); const p = pr(t, w.hit - 0.34, w.hit); return x < 0 ? Math.exp(lerp(Math.log(S1), Math.log(0.985), p * p * (2 - p))) : 1 - 0.015 * Math.exp(-7 * x) + 0.012 * x; };
      return { blur: (t) => (t > w.hush && t < w.hit + 0.1 ? 20 : 4), draw(t, x) { const s = Z(t), p = 1 - Math.log(Math.max(1, s)) / Math.log(S0); opaque(G, () => { G.use("sg_inside", { ...base(G, x), A: A.tx, W_: q.tx, iA: [A.w, A.h], iW: [q.w, q.h], an, at: [lerp(W / 2, home[0], p), lerp(H / 2, home[1], p)], s, gain: x < 0 ? 1 : 1.12 }); G.full(); }); } };
    } });

  /* ================= upstairs ================= */
  WOW.add("upstairs", { build: 3, ring: false, shake: 0.15, flash: 0, camera: still, energy: () => 0.1,
    sound(w, S) { const n = w.hush - w.from; S(w.from + 0.1, "murmur", n * 0.8, 0.7); S(w.from + 0.3, "void", n - 0.3, 0.9); S(w.hit, "whoosh", 1.0, 1); S(w.hit + 0.02, "drop", 1.6, 0.6); S(w.hit + 0.78, "thud", 0.8, 0.8); S(w.hit + 0.82, "shimmer", 2.4, 0.45); },
    async make(w, G) {
      kit(G); const { V, W, H, pr, sm, C } = G, A = await source(G, w.args[0]), B = await source(G, w.args[1]), q = w.args[2] ? label(G, w.args[2], { w: V ? 960 : 1500, h: 220, max: 215, lines: 1, weight: 900 }) : null, SL = V ? 170 : 190, full = area(G)[1] + SL;
      G.program("sg_lift", G.FULL, LIB + `in vec2 uv;uniform sampler2D A,B;uniform vec2 iA,iB;uniform float up,sl,ft,ar;out vec4 o;
        void main(){vec2 p=vec2(uv.x,1.-uv.y)*res;if(p.y>area.y){o=vec4(under(p),1.);return;}float y=p.y-up;vec3 c;
          if(y>=0.){c=lin(texture(A,cov(vec2(p.x,y),iA,vec2(.5),1.)).rgb);c*=1.-.6*exp(-y/70.);}
          else if(y>-sl){float v=-y/sl;/* the floor between them, cut through: plaster, concrete with its stones, boards */
            vec2 g=vec2(p.x+40.,y);float n=vn(g*.009),f=.5*vn(g*.31)+.3*vn(g*.63+7.)+.2*vn(g*.95+3.),m=vn(g*.05+11.);c=vec3(.105,.090,.108)*(.55+.40*n+.22*m+.45*f);c=mix(c,vec3(.52,.47,.45)*(.85+.2*f),1.-smoothstep(.09,.10,v));float bd=smoothstep(.84,.85,v);c=mix(c,vec3(.20,.085,.040)*(.7+.5*vn(vec2(p.x*.006,y*.35)))*(1.-.7*step(.992,fract(p.x/310.))),bd);c*=1.-.5*exp(-abs(v-.10)*60.)*step(.10,v);c+=vec3(.5,.42,.35)*.35*exp(-pow((v-.985)/.012,2.));}
          else{float yy=y+sl+area.y;float z=1.+.035*(1.-exp(-.7*max(ar,0.)));c=lin(texture(B,cov(vec2(p.x,yy),iB,vec2(.5,.35),z)).rgb);c*=1.-.45*exp(-(area.y-yy)/40.)*(1.-smoothstep(.2,1.,ar));}
          o=vec4(foot(c,p,ft),1.);}`);
      const Y = (t) => { const x = t - w.hit, a = 0.19 * full; if (x < 0) return a * (0.5 - 0.5 * Math.cos(Math.PI * pr(t, w.from + 0.5, w.hush))) - 6 * sm(pr(t, w.hush, w.hit)); const p = pr(x, 0, 0.82), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; return lerp(a - 6, full, e) + (x > 0.82 ? -9 * Math.exp(-8 * (x - 0.82)) * Math.sin((x - 0.82) * 24) : 0); };
      return { blur: (t) => (t > w.hit - 0.05 && t < w.hit + 0.9 ? 24 : 5), draw(t, x) { opaque(G, () => { G.use("sg_lift", { ...base(G, x), A: A.tx, B: B.tx, iA: [A.w, A.h], iB: [B.w, B.h], up: Y(t), sl: SL, ft: 1, ar: x - 0.7 }); G.full(); }); if (q && x > 0.8) word(G, q, W / 2, V ? 1425 : 915, pr(x, 0.9, 1.75), C.mid); } };
    } });
})();
