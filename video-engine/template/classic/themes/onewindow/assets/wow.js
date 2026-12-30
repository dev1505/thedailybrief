/* One window's own wow moments (core/wow.js draws the rest): plum evening, one coral light, a white balustrade, a crowd of phone lights.
     [wow windows ~4 hold=2.4 | pic 30]                  a whole house at night, window after window lights up; silence, all go out; the one balcony lights up
                                                         and the picture (or a word) stands in its light
     [wow pane ~3.6 hold=2.4 | pic 31 | BULLETPROOF]     a tall sheet of glass slides in front of the picture (or word) and locks; the second word stands
                                                         etched on it, below the picture (optional). Nothing breaks */
WOW.look({ bg: "#150c22", lo: "#5a2346", mid: "#ff9a5a", hi: "#ffe8d2", ink: "#fff3e8", accent: "#ff9a5a", font: "Baloo2", weight: 800, light: "pool", flash: 0.16 });
(() => {
  /* what both effects share: the evening, the balustrade, the crowd. s = pixels on the screen, y down, 0,0 = the middle of the free area */
  const WORLD = (G) => `uniform vec4 cam;uniform vec3 view;uniform vec3 cMid,cHi;uniform float T;const float CY=${(G.V ? -130 : -20).toFixed(1)};
    float H1(float n){return fract(sin(n*12.9898)*43758.5453);}float H2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float bx(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
    vec3 dusk(float v){vec3 a=vec3(.0065,.0032,.020),b=vec3(.024,.0075,.062),c=vec3(.075,.018,.085),d=vec3(.15,.036,.072);return mix(mix(a,b,smoothstep(0.,.4,v)),mix(c,d,smoothstep(.75,1.,v)),smoothstep(.35,.8,v));}
    /* the white balustrade: p from its top left, h high; returns its colour and how much it covers */
    vec4 balus(vec2 p,float h,float px){float v=p.y/h;if(v<-.02||v>1.02)return vec4(0.);float per=h*.58,u=(fract(p.x/per)-.5)*per/h,top=1.-smoothstep(.17,.17+px/h,v),bot=smoothstep(.86-px/h,.86,v),q=clamp((v-.17)/.69,0.,1.),r=.085+.055*sin(q*3.14159)*smoothstep(.1,.6,q)-.035*exp(-pow((q-.14)/.07,2.))-.03*exp(-pow((q-.88)/.05,2.));
      float a=max(max(top,bot),1.-smoothstep(r-px/h,r+px/h,abs(u)));a*=smoothstep(-px/h,0.,v)*(1.-smoothstep(1.,1.+px/h,v));float sh=mix(.62,1.,smoothstep(.13,-.10,u));vec3 c=vec3(.62,.50,.55)*mix(sh*(1.-.35*v),1.12-.5*smoothstep(.10,.17,v),top);c*=mix(1.,.72,bot);return vec4(c,a);}
    /* rows of heads and hands with phones; y0 = where the first row's heads are, z = size, on = how bright the phones are */
    vec3 crowd(vec3 col,vec2 s,float y0,float z,float gap,float on,vec3 lit){for(int k=0;k<4;k++){float fk=float(k),cw=70.*z*(1.+.20*fk),yk=y0+gap*fk*(1.+.12*fk),sx=s.x+(9.+3.*fk)*z*sin(T*(.55+.07*fk)+fk*2.1)+fk*431.,ci=floor(sx/cw);vec3 dk=mix(vec3(.018,.0075,.030),vec3(.0045,.0022,.009),fk/3.);float m=0.;vec3 li=vec3(0.);
        for(int o=-1;o<=1;o++){float i=ci+float(o),h=H1(i+fk*57.),h2=H1(i*1.7+fk*23.+4.);vec2 hc=vec2((i+.5+.3*(h-.5))*cw,yk+26.*z*(h2-.5)),d=vec2(sx,s.y)-hc;float r=cw*.27;m=max(m,1.-smoothstep(-1.5,1.5,length(d*vec2(1.12,1.))-r));m=max(m,1.-smoothstep(-2.,2.,length((d-vec2(0.,r*2.5))*vec2(.62,1.))-r*1.55));
          if(h>.42){float sd=h2>.5?1.:-1.;vec2 ph=vec2(sd*r*(1.3+.9*h2),-r*(1.9+1.8*H1(i*2.3+fk)))+vec2(3.*sin(T*.9+i),2.*sin(T*1.1+i*2.));vec2 q=d-ph;float ar=clamp((q.y)/(r*3.6),0.,1.);m=max(m,(1.-smoothstep(r*.24,r*.24+2.,abs(q.x+sd*r*.5*ar*ar)))*step(0.,q.y)*step(q.y,r*3.6));float e=length(q);float tw=.72+.28*sin(T*(1.+h)+i*2.4);li+=(cHi*1.9*exp(-e*e/(r*r*.055))+cMid*(.16*exp(-e/(r*.75))))*tw;}}
        m=max(m,smoothstep(yk+cw*.85,yk+cw*1.1,s.y));col=mix(col,dk+lit*(.5-.12*fk)*(1.-m*.0)*exp(-max(0.,s.y-yk+30.)/(60.*z)),m);col+=li*on*(1.-.10*fk);}return col;}\n`;
  const FEATHER = "float feather(vec2 u,vec2 px,float e){vec2 d=min(u,1.-u)*px;vec2 q=clamp(d/e,0.,1.);q=q*q*(3.-2.*q);return q.x*q.y;}\n";
  const PLANE = (G) => G.CAM + "in vec2 a;uniform vec3 pos;uniform vec2 size;out vec2 uv,sp;void main(){vec3 p=vec3(a*size*.5,0.)+pos;uv=a*.5+.5;vec4 q=proj(p);gl_Position=q;sp=vec2(q.x/q.w*view.x*.5,-q.y/q.w*view.y*.5);}";
  let done = false; const kit = (G) => {
    if (done) return; done = true;
    /* a picture with melted edges. gx = where the glass begins (screen x), away = how far behind the glass it has moved */
    G.program("ow_photo", PLANE(G), FEATHER + "in vec2 uv,sp;uniform sampler2D tx;uniform vec2 px;uniform float al,edge,gain,gx,far,cut;out vec4 o;void main(){float g=smoothstep(-1.5,1.5,sp.x-gx);vec2 u=uv;float rim=g*exp(-max(0.,sp.x-gx)/26.);u.x-=rim*.018;vec3 c=pow(textureLod(tx,u,0.).rgb,vec3(2.2)),b=pow(textureLod(tx,u,1.15).rgb,vec3(2.2));c=mix(c,b,far*g*.55);float l=dot(c,vec3(.3,.59,.11));vec3 k=mix(c,vec3(l),.16)*vec3(.80,.85,.98)+vec3(.006,.006,.012);c=mix(c,k,g*(.45+.55*far));float a=feather(uv,px,edge)*al*mix(1.,texture(tx,u).a,cut);o=vec4(c*gain*a,a);}");
    G.program("ow_etch", PLANE(G), "in vec2 uv,sp;uniform sampler2D tx;uniform vec2 px;uniform float al,wipe;uniform vec3 cHi,cMid;out vec4 o;float n(vec2 p){return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);}void main(){vec2 e=1.6/px;float a=texture(tx,uv).a,hi=texture(tx,uv+e).a-texture(tx,uv-e).a;float w=smoothstep(0.,.10,wipe*1.12-uv.x),fr=exp(-pow((wipe*1.12-uv.x-.03)/.035,2.));vec3 c=vec3(.80,.80,.88)*(.80+.20*n(sp*.7))*(1.-.10*uv.y)+max(hi,0.)*.75*cHi-max(-hi,0.)*.40;c+=cMid*fr*2.4;float k=a*w*al;o=vec4(max(c,0.)*k*.94,k*.94);}");
  };
  /* a cut-out (transparent png) is a person standing there: no melted frame, bigger, feet of the picture on the balustrade */
  const isCut = (q) => { if (!q.pic) return 0; const c = q.cv, x = c.getContext("2d"); return x.getImageData(2, 2, 1, 1).data[3] < 20 && x.getImageData(c.width - 3, 2, 1, 1).data[3] < 20 ? 1 : 0; };
  const fit = async (G, a, o) => { if (!/^pic\s*\d+$/i.test(a)) return G.text(a, { ...o, max: o.max || 420, lines: 3 }); const n = /\d+/.exec(a)[0]; let q = await G.pic(n, { res: 1.6, ...o }); if (isCut(q) && o.person) q = await G.pic(n, { res: 1.6, ...o.person }); q.cut = isCut(q); return q; };

  /* ================= windows: one after another they light up; one stays dark; then only that one ================= */
  WOW.add("windows", { build: 4, ring: false, shake: 0.35,
    sound(w, S) { const n = w.hush - w.from; let last = -1, k = 0; for (const [t] of plan(w)) { const p = (t - w.from) / n; if (t - last < lerp(0.11, 0.055, p)) continue; S(t, "lamp", 0.3, (0.55 + 0.35 * hash(k, 3)) * lerp(1, 0.62, p)); last = t; k++; } S(w.from + 0.2, "murmur", n - 0.2, 0.7); S(w.from + n * 0.35, "riser", n * 0.65, 0.42); S(w.hit, "lamp", 0.9, 1.3); S(w.hit, "impact", 1.5, 0.92); S(w.hit, "drop", 2.2, 0.75); S(w.hit + 0.01, "bloom", Math.max(2.4, w.to - w.hit + 0.5), 1.1); S(w.hit + 0.08, "shimmer", 2.4, 0.55); S(w.hit + 0.25, "murmur", Math.max(1.2, w.to - w.hit), 0.75); },
    async make(w, G) {
      kit(G); const { V, W, H, pr, sm, out5, lerp, C } = G, q = await fit(G, w.args[0] || "HERE", V ? { w: W * 0.93, h: 1090 } : { w: 1180, h: 736 }), dw = q.cut ? q.w + (V ? 60 : 200) : q.pic ? q.w - 4 : Math.max(q.w + 90, V ? 760 : 900), dh = q.pic ? q.h - 6 : V ? 900 : 660, CP = Math.max(V ? 560 : 520, dw / 2 + 130), RY = (dh + 330) / 2, NC = V ? 4 : 6, NR = 5;
      const lk = document.createElement("canvas"); lk.width = 12; lk.height = 10; const lx = lk.getContext("2d"), I = lx.createImageData(12, 10); plan(w).forEach(([t, i, j]) => { const v = Math.round(65535 * clamp((t - w.from) / (w.hush - w.from), 0, 1)); I.data.set([v >> 8, v & 255, Math.floor(hash(i * 13 + j, 5) * 255), 255], (j * 12 + i) * 4); }); lx.putImageData(I, 0, 0); const gl = G.gl, ltx = G.texture(lk);
      G.program("ow_house", G.FULL, WORLD(G) + `in vec2 uv;uniform sampler2D lk;uniform vec2 door,cell,num;uniform float t0,len,x,hush,on;uniform vec2 cap;out vec4 o;
        void main(){vec2 s=vec2((uv.x-.5)*view.x,(.5-uv.y)*view.y);float w=1.-cam.z/view.z;vec2 q=(s-vec2(0.,CY))*w;float cr=cos(cam.w),sr=sin(cam.w);vec2 p=vec2(cr*q.x+sr*q.y,-sr*q.x+cr*q.y)+cam.xy;float px=w*.9,hit=step(0.,x),L=hit*(1.-exp(-22.*max(x,0.)))*(1.+1.1*exp(-6.*max(x,0.)));
          float ground=cell.y*num.y,half_=cell.x*num.x;vec3 c=dusk(clamp((p.y+ground*1.15)/(ground*2.25),0.,1.));
          /* houses far away */
          {float bi=floor(p.x/1300.),bh=ground*(.18+.34*H1(bi+3.));vec2 g=vec2(p.x/150.,(p.y-ground)/170.),gi=floor(g),gf=fract(g);float in_=smoothstep(-8.,8.,p.y-(ground-bh));c=mix(c,vec3(.022,.008,.034),in_*.86);c+=cMid*.16*in_*step(.90,H2(gi))*step(.3,gf.x)*step(gf.x,.7)*step(.3,gf.y)*step(gf.y,.75);}
          float inH=(1.-smoothstep(-px,px,abs(p.x)-half_))*smoothstep(-px,px,p.y+ground+70.)*(1.-step(ground,p.y));
          vec2 cc=p/cell,ci=floor(cc);vec3 h=mix(vec3(.026,.012,.042),vec3(.040,.018,.056),clamp(p.y/ground*.5+.5,0.,1.));
          bool mid=ci.x>=-1.&&ci.x<1.&&ci.y>=-1.&&ci.y<1.;
          if(!mid){/* a window of the house */
            vec4 lt=texelFetch(lk,ivec2(clamp(ci+num,vec2(0.),num*2.-1.)),0);float tl=t0+len*(lt.r*255.*256.+lt.g*255.)/65535.,rx=T-tl,on_=step(0.,rx)*(1.-exp(-26.*max(rx,0.)))*(1.+1.5*exp(-7.*max(rx,0.)));on_*=mix(1.,.012,hush);on_*=mix(1.,.0,hit);
            vec2 f=(cc-ci-.5)*cell-vec2(0.,-.03*cell.y),hs=vec2(min(cell.x*.27,cell.y*.34),cell.y*.33);float d=bx(f,hs),in_=1.-smoothstep(-px,px,d),fr=1.-smoothstep(-px,px,d-16.);vec2 u=f/hs;
            float bar=min(min(abs(abs(f.x)-0.)-4.,abs(f.y+hs.y*.34)-4.),1e3),cu=smoothstep(.52,.70,abs(u.x)+.05*sin(u.y*3.+lt.b*20.+T*.6)),fold=.70+.30*sin(u.x*44.+u.y*2.);
            vec3 warm=mix(cMid,cHi,.10+.24*lt.b)*(.55+.75*lt.b)*mix(1.25,.62,smoothstep(-.9,1.,-u.y+abs(u.x)*.4));warm*=mix(1.,.50*fold,cu);vec3 gls=mix(vec3(.014,.009,.034),vec3(.034,.016,.055),u.y*.5+.5);
            vec3 z=gls+warm*on_*1.05;z=mix(z*.25+vec3(.012,.006,.018),z,smoothstep(-px,px,bar));h=mix(h,vec3(.055,.028,.070),fr);h+=cMid*on_*.20*exp(-max(d,0.)/(cell.y*.10))*(1.-fr)*smoothstep(.5,.40,abs(cc.x-ci.x-.5))*smoothstep(.5,.40,abs(cc.y-ci.y-.5));h=mix(h,z,in_);
            float sl=bx(f-vec2(0.,hs.y+24.),vec2(hs.x+44.,9.));h=mix(h,vec3(.085,.048,.092)+cMid*on_*.10,1.-smoothstep(-px,px,sl));}
          float slab=abs(p.y-(floor(cc.y+.5))*cell.y);if(!(abs(p.x)<cell.x&&abs(p.y)<cell.y*.9))h=mix(h,vec3(.058,.030,.072),1.-smoothstep(9.-px,9.+px,slab));
          /* the one balcony */
          {float d=bx(p,door*.5),in_=1.-smoothstep(-px,px,d),fr=1.-smoothstep(-px,px,bx(p-vec2(0.,-10.),door*.5+vec2(26.,24.)));vec2 u=p/door*2.;float out_=exp(-max(d,0.)/(door.y*.24));h+=cMid*vec3(1.,.72,.78)*L*.26*out_;h=mix(h,vec3(.075,.040,.092)+cMid*L*.20*out_,fr);
            vec3 z=mix(vec3(.012,.008,.032),vec3(.036,.016,.058),u.y*.5+.5);float bar=min(abs(p.x)-6.,abs(p.y+door.y*.30)-5.);z=mix(vec3(.010,.005,.016),z,mix(smoothstep(-px,px,bar),1.,hit));float r=length(u*vec2(.72,.62)-vec2(0.,.12));vec3 li=mix(cHi*1.05,mix(cMid,cHi,.35)*1.1,smoothstep(.15,.95,r));li=mix(li,cMid*1.05,smoothstep(.85,1.35,r));float cu=smoothstep(.86,.93,abs(u.x)+.02*sin(u.y*3.+T*.7))*(.62+.38*sin(u.x*90.));li*=mix(1.,.62,cu);z=mix(z,li,clamp(L,0.,1.))+li*max(0.,L-1.)*.6;h=mix(h,z,in_);
            float bw=min(cell.x-20.,door.x*.5+120.),bh=118.;vec2 b=vec2(p.x,p.y-door.y*.5-6.);if(abs(b.x)<bw){vec4 k=balus(b,bh,px);h=mix(h,h*.4,step(0.,b.y)*step(b.y,bh)*.8);vec3 kc=k.rgb*(vec3(.115,.085,.165)*mix(1.,.8,hush)+ (cMid*.75+cHi*.35)*L*exp(-pow(b.x/(door.x*.62),2.)));h=mix(h,kc,k.a);}
            float sb=bx(p-vec2(0.,door.y*.5+bh+18.),vec2(bw+26.,13.));h=mix(h,vec3(.075,.050,.090)+cMid*L*.22,1.-smoothstep(-px,px,sb));}
          c=mix(c,h,inH);
          float rf=1.-smoothstep(16.-px,16.+px,abs(p.y+ground+70.));c=mix(c,vec3(.085,.045,.095),rf*(1.-smoothstep(-px,px,abs(p.x)-half_-60.)));
          /* the street and the crowd: small under the house, and near when the light is on */
          float gy=ground/w+CY-cam.y/w;vec2 sc=vec2(s.x+cam.x/w,s.y);float lo=1.-hit;if(lo>.5&&s.y>gy-40.){vec3 st=mix(c,vec3(.020,.008,.028),smoothstep(gy-2.,gy+2.,s.y));c=crowd(st,sc,gy+30.,.55,${G.V ? "62." : "40."},.85*(1.-.7*hush),vec3(0.));}
          if(lo<.5){float up=1.-exp(-3.2*max(x,0.)),y1=view.y*.5+${G.V ? "60." : "70."}-${G.V ? "400." : "104."}*up;c=crowd(c,vec2(s.x,s.y),y1,${G.V ? "1.15" : ".95"},${G.V ? "92." : "44."},.95*up,cMid*.10*L);}
          c*=1.-.62*(1.-hit)*smoothstep(cap.x-70.,cap.x+20.,s.y+view.y*.5)*(1.-smoothstep(cap.y-20.,cap.y+70.,s.y+view.y*.5));
          c*=1.-.30*smoothstep(.55,1.05,length(uv-.5)*1.45)*(1.-.3*hit);o=vec4(c,1.);}`);
      const s0 = V ? 0.165 : 0.150, s1 = V ? 0.40 : 0.40, sc = (t) => { const p = sm(pr(t, w.from, w.hush)) * 0.72 + 0.28 * pr(t, w.from, w.hush), x = t - w.hit; return x < 0 ? Math.exp(lerp(Math.log(s0), Math.log(s1), p) + 0.05 * sm(pr(t, w.hush, w.hit))) : lerp(s1 * 1.05, 1, out5(x / 0.62)) + 0.007 * x; };
      return { energy: () => 0.1, blur: (t) => (t < w.hush ? 5 : t < w.hit ? 2 : t < w.hit + 0.6 ? 14 : 3), camera: (t) => { const p = sm(pr(t, w.from, w.hush)), k = 1 - p; return [CP * (V ? 0.9 : 2.1) * k * (t < w.hit ? 1 : 0), (V ? 0.5 : 0.2) * RY * k * (t < w.hit ? 1 : 0), G.H * 1.15 * (1 - 1 / sc(t)), t < w.hush ? -0.035 * k : 0]; },
        draw(t, x) {
          G.use("ow_house", { ...G.cam(), cMid: C.mid, cHi: C.hi, T: t, lk: ltx, door: [dw, dh], cell: [CP, RY], num: [NC, NR], t0: w.from, len: w.hush - w.from, x, hush: sm(pr(t, w.hush, w.hush + 0.2)), cap: V ? [1280, 1480] : [905, 1030] }); gl.disable(gl.BLEND); G.full(); gl.enable(gl.BLEND);
          if (x >= 0) { const a = sm((x + 0.02) / 0.1), y = lerp(18, 0, out5(x / 0.7)) + (q.cut ? (dh - q.h) / 2 + 6 : 0); if (q.pic) { G.use("ow_photo", { ...G.cam(), pos: [0, y, 0], size: [q.w, q.h], px: [q.w, q.h], tx: q.tx, al: a, edge: q.cut ? 2 : Math.min(q.w, q.h) * 0.2, gain: 1 + (q.cut ? 0.5 : 1.1) * Math.exp(-7 * x), gx: 1e6, far: 0, cut: q.cut || 0 }); G.full(); } else G.plane(q, { y, a, col: [0.035, 0.006, 0.018] }); }
        } };
    } });
  const { lerp, clamp } = E, hash = (i, k = 1) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  /** when each window goes on: [time, column, row]; the k-th at the square root of k/N, so they come faster and faster */
  function plan(w) { if (w.plan) return w.plan; const V = K.$("#stage").clientWidth < K.$("#stage").clientHeight, NC = V ? 4 : 6, L = []; for (let j = 0; j < 10; j++) for (let i = 0; i < NC * 2; i++) if (!((i === NC - 1 || i === NC) && (j === 4 || j === 5))) L.push([hash(i * 13 + j * 7, 2), i, j]); L.sort((a, b) => a[0] - b[0]); const a = w.from + 0.35, n = w.hush - 0.12 - a; return (w.plan = L.map(([, i, j], k) => [a + n * Math.sqrt((k + 0.4) / L.length) * (0.985 + 0.015 * hash(k, 4)), i, j])); }

  /* ================= pane: a tall heavy sheet of glass slides in front and locks ================= */
  WOW.add("pane", { build: 3.6, ring: false, shake: 0.5, flash: 0.05,
    sound(w, S) { const n = w.hush - w.from; S(w.from + 0.05, "murmur", n + 0.02, 1); S(w.from + 0.25, "sheet", n - 0.27, 1); S(w.from + n * 0.5, "riser", n * 0.5, 0.22); S(w.hit, "lock", 1.8, 1); S(w.hit, "drop", 2.4, 0.8); S(w.hit + 0.12, "muffled", Math.max(1.4, w.to - w.hit + 0.2), 1); if (w.args[1]) S(w.hit + 0.2, "shimmer", 2.2, 0.5); },
    async make(w, G) {
      kit(G); const { V, W, H, pr, sm, out5, lerp, C } = G, word = w.args[1] ? G.text(w.args[1], { w: V ? 880 : 1180, h: V ? 230 : 160, max: V ? 220 : 160, lines: 1 }) : null, q = await fit(G, w.args[0] || "HERE", { ...(word ? (V ? { w: 1010, h: 1010 } : { w: 1150, h: 680 }) : V ? { w: 1010, h: 1130 } : { w: 1180, h: 760 }), person: V ? { w: 1060, h: 1120 } : { w: 1100, h: 830 } }), py = q.cut ? (V ? 665 : 420) - q.h / 2 : word ? (V ? -110 : -98) : V ? -20 : -30, box = V ? { x: 0, y: 14, w: 1000, h: 1330 } : { x: 0, y: -8, w: clamp(Math.max(q.w + 300, word ? word.w + 150 : 0), 1120, 1560), h: 880 }, wy = V ? 512 : 334, gl = G.gl;
      G.program("ow_pane", G.FULL, WORLD(G) + `in vec2 uv;uniform vec4 box;uniform float gx,x,lock_,al,vel,hush,layer,glow;uniform vec2 pc,face;out vec4 o;
        void main(){vec2 s=vec2((uv.x-.5)*view.x,(.5-uv.y)*view.y);float w=1.-cam.z/view.z;vec2 p=(s-vec2(0.,CY))*w+cam.xy;float bot=box.y+box.w*.5,hit=step(0.,x);
          if(layer<.5){float v=(s.y+view.y*.5)/view.y;vec3 c=dusk(v*1.05);vec2 d=(p-pc)/vec2(${G.V ? "760.,900." : "1050.,620."});c+=cMid*glow*.30*exp(-2.2*dot(d,d));
            /* the wall of the house behind, only just there */
            float wl=1.-smoothstep(-1.,1.,abs(p.x)-${G.V ? "900." : "860."});c=mix(c,c*.45+vec3(.012,.005,.018),wl*.72);
            float rt=bot-14.;vec2 b=vec2(p.x+7000.,p.y-rt);vec4 k=balus(b,${G.V ? "104." : "84."},1.);c=mix(c,c*.35,step(0.,b.y));c=mix(c,k.rgb*(vec3(.16,.11,.21)+cMid*glow*.62*exp(-pow(p.x/${G.V ? "520." : "760."},2.))),k.a);
            c=crowd(c,s,${G.V ? "view.y*.5-330." : "view.y*.5-62."},${G.V ? "1.15" : ".85"},${G.V ? "88." : "36."},.85*(1.-.55*hush*(1.-hit))*(1.-.25*lock_),cMid*.03);${G.V ? "" : "c*=1.-.74*(1.-hit)*exp(-pow(s.x/640.,4.))*exp(-pow((s.y-view.y*.5+92.)/62.,4.));"}o=vec4(c,1.);return;}
          /* the sheet: where it already is, thin light on its edges, the crowd's lights running over it */
          vec2 g=p-box.xy;g.x-=gx;float d=bx(g,box.zw*.5),in_=1.-smoothstep(-1.,1.,d);vec2 u=g/box.zw+.5;vec2 fd=(p-pc)/face;float keep=1.-exp(-pow(dot(fd,fd),1.4)*1.1);
          vec3 c=vec3(.050,.058,.095)*(.30+.30*u.y)*mix(.4,1.,keep);float a=.06*mix(.6,1.,keep);
          float sh=exp(-pow((u.x*1.0+u.y*.42-1.18-.05*sin(T*.4))*7.,2.))*.8+exp(-pow((u.x+u.y*.42-.10)*9.,2.))*.55;c+=vec3(.42,.45,.62)*sh*.16*keep;
          /* reflected phones: they stand still in the world, so they run over the moving sheet */
          vec3 r=vec3(0.);for(int k=0;k<2;k++){float z=k==0?92.:138.;vec2 rp=vec2(p.x-gx*(k==0?.55:.8)+float(k)*300.,p.y)/z,ri=floor(rp);for(int m=-1;m<=1;m++){vec2 ii=ri+vec2(float(m),0.);float h=H2(ii+float(k)*9.);if(h<.45)continue;vec2 c0=ii+vec2(.5+.5*(H2(ii+3.)-.5),.5+.5*(H2(ii+7.)-.5)),e=(rp-c0)*z;float st=1.+vel*2.2;e.x/=st;float l=length(e);r+=(cHi*1.5*exp(-l*l/18.)+cMid*.20*exp(-l/13.))/pow(st,.5);}}
          float low=smoothstep(.30,.95,u.y);c+=r*low*keep*mix(.85,.30,hush)*(1.-.35*lock_);
          /* edges: thick at the front, calm in the middle so that no line stands in a face */
          float mv=mix(1.,smoothstep(.16,.52,abs(u.y-.46)),${G.V ? ".80" : ".72"}),el=exp(-pow((g.x+box.z*.5-7.)/5.,2.))+.5*exp(-pow((g.x+box.z*.5-20.)/2.,2.)),er=exp(-pow((g.x-box.z*.5+6.)/4.,2.)),tb=exp(-pow((abs(g.y)-box.w*.5+5.)/3.5,2.));vec3 ec=vec3(.62,.70,.92);float fl=1.+2.4*exp(-5.*max(x,0.))*hit;c+=ec*(el*mv*mix(.12,.85,keep)+er*.38*mv+tb*.32)*fl*mix(1.,.42,lock_*(1.-exp(-2.5*max(x,0.))));
          /* two small clamps on the balustrade, and the shadow of the sheet on what is behind it */
          float cl=min(bx(g-vec2(-box.z*.32,box.w*.5-4.),vec2(46.,16.)),bx(g-vec2(box.z*.32,box.w*.5-4.),vec2(46.,16.)));c=mix(c,vec3(.24,.19,.27),1.-smoothstep(-1.,1.,cl));a=mix(a,1.,1.-smoothstep(-1.,1.,cl));
          o=vec4(c*in_,a*in_)*al;}`);
      const GAP = V ? 34 : 44, far = box.w + (V ? 160 : 260), slide = (t) => { const p = pr(t, w.from + 0.25, w.hush), e = p < 0.18 ? 0 : 0, k = 0.5 - 0.5 * Math.cos(Math.PI * Math.pow(p, 0.92)); return t < w.hit ? lerp(far, GAP, k) + e - 3 * sm(pr(t, w.hush, w.hit)) : lerp(GAP - 3, 0, out5((t - w.hit) / 0.075)); };
      const U = (t, x) => { const gx = slide(t), lk = x < 0 ? 0 : out5(x / 0.8); return { ...G.cam(), cMid: C.mid, cHi: C.hi, T: t, box: [box.x, box.y, box.w, box.h], gx, x, lock_: lk, al: 1, vel: clamp(Math.abs(slide(t + 0.02) - slide(t - 0.02)) / 40, 0, 1), hush: sm(pr(t, w.hush, w.hush + 0.2)), pc: [0, py], face: V ? [460, 470] : [520, 340], glow: (x < 0 ? lerp(1, 0.35, sm(pr(t, w.hush, w.hush + 0.2))) : lerp(1, 0.86, lk)) * (0.94 + 0.06 * Math.sin(t * 1.1)) }; };
      return { energy: () => 0.1, blur: (t) => (t < w.hush ? 6 : 4), camera: (t) => { const x = t - w.hit; return [0, 0, x < 0 ? lerp(-70, 0, sm(pr(t, w.from, w.hush))) : -24 * out5(x / 0.9) - 3 * x, 0]; },
        draw(t, x) {
          const u = U(t, x), lk = u.lock_, s = 1.0 - (q.cut ? 0.02 : 0.055) * lk, dim = x < 0 ? lerp(1, 0.72, u.hush) : lerp(0.98, 0.9, lk); gl.disable(gl.BLEND); G.use("ow_pane", { ...u, layer: 0 }); G.full(); gl.enable(gl.BLEND);
          const edge = u.gx - box.w / 2; if (q.pic) { G.use("ow_photo", { ...G.cam(), pos: [0, py + (q.cut ? (q.h * (1 - s)) / 2 : 0), 0], size: [q.w * s, q.h * s], px: [q.w, q.h], tx: q.tx, al: 1, edge: q.cut ? 2 : Math.min(q.w, q.h) * 0.19, gain: dim, gx: edge, far: lk, cut: q.cut || 0 }); G.full(); } else G.plane(q, { y: py, s, gain: dim * lerp(1, 0.8, lk) });
          G.use("ow_pane", { ...u, layer: 1 }); G.full();
          if (word && x > 0.04) { G.use("ow_etch", { ...G.cam(), pos: [0, wy, 0], size: [word.w, word.h], px: [word.w, word.h], tx: word.tx, al: 1, wipe: sm((x - 0.04) / 0.5), cHi: C.hi, cMid: C.mid }); G.full(); }
        } };
    } });
})();
