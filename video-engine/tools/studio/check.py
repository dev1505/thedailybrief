# check.py FILE [OTHER NAME] SHEET.jpg : the finished video
import sys,subprocess as S,os,re
f=next((x for x in sys.argv[1:-1] if os.path.isfile(x)),None);o=sys.argv[-1]
if not f:sys.exit('no finished video yet')
q=lambda *a:S.check_output(['ffprobe','-v','error',*a,'-of','csv=p=0',f],text=True).split()
d=float(q('-show_entries','format=duration')[0]);short='short' in f;print(f,q('-show_entries','stream=width,height'),f'{d:.1f} s, {os.path.getsize(f)/1e6:.0f} MB')
A=S.Popen(['ffmpeg','-hide_banner','-nostats','-i',f,'-vn','-af','volumedetect,silencedetect=n=-45dB:d=1.5','-f','null','-'],stderr=S.PIPE,text=True)
g=(8,2) if short else (6,5);C=S.Popen(['ffmpeg','-v','error','-y','-threads','2','-i',f,'-vf',f'fps={g[0]*g[1]}/{d},scale={240 if short else 400}:-2,tile={g[0]}x{g[1]}','-frames:v','1',o])
b=S.check_output(['ffmpeg','-v','error','-threads','2','-i',f,'-an','-vf','scale=64:36,format=gray','-f','rawvideo','-']);n=64*36;m=[sum(b[i*n:(i+1)*n])/n for i in range(len(b)//n)]
fl=[round(i/30,2) for i in range(1,len(m)-7) if abs(m[i]-m[i-1])>14 and any(abs(m[i+j]-m[i-1])<4 for j in range(1,7))]
C.wait();e=A.communicate()[1];print(*re.findall(r'(?:mean|max)_volume: \S+ dB',e),'| silences:',re.findall(r'silence_start: (\S+)',e) or 'none');print('flashes (look at each: the footage\'s own cut, or our fault?):',fl or 'none','| black:',[round(i/30,1) for i,v in enumerate(m) if v<3][:5] or 'none');print('LOOK AT',o)
