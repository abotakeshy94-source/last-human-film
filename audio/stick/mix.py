# Upbeat score + cartoon SFX + voices for StickDemo (17 s). All synthesized with numpy.
import numpy as np, wave
SR=48000; DUR=17.0; N=int(SR*DUR); rng=np.random.default_rng(3)
L=np.zeros(N); R=np.zeros(N); M=np.zeros(N)  # stereo music bus; M = music mono env for ducking
def put(buf,x,t,g=1.0):
    i=int(t*SR); j=min(N,i+len(x));
    if i<N: buf[i:j]+=x[:j-i]*g
def st(x,t,g=1.0,pan=0.0):
    put(L,x,t,g*np.sqrt(0.5*(1-pan))); put(R,x,t,g*np.sqrt(0.5*(1+pan)))
def env(n,a=0.003,d=0.2):
    t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def lp(x,a): # one-pole lowpass
    y=np.zeros_like(x); s=0.0
    for i in range(len(x)): s+=a*(x[i]-s); y[i]=s
    return y
def ks(f,dur,bright=0.5): # Karplus-Strong pluck
    n=int(dur*SR); p=int(SR/f); buf=rng.uniform(-1,1,p); buf=lp(buf,bright); out=np.zeros(n)
    for i in range(n):
        out[i]=buf[i%p]; buf[i%p]=0.5*(buf[i%p]+buf[(i+1)%p])*0.996
    return out*env(n,0.002,0.6)
mid=lambda m:440*2**((m-69)/12)
# ---------------- music: 120 bpm, C G Am F ----------------
BPM=120; BEAT=60/BPM
chords=[[60,64,67,72],[59,62,67,71],[57,60,64,69],[57,60,65,69]]; roots=[36,43,45,41]
pluck_cache={}
def pl(m,d=0.5):
    k=(m,d)
    if k not in pluck_cache: pluck_cache[k]=ks(mid(m),d,0.45)
    return pluck_cache[k]
silence=(9.50,10.0)
def active(t): return not(silence[0]<=t<silence[1])
nbars=int(DUR/(4*BEAT))+1
strum=[1,0,1,1,0,1,1,1]  # 8th-note uke pattern
for b in range(nbars):
    c=chords[b%4]; r=roots[b%4]
    for e in range(8):
        t=b*4*BEAT+e*BEAT/2
        if t>=DUR-0.3 or not active(t) or not strum[e]: continue
        down=e%2==0
        for k,m in enumerate(c if down else c[::-1]):
            x=pl(m,0.45); st(x,t+k*0.012,0.10 if down else 0.07,pan=-0.35)
    for q in range(4):
        t=b*4*BEAT+q*BEAT
        if t>=DUR-0.3 or not active(t): continue
        n=int(0.4*SR); tt=np.arange(n)/SR; f=mid(r+12 if q%2 else r)
        bass=(np.sin(2*np.pi*f*tt)+0.3*np.sin(4*np.pi*f*tt))*env(n,0.004,0.18); st(bass,t,0.22)
        # kick on 1,3 ; clap on 2,4 ; louder drums in dance scene
        g=1.6 if 11<=t<14 else 1.0
        if q%2==0:
            n2=int(0.25*SR); t2=np.arange(n2)/SR; kick=np.sin(2*np.pi*(50+90*np.exp(-t2*30))*t2)*env(n2,0.001,0.12); st(kick,t,0.35*g)
        else:
            n2=int(0.18*SR); cl=rng.normal(0,1,n2); cl=cl-lp(cl,0.15); cl*=env(n2,0.001,0.05); st(cl,t,0.10*g,pan=0.1)
        for h in range(4 if 11<=t<14 else 2):
            th=t+h*BEAT/(4 if 11<=t<14 else 2)
            n3=int(0.05*SR); sh=rng.normal(0,1,n3); sh=sh-lp(sh,0.5); sh*=env(n3,0.001,0.015); st(sh,th,0.05,pan=0.4)
    # little glockenspiel melody every other bar
    if b%2==1:
        for k,(off,m) in enumerate([(0,c[-1]+12),(1,c[-2]+12),(1.5,c[-1]+12),(3,c[-3]+12)]):
            t=b*4*BEAT+off*BEAT
            if t<DUR-0.5 and active(t):
                n=int(0.6*SR); tt=np.arange(n)/SR; f=mid(m)
                gl=(np.sin(2*np.pi*f*tt)+0.25*np.sin(2*np.pi*f*2.76*tt))*env(n,0.002,0.25); st(gl,t,0.06,pan=0.3)
# final chord
for k,m in enumerate([48,60,64,67,72]): st(ks(mid(m),1.6,0.5),16.0+k*0.02,0.12)
music=np.stack([L.copy(),R.copy()]); L[:]=0; R[:]=0
# ---------------- SFX ----------------
def tone_sweep(f0,f1,dur,dec,shape='sin'):
    n=int(dur*SR); t=np.arange(n)/SR; f=f0*(f1/f0)**(t/dur); ph=2*np.pi*np.cumsum(f)/SR
    return np.sin(ph)*env(n,0.002,dec)
