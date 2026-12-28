# cut.py RUN : pages/passages.txt → images/N.mp4 + poster. Natural speed, forward, own size: nothing slowed, reversed, sharpened or enlarged. Only passages that changed are cut again
# passages.txt: slot source start length [crowd|raw|mute] [crop=x:y:w:h] [then=start:length]… [hold=seconds[:#colour]]
#   crop: in the source's own pixels, leaves out words written on a reel.  then: joins a second passage of the same source, to skip a stray flash of another shot
#   black: 0-0.4, the grey level that is really black: brings faded newsreels and hazy night shots back to a true black, nothing else is changed
#   soft: the joined passages melt into each other (0.3 s) instead of jumping. Leave 0.15 s of the same shot free on both sides of every join; the length stays the sum written here
#   hold: when the passage ends, its last picture stays as a photograph with a thin border and a shutter click, its own sound runs on. For shots too short to look at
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
J=[];SOFT=set();E=.15
for l in open(R+'/pages/passages.txt'):
    l=l.split()
    if l and l[0][0]!='#':J.append((l[0],src(l[1]),[(float(l[2]),float(l[3]))]+[tuple(map(float,x[5:].split(':'))) for x in l[4:] if x.startswith('then=')],next((x[5:] for x in l[4:] if x.startswith('crop=')),''),next((x[5:] for x in l[4:] if x.startswith('hold=')),'')));SOFT|={l[0]} if 'soft' in l[4:] and len(J[-1][2])>1 else set()
LV={l.split()[0]:float(x[6:]) for l in open(R+'/pages/passages.txt') if l.strip() and l[0]!='#' for x in l.split()[4:] if x.startswith('black=')}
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
def border(w,h,c):
    from PIL import Image,ImageDraw
    o=f'{R}/pages/tags/border-{w}x{h}-{c[1:]}.png';os.makedirs(os.path.dirname(o),exist_ok=True)
    if not os.path.isfile(o):m=Image.new('RGBA',(w,h),(0,0,0,0));ImageDraw.Draw(m).rectangle((0,0,w-1,h-1),outline=c,width=26);t=f'{o}.{threading.get_ident()}.png';m.save(t);os.replace(t,o)
    return o
