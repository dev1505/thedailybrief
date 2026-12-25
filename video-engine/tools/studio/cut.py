# cut.py RUN : pages/passages.txt → images/N.mp4 + poster. Natural speed, forward, own size: nothing slowed, reversed, sharpened or enlarged. Only passages that changed are cut again
# passages.txt: slot source start length [crowd|raw] [crop=x:y:w:h]     (crop in the source's own pixels: leaves out words written on a reel)
# cover.txt (optional): tags that replace a user name on a borrowed reel, in the source's own seconds and pixels, before the crop
#   style background ink font.woff2      then      source|* from to x y w h words…    ("crown" alone draws a small crown; * = every source not named itself)
import sys,subprocess as S,os,glob,json,threading
from concurrent.futures import ThreadPoolExecutor as P
R=sys.argv[1];HERE=os.path.dirname(os.path.abspath(__file__));FONTS=glob.glob(HERE+'/../../template/**/fonts',recursive=True)
def src(s):
    for d in ('media','drive','clips','.'):
        p=os.path.join(R,d,s)
        if os.path.isfile(p):return p
        g=[x for x in glob.glob(glob.escape(p)+'.*') if x.lower().endswith(('.mp4','.mov','.webm','.mkv'))]
        if g:return g[0]
    sys.exit(f'no source called {s} in media/ or drive/')
J=[]
for l in open(R+'/pages/passages.txt'):
    l=l.split()
    if l and l[0][0]!='#':J.append((l[0],src(l[1]),float(l[2]),float(l[3]),next((x[5:] for x in l[4:] if x.startswith('crop=')),'')))
C=[];ST=['#c8102e','#ffffff','archivonarrow.woff2']
if os.path.isfile(R+'/pages/cover.txt'):
    for l in open(R+'/pages/cover.txt'):
        l=l.split(None,7)
        if not l or l[0][0]=='#':continue
        if l[0]=='style':ST=' '.join(l[1:]).split();continue
        C.append((l[0],*map(float,l[1:7]),l[7].strip()))
def tag(w,h,words):
    from PIL import Image,ImageDraw,ImageFont
    k=4;W,H=int(w*k),int(h*k);o=f'{R}/pages/tags/{int(w)}x{int(h)}-{"".join(c for c in words if c.isalnum())}-{ST[0][1:]}.png'
    if os.path.isfile(o):return o
    os.makedirs(os.path.dirname(o),exist_ok=True);m=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(m)
    if words=='crown':
        d.ellipse((0,0,W-1,H-1),fill=ST[0]);x=lambda v:W*v;y=lambda v:H*v
        d.polygon([(x(.24),y(.70)),(x(.19),y(.33)),(x(.36),y(.49)),(x(.5),y(.24)),(x(.64),y(.49)),(x(.81),y(.33)),(x(.76),y(.70))],fill=ST[1]);d.rectangle((x(.24),y(.735),x(.76),y(.79)),fill=ST[1])
    else:
        d.rounded_rectangle((0,0,W-1,H-1),radius=H*.24,fill=ST[0]);p=next(f'{f}/{ST[2]}' for f in FONTS if os.path.isfile(f'{f}/{ST[2]}'));z=H*.74
        while True:
            f=ImageFont.truetype(p,int(z))
            try:f.set_variation_by_axes([800]) if len(f.get_variation_axes())==1 else f.set_variation_by_axes([{'Weight':a['maximum'],b'Weight':a['maximum']}.get(a['name'],a['default']) for a in f.get_variation_axes()])
            except Exception:pass
            b=d.textbbox((0,0),words,font=f)
            if b[2]-b[0]<W*.9 or z<20:break
            z*=.95
        d.text((W/2-(b[0]+b[2])/2,H/2-(b[1]+b[3])/2),words,font=f,fill=ST[1])
    t=f'{o}.{threading.get_ident()}.png';m.resize((int(w),int(h)),Image.LANCZOS).save(t);os.replace(t,o);return o
M=R+'/pages/cut.json';old=json.load(open(M)) if os.path.isfile(M) else {};new={}
def cut(j):
    n,s,a,l,cr=j;b=os.path.basename(s).split('.')[0];o=f'{R}/images/{n}';mine=[c for c in C if c[0]==b] or [c for c in C if c[0]=='*'];T=[c for c in mine if c[1]<a+l and c[2]>a]
    if cr:X,Y,W,H=map(float,cr.split(':'));T=[c for c in T if c[3]<X+W and c[3]+c[5]>X and c[4]<Y+H and c[4]+c[6]>Y]
    k=[s,a,l,os.path.getmtime(s)]+([cr,[list(c) for c in T],ST] if cr or T else []);new[n]=k
    if old.get(n)==k and os.path.isfile(o+'.mp4') and os.path.isfile(o+'.jpg'):return f'clip {n}: unchanged'
    g='[0:v]fps=30[v0]';I=[]
    for i,c in enumerate(T):I+=['-i',tag(c[5],c[6],c[7])];g+=f";[v{i}][{i+1}:v]overlay={c[3]:.0f}:{c[4]:.0f}:enable='between(t,{c[1]-a:.3f},{c[2]-a:.3f})'[v{i+1}]"
    if cr:g+=f';[v{len(T)}]crop={W:.0f}:{H:.0f}:{X:.0f}:{Y:.0f}[z]'
    S.check_call(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(l),'-i',s,*I,'-an','-filter_complex',g,'-map','[z]' if cr else f'[v{len(T)}]','-c:v','libx264','-crf','13','-preset','veryfast','-threads','2','-pix_fmt','yuv420p',o+'.mp4'])
    S.check_call(['ffmpeg','-v','error','-y','-ss',str(min(.4,l/3)),'-i',o+'.mp4','-frames:v','1','-q:v','2',o+'.jpg'])
    d=float(S.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o+'.mp4']));return f'clip {n}: {d:.2f} s'+('' if d>l-.15 else f'  SOURCE ENDS EARLY, wanted {l}')
def snd(j):
    n,s,a,l,_=j;o=f'{R}/sounds/u{n}.wav';t=MODE[n]
    if not PY or f'clip {n}: unchanged' in done and os.path.isfile(o):return ''
    r=S.run([PY,HERE+'/sound.py',R,n,s,str(a),str(l),t,'u'],capture_output=True,text=True);return '' if r.returncode==0 else f'clip {n}: no sound of its own ({(r.stderr or r.stdout).strip()[-90:]})'
MODE={l.split()[0]:next((x for x in l.split()[4:] if x in('crowd','raw')),'raw') for l in open(R+'/pages/passages.txt') if l.strip() and l[0]!='#'}
PY=next((p for p in(os.path.expanduser('~/.local/share/daily-brief/voice-lab/venv/bin/python'),os.path.expanduser('~/.cache/tts-eval/venv/bin/python')) if os.path.isfile(p)),None)
out=list(P(3).map(cut,J));json.dump(new,open(M,'w'));done=set(out);os.makedirs(R+'/sounds',exist_ok=True);print('\n'.join(out+[x for x in P(3).map(snd,J) if x]))