def pop(): return tone_sweep(380,1100,0.09,0.035)
def step():
    n=int(0.09*SR); x=rng.normal(0,1,n); x=lp(x,0.08)*env(n,0.001,0.02)*3; t=np.arange(n)/SR
    return x+np.sin(2*np.pi*110*t)*env(n,0.001,0.025)*0.6
def ding():
    n=int(1.4*SR); t=np.arange(n)/SR
    return sum(a*np.sin(2*np.pi*f*t)*np.exp(-t/d) for f,a,d in [(1318,1,0.6),(2637,0.5,0.35),(3951,0.25,0.2),(1975,0.3,0.4)])*np.minimum(1,t/0.002)
def boing():
    n=int(0.35*SR); t=np.arange(n)/SR; f=220+380*t/0.35+40*np.sin(2*np.pi*18*t); return np.sin(2*np.pi*np.cumsum(f)/SR)*env(n,0.003,0.15)
def thud():
    n=int(0.25*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*(70+60*np.exp(-t*25))*t)*env(n,0.001,0.08)
def whoosh(d=0.35):
    n=int(d*SR); x=rng.normal(0,1,n); t=np.arange(n)/SR; a=0.02+0.25*np.sin(np.pi*t/d)**2
    y=np.zeros(n); s=0.0; s2=0.0
    for i in range(n): s+=a[i]*(x[i]-s); s2+=a[i]*(s-s2); y[i]=s-s2*0.5
    return y*np.sin(np.pi*t/d)**1.5*3
def scratch():
    n=int(0.4*SR); t=np.arange(n)/SR; f=900*np.exp(-t*6)+120; saw=2*((np.cumsum(f)/SR)%1)-1
    return (saw*0.6+rng.normal(0,0.3,n))*env(n,0.002,0.15)
def plip(): return tone_sweep(1500,700,0.08,0.03)
def tick(): return tone_sweep(2500,2000,0.03,0.01)
cyc=1.1
for k in range(6):
    t=(0.25+0.5*k)/cyc
    if t<2.4: st(step(),t,0.5,pan=-0.4+0.3*t)
st(step(),2.62,0.35)
for i in range(3): st(pop(),112/30+i*0.15,0.25,pan=0.2+0.1*i)
st(ding(),5.0,0.22); st(pop(),5.0,0.2,pan=0.4); st(boing(),5.0,0.18); st(thud(),166/30,0.4)
for c in (200,330,420): st(whoosh(),c/30-0.22,0.22)
st(pop(),208/30,0.22,pan=-0.3)
st(scratch(),9.48,0.25); st(pop(),292/30,0.25,pan=0.3)
for k in range(4): st(plip(),9.85+k*0.3,0.12,pan=0.4 if k%2 else 0.2)
for k in range(3): st(tick(),11+(0.5+k)/0.9,0.12,pan=0.35)
for i in range(9): st(pop(),14+i*4/30,0.18,pan=-0.5+(i%3)*0.5)
sfx=np.stack([L.copy(),R.copy()]); L[:]=0; R[:]=0
# ---------------- voices ----------------
def load(fn):
    w=wave.open(fn); x=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768; sr=w.getframerate()
    t=np.arange(int(len(x)*SR/sr))/SR; return np.interp(t,np.arange(len(x))/sr,x)
def pitch(x,k): # resample (shifts pitch & speed)
    t=np.arange(int(len(x)/k)); return np.interp(t*k,np.arange(len(x)),x)
voices=[('v_hmm.wav',3.95,1.0,0.0),('v_got.wav',5.6,1.08,0.0),('v_guess.wav',7.05,1.0,-0.3),('v_what.wav',9.72,1.12,0.3)]
vmask=np.zeros(N)
for fn,t,k,pan in voices:
    x=pitch(load(fn),k); x=x/np.abs(x).max()*0.8; st(x,t,0.9,pan)
    i=int(t*SR); vmask[i:i+len(x)]=1
vo=np.stack([L.copy(),R.copy()])
# duck music under voice
k=int(0.08*SR); sm=np.convolve(vmask,np.ones(k)/k,'same'); duck=1-0.55*sm
mixd=music*duck+sfx+vo
# small room reverb on everything except voices' dry part
ir_n=int(0.6*SR); ir=rng.normal(0,1,ir_n)*np.exp(-np.arange(ir_n)/SR/0.18); ir/=np.sqrt((ir**2).sum())
def conv(x): F=1<<int(np.ceil(np.log2(len(x)+ir_n))); return np.fft.irfft(np.fft.rfft(x,F)*np.fft.rfft(ir,F),F)[:len(x)]
wet=np.stack([conv(mixd[0]),conv(mixd[1])])*0.12
out=mixd+wet
fade=np.ones(N); fade[-int(0.5*SR):]=np.linspace(1,0,int(0.5*SR)); out*=fade
out/=np.abs(out).max()*1.05
with wave.open('stick_mix.wav','wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out.T*32767).astype(np.int16).tobytes())
print('ok')
