/* Iron choir: this film's own four moments (9:16), in a cathedral at night. Black iron and wet stone, one emerald light, old gold for the human things.
     [wow unmask ~3.6 hold=2.2 | pic 101 | HOTEL WORKER]     (a 4th part, "bell": at the hit only one small hotel bell) the real mask, raked by a moving light; its plates unlock and swing open: nobody inside, only a name in gold
     [wow twoletters ~3.2 hold=2.3 | LATVERIA | ER | DOOM'S COUNTRY | HIS COUNTRY]   eight iron letters in the nave, two of them sink into the black floor, the rest lock together as gold
     [wow overdub ~3 hold=2.2 | RECORDED AGAIN]                   a flight over a mountain range made of a voice; an emerald front runs through and every ridge rises anew
     [wow noname ~3.4 hold=2.6 | THOR=CHRIS HEMSWORTH ; … ; DOCTOR DOOM=ROBERT DOWNEY JR. | DOOM'S ACCENT]   credits cut into stone; the last name is missing and light breaks out of the gap
   Everything is real depth (ray-traced), a pure function of time, and drawn in here; the theme borrows IRON (stone, nave, light) for its own pages. */
WOW.look({ bg: "#020504", lo: "#0a3d28", mid: "#0f7a4c", hi: "#7dffbe", ink: "#e6ece8", accent: "#7dffbe", font: "NaveWide", weight: 800, light: "none", flash: 0 });
window.IRON = (() => {
  const { lerp, clamp } = E, W = 1080, H = 1920, lin = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((x) => (x / 255) ** 2.2); };
  const EM = lin("#19b877"), HI = lin("#7dffbe"), GOLD = lin("#c9a24b"), SILVER = lin("#e6ece8");
  const sm = (p) => ((p = clamp(p, 0, 1)), p * p * (3 - 2 * p)), s5 = (p) => ((p = clamp(p, 0, 1)), p * p * p * (p * (p * 6 - 15) + 10)), pr = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);

  /* ================= shared shader parts: noise, stone, the nave ================= */
  const LIB = `
  float h1(float n){return fract(sin(n*127.1)*43758.5453);}
  float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
  float fb2(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
  float fog3(vec3 p){return .55*vn3(p)+.3*vn3(p*2.1+3.1)+.15*vn3(p*4.3+7.7);}
  const vec3 EM=vec3(${EM.map((x) => x.toFixed(4))}),HI=vec3(${HI.map((x) => x.toFixed(4))}),GOLD=vec3(${GOLD.map((x) => x.toFixed(4))}),SIL=vec3(${SILVER.map((x) => x.toFixed(4))}),WARM=vec3(1.,.52,.16);
  mat3 look(float yaw,float pitch,float roll){float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch),e=cos(roll),f=sin(roll);return mat3(a,0.,b,0.,1.,0.,-b,0.,a)*mat3(1.,0.,0.,0.,c,d,0.,-d,c)*mat3(e,f,0.,-f,e,0.,0.,0.,1.);}
  // a pointed arch, > 0 inside its opening; w = half its width, s = where the curve begins
  float arch(vec2 p,float w,float s){float c=w*.85;p.x=abs(p.x);return p.y<s?w-p.x:(w+c)-length(vec2(p.x+c,p.y-s));}
  float grain(vec2 f,float s){return h2(f+vec2(s*13.7,s*7.1))+h2(f*1.01+vec2(s*3.1,s*17.3))-1.;}
  `;
  /* the nave seen along its length: one pointed arch behind the other, each with real thickness, tall windows of light at the far end, and moonlight that
     falls in beams through the high windows on the right. nv = first arch, way between two, half the width, where the curves begin; nl = the light at the end; nb = the beams */
  const NAVE = `uniform vec4 nv;uniform float nl,nb,nT,nw,nx;uniform vec3 nc;
  const vec3 BD=vec3(-.62,-.74,.26); // the way the moonlight falls
  // three lancets and a small round window, far away; also used as the light the rays come from
  float endwin(vec2 p,float w,float s){float v=0.;p/=w;s/=w;for(int i=-1;i<2;i++){vec2 q=p-vec2(float(i)*.52,i==0?.30:0.);float d=arch(q-vec2(0.,s*.98),.20,s*.55);float mu=smoothstep(.0,.03,abs(q.x))*smoothstep(0.,.03,abs(fract(q.y*2.6)-.5)-.0);v+=smoothstep(0.,.025,d)*mu*smoothstep(s*1.02,s*1.06,q.y)*(.55+.45*vn(q*9.));}return v;}
  vec3 air(vec3 rd){float a=length(vec2(rd.x*1.5,(rd.y-nw)*.85));return nc*(.34*exp(-7.*a)*(1.-.75*nx)+.07*exp(-2.4*a)*(1.-.45*nx)+.0035);}
  float beams(vec3 ro,vec3 rd,float tm,float seed){float s=0.,dt=min(tm,nv.y*4.5)/14.,t=dt*seed;for(int i=0;i<14;i++){vec3 p=ro+rd*t;float k=(nv.z*1.05-p.x)/(-BD.x);vec3 q=p-BD*k;float z=(q.z-nv.x)/nv.y;float m=abs(fract(z)-.5)*nv.y;float w=smoothstep(1.0,.55,m)*smoothstep(nv.w*.95,nv.w*1.05,q.y)*smoothstep(nv.w*2.1,nv.w*1.9,q.y);w*=smoothstep(0.,.12,abs(fract(m*1.1+.5)-.5)+.02);s+=w*(.35+1.1*fog3(p*.32+vec3(nT*.10,0.,nT*.06)))*exp(-t*.012);t+=dt;}return s*dt*.012;}
  vec3 nave(vec3 ro,vec3 rd,out float tt){
    float zz=-rd.z;tt=400.;if(zz<.02)return vec3(0.);
    float hit=0.;vec3 c=vec3(0.);
    for(int i=0;i<7;i++){float z=nv.x-nv.y*float(i),t=(ro.z-z)/zz;if(t<.3)continue;vec2 p=ro.xy+rd.xy*t;float d=arch(p,nv.z,nv.w);
      if(d<0.){float m=-d/(.05*nv.z),k=clamp(m,0.,5.);float in_=step(k,4.);float ph=fract(k)*6.2832,ro_=.5-.5*cos(ph),side=sin(ph)*in_; // four rolls of moulding, then the wall
        vec2 bl=p/vec2(.30*nv.z,.13*nv.z);bl.x+=mod(floor(bl.y),2.)*.5;vec2 jf=abs(fract(bl)-.5);float jn=1.-.7*smoothstep(.455,.49,max(jf.x,jf.y));
        float a=.25+.9*fb2(p*2.2+float(i)*9.);float hang=p.x*sign(p.x);float left=smoothstep(.2,-1.,p.x/nv.z);
        c=mix(nc,SIL*.3,.3)*a*(mix(jn*(.55+.5*h2(floor(bl))),1.,in_)*.050*(1.+1.6*left) + in_*(.10*max(0.,-side)*exp(-k*.9)+.05*max(0.,side)*left)+.012*(1.-in_)*left);c*=mix(1.,.45,in_*(1.-ro_));tt=t;hit=1.;break;}
      float zb=z-.20*nv.z,t2=(ro.z-zb)/zz;vec2 q=ro.xy+rd.xy*t2;float d2=arch(q,nv.z,nv.w);
      if(d2<0.){ // the inner side of the arch: the light from behind runs along it
        float u=clamp(d/max(1e-4,d-d2),0.,1.);tt=mix(t,t2,u);vec2 g=mix(p,q,u);float a=.35+.8*fb2(vec2(g.y*1.4,float(i)*3.+u*3.));float gr=smoothstep(.0,.05,abs(fract(g.y/(.26*nv.z))-.5)-.0);c=nc*a*(.03+.42*pow(u,3.))*mix(.75,1.,gr);hit=1.;break;}
    }
    float te=(ro.z-(nv.x-nv.y*6.6))/zz;if(hit<.5){tt=te;vec2 p=ro.xy+rd.xy*te;c=mix(nc,vec3(.75,1.,.86),.45)*9.*(1.-nx)*endwin(p,nv.z,nv.w);}
    float fo=1.-exp(-tt/(nv.y*(hit<.5?9.:7.5)));return (c*(1.-fo)+air(rd)*fo)*nl;
  }`;
  /* small tools */
  const mkTex = (gl, w, h, ifmt, fmt, type, data, wrap) => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return tx; };
  const target = (gl, w, h) => { const tx = mkTex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); return { fb, tx, w, h }; };
  /** draws f into a target of its own and comes back to where the picture was going */
  const inside = (gl, T, f) => { const back = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT), bl = gl.isEnabled(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); gl.disable(gl.BLEND); f(); gl.bindFramebuffer(gl.FRAMEBUFFER, back); gl.viewport(...vp); if (bl) gl.enable(gl.BLEND); };
  /** the exact distance (in pixels) to the edge of what is painted in a canvas: < 0 inside. ss = the canvas is ss times larger than the result */
  function distance(cv, ss = 1) {
    const w = cv.width, h = cv.height, px = cv.getContext("2d").getImageData(0, 0, w, h).data, INF = 1e12, n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const one = (L) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < L; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < L; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; } };
    const run = (inv) => { const g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { const c = px[i * 4 + 3] / 255, a = inv ? 1 - c : c; g[i] = a > 0.999 ? 0 : a < 0.001 ? 1e9 : Math.max(0, 0.5 - a) ** 2; } for (let x = 0; x < w; x++) { let any = 0; for (let y = 0; y < h; y++) { f[y] = g[y * w + x]; if (f[y] < 1) any = 1; } if (!any) continue; one(h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; one(w); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); } return g; };
    const a = run(false), b = run(true), W2 = Math.floor(w / ss), H2 = Math.floor(h / ss), o = new Float32Array(W2 * H2); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { let s = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const k = (y * ss + j) * w + x * ss + i; s += a[k] - b[k]; } o[y * W2 + x] = s / (ss * ss) / ss; } return { d: o, w: W2, h: H2 };
  }
  /** takes the small steps of a drawn edge out of a distance field */
  const smooth = (q, n = 2, r = 2) => { const { w, h } = q; let a = q.d, b = new Float32Array(a.length); for (let k = 0; k < n; k++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * w + Math.min(w - 1, Math.max(0, x + i))]; b[y * w + x] = s / (2 * r + 1); } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += b[Math.min(h - 1, Math.max(0, y + i)) * w + x]; a[y * w + x] = s / (2 * r + 1); } } return q; };
  const canvas = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; f && f(g, c); return c; };
  const face = (g, z, o = {}) => { g.font = `${o.weight || 800} ${z}px ${o.font || "NaveWide"}`; g.fontStretch = o.stretch || "expanded"; g.letterSpacing = `${((o.track || 0) * z).toFixed(2)}px`; };
  /** one line of words as a texture, exactly o.w wide or o.h high (capitals) */
  function label(G, s, o = {}) { const g0 = canvas(4, 4).getContext("2d"); face(g0, 100, o); const w0 = g0.measureText(s).width - (o.track || 0) * 100, z = Math.min(((o.w || 900) / w0) * 100, (o.h || 9e9) / 0.72), p = Math.ceil(z * 0.12) + 2; const c = canvas(Math.ceil((w0 * z) / 100) + p * 2, Math.ceil(z * 0.76) + p * 2, (g) => { face(g, z, o); g.fillStyle = "#fff"; g.fillText(s, p, p + z * 0.74); }); return { tx: G.texture(c), w: c.width, h: c.height, cv: c, z }; }

  let G0 = null; const kit = (G) => { if (G0) return G0; const gl = G.gl; G0 = { gl, A: target(gl, W, H), B: target(gl, W >> 2, H >> 2), C: target(gl, W >> 2, H >> 2) }; { const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, G0.A.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    // light that streams through the scene from one point: the scene's alpha says how much each place shines
    G.program("ic_rays", G.FULL, "in vec2 uv;uniform sampler2D tx;uniform vec2 lp;uniform float len,seed;out vec4 o;float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}void main(){vec2 d=(lp-uv)*len/28.;vec2 u=uv+d*h2(gl_FragCoord.xy+seed);vec3 s=vec3(0.);float w=1.,k=0.;for(int i=0;i<28;i++){vec4 c=texture(tx,u);s+=min(c.rgb,2.)*c.a*w;k+=w;w*=.955;u+=d;}o=vec4(s/k,1.);}");
    G.program("ic_soft", G.FULL, "in vec2 uv;uniform sampler2D tx;uniform vec2 px;out vec4 o;void main(){vec3 c=texture(tx,uv).rgb*.25;for(int i=1;i<4;i++){float f=float(i);c+=(texture(tx,uv+px*f*1.5).rgb+texture(tx,uv-px*f*1.5).rgb)*(i==1?.19:i==2?.12:.065);}o=vec4(c,1.);}");
    G.program("ic_out", G.FULL, LIB + "in vec2 uv;uniform sampler2D tx,ry;uniform vec3 rayc;uniform float ray,vig,gr,seed,gain;out vec4 o;void main(){vec3 c=texture(tx,uv).rgb+texture(ry,uv).rgb*rayc*ray;vec2 p=(uv-.5)*vec2(1.,1.25);c*=gain*(1.-vig*smoothstep(.25,.95,length(p)));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l)*vec3(.92,1.,.97),c,mix(.55,1.,smoothstep(0.,.05,l)));c=mix(c,vec3(l)*vec3(.93,1.,.95),.75*smoothstep(.55,2.2,l));c=max(c-.0012,0.);c=mix(c,pow(c*1.6,vec3(1.35)),.6);c=c*(1.+gr*.16*grain(gl_FragCoord.xy,seed))+gr*.0008*grain(gl_FragCoord.xy+91.,seed);o=vec4(max(c,0.),1.);}");
    G.program("ic_text", G.FULL.replace("gl_Position=vec4(a,0.,1.)", "vec2 q=(pos.xy+a*size*.5)/vec2(540.,960.)-1.;gl_Position=vec4(q.x,-q.y,0.,1.)").replace("in vec2 a;", "in vec2 a;uniform vec2 pos,size;"), "in vec2 uv;uniform sampler2D tx;uniform vec3 col;uniform float p,al;out vec4 o;void main(){float e=smoothstep(0.,1.,clamp((p*1.5-uv.x*.5),0.,1.));float a=texture(tx,uv).a*e*al;o=vec4(col*a*(1.+1.2*(1.-e)),a);}"); return G0; };
  /** scene(): draws the whole picture (rgb light, alpha = how much it shines); then rays, grain, rim */
  function film(G, o, scene) { const k = kit(G), gl = k.gl, seed = Math.floor((o.t || 0) * 30) % 97; inside(gl, k.A, scene); const ray = o.ray || 0; if (ray > 0) { inside(gl, k.B, () => { G.use("ic_rays", { tx: k.A.tx, lp: [o.lp[0] / W, 1 - o.lp[1] / H], len: o.len || 0.8, seed }); G.full(); }); inside(gl, k.C, () => { G.use("ic_soft", { tx: k.B.tx, px: [1 / k.B.w, 0] }); G.full(); }); inside(gl, k.B, () => { G.use("ic_soft", { tx: k.C.tx, px: [0, 1 / k.B.h] }); G.full(); }); }
    G.use("ic_out", { tx: k.A.tx, ry: k.B.tx, rayc: o.rayc || [1, 1, 1], ray, vig: o.vig ?? 0.7, gr: o.grain ?? 1, seed, gain: o.gain ?? 1 }); G.full(); }
  /** which of the samples of one frame is this: its place inside the pixel and a number for noise */
  const nth = (G, t) => { const u = (t - G.lightU().T) / (0.62 / 30) + 0.5, k = Math.round(u * 64); return { jit: [((k * 0.7548777) % 1) - 0.5, ((k * 0.5698403) % 1) - 0.5], sd1: ((k * 5.391 + Math.floor(t * 30) * 3.17) % 61) + 0.37 }; };
  const text = (G, q, x, y, p, col, al = 1, sc = 1) => { if (p <= 0 || al <= 0) return; G.use("ic_text", { tx: q.tx, pos: [x, y], size: [q.w * sc, q.h * sc], p, al, col }); G.full(); };
  /** what Pip does inside the four big moments (core/pip.js): where he stands, what he turns into, when */
  const cameo = {
    unmask: [{ at: "from", dt: 0.95, x: 170, y: 310, s: 0.9 }, { at: "hit", dt: 0.27, x: 540, y: 1270, s: 1, thing: "bellhop", act: "ring" }],
    twoletters: [{ at: "from", dt: 0.9, x: 170, y: 272, s: 0.9 }, { at: "hit", dt: -0.85, x: 640, y: 290, s: 0.95, thing: "hammer" }, { at: "hit", dt: 0.3, x: 560, y: 1250, s: 1 }, { at: "hit", dt: 1.2, x: 540, y: 1250, s: 1, thing: "house" }],
    overdub: [{ at: "from", dt: 0.9, x: 540, y: 262, s: 1, thing: "headphones" }, { at: "hit", dt: 0.35, x: 540, y: 262, s: 1, thing: "rec" }],
    noname: [{ at: "from", dt: 0.7, x: 290, y: 420, s: 1, thing: "search" }, { at: "from", dt: 1.7, x: 780, y: 720, s: 1, thing: "search" }, { at: "hit", dt: 0.35, x: 540, y: 1260, s: 1, thing: "question" }],
  };
  return { cameo, W, H, LIB, NAVE, lin, EM, HI, GOLD, SILVER, sm, s5, pr, lerp, clamp, mkTex, target, inside, distance, smooth, canvas, face, label, film, text, kit, nth };
})();

