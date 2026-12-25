# sound.py RUN N FILE START LEN crowd|raw : a clip's own sound → sounds/bN.wav. crowd: lifts the crowd out of the music under it. Also images/N.env.json (loudness, 7 bands per frame)
import sys,subprocess as S,json,wave,numpy as np
from scipy.signal import stft,istft
from scipy.ndimage import median_filter as mf
run,n,src,a,l,mode=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]),float(sys.argv[5]),sys.argv[6];B=sys.argv[7] if len(sys.argv)>7 else "b";R=44100
x=np.frombuffer(S.check_output(['ffmpeg','-v','error','-ss',str(a),'-t',str(l),'-i',src,'-vn','-ac','1','-ar',str(R),'-f','s16le','-']),np.int16)/32768
def rms(v):return np.sqrt((v**2).mean()+1e-12)
if len(x)<R*.3 or rms(x)<1e-4:sys.exit(f'b{n}: no usable sound in {src} at {a}')
if mode=='crowd':
    f,t,Z=stft(x,R,nperseg=4096,noverlap=3072);M=np.abs(Z);h=mf(M,(1,31));p=mf(M,(31,1));mask=np.clip((M**2-h**2*.85-p**2*.35)/(M**2+1e-12),.12,1)
    hp=1/(1+(230/np.maximum(f,1))**6);voice=1+.9*np.exp(-((np.log2(np.maximum(f,1)/1700))/1.1)**2)
    y=istft(Z*mask*(hp*voice)[:,None],R,nperseg=4096,noverlap=3072)[1][:len(x)];y=np.pad(y,(0,len(x)-len(y)));y=y/rms(y);z=y*.85+x/rms(x)*.4
else:y=x/rms(x);z=y.copy()
z*=.17/rms(z);z=np.tanh(z*1.5)/1.5
k=int(.06*R);z[:k]*=np.linspace(0,1,k);k=int(min(.35,l/4)*R);z[-k:]*=np.linspace(1,0,k)
w=wave.open(f'{run}/sounds/{B}{n}.wav','wb');w.setparams((1,2,R,0,'NONE',''));w.writeframes((np.clip(z,-1,1)*32767).astype(np.int16).tobytes());w.close()
E_=[200,400,700,1100,1700,2600,4000,7000];O=[]
for i in range(int(l*30)):
    c=int(i*R/30);s=np.abs(np.fft.rfft(np.pad(y[max(0,c-1024):c+1024],(0,2048))[:2048]*np.hanning(2048)))**2;q=np.fft.rfftfreq(2048,1/R);O.append([10*np.log10(s[(q>=u)&(q<v)].mean()+1e-9) for u,v in zip(E_,E_[1:])])
O=np.array(O);lo,hi=np.percentile(O,12,0),np.percentile(O,97,0);env=np.clip((O-lo)/(hi-lo+1e-6),0,1)[:,[6,4,2,0,1,3,5]]
json.dump([''.join('0123456789abcdef'[int(round(v*15))] for v in r) for r in env],open(f'{run}/images/{n}.env.json','w'));print(f'  {B}{n}.wav made ({mode}, {l:.1f} s)')
