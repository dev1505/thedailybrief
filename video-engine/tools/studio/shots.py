# shots.py FILE OUT.jpg : every shot with its start and length, printed and as one sheet
import sys,subprocess as S,re,io
from concurrent.futures import ThreadPoolExecutor as P
from PIL import Image,ImageDraw,ImageFont
f,o=sys.argv[1:3]
d=float(S.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
e=S.run(['ffmpeg','-threads','4','-i',f,'-vf',"scale=270:-2,select='gt(scene,0.3)',showinfo",'-an','-f','null','-'],capture_output=True,text=True).stderr
c=[0]+[float(x) for x in re.findall(r'pts_time:([\d.]+)',e)]+[d]
sh=[(a,b) for a,b in zip(c,c[1:]) if b-a>.12]
def g(s):
    a,b=s;r=S.run(['ffmpeg','-v','error','-threads','1','-ss',str((a+b)/2),'-i',f,'-frames:v','1','-vf','scale=-2:240','-f','image2pipe','-c:v','mjpeg','-'],capture_output=True).stdout
    return Image.open(io.BytesIO(r)).convert('RGB') if r else None
M=[(s,m) for s,m in zip(sh,P(4).map(g,sh)) if m];w,h=M[0][1].size;k=max(1,1960//(w+4));F=ImageFont.load_default(20);T=Image.new('RGB',(k*(w+4),-(-len(M)//k)*(h+4)))
for i,((a,b),m) in enumerate(M):
    D=ImageDraw.Draw(m);D.rectangle((0,0,128,24),fill=0);D.text((3,1),f'{a:.2f}+{b-a:.2f}',fill='yellow',font=F);T.paste(m,(i%k*(w+4),i//k*(h+4)))
T.save(o,quality=84);print(f'{len(M)} shots in {d:.1f} s, longest',max(round(b-a,1) for a,b in sh),'s ->',o)