/* ================= twoletters: eight iron letters, two of them go under, a real country is left ================= */
(() => {
  const I = window.IRON, { W, H, sm, s5, pr, lerp, clamp } = I, still = () => [0, 0, 0, 0];
  const CW = 4.4, CH = 8.4, LH = 6, PXM = 88; // one cell of the letter atlas in metres, height of a capital, texels per metre
  const T0 = 0.0, GAP = 0.2; // the first letter falls at the hit, the second a moment later
  const sink = (x, k) => { const y = x - T0 - k * GAP; return y <= 0 ? 0 : 7.4 * y + 9.5 * y * y; }, close = (x) => { const p = clamp((x - 0.52) / 0.62, 0, 1); return p * p * p * (4 - 3 * p); }, LOCK = 0.52 + 0.62;
  WOW.add("twoletters", { build: 3.2, ring: false, shake: 0.7, flash: 0, camera: still, energy: () => 0, caption: false,
    sound(w, S) { const n = w.hush - w.from; S(w.from + 0.1, "pedal", n - 0.12, 0.55); S(w.from + n * 0.52, "grind", n * 0.48 - 0.02, 0.8); S(w.hit + T0 + 0.02, "slab", 1.6, 1); S(w.hit + T0 + GAP, "slab", 1.6, 0.85); S(w.hit + 0.5, "grind", 0.62, 0.6); S(w.hit + LOCK - 0.02, "ironlock", 0.9, 1); S(w.hit + LOCK, "impact", 1.5, 0.75); S(w.hit + LOCK, "pedal", 2.4, 0.6); S(w.hit + LOCK + 0.62, "deskbell", 2.2, 0.55); },
    async make(w, G) {
      const { gl } = I.kit(G), [word = "LATVERIA", two = "ER", l1 = "DOOM'S COUNTRY", l2 = "HIS COUNTRY"] = w.args, at0 = word.indexOf(two); if (at0 < 0) throw new Error(`[wow twoletters]: "${two}" does not stand together inside "${word}"`);
      const n = word.length, cw = Math.round(CW * PXM), ch = Math.round(CH * PXM), ss = 2, wd = [], all = new Float32Array(cw * n * ch), TALL = 1.86, z = (LH * PXM * ss) / 0.72 / TALL, FO = { weight: 900, stretch: "condensed" };
      for (let k = 0; k < n; k++) { const c = I.canvas(cw * ss, ch * ss, (g) => { I.face(g, z, FO); g.textAlign = "center"; wd[k] = (g.measureText(word[k]).width * 1.0) / PXM / ss; g.translate((cw * ss) / 2, (ch - 1.2 * PXM) * ss); g.scale(1, TALL); g.fillStyle = "#fff"; g.fillText(word[k], 0, 0); }), q = I.smooth(I.distance(c, ss), 3, 4); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) all[y * cw * n + k * cw + x] = q.d[y * cw + x] / PXM; }
      gl.getExtension("OES_texture_float_linear"); const tx = I.mkTex(gl, cw * n, ch, gl.R16F, gl.RED, gl.FLOAT, all);
      const place = (keep) => { const sp = 0.10; let x = 0; const P = []; for (let k = 0; k < n; k++) if (keep(k)) { P[k] = x + wd[k] / 2; x += wd[k] + sp; } return { P: P.map((v) => v - (x - sp) / 2), w: x - sp }; }, full = place(() => true), left = place((k) => k < at0 || k >= at0 + two.length), gone = (k) => k >= at0 && k < at0 + two.length;
      const A = I.label(G, l1, { w: 760, h: 56, track: 0.1 }), B = I.label(G, l2, { w: 700, h: 62, track: 0.1 }), FL = 1250;
      G.program("ic_letters", G.FULL, I.LIB + I.NAVE + `in vec2 uv;out vec4 o;uniform sampler2D sd;uniform vec4 L[8],Q[8];uniform vec3 ro;uniform vec2 yp;uniform vec2 jit;uniform float sd1,N,fl,cy,gold,gx,rp0,rp1,px0,px1,drip,fk,swp;
        const float D=.95;
        float s2(vec2 q,float k){vec2 u=vec2(clamp(q.x/${CW.toFixed(2)}+.5,.004,.996),1.-(q.y+1.2)/${CH.toFixed(2)});return texture(sd,vec2((k+u.x)/N,clamp(u.y,.003,.997))).r;}
        float body(vec3 q,float k){float a=s2(q.xy,k),b=abs(q.z)-D+.30-.62*clamp(-a,0.,.5);return max(a,b*.85);}
        vec3 toL(vec3 p,int k){vec3 q=p-vec3(L[k].x,L[k].y,0.);q.z+=D;float a=Q[k].x,c=cos(a),s=sin(a);q.yz=vec2(c*q.y-s*q.z,s*q.y+c*q.z);a=Q[k].y;c=cos(a);s=sin(a);q.xy=vec2(c*q.x-s*q.y,s*q.x+c*q.y);q.z-=D;return q;}
        vec3 dirL(vec3 d,int k){float a=Q[k].x,c=cos(a),s=sin(a);d.yz=vec2(c*d.y-s*d.z,s*d.y+c*d.z);a=Q[k].y;c=cos(a);s=sin(a);d.xy=vec2(c*d.x-s*d.y,s*d.x+c*d.y);return d;}
        vec3 dirW(vec3 d,int k){float a=-Q[k].y,c=cos(a),s=sin(a);d.xy=vec2(c*d.x-s*d.y,s*d.x+c*d.y);a=-Q[k].x;c=cos(a);s=sin(a);d.yz=vec2(c*d.y-s*d.z,s*d.y+c*d.z);return d;}
        // the nearest letter on a ray; only what stands above the water counts
        float trace(vec3 o_,vec3 d_,out int id,out vec3 nl_,out vec3 ql){float best=1e5;id=-1;for(int k=0;k<8;k++){if(float(k)>=N||L[k].w<.5)continue;vec3 a=toL(o_,k),d=dirL(d_,k),bx=vec3(L[k].z*.5+.12,3.55,D+.02),c=a-vec3(0.,3.05,0.);vec3 iv=1./(d+vec3(1e-6)),t0=(-sign(iv)*bx-c)*iv,t1=(sign(iv)*bx-c)*iv;float n0=max(max(t0.x,t0.y),t0.z),f0=min(min(t1.x,t1.y),t1.z);if(n0>f0||f0<0.||n0>best)continue;float t=max(n0,0.);for(int i=0;i<44;i++){vec3 q=a+d*t;float s=body(q,float(k));if(s<.0025*(1.+t*.05)){if(o_.y+d_.y*t<-.02)break;if(t<best){best=t;id=k;ql=q;}break;}t+=max(s*.93,.004);if(t>f0)break;}}
          if(id>=0){vec2 e=vec2(.045,0.);float k=float(id);vec3 q=ql;vec3 g=vec3(body(q+e.xyy,k)-body(q-e.xyy,k),body(q+e.yxy,k)-body(q-e.yxy,k),body(q+e.yyx,k)-body(q-e.yyx,k));nl_=normalize(g+1e-6);}return best;}
        // what the iron mirrors: the light at the end of the nave, tall windows left and right, the dark
        vec3 env(vec3 r,float g){float az=atan(r.x,r.z);float back=smoothstep(.1,1.,-r.z);vec3 c=nc*(1.5*pow(back,5.)*exp(-2.5*abs(r.y-.15))+.05*smoothstep(-.6,1.,r.y));float s=0.;for(int i=0;i<4;i++){float a=.62+.52*float(i);s+=exp(-pow((abs(az)-a)/.085,2.))*(1.-.12*float(i));}s*=smoothstep(-.12,.12,r.y)*smoothstep(1.,.55,r.y);vec3 cool=mix(nc*2.2,SIL,.35)*s*.75;c+=cool;vec3 w=vec3(1.,.84,.62)*(s*1.3+.85*pow(max(0.,dot(r,normalize(vec3(-.55,.62,.55)))),5.)+.22*exp(-4.*abs(r.y+.1))*step(0.,r.z)+.035);return mix(c,w,g);}
        vec3 shade(vec3 p,vec3 rd,int id,vec3 nL,vec3 q,float near){float k=float(id);vec3 mp=q*vec3(1.,1.,1.);vec2 mq=mp.xy*2.1+k*7.+mp.z*1.7;float pits=fb2(mq);if(near>.5){float e=.02;float a=fb2(mq+vec2(e,0.)),b=fb2(mq+vec2(0.,e));nL=normalize(nL+vec3(pits-a,pits-b,0.)*mix(1.5,.7,step(.01,gold)));}
          vec3 n=normalize(dirW(nL,id)),r=reflect(rd,n);float g=smoothstep(gold+.9,gold-.9,abs(p.x-gx))*step(.01,gold)*L[id].w;float lit=Q[id].z,fr=pow(1.-max(0.,dot(n,-rd)),5.);
          vec3 F=mix(vec3(.20,.22,.21),vec3(.95,.63,.24),g);F+=(1.-F)*fr*.6;vec3 rr=normalize(r+(vec3(h2(gl_FragCoord.xy+sd1),h2(gl_FragCoord.yx+sd1*1.7),h2(gl_FragCoord.xy*1.3+sd1*2.1))-.5)*.16);vec3 c=env(rr,g)*F*(.45+.9*pits);c+=nc*2.2*nl*pow(max(0.,dot(n,normalize(vec3(0.,.55,-.6)))),1.5)*(1.-.5*g);
          vec3 lk=normalize(vec3(-.62,.70,.42));float df=max(0.,dot(n,lk));c+=mix(mix(nc,SIL,.6),vec3(.50,.31,.10),g)*pow(df,2.6)*mix(.30,.10,g)*(.3+1.3*pits);
          // one hard silver light from the front left: the broad faces stand clear of the dark, the cut edges flash, and a slow gleam walks along the word
          vec3 lf=normalize(vec3(-.55,.42,.72));float ff=max(0.,dot(n,lf)),ed=smoothstep(.10,.42,abs(nL.z)>.985?0.:1.-abs(nL.z));float gleam=exp(-pow((p.x-swp-.35*p.y)/1.5,2.));c+=SIL*(1.-g)*fk*((.17+.16*gleam)*ff*(.35+1.1*pits)+ed*(.62+1.1*gleam)*pow(max(0.,dot(n,normalize(vec3(-.66,.60,.46)))),2.2));
          float ao=mix(.42,1.,smoothstep(0.,2.2,p.y));return c*ao*mix(.035,1.,lit);}
        float wave(vec2 p,out vec2 g){g=vec2(0.);float s=0.;for(int i=0;i<2;i++){float x=i==0?rp0:rp1;if(x<=0.)continue;vec2 c=vec2(i==0?px0:px1,-.2);vec2 v=p-c;float r=length(v)+1e-3,f=r-4.6*x;float a=exp(-1.15*x)*exp(-f*f*(f>0.?1.6:.16))*min(1.,x*6.);float ph=r*4.2-x*15.;s+=a*sin(ph);g+=v/r*a*cos(ph);}return s;}
        void main(){vec2 f=vec2(uv.x-.5,uv.y-1.)*vec2(${W}.,${H}.)+jit;vec3 rd=normalize(look(yp.x,yp.y,0.)*vec3(f.x/fl,(f.y+cy)/fl,-1.));int id;vec3 nl_,q;float t=trace(ro,rd,id,nl_,q),tf=rd.y<0.?-ro.y/rd.y:1e5,tn;vec3 c;float shine=0.;
          if(id>=0&&t<tf){vec3 p=ro+rd*t;c=shade(p,rd,id,nl_,q,1.);float fo=1.-exp(-t*.004);c=mix(c,air(rd)*nl*.35,fo);}
          else if(tf<1e4){vec3 p=ro+rd*tf;vec2 g;wave(p.xz,g);vec2 st=p.xz/vec2(2.6,2.6);vec2 cell=floor(st),fr2=abs(fract(st)-.5);float joint=smoothstep(.488,.497,max(fr2.x,fr2.y))*exp(-tf*.02);float n1=fb2(p.xz*1.3),n2=vn(p.xz*vec2(5.,2.2)+drip);
            vec3 n=normalize(vec3((n1-.44)*.020+(n2-.5)*.012+(h2(cell)-.5)*.010-g.x*.13,1.,(h2(cell+7.)-.5)*.010+(n2-.5)*.02-g.y*.13));vec2 jr=vec2(h2(gl_FragCoord.xy+sd1*3.1),h2(gl_FragCoord.yx+sd1*5.3))-.5;n=normalize(n+vec3(jr.x*.012,0.,jr.y*.034));vec3 r=reflect(rd,n);r.y=abs(r.y);int i2;vec3 n3,q3;float t2=trace(p+vec3(0.,.004,0.),r,i2,n3,q3),tb;float fr=.10+.90*pow(1.-max(0.,-rd.y),4.);
            vec3 m;if(i2>=0){vec3 pp=p+r*t2;m=shade(pp,r,i2,n3,q3,0.)*mix(.85,.32,smoothstep(0.,5.,pp.y));}else m=min(nave(p,r,tb),vec3(1.1));
            float dirt=.55+.6*smoothstep(.25,.7,n1);c=m*fr*dirt*(1.-.6*joint)+nc*.0016;c+=nc*max(0.,length(g)-.02)*.05*fr;c=mix(c,air(rd)*nl,1.-exp(-tf/(nv.y*5.)));t=tf;}
          else{c=nave(ro,rd,tn);shine=1.;t=tn;}
          c+=nc*1.6*nb*beams(ro,rd,min(t,tf),h2(gl_FragCoord.xy+sd1*7.7));o=vec4(c,shine);}`);
      const NC = [I.EM[0] * 0.9 + 0.02, I.EM[1], I.EM[2]], view = (tot) => (tot * FL) / 985;
      return { blur: 8, draw(t, x) {
        const nB = w.hush - w.from, gl2 = s5(pr(t, w.from - 0.35, w.from + nB * 0.46)), tremble = pr(t, w.from + nB * 0.72, w.hush) * (x < 0 ? 1 : 0) * (t < w.hush ? 1 : 1 - sm(pr(t, w.hush, w.hush + 0.1))), dark = 1 - sm(pr(t, w.from + nB * 0.6, w.hush)), hush = sm(pr(t, w.hush, w.hit)), cl = x > 0 ? close(x) : 0, gold = x > LOCK - 0.12 ? 0.1 + 13 * I.sm((x - LOCK + 0.12) / 0.75) : 0;
        const D1 = view(full.w), D2 = view(left.w) * 1.055, wide = [0, 1.7, D1], near = [full.P[0] - 1.2, 1.0, 8.5];
        let ro = [lerp(near[0], 0, gl2), lerp(near[1], wide[1], gl2), near[2] * Math.pow(D1 / near[2], gl2)], yaw = lerp(0.7, 0, s5(pr(t, w.from - 0.35, w.from + nB * 0.44))), pitch = lerp(0.2, 0, gl2); if (x > 0) { const e = s5(pr(x, 0.35, 1.35)); ro = [0, 1.7, lerp(D1, D2, e) - 0.35 * Math.max(0, x)]; } else ro[2] -= 0.5 * hush;
        const jolt = x > LOCK ? Math.exp(-16 * (x - LOCK)) * Math.sin((x - LOCK) * 90) * 0.05 : 0, L = new Float32Array(32), Q = new Float32Array(32), rp = [x - 0.03, x - 0.03 - GAP];
        for (let k = 0; k < n; k++) { let px = full.P[k], y = 0, on = 1, tilt = 0, roll = 0, lit = 1; if (gone(k)) { const j = k - at0, d = x > 0 ? sink(x, j) : 0, f = Math.max(0, x - j * GAP); y = -d; tilt = -Math.min(0.5, 0.5 * f + 0.9 * f * f); roll = (j ? -1 : 1) * Math.min(0.16, 0.34 * f); lit = 1 + 0.5 * (1 - dark); px += tremble * 0.05 * Math.sin(t * 87 + k * 2) ; roll += tremble * 0.007 * Math.sin(t * 71 + k); y -= tremble * 0.05 * (0.5 + 0.5 * Math.sin(t * 63 + k * 3)); if (d > 7.5) on = 0; } else { px = lerp(px, left.P[k], cl) + jolt * (k < at0 ? 1 : -1); } L.set([px, y, wd[k], on], k * 4); Q.set([tilt, roll, lit, 0], k * 4); }
        const gx = (left.P[at0 - 1] + left.P[at0 + two.length]) / 2, cy = 905, lamp = (lerp(1, 0.40, hush) + (x > 0 ? 0.6 * sm(x / 0.5) : 0)) * 0.8, lpx = W / 2 + Math.tan(-yaw) * FL, lp = [clamp(lpx, -700, 1800), cy - 335];
        I.film(G, { t, ray: 0.22 * lamp, lp, len: 0.85, rayc: [0.55, 1, 0.8], vig: 0.55 }, () => { G.use("ic_letters", { ...I.nth(G, t), nb: lerp(1, 0.4, hush), sd: tx, "L[0]": L, "Q[0]": Q, ro, yp: [yaw, pitch], N: n, fl: FL, cy, gold, gx, rp0: Math.max(0, rp[0]), rp1: Math.max(0, rp[1]), px0: full.P[at0], px1: full.P[at0 + 1] || full.P[at0], drip: t * 0.05, fk: lerp(0.75, 1, gl2) * (x > 0 ? lerp(1, 0.55, sm(x / 1.1)) : 1), swp: lerp(full.w * -0.75, full.w * 0.8, pr(t, w.from + nB * 0.45, w.hit)), nx: lerp(0.55, 0.96, gl2) - 0.20 * cl, nw: 0.30, nv: [-6, 6.5, 9.5, 12], nl: lamp, nT: t, nc: NC }); G.full(); });
        const ta = pr(t, w.from + nB * 0.45, w.from + nB * 0.66), out = 1 - sm(pr(x, 0, 0.3)); I.text(G, A, W / 2, 470, ta, I.SILVER, x > 0 ? out : 1); I.text(G, B, W / 2, 330, pr(x, LOCK - 0.05, LOCK + 0.5), I.GOLD.map((v) => v * 1.5));
      } };
    } });
})();