def grey(f):   # a broken stretch of a downloaded reel decodes to a grey haze: even the darkest part of the picture is mid grey
    r=S.run(['ffmpeg','-v','error','-i',f,'-vf','fps=6,scale=36:64,format=gray','-f','rawvideo','-'],capture_output=True).stdout;o=[]
    for i in range(len(r)//2304):
        q=sorted(r[i*2304:(i+1)*2304])
        if q[184]>70 and q[921]-q[184]<25:o.append(i/6)
    return o
def cut(j):
    n,s,G,cr,ho=j;so=n in SOFT;lv=LV.get(n);z=len(G)-1;G=[(a-(E if so and i else 0),l+(E if so and i else 0)+(E if so and i<z else 0)) for i,(a,l) in enumerate(G)];b=os.path.basename(s).split('.')[0];o=f'{R}/images/{n}';mine=[c for c in C if c[0]==b] or [c for c in C if c[0]=='*'];hs=float(ho.split(':')[0]) if ho else 0;T=[[c for c in mine if c[1]<a+l and c[2]>a] for a,l in G]
    if cr:X,Y,W,H=map(float,cr.split(':'));T=[[c for c in t if c[3]<X+W and c[3]+c[5]>X and c[4]<Y+H and c[4]+c[6]>Y] for t in T]
    A=[c for t in T for c in t];(a,l)=G[0];tot=sum(x[1] for x in G)-(2*E*z if so else 0)
    k=[s,a,l,os.path.getmtime(s)]+([cr,[list(c) for c in A],ST] if cr or A else [])+([[list(x) for x in G],ho] if ho or len(G)>1 else [])+(['soft'] if so else [])+([lv] if lv else []);new[n]=k
    if old.get(n)==k and os.path.isfile(o+'.mp4') and os.path.isfile(o+'.jpg'):return f'clip {n}: unchanged'
    # every piece is made on its own and only then joined: joining inside one filter keeps whole pieces unpacked in memory
    parts=[];ff=['ffmpeg','-v','error','-y','-filter_threads','2'];enc=['-an','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-video_track_timescale','15360']
    for m,((a,l),t) in enumerate(zip(G,T)):
        I=['-ss',str(a),'-t',str(l),'-i',s];g=['[0:v]fps=30[s0]']
        for i,c in enumerate(t):I+=['-i',tag(c[5],c[6],c[7])];g.append(f"[s{i}][{i+1}:v]overlay={c[3]:.0f}:{c[4]:.0f}:enable='between(t,{c[1]-a:.3f},{c[2]-a:.3f})'[s{i+1}]")
        g.append(f'[s{len(t)}]'+(f'crop={W//2*2:.0f}:{H//2*2:.0f}:{X:.0f}:{Y:.0f}' if cr else 'null')+(f",format=yuv420p,lutyuv=y='clip((val-16-219*{lv})/(1-{lv})+16,16,235)'" if lv else '')+',setsar=1[z]');f=f'{o}.part{m}.mp4';parts.append(f)
        S.check_call([*ff,*I,'-filter_complex',';'.join(g),'-map','[z]','-t',str(l),*enc,'-crf','13','-preset','veryfast',f])
    lst=o+'.parts.txt';open(lst,'w').write(''.join(f"file '{os.path.abspath(f)}'\n" for f in parts));J=o+'.joined.mp4'
    if so:
        g=[];t=0
        for i in range(1,len(parts)):t+=G[i-1][1]-2*E;g.append(f"[{'0:v' if i==1 else f'x{i-1}'}][{i}:v]xfade=transition=fade:duration={2*E}:offset={t:.3f}[x{i}]")
        S.check_call([*ff,*sum((['-i',f] for f in parts),[]),'-filter_complex',';'.join(g),'-map',f'[x{z}]',*enc,'-crf','13','-preset','veryfast',J])
    else:S.check_call(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',lst,'-c','copy',J])
    if ho:
        w,h=map(int,S.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',J],text=True).strip().split(',')[:2])
        S.check_call([*ff,'-i',J,'-i',border(w,h,(ho.split(':')+['#fff8ea'])[1]),'-filter_complex',f'[0:v]tpad=stop_mode=clone:stop_duration={hs}[k];[1:v]format=rgba,loop=loop=-1:size=1:start=0,setpts=N/30/TB,fade=t=in:st={tot}:d=0.2:alpha=1[f];[k][f]overlay=0:0[z]','-map','[z]','-t',str(tot+hs),*enc,'-crf','13','-preset','veryfast',o+'.mp4']);os.remove(J)
    else:os.replace(J,o+'.mp4')
    for f in parts+[lst]:os.remove(f)
    S.check_call(['ffmpeg','-v','error','-y','-ss',str(min(.4,tot/3)),'-i',o+'.mp4','-frames:v','1','-q:v','2',o+'.jpg'])
    d=float(S.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o+'.mp4']));gr=grey(o+'.mp4');return f'clip {n}: {d:.2f} s'+(f'  DAMAGED PICTURE (grey haze) at {gr[0]:.1f}-{gr[-1]:.1f} s: choose another passage' if gr else '')+('' if d>tot+hs-.15 else f'  SOURCE ENDS EARLY, wanted {tot+hs}')
def snd(j):
    n,s,G,_,ho=j;o=f'{R}/sounds/u{n}.wav';t=MODE[n];hs=float(ho.split(':')[0]) if ho else 0;tot=sum(x[1] for x in G);G=G[:-1]+[(G[-1][0],G[-1][1]+hs)]
    if t=='mute':
        if os.path.isfile(o):os.remove(o)
        return ''
    if not PY or f'clip {n}: unchanged' in done and os.path.isfile(o):return ''
    r=S.run([PY,HERE+'/sound.py',R,n,s,','.join(f'{a}:{l}' for a,l in G),str(tot+hs),t,'u',str(tot if ho else 0)],capture_output=True,text=True);return '' if r.returncode==0 else f'clip {n}: no sound of its own ({(r.stderr or r.stdout).strip()[-90:]})'
MODE={l.split()[0]:next((x for x in l.split()[4:] if x in('crowd','raw','mute')),'raw') for l in open(R+'/pages/passages.txt') if l.strip() and l[0]!='#'}
PY=next((p for p in(os.path.expanduser('~/.local/share/daily-brief/voice-lab/venv/bin/python'),os.path.expanduser('~/.cache/tts-eval/venv/bin/python')) if os.path.isfile(p)),None)
LK=threading.Lock();ok=dict(old)
def kept(j):   # remember every finished clip at once: a stopped run goes on where it was
    r=cut(j)
    with LK:ok[j[0]]=new[j[0]];json.dump(ok,open(M+'.new','w'));os.replace(M+'.new',M)
    return r
out=list(P(3).map(kept,J));json.dump(new,open(M,'w'));done=set(out);os.makedirs(R+'/sounds',exist_ok=True);print('\n'.join(out+[x for x in P(3).map(snd,J) if x]))
