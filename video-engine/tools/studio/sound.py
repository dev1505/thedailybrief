# sound.py RUN N FILE START LEN crowd|raw [b|u] [CLICK] (START may be start:len,start:len = joined passages; CLICK = second of a camera shutter) : a clip's own sound → sounds/bN.wav. crowd: lifts the crowd out of the music under it. Also images/N.env.json (loudness, 7 bands per frame)
import sys,subprocess as S,json,wave,numpy as np
from scipy.signal import stft,istft
from scipy.ndimage import median_filter as mf
run,n,src,a,l,mode=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4],float(sys.argv[5]),sys.argv[6];B=sys.argv[7] if len(sys.argv)>7 else "b";R=44100
click=float(sys.argv[8]) if len(sys.argv)>8 else 0
def take(a,l):   # seek AFTER -i: a jump inside a webm can land where no sound comes back (silent F-35, 2026-12-28)
    x=np.frombuffer(S.check_output(['ffmpeg','-v','error','-i',src,'-ss',str(a),'-t',str(l),'-vn','-ac','1','-ar',str(R),'-f','s16le','-']),np.int16)/32768;m=int(float(l)*R);x=np.pad(x[:m],(0,max(0,m-len(x))));f=min(400,m//4);x[:f]*=np.linspace(0,1,f);x[-f:]*=np.linspace(1,0,f);return x
x=np.concatenate([take(*p.split(':')) for p in a.split(',')]) if ':' in a else take(a,l)
def rms(v):return np.sqrt((v**2).mean()+1e-12)
if len(x)<R*.3 or rms(x)<1e-4:sys.exit(f'b{n}: no usable sound in {src} at {a}')
if mode=='crowd':
    f,t,Z=stft(x,R,nperseg=4096,noverlap=3072);M=np.abs(Z);h=mf(M,(1,31));p=mf(M,(31,1));mask=np.clip((M**2-h**2*.85-p**2*.35)/(M**2+1e-12),.12,1)
    hp=1/(1+(230/np.maximum(f,1))**6);voice=1+.9*np.exp(-((np.log2(np.maximum(f,1)/1700))/1.1)**2)
    y=istft(Z*mask*(hp*voice)[:,None],R,nperseg=4096,noverlap=3072)[1][:len(x)];y=np.pad(y,(0,len(x)-len(y)));y=y/rms(y);z=y*.85+x/rms(x)*.4
else:y=x/rms(x);z=y.copy()
z*=.17/rms(z);z=np.tanh(z*1.5)/1.5
if click:   # a camera shutter made here: two short dry clicks
    g=np.random.default_rng(7)
    for dt,am,dec in ((0,.5,.006),(.055,.36,.011)):
        n0=int((click+dt)*R);m=min(int(.09*R),len(z)-n0);tt=np.arange(m)/R;c=np.diff(g.standard_normal(m+1))*np.exp(-tt/dec)+.5*np.sin(2*np.pi*1900*tt)*np.exp(-tt/.004);z[n0:n0+m]+=am*c/np.abs(c).max()
k=int(.06*R);z[:k]*=np.linspace(0,1,k);k=int(min(.35,l/4)*R);z[-k:]*=np.linspace(1,0,k)
w=wave.open(f'{run}/sounds/{B}{n}.wav','wb');w.setparams((1,2,R,0,'NONE',''));w.writeframes((np.clip(z,-1,1)*32767).astype(np.int16).tobytes());w.close()
E_=[200,400,700,1100,1700,2600,4000,7000];O=[]
for i in range(int(l*30)):
    c=int(i*R/30);s=np.abs(np.fft.rfft(np.pad(y[max(0,c-1024):c+1024],(0,2048))[:2048]*np.hanning(2048)))**2;q=np.fft.rfftfreq(2048,1/R);O.append([10*np.log10(s[(q>=u)&(q<v)].mean()+1e-9) for u,v in zip(E_,E_[1:])])
O=np.array(O);lo,hi=np.percentile(O,12,0),np.percentile(O,97,0);env=np.clip((O-lo)/(hi-lo+1e-6),0,1)[:,[6,4,2,0,1,3,5]]
json.dump([''.join('0123456789abcdef'[int(round(v*15))] for v in r) for r in env],open(f'{run}/images/{n}.env.json','w'));print(f'  {B}{n}.wav made ({mode}, {l:.1f} s)')