/* ================= noname: the end credits, cut into a wall of black stone; the last name is missing and light breaks out of the gap ================= */
(() => {
  const I = window.IRON, { W, H, sm, s5, pr, lerp, clamp } = I, still = () => [0, 0, 0, 0];
  const PXM = 150, TW = 8, SLOT = { w: 5.6, h: 1.0, y: 1.95 }, ROLEY = 3.28, PITCH = 2.35; // metres: width of the cut words, the empty place of the last name, the last role above it, the way from credit to credit
  const STOP = 0.28; // the machine stands still this long before the silence
  WOW.add("noname", { build: 3.4, ring: false, shake: 0.9, flash: 0, camera: still, energy: () => 0, caption: false,
    sound(w, S) { const n = w.hush - w.from; S(w.from + 0.08, "winddown", n - STOP - 0.02, 0.9); S(w.hush - STOP - 0.06, "ironlock", 0.7, 0.5); S(w.hit, "slab", 1.7, 1); S(w.hit, "impact", 1.6, 0.9); S(w.hit + 0.1, "grind", 0.6, 0.6); S(w.hit + 0.04, "choir", Math.max(2.2, w.to - w.hit + 0.5), 0.8); S(w.hit + 0.02, "pedal", 2.6, 0.7); },
    async make(w, G) {
      const { gl } = I.kit(G), rows = (w.args[0] || "").split(";").map((r) => r.split("=").map((x) => x.trim())).filter((r) => r[0] && r[1]), last = w.args[1] || "DOOM'S ACCENT"; if (!rows.length) throw new Error("[wow noname]: write the credits as ROLE=NAME ; ROLE=NAME | THE LAST ROLE");
      const N = rows.length, top = ROLEY + PITCH * N + 2.2, tw = Math.round(TW * PXM), th = Math.round(top * PXM), SERIF = { font: "Cinzel", weight: 800 }, yy = (m) => (top - m) * PXM;
      const c = I.canvas(tw, th, (g) => { g.textAlign = "center"; g.fillStyle = "#fff"; const put = (s, o, y, hMax, wMax) => { I.face(g, 100, o); const wd = g.measureText(s).width - (o.track || 0) * 100, z = Math.min((hMax * PXM) / 0.7, ((wMax * PXM) / wd) * 100); I.face(g, z, o); g.fillText(s, tw / 2 + ((o.track || 0) * z) / 2, yy(y)); return (z * 0.7) / PXM; };
        put(last, { ...SERIF, weight: 900 }, ROLEY, 0.62, 7.3);
        rows.forEach(([role, name], i) => { const y = ROLEY + PITCH * (N - i); put(role, { ...SERIF, track: 0.12 }, y + 0.42, 0.44, 7.2); I.face(g, 100, SERIF); const cap = Math.min(0.62, ((7.3 * PXM) / g.measureText(name).width) * 0.7 * 100 / PXM); if (cap < 0.46 && / & /.test(name)) { const [a, b] = name.split(/ & /); put(a + " &", SERIF, y - 0.42, 0.5, 7.3); put(b, SERIF, y - 1.1, 0.5, 7.3); } else put(name, SERIF, y - 0.55, 0.62, 7.3); }); });
      const q = I.smooth(I.distance(c, 1), 2, 1), D = new Float32Array(q.d.length); for (let i = 0; i < D.length; i++) D[i] = clamp(q.d[i] / PXM, -0.5, 0.5); const tx = I.mkTex(gl, tw, th, gl.R16F, gl.RED, gl.FLOAT, D);
      G.program("ic_wall", G.FULL, I.LIB + `in vec2 uv;out vec4 o;uniform sampler2D sd;uniform vec3 ro,ld;uniform vec2 yp,jit,sz;uniform vec4 sl;uniform float fl,cy,key,sd1,open,gold,nT,rim,dk;uniform vec3 nc;
        const float TH=.75;const vec3 LB=vec3(-.13,-.40,.905);
        float dt(vec2 p){vec2 u=vec2(p.x/sz.x+.5,1.-p.y/sz.y);return (u.x<.002||u.x>.998||u.y<.001||u.y>.999)?.5:texture(sd,u).r;}
        float slotD(vec2 p){vec2 d=abs(p-sl.xy)-sl.zw;return max(d.x,d.y);}
        float hgt(vec2 p){float d=dt(p),s=slotD(p);return -clamp(-d*.95,0.,.12)-.05*smoothstep(.0,-.03,s);}
        float beamAt(vec3 p){vec2 q=p.xy-LB.xy/LB.z*p.z;vec2 d=abs(q-sl.xy)-sl.zw;float s=.02+.10*p.z;float cut=smoothstep(s,-s,d.x)*smoothstep(s,-s,d.y);float up=smoothstep(sl.y+sl.w-2.*sl.w*open-.06,sl.y+sl.w-2.*sl.w*open+.06,q.y);return cut*up;}
        // the wall: black stone, a little wet; the letters are real cuts with two flanks
        vec3 wall(vec3 p,vec3 rd,float fine){vec2 g=vec2(0.);float e=.012;float h0=hgt(p.xy);g=vec2(hgt(p.xy+vec2(e,0.))-hgt(p.xy-vec2(e,0.)),hgt(p.xy+vec2(0.,e))-hgt(p.xy-vec2(0.,e)))/(2.*e);
          float r1=fb(p.xy*1.1),r2=fine>.5?fb2(p.xy*9.):.5;vec2 rg=fine>.5?vec2(fb2(p.xy*9.+vec2(.12,0.))-r2,fb2(p.xy*9.+vec2(0.,.12))-r2):vec2(0.);rg+=.8*vec2(fb2(p.xy*1.7+vec2(.1,0.))-fb2(p.xy*1.7),fb2(p.xy*1.7+vec2(0.,.1))-fb2(p.xy*1.7));
          // joints of the great blocks, always between two credits
          float jy=abs(fract((p.y-${(ROLEY + 0.98).toFixed(2)})/${PITCH.toFixed(2)}+.5)-.5)*${PITCH.toFixed(2)};float jn=smoothstep(.018,.006,jy);
          vec3 n=normalize(vec3(-g*1.15-rg*.42,1.));float cut=smoothstep(-.004,-.02,h0)*smoothstep(-.02,.03,slotD(p.xy))*mix(.22,1.,fine);
          jn*=smoothstep(-.02,.05,slotD(p.xy)-.25);vec3 l=ld;float nl_=max(0.,dot(n,l)),sp=pow(max(0.,dot(reflect(rd,n),l)),18.);float pool=exp(-pow((p.x-ro.x+1.2)/5.2,2.))*exp(-pow((p.y-ro.y-1.1)/3.4,2.));
          float alb=mix(.020,.24,cut)*(.35+1.3*r1);vec3 c=mix(mix(nc*1.3,SIL,.35),SIL,cut*.8)*(nl_*alb*9.+sp*.13*(.2+1.6*r1)*(1.-cut*.6))*pool*key;c*=1.-.75*jn;
          // warm light that spills back over the stone round the gap
          vec3 sp0=vec3(sl.x,sl.y+.1,.55),lv=sp0-p;float ll=length(lv);float wl=max(0.,dot(n,lv/ll))/(1.+ll*ll*.9);c+=WARM*wl*gold*(.10+.9*cut)*1.1;
          float s=slotD(p.xy);c+=vec3(1.,.72,.36)*rim*(exp(-abs(s)*22.)*.22+smoothstep(.022,.0,abs(s))*2.2);return c;}
        // what stands behind the gap: thick stone sides, a slab that falls inward, and the light
        vec3 gap(vec3 p,vec3 rd,out float sh){sh=0.;vec3 lo=vec3(sl.xy-sl.zw,-TH),hi=vec3(sl.xy+sl.zw,0.);vec3 iv=1./rd,tb=(mix(lo,hi,step(0.,rd))-p)*iv;float te=min(tb.x,min(tb.y,tb.z));
          float a=open*1.62,ca=cos(a),sa=sin(a);vec3 hp=vec3(sl.x,sl.y-sl.w,-.10);// the slab turns about its lower edge
          vec3 q=p-hp,d=rd;q.yz=vec2(ca*q.y-sa*q.z,sa*q.y+ca*q.z);d.yz=vec2(ca*d.y-sa*d.z,sa*d.y+ca*d.z);vec3 bl=vec3(-sl.z*.995,0.,-.22),bh=vec3(sl.z*.995,sl.w*2.,0.);vec3 i2=1./(d+1e-6),t0=(mix(bh,bl,step(0.,d))-q)*i2,t1=(mix(bl,bh,step(0.,d))-q)*i2;float n0=max(t0.x,max(t0.y,t0.z)),f0=min(t1.x,min(t1.y,t1.z));
          vec3 glow=vec3(1.,.56,.20)*(.55+1.5*exp(-1.6*length((p.xy+rd.xy*te-sl.xy-vec2(0.,.1))*vec2(.42,1.5))));
          if(n0<f0&&f0>0.&&max(n0,0.)<te){vec3 hq=q+d*max(n0,0.);float face_=step(abs(hq.z),.004);float r1=fb2(hq.xy*3.);vec3 c=vec3(.010,.013,.011)*(.5+r1);c+=vec3(1.,.6,.25)*open*(.03+.9*smoothstep(sl.w*2.-.10,sl.w*2.,hq.y))*(1.-face_*.6);sh=0.;return c;}
          if(te<tb.z-1e-4){vec3 hq=p+rd*te;float in_=clamp(-hq.z/TH,0.,1.);sh=.25*open;return vec3(1.,.55,.20)*(.05+1.1*in_*in_)*(.6+.7*fb2(hq.xz*4.+hq.y*3.))*open;}
          sh=.8*open;return glow*open;}
        vec3 scene(vec3 a,vec3 rd,out float t,out float sh,float fine){sh=0.;t=1e4;vec3 c=nc*.004;if(rd.z<-.001){t=-a.z/rd.z;vec3 p=a+rd*t;if(slotD(p.xy)<0.&&open>.0005)c=gap(p,rd,sh);else{if(fine>.5){// a small walk into the cut, so the flanks cover each other
              for(int i=0;i<6;i++){float h0=hgt(p.xy);p+=rd*((h0-p.z)/rd.z)*.8;}}c=wall(p,rd,fine);}}return c;}
        void main(){vec2 f=vec2(uv.x-.5,uv.y-1.)*vec2(${W}.,${H}.)+jit;vec3 rd=normalize(look(yp.x,yp.y,0.)*vec3(f.x/fl,(f.y+cy)/fl,-1.));float t,sh;vec3 c=scene(ro,rd,t,sh,1.);float tf=rd.y<0.?-ro.y/rd.y:1e5;
          if(tf<t){t=tf;vec3 p=ro+rd*tf;float n1=fb2(p.xz*1.3),n2=vn(p.xz*vec2(4.,2.)+nT*.1);vec2 st=p.xz/2.4,cell=floor(st),fr2=abs(fract(st)-.5);float joint=smoothstep(.486,.497,max(fr2.x,fr2.y));vec2 jr=vec2(h2(gl_FragCoord.xy+sd1*3.1),h2(gl_FragCoord.yx+sd1*5.3))-.5;
            vec3 n=normalize(vec3((n1-.44)*.03+(n2-.5)*.02+(h2(cell)-.5)*.012+jr.x*.03,1.,(n2-.5)*.03+(h2(cell+7.)-.5)*.012+jr.y*.07));vec3 r=reflect(rd,n);r.y=abs(r.y);float t2,s2_;vec3 m=min(scene(p,r,t2,s2_,0.),vec3(1.6));float fr=.16+.84*pow(1.-max(0.,-rd.y),4.);c=m*fr*(.6+.6*smoothstep(.25,.7,n1));
            float bm=beamAt(p);c+=vec3(1.,.58,.22)*bm*open*(.012+.16*n1*n1+.05*pow(n2,3.))*(1.-.7*joint);sh=0.;}
          // the light hangs in the haze
          float s=0.;if(open>.001){float T0=min(t,ro.z*1.6),d_=T0/30.,x=d_*h2(gl_FragCoord.xy+sd1*7.7);for(int i=0;i<30;i++){vec3 p=ro+rd*x;if(p.z<7.){vec2 a_=(p.xy-sl.xy-vec2(0.,1.1))/(p.z+2.2);float sk=.25+1.5*smoothstep(.3,.75,vn(vec2(a_.x*9.+3.,nT*.12))*.6+vn(vec2(a_.x*23.,a_.y*2.-nT*.2))*.4);s+=beamAt(p)*sk*(.35+1.2*fog3(p*.9+vec3(nT*.12,nT*.05,-nT*.25)))/(1.+p.z*.34);}x+=d_;}s*=d_;}
          c+=vec3(1.,.56,.21)*s*.105*open;c*=1.-dk*smoothstep(1230.,1400.,(1.-uv.y)*${H}.);o=vec4(c,sh);}`);
      const n = w.hush - w.from, stop = w.hush - STOP, dist = Math.min(PITCH * N + 0.6, 17), Y1 = 2.75;
      // the way still to go: fast, then slower and slower like a machine without power, with a flutter in its speed
      const way = (t) => { const p = pr(t, w.from - 0.2, stop), q = 1 - p; return dist * (Math.pow(q, 1.9) + 0.012 * Math.sin(p * 46) * q * (1 - q) * 2); };
      return { blur: (t) => (t < w.from + n * 0.6 ? 14 : 8), draw(t, x) {
        const hush = sm(pr(t, w.hush, w.hit)), open = x > 0 ? (() => { const p = clamp((x - 0.05) / 0.5, 0, 1); return p * p * (1.6 - 0.6 * p); })() : 0, rim = x > 0 ? Math.exp(-7 * x) * Math.min(1, x * 40) : 0, back = s5(pr(x, 0.0, 1.5)), key = (1 - 0.72 * hush) * (x > 0 ? lerp(0.28, 0.13, sm(x / 0.25)) / 0.28 : 1) * (0.55 + 0.45 * sm(pr(t, w.from, w.from + 0.5)));
        const y = Y1 + way(t) - 0.25 * back, ro = [lerp(-2.5, -1.7, back) - 0.03 * Math.max(0, x), y, lerp(9.1, 10.4, back) - 0.10 * Math.max(0, x - 1.2)], tx0 = -0.28, yaw = Math.atan2(tx0 - ro[0], ro[2]);
        const a = 2.55 + 0.25 * Math.sin(t * 0.6), k = 0.42, ld = [Math.cos(a) * Math.cos(k), Math.sin(a) * Math.cos(k), Math.sin(k)], lp = [540, 900];
        I.film(G, { t, ray: 0, lp, vig: 0.5 }, () => { G.use("ic_wall", { ...I.nth(G, t), sd: tx, ro, ld, yp: [yaw, 0], sz: [TW, top], sl: [0, SLOT.y, SLOT.w / 2, SLOT.h / 2], fl: 1270, cy: 860, key, open, gold: open * 1.4, rim, dk: 0.94 * (1 - sm(pr(t, w.hush, w.hit))), nT: t, nc: [I.EM[0] + 0.02, I.EM[1], I.EM[2]] }); G.full(); });
      } };
    } });
})();

