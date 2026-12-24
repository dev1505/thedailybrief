# cut.py RUN : pages/passages.txt → images/N.mp4 + poster. Natural speed, forward, own size: nothing slowed, reversed, sharpened or enlarged. Only passages that changed are cut again
import sys,subprocess as S,os,glob,json
from concurrent.futures import ThreadPoolExecutor as P
R=sys.argv[1]
def src(s):
    for d in ('media','drive','clips','.'):
        p=os.path.join(R,d,s)
        if os.path.isfile(p):return p
        g=[x for x in glob.glob(glob.escape(p)+'.*') if x.lower().endswith(('.mp4','.mov','.webm','.mkv'))]
        if g:return g[0]
    sys.exit(f'no source called {s} in media/ or drive/')
L=[l.split() for l in open(R+'/pages/passages.txt') if l.strip() and l[0]!='#'];J=[(l[0],src(l[1]),float(l[2]),float(l[3])) for l in L]
M=R+'/pages/cut.json';old=json.load(open(M)) if os.path.isfile(M) else {};new={}
def cut(j):
    n,s,a,l=j;o=f'{R}/images/{n}';k=[s,a,l,os.path.getmtime(s)];new[n]=k
    if old.get(n)==k and os.path.isfile(o+'.mp4') and os.path.isfile(o+'.jpg'):return f'clip {n}: unchanged'
    S.check_call(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(l),'-i',s,'-an','-vf','fps=30','-c:v','libx264','-crf','13','-preset','veryfast','-threads','2','-pix_fmt','yuv420p',o+'.mp4'])
    S.check_call(['ffmpeg','-v','error','-y','-ss',str(min(.4,l/3)),'-i',o+'.mp4','-frames:v','1','-q:v','2',o+'.jpg'])
    d=float(S.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',o+'.mp4']));return f'clip {n}: {d:.2f} s'+('' if d>l-.15 else f'  SOURCE ENDS EARLY, wanted {l}')
out=list(P(3).map(cut,J));json.dump(new,open(M,'w'));print('\n'.join(out))