/* ================= unmask: the film's own iron mask, raked by a moving light; its nine plates unlock and swing open. No face: a dark hollow, and two words in gold =================
   Everything below is measured in the pixels of the picture (2100 x 2600, cut out): the outlines follow the seams that are drawn in it, the depth is made by hand. */
(() => {
  const I = window.IRON, { W, H, sm, s5, pr, lerp, clamp } = I, still = () => [0, 0, 0, 0];
  const PW = 2100, PH = 2600, X0 = 1010, Y0 = 560, FL = 2470, TH = 17, DEEP = 250; // the middle of the mask; the lens; how thick a plate is; how far behind the mask the words hang
  const P = {
    outL: [795,577, 818,561, 842,555, 866,560, 888,572, 904,586, 890,610, 881,632, 884,690, 888,740, 890,808, 840,806, 806,792, 796,700],
    outR: [1124,568, 1145,548, 1172,534, 1205,529, 1240,535, 1264,552, 1272,640, 1268,752, 1210,782, 1170,797, 1166,752, 1160,706, 1158,650, 1152,606, 1140,588],
    cheekL: [796,436, 815,432, 838,419, 862,413, 890,420, 925,434, 950,440, 974,440, 984,430, 976,465, 966,500, 950,533, 925,562, 904,586, 888,572, 866,560, 842,555, 818,561, 795,577, 786,520],
    cheekR: [1033,436, 1050,437, 1085,430, 1118,416, 1145,402, 1175,396, 1205,406, 1226,413, 1242,421, 1262,498, 1264,552, 1240,535, 1205,529, 1172,534, 1145,548, 1124,568, 1106,551, 1084,528, 1064,512, 1052,480, 1042,450],
    browL: [935,262, 860,275, 812,330, 798,390, 796,436, 815,432, 838,419, 862,413, 890,420, 925,434, 950,440, 974,440, 984,430, 990,408, 986,394, 976,372, 965,345, 956,318, 948,300],
    browR: [1062,262, 1130,272, 1184,304, 1220,358, 1242,421, 1226,413, 1205,406, 1175,396, 1145,402, 1118,416, 1085,430, 1050,437, 1033,436, 1024,418, 1020,396, 1024,376, 1036,354, 1046,330, 1054,300],
    nose: [935,262, 1062,262, 1054,300, 1046,330, 1036,354, 1024,376, 1020,396, 1024,418, 1033,436, 1042,450, 1052,480, 1064,512, 1074,545, 1070,558, 1040,572, 1000,583, 968,570, 953,555, 957,528, 966,500, 976,465, 984,430, 990,408, 986,394, 976,372, 965,345, 956,318, 948,300],
    lip: [966,500, 957,528, 953,555, 968,570, 1000,583, 1040,572, 1070,558, 1074,545, 1064,512, 1084,528, 1106,551, 1124,568, 1140,588, 1152,606, 1158,650, 1160,706, 1140,702, 1130,695, 1120,672, 1108,650, 1080,641, 1040,636, 1000,637, 965,644, 943,652, 932,676, 921,705, 905,718, 887,727, 884,690, 881,632, 890,610, 904,586, 925,562, 950,533],
    chin: [887,727, 905,718, 921,705, 932,676, 943,652, 965,644, 1000,637, 1040,636, 1080,641, 1108,650, 1120,672, 1130,695, 1140,702, 1160,706, 1166,752, 1170,797, 1120,810, 1060,820, 1000,824, 940,820, 890,808, 888,740],
  }, EYES = [[837,457, 880,452, 930,454, 954,456, 952,474, 936,484, 890,490, 838,496], [1062,458, 1080,444, 1130,428, 1188,422, 1196,440, 1200,462, 1160,472, 1110,478, 1072,476]],
    HOLE = [960,148, 905,158, 880,200, 838,243, 800,290, 772,335, 758,390, 752,470, 748,560, 742,650, 732,720, 745,790, 800,806, 890,812, 1000,826, 1120,812, 1180,798, 1268,762, 1320,752, 1322,690, 1306,620, 1288,560, 1266,495, 1244,430, 1224,372, 1192,312, 1150,262, 1108,220, 1060,176, 1010,152],
    CLOTH = [960,120, 880,150, 760,300, 690,520, 660,760, 520,960, 520,1080, 700,1200, 1000,1090, 1080,1000, 1320,1040, 1380,1160, 1700,960, 1560,820, 1480,760, 1380,560, 1290,330, 1180,210, 1060,140];
  // hinge (two points), how far it opens, when, and the lock that goes first
  const HOW = { outL: [[797, 580, 800, 800], 142, 0.0, 0.40], outR: [[1268, 560, 1266, 770], 142, 0.05, 0.47], cheekL: [[790, 440, 792, 575], 124, 0.10, 0.58], cheekR: [[1258, 430, 1264, 550], 124, 0.15, 0.64], chin: [[890, 812, 1168, 802], 97, 0.12, 0.76], browL: [[802, 430, 866, 272], 122, 0.20, 0.52], browR: [[1236, 416, 1126, 270], 122, 0.25, 0.70], lip: [[930, 262, 1064, 262], 80, 0.20, 0.82], nose: [[930, 262, 1064, 262], 84, 0.26, 0.88] };
  const NAMES = Object.keys(P), round = (p) => { let q = []; for (let i = 0; i < p.length; i += 2) q.push([p[i], p[i + 1]]); for (let k = 0; k < 2; k++) { const r = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; r.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }); q = r; } return q; };
  // signed distance to an outline (< 0 inside)
  const dist = (q, x, y) => { let m = 1e9, s = 1; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const ax = q[j][0], ay = q[j][1], ex = q[i][0] - ax, ey = q[i][1] - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), dx = wx - ex * t, dy = wy - ey * t; m = Math.min(m, dx * dx + dy * dy); if ((ay > y) !== (q[i][1] > y) && x < (ex * (y - ay)) / ey + ax) s = -s; } return s * Math.sqrt(m); };
  const g1 = (v, m, s) => Math.exp(-(((v - m) / s) ** 2));
  // the head, by hand: a round shell, the ridge of the nose, brows that stand out, eyes that lie deep, the heavy chin
  const shell = (x, y) => { const u = clamp((x - 1028) / 300, -1, 1); let z = 185 * Math.pow(1 - u * u, 0.85) - 70 * ((y - 560) / 300) ** 2; const xn = 1003 + (y - 440) * 0.05, k = clamp((y - 436) / 120, 0, 1), wn = lerp(20, 62, k); if (y > 425 && y < 590) z += lerp(16, 74, k) * Math.max(0, 1 - Math.abs(x - xn) / wn) ** 0.85 * sm((590 - y) / 26) * sm((y - 425) / 20); return z + 30 * g1(x, 1010, 95) * g1(y, 758, 46) + 18 * g1(x, 1012, 120) * g1(y, 610, 40) - 24 * g1(x, 1018, 78) * g1(y, 668, 14); };
  const LIFT = { browL: 16, browR: 16, nose: 9, outL: 12, outR: 12, lip: 4, chin: 6, cheekL: 0, cheekR: 0 };
  const EASE = (p) => { p = clamp(p, 0, 1); return 1 - Math.pow(1 - p, 2.7) * (1 - 0.15 * Math.sin(p * 3.14)); };
  WOW.add("unmask", { build: 3.6, ring: false, shake: 0.8, flash: 0, camera: still, energy: () => 0, caption: false,
    sound(w, S) { const n = w.hush - w.from, a = Math.max(0.05, w.from); S(a, "pedal", w.hush - a - 0.05, 0.6); NAMES.forEach((k, i) => { if (i % 2 === 0 || i === 7) S(w.from + n * HOW[k][3], "ironlock", 0.8, 0.45 + 0.35 * HOW[k][3]); });
      if (/bell/i.test(w.args[2] || "")) { S(w.hit, "deskbell", 2.6, 1); S(w.hit + 0.06, "ironcreak", 1.1, 0.4); } else { S(w.hit, "impact", 1.5, 1); S(w.hit, "ironlock", 0.9, 1); S(w.hit + 0.02, "ironcreak", 1.1, 0.8); S(w.hit + 0.9, "deskbell", 2.2, 0.5); } S(w.hit + 0.15, "choir", Math.max(2, w.to - w.hit + 0.4), 0.6); },
    async make(w, G) {
      const { gl } = I.kit(G), m = /^pic\s*(\d+)$/i.exec(w.args[0] || ""), img = m && K.IMG[m[1]]; if (!img) throw new Error('[wow unmask]: write "| pic 101 | HOTEL WORKER" and list the cut-out mask under IMAGES'); const im = new Image(); im.src = img.src; await im.decode(); if (Math.abs(im.naturalWidth / im.naturalHeight - PW / PH) > 0.01) throw new Error("[wow unmask]: the plates are drawn for the 2100 x 2600 cut-out of the mask (pages/src/mask-cut.png)");
      const words = (w.args[1] || "HOTEL WORKER").split(/\s+/), pt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.getExtension("OES_texture_float_linear");
      // two maps: the figure (depth, cloth or metal, the hollow of the hood) over the whole picture, and the plates (nine distances, depth, eyes) over the head
      const Q = NAMES.map((k) => round(P[k])), qe = EYES.map(round), qh = round(HOLE), qc = round(CLOTH), bw = PW / 4, bh = PH / 4, B = new Float32Array(bw * bh * 4);
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const x = i * 4 + 2, y = j * 4 + 2, dh = y < 1000 ? dist(qh, x, y) : 200, dc = y < 1260 ? dist(qc, x, y) : 200, cloth = sm((14 - dc) / 28);
        let z = -150 + 150 * g1(x, 900, 520) * sm((y - 760) / 500); // chest
        const hood = dh < 0 ? -150 * (1 - Math.exp(dh / 45)) + 60 : 60 - 0.42 * dh - 0.0009 * dh * dh * sm((1000 - y) / 400); z = lerp(z, Math.max(hood, -230) + 26 * Math.sin(x * 0.021 + y * 0.034) * sm((y - 800) / 80), cloth);
        z += 230 * sm((x - 1395 - 0.10 * Math.abs(y - 560)) / 130) * sm((1900 - y) / 300) * (1 - cloth); const o = (j * bw + i) * 4; B[o] = z; B[o + 1] = cloth; B[o + 2] = dh; B[o + 3] = 0; }
      const BX = 760, BY = 236, bw2 = 270, bh2 = 306, A1 = new Float32Array(bw2 * bh2 * 4), A2 = A1.slice(), A3 = A1.slice(); for (let j = 0; j < bh2; j++) for (let i = 0; i < bw2; i++) { const x = BX + i * 2 + 1, y = BY + j * 2 + 1, o = (j * bw2 + i) * 4; let lift = 0, near = 99; Q.forEach((q, k) => { const d = dist(q, x, y); (k < 4 ? A1 : k < 8 ? A2 : A3)[o + (k % 4)] = d; if (d < near) { near = d; lift = LIFT[NAMES[k]]; } }); const e = Math.min(dist(qe[0], x, y), dist(qe[1], x, y)), s = near < 0 ? 1 - Math.exp(near / 5) : 0; A3[o + 1] = shell(x, y) + (lift + 7) * s - 7 - 26 * sm((14 - e) / 22); A3[o + 2] = e; }
      const T = (d, a, b) => I.mkTex(gl, a, b, gl.RGBA16F, gl.RGBA, gl.FLOAT, d), bm = T(B, bw, bh), m1 = T(A1, bw2, bh2), m2 = T(A2, bw2, bh2), m3 = T(A3, bw2, bh2), box = [BX, BY, bw2 * 2, bh2 * 2];
      const mesh = (v, ix) => { const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW); return { va, n: ix.length }; };
      const sheet = (v, ix, x0, y0, x1, y1, st, s, kind) => { const nx = Math.ceil((x1 - x0) / st), ny = Math.ceil((y1 - y0) / st), b = v.length / 4; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(Math.min(x1, x0 + i * st), Math.min(y1, y0 + j * st), s, kind); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i; ix.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } };
      const body = (() => { const v = [], ix = []; sheet(v, ix, 0, 100, PW, PH, 10, 0, 3); return mesh(v, ix); })();
      const plates = Q.map((q) => { const v = [], ix = [], xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), bb = [Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3]; sheet(v, ix, ...bb, 5, 0, 0); sheet(v, ix, ...bb, 8, 1, 1); const edge = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k < n; k++) edge.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }); const b0 = v.length / 4; edge.forEach((e) => v.push(e[0], e[1], 0.05, 2, e[0], e[1], 1, 2)); edge.forEach((_, i) => { const a = b0 + i * 2, b = b0 + ((i + 1) % edge.length) * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); }); return { ...mesh(v, ix), c: [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2] }; });
      const inner = mesh([-430, 640, 0, 0, 430, 640, 0, 0, -430, -430, 0, 0, 430, -430, 0, 0], [0, 1, 2, 1, 3, 2]);
      // the words: one distance field, every row as wide as the others
      const TW = 1240, WD = 570, row = I.canvas(TW, 1000, (g) => { g.fillStyle = "#fff"; let y = 20; const FO = { weight: 900, stretch: "expanded" }; for (const s of words) { I.face(g, 100, FO); const a = g.measureText(s), z = Math.min(1200 / (a.actualBoundingBoxRight + a.actualBoundingBoxLeft), 3.6) * 100; I.face(g, z, FO); const b = g.measureText(s), cap = z * 0.72; g.fillText(s, (TW - (b.actualBoundingBoxRight - b.actualBoundingBoxLeft)) / 2, y + cap); y += cap + 62; } g.canvas._h = Math.ceil(y - 62 + 20); }), rh = row._h, cut = I.canvas(TW, rh, (g) => g.drawImage(row, 0, 0)), qd = I.smooth(I.distance(cut), 2, 1), wt = I.mkTex(gl, TW, rh, gl.R16F, gl.RED, gl.FLOAT, qd.d);
      const VS = I.LIB.slice(0, 0) + `layout(location=0) in vec4 a;uniform sampler2D bm,m3;uniform vec4 box;uniform vec3 cam,hp,ha,push;uniform vec2 yp,jit;uniform float fl,cy,ang,flat_;out vec3 wp;out vec2 px;flat out float kind;out float sd_;
        mat3 look(float yaw,float pitch){float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);return mat3(a,0.,b,0.,1.,0.,-b,0.,a)*mat3(1.,0.,0.,0.,c,d,0.,-d,c);}
        void main(){vec3 p;px=a.xy;kind=a.w;sd_=a.z;if(flat_>.5)p=vec3(a.xy,-${DEEP}.);else{float z=a.w>2.5?textureLod(bm,a.xy/vec2(${PW}.,${PH}.),0.).r:textureLod(m3,(a.xy-box.xy)/box.zw,0.).g;p=vec3(a.x-${X0}.,${Y0}.-a.y,z-a.z*${TH}.);if(a.w<2.5){vec3 q=p-hp;float c=cos(ang),s=sin(ang);q=q*c+cross(ha,q)*s+ha*dot(ha,q)*(1.-c);p=q+hp+push;}}
          wp=p;vec3 v=transpose(look(yp.x,yp.y))*(p-cam);float w=-v.z;gl_Position=vec4((v.x*fl-jit.x*w)/${W / 2}.,w+2.*(v.y*fl-(cy+jit.y)*w)/${H}.,w*(6000.+25.)/(6000.-25.)-2.*6000.*25./(6000.-25.),w);}`;
      const PIC = `uniform sampler2D pic;const vec2 PS=vec2(${PW}.,${PH}.);
        vec4 fine(vec2 p){vec2 u=p-.5,f=fract(u);u=floor(u)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(u-1.)/PS,t3=(u+2.)/PS,t12=(u+w2/w12)/PS;
          vec4 c=(textureLod(pic,vec2(t12.x,t0.y),0.)*w12.x*w0.y+textureLod(pic,vec2(t0.x,t12.y),0.)*w0.x*w12.y+textureLod(pic,t12,0.)*w12.x*w12.y+textureLod(pic,vec2(t3.x,t12.y),0.)*w3.x*w12.y+textureLod(pic,vec2(t12.x,t3.y),0.)*w12.x*w3.y);return max(c/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),0.);}
        float lm(vec2 p,float l){vec4 c=textureLod(pic,p/PS,l);return dot(c.rgb,vec3(.3,.55,.15))*c.a;}
        uniform vec3 cam,kp,kc;uniform float key,amb,rim,warm,nT;
        // the light that wanders: a lamp in front of him, never the whole face at once
        vec3 lamp(vec3 wp,vec3 n,vec3 v,float lum,float rough){vec3 l=kp-wp;float d=length(l);l/=d;float at=1./(1.+pow(d/620.,2.6));float df=max(0.,dot(n,l)),sp=pow(max(0.,dot(n,normalize(l+v))),rough);return kc*key*at*(df*(.06+1.9*lum)+sp*(.02+1.1*lum));}
        vec3 gold(vec3 wp,vec3 n,vec3 v,float a,float sh){vec3 l=vec3(0.,-10.,-150.)-wp;float d=length(l);l/=d;float at=1./(1.+pow(d/250.,2.2));return vec3(1.,.55,.19)*warm*at*(max(0.,dot(n,l))*a*3.+pow(max(0.,dot(n,normalize(l+v))),16.)*sh);}`;
      const LIBV = I.LIB; G.program("um_body", VS, LIBV + PIC + `in vec3 wp;in vec2 px;flat in float kind;in float sd_;uniform sampler2D bm;uniform float low;out vec4 o;
        float z(vec2 p){return textureLod(bm,p/PS,0.).r;}
        void main(){vec4 c=fine(px);vec4 b=textureLod(bm,px/PS,0.);if(c.a<.02||b.b<-11.)discard;vec3 lin=pow(min(c.rgb,1.),vec3(2.2));float lum=dot(lin,vec3(.3,.55,.15));
          float near=textureLod(pic,px/PS,4.6).a*.55+textureLod(pic,px/PS,3.2).a*.45,edge=1.-smoothstep(.35,.98,near);
          vec2 g=vec2(z(px+vec2(6.,0.))-z(px-vec2(6.,0.)),z(px-vec2(0.,6.))-z(px+vec2(0.,6.)))/12.;float e=1.6;vec2 bu=vec2(lm(px+vec2(e,0.),1.2)-lm(px-vec2(e,0.),1.2),lm(px-vec2(0.,e),1.2)-lm(px+vec2(0.,e),1.2));vec3 n=normalize(vec3(-g*.9-bu*1.5,1.)),v=normalize(cam-wp);
          vec3 tint=mix(mix(lin,vec3(lum)*vec3(.88,1.,.93),.55),mix(lin*vec3(.7,1.,.8),lum*vec3(.16,.62,.34),.72),b.g);tint*=mix(1.,.42,edge*b.g); // the pale edge of the cloth is only light: it takes the light of the room
          vec3 k=tint*amb*vec3(.72,1.,.86)+lamp(wp,n,v,lum,14.)*mix(vec3(1.),vec3(.34,.8,.52),b.g);
          k+=mix(EM,HI,.25)*rim*pow(edge,1.6)*(.35+.9*vn(px*.05))*(.10+.9*lum+.10*vn(px*.35))*smoothstep(1500.,700.,px.y+.25*abs(px.x-1010.));
          float inn=exp(-max(b.b,0.)/34.)*smoothstep(800.,690.,px.y);k+=gold(wp,normalize(mix(n,vec3((1010.-px.x)/300.,(px.y-560.)/420.,.8),.8*b.g)),v,.020*inn*(.4+vn(px*.4)*.5+lum*3.)+.7*lum*(1.-b.g),.6*(1.-b.g)*lum)*smoothstep(-9.,14.,b.b);k*=smoothstep(-11.,-3.,b.b);k=k/(1.+.45*k);
          float dn=smoothstep(900.,1750.,px.y);k*=mix(1.,low,dn);k=mix(k,EM*.010,.55*dn);float a=smoothstep(.10,.75,c.a);o=vec4(k*a,a);}`);
      G.program("um_plate", VS, LIBV + PIC + `in vec3 wp;in vec2 px;flat in float kind;in float sd_;uniform sampler2D m1,m2,m3;uniform vec4 box;uniform vec3 ha;uniform float ang,id,open,blind,seam,swing;out vec4 o;
        vec4 ds(vec2 u,sampler2D s){return textureLod(s,u,0.);}
        float edge(vec2 u){int k=int(id+.5);vec4 a=k<4?textureLod(m1,u,0.):k<8?textureLod(m2,u,0.):textureLod(m3,u,0.);return a[k%4];}
        float z(vec2 p){return textureLod(m3,(p-box.xy)/box.zw,0.).g;}
        vec3 rot(vec3 q){float c=cos(ang),s=sin(ang);return q*c+cross(ha,q)*s+ha*dot(ha,q)*(1.-c);}
        void main(){vec2 u=(px-box.xy)/box.zw;float d=edge(u),eye=textureLod(m3,u,0.).b;if(kind<1.5&&d>mix(1.6,-.4,seam))discard;if(kind<1.5&&eye<0.&&swing>.001)discard;vec3 v=normalize(cam-wp);
          vec2 g=vec2(z(px+vec2(2.5,0.))-z(px-vec2(2.5,0.)),z(px-vec2(0.,2.5))-z(px+vec2(0.,2.5)))/5.;vec3 k;
          if(kind<.5){vec4 c=fine(px);vec3 lin=pow(min(c.rgb,1.),vec3(2.2));float lum=dot(lin,vec3(.3,.55,.15)),e=1.1;
            // the painted dents become real ones, and below them the finest grain of forged iron
            vec2 bu=vec2(lm(px+vec2(e,0.),.4)-lm(px-vec2(e,0.),.4),lm(px-vec2(0.,e),.4)-lm(px+vec2(0.,e),.4));vec2 gr=vec2(vn(px*vec2(2.7,1.1))-vn(px*vec2(2.7,1.1)+vec2(.8,0.)),vn(px*vec2(1.1,2.7)+9.)-vn(px*vec2(1.1,2.7)+vec2(9.,9.8)));
            vec3 n=normalize(rot(normalize(vec3(-g*1.05-bu*2.3-gr*.09,1.))));float fr=pow(1.-max(0.,dot(n,v)),4.);
            k=lum*vec3(.90,1.,.95)*amb*(.93+.14*vn(px*2.3))+lamp(wp,n,v,lum,34.);k+=mix(EM,SIL,.3)*fr*rim*.10*(.2+lum);
            float b=smoothstep(-5.5,-.6,d);k+=vec3(.9,1.,.95)*b*seam*(.05+.06*key)*lum*2.; k*=1.-.80*seam*smoothstep(-1.6,.4,d);
            if(eye<1.5)k*=1.-blind*smoothstep(1.5,-1.,eye);
            k*=mix(1.,.45,smoothstep(.2,1.6,swing));k=k/(1.+.45*k);}
          else{vec3 n=rot(kind<1.5?normalize(vec3(g*.9,-1.)):vec3(0.,0.,1.));if(kind>1.5){vec3 dx=dFdx(wp),dy=dFdy(wp);n=normalize(cross(dx,dy));}if(dot(n,v)<0.)n=-n;float e=2.,r1=fb2(px*.03),r2=fb2(px*.11);vec2 du=vec2(fb2(px*.03+vec2(e*.03,0.))-r1,fb2(px*.03+vec2(0.,e*.03))-r1)/e;n=normalize(n+rot(vec3(-du.x,du.y,0.))*7.);float al=.004+.012*r1+.006*r2;k=vec3(.75,1.,.88)*al*.05*amb+gold(wp,n,v,al,.10+.60*r2*r1)*vec3(.72,.80,.95)+lamp(wp,n,v,al*.6,20.)*.5;if(kind>1.5)k=(k*1.5+vec3(1.,.66,.34)*warm*.028/(1.+pow(length(wp)/300.,3.)))*smoothstep(.0,.25,swing)+vec3(.02,.026,.023)*key*.1;else k*=.25+.75*smoothstep(-2.,-16.,d);}
          o=vec4(k,0.);}`);
      G.program("um_inner", VS, LIBV + `in vec3 wp;in vec2 px;flat in float kind;in float sd_;uniform sampler2D wt;uniform vec3 cam;uniform vec2 sz;uniform float open,nT,x,sweep;uniform sampler2D bm;out vec4 o;
        float f(vec2 p){vec2 u=vec2(p.x/sz.x+.5,.5-p.y/sz.y);return (u.x<.002||u.x>.998||u.y<.002||u.y>.998)?9.:texture(wt,u).r*${(WD / TW).toFixed(5)}*1.0;}
        void main(){vec3 rd=normalize(wp-cam);vec2 hp_=cam.xy+rd.xy/-rd.z*(cam.z-20.),hx=vec2(hp_.x+1010.,560.-hp_.y);if(textureLod(bm,hx/vec2(2100.,2600.),0.).b>9.)discard;vec2 p=wp.xy-vec2(0.,-8.),st=rd.xy/-rd.z;vec3 c=vec3(0.);float r=length(p*vec2(.8,1.15));float haze=fog3(vec3(p*.008,nT*.16))*.8+.3;
          c=vec3(1.,.50,.15)*open*(.055*exp(-r*r/52000.)+.020*exp(-r*r/9000.))*haze; // what glows behind the words
          float side=0.,dd=0.;for(int i=1;i<=14;i++){float z=float(i)*2.4;if(f(p-st*(-z)*-1.)<0.){side=1.;dd=z;break;}}
          float a=f(p);float on=smoothstep(.5,-.5,a);
          if(side>.5&&on<.5){c=vec3(.95,.42,.10)*(.16+.10*vn(p*.6))*exp(-dd*.045)*open;}
          if(on>0.){float e=.9;vec2 g=vec2(f(p+vec2(e,0.))-f(p-vec2(e,0.)),f(p+vec2(0.,e))-f(p-vec2(0.,e)))/(2.*e);float bv=smoothstep(-4.6,-3.6,a);float n1=vn(p*vec2(.5,3.))-.5;vec3 n=normalize(vec3(g*bv*1.05+vec2(.02,.05)*n1+.10*(vec2(fb2(p*.05),fb2(p*.05+7.))-.45),1.));vec3 q=reflect(rd,n);
            float s=.05+1.5*exp(-pow((q.y-.70)/.22,2.))+.8*exp(-pow((q.x+.66)/.18,2.))+.12*exp(-pow((q.y+.6)/.25,2.));float br=.5+.5*fb2(vec2(p.x*.012+x*.12,p.y*.045));s+=.30*(1.-bv)*br*(.75+.5*sin(p.x*.006+1.2+x*.5));s+=1.1*exp(-pow((p.x*.9+p.y*.5-sweep)/60.,2.))*(.22+.78*bv);vec3 G=mix(vec3(.80,.38,.09),vec3(1.,.76,.38),clamp(s*.75,0.,1.));s*=.62+.62*smoothstep(-120.,130.,p.y);c=mix(c,G*s*open,on);}
          o=vec4(c,.75*smoothstep(420.,250.,r));}`);
      G.program("um_back", G.FULL, I.LIB + I.NAVE + `in vec2 uv;uniform vec3 ro;uniform vec2 yp,jit,hd;uniform float fl,cy,back,sd1;out vec4 o;void main(){vec2 f=vec2(uv.x-.5,uv.y-1.)*vec2(${W}.,${H}.)+jit;vec3 rd=normalize(look(yp.x,yp.y,0.)*vec3(f.x/fl,(f.y+cy)/fl,-1.));float t;vec3 c=nave(ro,rd,t);c+=nc*1.4*nb*beams(ro,rd,min(t,60.),h2(gl_FragCoord.xy+sd1*7.7));
          vec2 q=(vec2(uv.x,1.-uv.y)*vec2(${W}.,${H}.)-hd)/1000.;float r=length(q*vec2(1.,.8));float fg=fog3(vec3(q*2.2,nT*.12))+.35*fog3(vec3(q*5.+3.,nT*.2));c+=EM*back*(.62*exp(-r*r*6.5)+.16*exp(-r*1.9))*(.25+1.3*fg*fg);o=vec4(c,1.);}`);
      const NC = [I.EM[0] * 0.9 + 0.02, I.EM[1], I.EM[2]], INF = Q.map((q, i) => { const [h, deg, at, lk] = HOW[NAMES[i]], zz = (x, y) => shell(x, y) - TH, a = [h[0] - X0, Y0 - h[1], zz(clamp(h[0], 800, 1250), h[1]) * 0.55], b = [h[2] - X0, Y0 - h[3], zz(clamp(h[2], 800, 1250), h[3]) * 0.55]; let d = b.map((v, k) => v - a[k]); const L = Math.hypot(...d); d = d.map((v) => v / L); const c = plates[i].c, r = [c[0] - X0 - a[0], Y0 - c[1] - a[1], 0], tz = d[0] * r[1] - d[1] * r[0]; return { hp: a, ha: d, sg: tz > 0 ? 1 : -1, deg, at, lk }; });
      const n = w.hush - w.from;
      return { blur: (t) => (t > w.hit && t < w.hit + 0.95 ? 14 : 8), draw(t, x) {
        const p = pr(t, w.from, w.hit), hush = sm(pr(t, w.hush, w.hush + 0.3)), go = s5(pr(x, 0, 1.15)), hit = sm(pr(x, 0.02, 0.5)), D0 = 2600, D1 = 1500, near = lerp(D0, D1, sm(p * 0.92 + 0.02) * 0.55 + p * 0.45), dist = lerp(near, 1235, go) - 26 * Math.max(0, x - 0.8);
        const ang = lerp(-0.105, 0.05, sm(p)) * (1 - go), wy = lerp(lerp(-385, -120, sm(p)), -30, go), wx = lerp(26, 0, p) * (1 - go), cam = [wx + Math.sin(ang) * dist, wy, Math.cos(ang) * dist], yp = [-ang, 0], jt = I.nth(G, t), J = [jt.jit[0], jt.jit[1]], fl = FL, cy = H / 2;
        // the lamp goes from the left over the brow to the right; in the silence it leaves, at the hit the inside takes over
        const q = pr(t, w.from - 0.3, w.hush), kx = lerp(-560, 620, sm(q)), kp = [kx, 330 - 240 * Math.sin(q * 3.1), 470], key = (1 - 0.86 * hush) * (0.96 + 0.04 * Math.sin(t * 2.1)) * 1.35 * (1 - 0.6 * hit), U = { cam, yp, jit: J, fl, cy, pic: pt, bm, m1, m2, m3, box, kp, kc: [0.80, 1, 0.88], key, amb: lerp(0.95, 0.2, hush) * (1 - 0.35 * hit), rim: lerp(1.5, 0.5, hush) * (1 + 0.2 * hit), warm: hit * (1.5 + 1.6 * Math.exp(-3.2 * Math.max(0, x - 0.2)) + 0.05 * Math.sin(t * 3)), nT: t };
        const s0 = fl / dist, head = [W / 2 - (wx * 0) , H / 2 + wy * s0]; // the middle of the mask on the screen
        I.film(G, { t, ray: lerp(0.30, 0.10, hush) + 0.24 * hit, lp: [W / 2, lerp(head[1] - 230 * s0, head[1], hit)], len: 0.7, rayc: [lerp(0.6, 1, hit), lerp(1, 0.62, hit), lerp(0.8, 0.25, hit)], vig: 0.75 }, () => {
          G.use("um_back", { ...jt, ro: [Math.sin(ang) * 7, 2.6, 9 - p * 1.6 - go * 1.2], yp: [-ang * 0.8, 0], fl: 1500, cy: H / 2 + 250, hd: [W / 2 + ang * 900, head[1] - 150 * s0], back: lerp(0.62, 0.20, hush) * (1 - 0.5 * hit), nw: 0.22, nv: [-3, 6.5, 6.4, 8], nl: lerp(0.75, 0.3, hush), nb: lerp(1, 0.4, hush), nT: t, nc: NC }); G.full();
          gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
          const put = (o) => { gl.bindVertexArray(o.va); gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_INT, 0); };
          G.use("um_inner", { ...U, flat_: 1, wt, sz: [WD * (TW / 1200), (rh * WD) / 1200], open: sm(pr(x, 0.02, 0.35)), x, sweep: lerp(-520, 620, pr(x, 0.35, 1.7)) }); put(inner);
          Q.forEach((_, i) => { const f = INF[i], lk = w.from + n * f.lk, un = sm(pr(t, lk, lk + 0.09)), jolt = t > lk ? Math.exp(-15 * (t - lk)) * Math.sin((t - lk) * 70) : 0, sw = x > 0 ? EASE((x - f.at * 0.8) / 0.72) : 0, c = plates[i].c, r = [(c[0] - X0) / 260, (Y0 - c[1]) / 280], sp = 3.2 * un + 1.6 * jolt; G.use("um_plate", { ...U, id: i, hp: f.hp, ha: f.ha, ang: f.sg * ((sw * f.deg * Math.PI) / 180 + 0.006 * un), swing: sw * 2, push: [r[0] * sp, r[1] * sp + (NAMES[i] === "chin" ? -1500 * Math.max(0, x - 0.52) ** 2 : NAMES[i] === "nose" || NAMES[i] === "lip" ? 190 * s5(pr(x, 0.45, 1.3)) : 0), 5 * un + 3 * jolt], seam: un, blind: sm(pr(t, w.hush, w.hush + 0.26)), open: hit }); put(plates[i]); });
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); G.use("um_body", { ...U, low: 0.34, ang: 0 }); put(body); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
        });
      } };
    } });
})();

/* ================= overdub: a mountain range that is a voice; a front of light runs through it and every ridge rises anew ================= */
(() => {
  const I = window.IRON, { W, H, sm, s5, pr, lerp, clamp } = I, still = () => [0, 0, 0, 0];
  const MX = 640, MZ = 1024, SX = 1.25, SZ = 1.25; // two height maps (texels) and the size of a texel in metres: 800 m across, 1280 m along
  const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  /** one spoken take as land: every range that lies across the way is one stretch of the voice, drawn as sound is drawn: sharp peaks close together, high in a syllable, low in a breath */
  function take(seed, o) {
    const R = rnd(seed), h = new Float32Array(MX * MZ), n1 = (a) => { const q = Math.floor(a), f = a - q, g = (k) => { const v = Math.sin((k + seed * 13.1) * 127.1) * 43758.5453; return v - Math.floor(v); }; return lerp(g(q), g(q + 1), f * f * (3 - 2 * f)); };
    for (let z0 = 10, k = 0; z0 < MZ + 30; k++) { const P = new Float32Array(MX), Zs = new Float32Array(MX), W1 = new Float32Array(MX), syl = [], m = 4 + Math.floor(R() * 4); for (let i = 0; i < m; i++) syl.push([lerp(-0.36, 0.36, (i + 0.5 + (R() - 0.5) * 0.7) / m) * MX, lerp(16, 46, R()), lerp(0.35, 1, R())]);
      const w0 = lerp(o.w[0], o.w[1], R()); let x = -12, side = 0; const pk = []; while (x < MX + 12) { const c = x - MX / 2; let e = 0.10 + 0.10 * n1(x * 0.03 + k * 7); for (const q of syl) e = Math.max(e, q[2] * Math.exp(-(((c - q[0]) / q[1]) ** 2))); e *= 1 - 0.55 * sm((Math.abs(c) - 170) / 120); side = 1 - side; pk.push([x, o.high * e * (side ? lerp(0.7, 1, R()) : lerp(0.30, 0.62, R()))]); x += w0 * lerp(0.75, 1.3, R()); }
      let a = 0; for (let i = 0; i < MX; i++) { while (a < pk.length - 2 && pk[a + 1][0] < i) a++; const [xa, ya] = pk[a], [xb, yb] = pk[a + 1], u = clamp((i - xa) / (xb - xa), 0, 1), v = 0.42 * Math.min(ya, yb); P[i] = Math.max(v, ya * Math.pow(Math.max(0, 1 - u * 1.25), 1.35), yb * Math.pow(Math.max(0, 1 - (1 - u) * 1.25), 1.35)) + 0.9 * (n1(i * 0.9 + k) - 0.5); Zs[i] = z0 + 7 * Math.sin(i * 0.017 + k * 2.1) + 3 * n1(i * 0.09 + k * 5); W1[i] = 5 + P[i] * 0.30; }
      for (let j = Math.max(0, Math.floor(z0 - 42)); j < Math.min(MZ, z0 + 42); j++) for (let i = 0; i < MX; i++) { const d = Math.abs(j - Zs[i]) / W1[i], v = P[i] * Math.pow(Math.max(0, 1 - d / 2.1), 1.55); if (v > h[j * MX + i]) h[j * MX + i] = v; } z0 += lerp(o.step[0], o.step[1], R()); }
    return h; }
  WOW.add("overdub", { build: 3, ring: false, shake: 0.8, flash: 0, camera: still, energy: () => 0, caption: false,
    sound(w, S) { const n = w.hush - w.from; S(w.from + 0.05, "pedal", n - 0.1, 0.55); S(w.from + n * 0.35, "tapeback", n * 0.65 - 0.03, 0.75); S(w.hit, "impact", 1.6, 1); S(w.hit + 0.02, "landwave", 1.6, 0.95); S(w.hit + 0.35, "choir", Math.max(2, w.to - w.hit + 0.2), 0.75); },
    async make(w, G) {
      const { gl } = I.kit(G), A = take(11, { w: [7, 10], step: [30, 42], high: 50 }), B = take(47, { w: [5, 7.5], step: [26, 34], high: 86 });
      const D = new Float32Array(MX * MZ * 2); for (let i = 0; i < MX * MZ; i++) { D[i * 2] = A[i]; D[i * 2 + 1] = B[i]; } gl.getExtension("OES_texture_float_linear"); const tx = I.mkTex(gl, MX, MZ, gl.RG16F, gl.RG, gl.FLOAT, D);
      const lines = I.label(G, w.args[0] || "RECORDED AGAIN", { w: 890, h: 150, weight: 900, stretch: "expanded" });
      G.program("ic_land", G.FULL, I.LIB + `in vec2 uv;out vec4 o;uniform sampler2D hm;uniform vec3 ro,ld;uniform vec2 yp,jit;uniform float fl,cy,sd1,front,on,nT,moon,rise;
        vec2 two(vec2 p){return texture(hm,vec2(p.x/${(MX * SX).toFixed(1)}+.5,-p.y/${(MZ * SZ).toFixed(1)})).rg;}
        float nov(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){float v=1.-abs(vn(p)*2.-1.);s+=a*v*v;p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.48;}return s;}
        // behind the front the second take stands, in front of it the first one; on the line itself the ground is thrown up
        float mixk(float z){return on*smoothstep(-46.,34.,-(z-front)*-1.);}
        float land(vec2 p,float fine){vec2 h=two(p);float d=p.y-front;float m=on*smoothstep(38.,-60.,d);float up=1.-pow(1.-m,2.);float v=mix(h.r,h.g*(up+.22*sin(up*3.1416)),m);v+=on*34.*exp(-pow((d+6.)/20.,2.))*(.5+.8*vn(p*.045));float r=smoothstep(2.,30.,v);v+=(.35+r)*(3.6*(vn(p*.085)-.5)+(fine>.5?2.6*(nov(p*.10)-.45)*(.3+r)+.45*(vn(p*.9)-.5):1.2*(vn(p*.2)-.5)));return v;}
        void main(){vec2 f=vec2(uv.x-.5,uv.y-1.)*vec2(${W}.,${H}.)+jit;vec3 rd=normalize(look(yp.x,yp.y,0.)*vec3(f.x/fl,(f.y+cy)/fl,-1.));
          vec3 c;float t=.6,hit=0.,pv=0.,far=760.;float top=(170.-ro.y)/rd.y;float tm=rd.y>0.?min(far,top):far;t+=h2(gl_FragCoord.xy+sd1*3.3)*.5;float last=t;for(int i=0;i<120;i++){vec3 p=ro+rd*t;float d=p.y-land(p.xz,step(t,260.));if(d<.0012*t){hit=1.;break;}last=t;t+=max(d*.42,.012*t*.6);if(t>tm)break;}
          if(hit>.5){float a=last,b=t;for(int i=0;i<5;i++){float m=.5*(a+b);vec3 p=ro+rd*m;if(p.y<land(p.xz,step(m,260.)))b=m;else a=m;}t=b;}
          // the sky: night, the light behind the last ridges, and the front as it comes over the horizon
          float el=rd.y;vec3 sky=mix(nc_(),nc_(),0.)*0.;vec2 sp=vec2(rd.x,el);float ha=length(vec2(sp.x*1.1,(el-.02)*2.1));float cl=fb2(vec2(rd.x*2.2+nT*.012,el*7.-nT*.02));float cd=fb(vec2(rd.x*1.6+nT*.014,(el+.02)*9./(1.+3.*abs(el))-nT*.015));cd=smoothstep(.28,.72,cd);sky=(mix(EM,HI,.35)*(.85*exp(-ha*8.5)+.075*exp(-ha*2.6))+EM*.006)*mix(.35,1.5,cd)*moon+vec3(.0022,.0034,.003);sky+=mix(EM,HI,.35)*on*rise*exp(-abs(el-.01)*9.)*.55*exp(-abs(rd.x)*1.2);
          c=sky;float sh=1.;
          if(hit>.5){vec3 p=ro+rd*t;float e=max(.35,.0022*t);float fi=step(t,260.);vec3 n=normalize(vec3(land(p.xz-vec2(e,0.),fi)-land(p.xz+vec2(e,0.),fi),2.*e,land(p.xz-vec2(0.,e),fi)-land(p.xz+vec2(0.,e),fi)));
            float s=1.,q=2.5+2.*h2(gl_FragCoord.xy+sd1*9.1);for(int i=0;i<18;i++){vec3 r=p+ld*q;float d=r.y-land(r.xz,0.);s=min(s,.5+.5*d/(q*.05));if(s<0.)break;q+=max(3.2,d*.6);if(r.y>150.)break;}s=smoothstep(0.,1.,s);
            float st=.55+.9*fb2(p.xz*.12+p.y*.05),strat=.8+.4*vn(vec2(p.y*.55+vn(p.xz*.05)*6.,1.));float df=max(0.,dot(n,ld));vec3 v=-rd;float wet=pow(max(0.,dot(reflect(rd,n),ld)),22.);
            float d=p.z-front;float past=on*smoothstep(10.,-30.,d);vec3 lc=mix(mix(EM,SIL,.62)*.95,mix(HI,SIL,.45)*.95,past);
            float bk=max(0.,dot(n,normalize(vec3(-rd.x*.5,.34,-1.))));c=vec3(.050,.056,.053)*st*strat*(lc*df*s*3.4*moon+EM*.05*max(0.,n.y));c+=lc*wet*s*.16*st*moon;c+=mix(EM,mix(HI,SIL,.3),.45+.3*past)*pow(bk,1.6)*(.16+.30*past)*(.5+.8*st)*moon;c+=mix(EM,HI,.4)*pow(1.-max(0.,dot(n,v)),5.)*.18*(.6+past)*moon;
            // the front: light that stands in the ground along one line, and shines on every slope that looks at it
            float lit=exp(-pow(d/9.,2.));vec3 fl_=vec3(p.x*.4,30.,front)-p;float fd=length(fl_);c+=on*mix(EM,HI,.45)*(lit*2.6*(.35+.9*vn(p.xz*.16))+.95*max(0.,dot(n,fl_/fd))*st/(1.+pow(fd/52.,2.)));
            float fo=1.-exp(-pow(t/300.,1.7));float low=exp(-max(p.y,0.)*.060)*(1.-exp(-t*.012))*(.25+1.1*fog3(vec3(p.xz*.018,nT*.12)));vec3 air=(mix(EM,HI,.25)*(.42*exp(-ha*7.)+.055*exp(-ha*2.4))+EM*.004)*moon+vec3(.0015,.0025,.0022);c=mix(c,air,clamp(fo+low*.75,0.,1.));}
          // the haze takes the light of the front as a wall that passes
          if(on>.0){float tz=(front-ro.z)/rd.z;if(tz>0.&&tz<t){float y=ro.y+rd.y*tz;c+=mix(EM,HI,.3)*.55*exp(-max(0.,y-6.)*.030)*(.4+.9*fog3(vec3(ro.x+rd.x*tz,y,nT*30.)*.03))*smoothstep(4.,60.,tz);}}
          o=vec4(c,hit<.5?.8:0.);}`.replace("vec3 sky=mix(nc_(),nc_(),0.)*0.;", "vec3 sky;").replace("float mixk(float z){return on*smoothstep(-46.,34.,-(z-front)*-1.);}\n", ""));
      const FROM = -40, V0 = 46;
      return { blur: (t) => (t > w.hit && t < w.hit + 1 ? 12 : 8), draw(t, x) {
        const p = pr(t, w.from - 0.4, w.hit), hush = sm(pr(t, w.hush, w.hit)), z = FROM - V0 * (t - w.from) - 10 * hush * 0 - 14 * Math.max(0, x), xx = 9 * Math.sin((t - w.from) * 0.42), after = s5(pr(x, 0.25, 1.5));
        const ro = [xx, lerp(lerp(50, 66, sm(p)), 108, after), z], yaw = 0.05 * Math.cos((t - w.from) * 0.42), pitch = lerp(-0.13, -0.20, after);
        const front = x > 0 ? z - 560 * Math.pow(1 - clamp(x / 0.95, 0, 1), 1.35) + 200 * Math.max(0, x - 0.95) : z - 900, a = 2.75, el = 0.30, ld = [Math.cos(a) * Math.cos(el), Math.sin(el), -Math.sin(a) * Math.cos(el) * 0.9]; const L = Math.hypot(...ld);
        I.film(G, { t, ray: 0.10, lp: [W / 2, 800], len: 0.6, rayc: [0.5, 1, 0.75], vig: 0.6 }, () => { G.use("ic_land", { ...I.nth(G, t), hm: tx, ro, ld: ld.map((v) => v / L), yp: [yaw, pitch], fl: 1150, cy: 900, front, on: x > 0 ? 1 : 0, rise: Math.exp(-2.5 * Math.max(0, x)), moon: lerp(1, 0.42, hush) + (x > 0 ? 0.75 * sm(x / 0.6) : 0), nT: t }); G.full(); });
        I.text(G, lines, W / 2, 480, pr(x, 0.32, 0.78), I.SILVER.map((v) => v * 1.15), 1, lerp(0.90, 1, s5(pr(x, 0.3, 2.6))));
      } };
    } });
})();
