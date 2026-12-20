# Score + SFX + voices for "One Dollar" (46 s). Times must match src/stick/OneDollar.tsx.
import numpy as np, wave
SR=48000; DUR=46.0; N=int(SR*DUR); rng=np.random.default_rng(7)
def bus(): return np.zeros((2,N))
MUS=bus(); SFX=bus(); VOX=bus(); AMB=bus()
def put(B,x,t,g=1.0,pan=0.0):
    i=int(t*SR)
    if i>=N or i+len(x)<=0: return
    if i<0: x=x[-i:]; i=0
    j=min(N,i+len(x)); x=x[:j-i]
    B[0,i:j]+=x*g*np.sqrt(0.5*(1-pan)); B[1,i:j]+=x*g*np.sqrt(0.5*(1+pan))
def env(n,a=0.003,d=0.2): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def lp(x,a):
    y=np.empty_like(x); s=0.0
    for i in range(len(x)): s+=a*(x[i]-s); y[i]=s
    return y
def lpf(x,fc): # FFT lowpass (fast)
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X[f>fc]*=np.exp(-(f[f>fc]-fc)/(fc*0.3)); return np.fft.irfft(X,len(x))
def bpf(x,lo,hi):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X[(f<lo)|(f>hi)]=0; return np.fft.irfft(X,len(x))
mid=lambda m:440*2**((m-69)/12)
def piano(m,dur=2.5,vel=1.0):
    n=int(dur*SR); t=np.arange(n)/SR; f=mid(m); y=np.zeros(n)
    for k in range(1,8):
        fk=f*k*(1+0.0004*k*k); 
        if fk>12000: break
        y+=np.sin(2*np.pi*fk*t+k)*(1/k**1.3)*np.exp(-t*(0.9+0.55*k)*(1+f/1500))
    hammer=rng.normal(0,1,n)*np.exp(-t*90)*0.04
    return (y+hammer)*np.minimum(1,t/0.004)*vel*(0.6+0.4*np.exp(-t*3))
def ks(f,dur,bright=0.45):
    n=int(dur*SR); p=int(SR/f); buf=lp(rng.uniform(-1,1,p),bright); out=np.zeros(n)
    for i in range(n): out[i]=buf[i%p]; buf[i%p]=0.5*(buf[i%p]+buf[(i+1)%p])*0.996
    return out*env(n,0.002,0.6)
def pad(ms,dur,vol=1.0):
    n=int(dur*SR); t=np.arange(n)/SR; y=np.zeros(n)
    for m in ms:
        for d in (-0.08,0,0.08):
            f=mid(m)*2**(d/12); ph=rng.uniform(0,6.28)
            y+=(2*((f*t+ph/6.28)%1)-1)*0.33
    y=lpf(y,1400); a=np.minimum(1,t/0.6)*np.minimum(1,(dur-t)/0.6)
    return y*a*vol/len(ms)
# ---------------- MUSIC ----------------
# 1) sad piano 0–21 s : Am F C G (bar = 3.2 s), arpeggio in 8ths
sad=[(45,[57,60,64,69]),(41,[57,60,65,69]),(48,[55,60,64,67]),(43,[55,59,62,67])]
bar=3.2
for b in range(7):
    t0=0.2+b*bar
    if t0>20.5: break
    r,ch=sad[b%4]
    put(MUS,piano(r,3.5,0.55),t0,0.5,-0.2); put(MUS,piano(r+12,3,0.35),t0,0.4,-0.2)
    arp=[ch[0],ch[1],ch[2],ch[3],ch[2],ch[1],ch[2],ch[3]]
    for k,m in enumerate(arp):
        tt=t0+k*bar/8
        if tt<20.8: put(MUS,piano(m+12,2.2,0.32),tt,0.42,0.25)
# melody on top (sparse)
mel=[(0.2+1.6,76),(0.2+2.4,74),(0.2+3.2+0.8,72),(0.2+3.2+1.6,69),(0.2+6.4+0.8,67),(0.2+6.4+1.6,72),(0.2+9.6+0.8,71),(0.2+9.6+2.0,67),
     (0.2+12.8+0.8,76),(0.2+12.8+1.6,74),(0.2+16+0.8,72),(0.2+16+1.6,77),(0.2+19.2,76)]
for t,m in mel: put(MUS,piano(m,2.5,0.5),t,0.38,0.1)
# 2) warm turn 21–25 s: F C G C brighter + glock
warm=[(41,[65,69,72]),(48,[64,67,72]),(43,[62,67,71]),(48,[64,67,72])]
for b,(r,ch) in enumerate(warm):
    t0=21.0+b*1.0
    put(MUS,piano(r,2,0.6),t0,0.5); 
    for k,m in enumerate(ch+[ch[1]]): put(MUS,piano(m+12,1.6,0.45),t0+k*0.25,0.4,0.2)
for t,m in [(21.5,84),(22.5,83),(23.5,86),(24.4,84)]:
    n=int(0.8*SR); tt=np.arange(n)/SR; g=(np.sin(2*np.pi*mid(m)*tt)+0.25*np.sin(2*np.pi*mid(m)*2.76*tt))*env(n,0.002,0.3); put(MUS,g,t,0.12,0.3)
# 3) office tension 25.6–30.4: staccato bass Dm pattern + clock ticks
for k in range(int((30.4-25.6)/0.25)):
    t=25.6+k*0.25; m=[38,38,45,41][k%4]
    n=int(0.2*SR); tt=np.arange(n)/SR; x=np.sin(2*np.pi*mid(m)*tt)+0.4*np.sin(4*np.pi*mid(m)*tt); put(MUS,x*env(n,0.003,0.07),t,0.22)
    if k%2==0: put(MUS,ks(mid([62,65,69,65][(k//2)%4]),0.4,0.6),t,0.10,0.3)
# 4) suspense 30.2–32.6: rising drone
n=int(2.4*SR); tt=np.arange(n)/SR; f=mid(38)*(1+tt/2.4*0.5)
dr=np.sin(2*np.pi*np.cumsum(f)/SR)+0.5*np.sin(2*np.pi*np.cumsum(f*1.5)/SR); put(MUS,dr*np.minimum(1,tt/0.4)*np.minimum(1,(2.4-tt)/0.05),30.2,0.15)
# 5) shock sting 32.6
for m in [50,56,62,68]: put(MUS,piano(m,1.8,1.0),32.62,0.35)
# 6) warm pad 33.8–37.7 : C Am F G
for k,ms in enumerate([[60,64,67],[57,60,64],[53,57,60,65],[55,59,62,67]]):
    put(MUS,pad(ms,1.6,0.6),33.8+k*0.98,0.5)
    put(MUS,piano(ms[0]-12,2,0.5),33.8+k*0.98,0.35)
# 7) happy ukulele 37.7–45 (120 bpm)
BEAT=0.5; chords=[[60,64,67,72],[59,62,67,71],[57,60,64,69],[57,60,65,69]]; roots=[36,43,45,41]
cache={}
def pl(m):
    if m not in cache: cache[m]=ks(mid(m),0.45)
    return cache[m]
strum=[1,0,1,1,0,1,1,1]
for b in range(4):
    c=chords[b%4]; r=roots[b%4]
    for e in range(8):
        t=37.7+b*2+e*0.25
        if not strum[e]: continue
        for k,m in enumerate(c if e%2==0 else c[::-1]): put(MUS,pl(m),t+k*0.012,0.10 if e%2==0 else 0.07,-0.35)
    for q in range(4):
        t=37.7+b*2+q*BEAT; n=int(0.4*SR); tt=np.arange(n)/SR; f=mid(r+12 if q%2 else r)
        put(MUS,(np.sin(2*np.pi*f*tt)+0.3*np.sin(4*np.pi*f*tt))*env(n,0.004,0.18),t,0.22)
        n2=int(0.25*SR); t2=np.arange(n2)/SR
        if q%2==0: put(MUS,np.sin(2*np.pi*(50+90*np.exp(-t2*30))*t2)*env(n2,0.001,0.12),t,0.33)
        else: cl=rng.normal(0,1,int(0.18*SR)); cl=cl-lp(cl,0.15); put(MUS,cl*env(len(cl),0.001,0.05),t,0.10,0.1)
    for off,m in [(0,c[-1]+12),(1,c[-2]+12),(1.5,c[-1]+12),(3,c[-3]+12)]:
        n=int(0.6*SR); tt=np.arange(n)/SR; put(MUS,(np.sin(2*np.pi*mid(m)*tt)+0.25*np.sin(2*np.pi*mid(m)*2.76*tt))*env(n,0.002,0.25),37.7+b*2+off*BEAT,0.07,0.3)
for k,m in enumerate([48,60,64,67,72,76]): put(MUS,piano(m,4,0.8),45.7-0.0+0*k-1.9+k*0.03,0.25)  # final chord ~43.8
# ---------------- AMBIENCE: rain ----------------
n=N; noise=rng.normal(0,1,n)
rain=bpf(noise,600,9000)*0.5+lpf(rng.normal(0,1,n),400)*0.6
for k in range(900):  # droplets
    t=rng.uniform(0,23); m=int(0.02*SR); tt=np.arange(m)/SR; d=np.sin(2*np.pi*rng.uniform(1500,4000)*tt)*np.exp(-tt*300)
    i=int(t*SR); rain[i:i+m]+=d*rng.uniform(0.2,0.6)
tl=np.arange(N)/SR; rg=np.interp(tl,[0,19.3,21.3,22.7,23],[1,1,0.4,0,0])
AMB[0]+=rain*rg*0.09; AMB[1]+=np.roll(rain,1234)*rg*0.09
th=lpf(rng.normal(0,1,int(3*SR)),120)*np.exp(-np.arange(int(3*SR))/SR*1.2); put(AMB,th/np.abs(th).max(),0.4,0.35)
# office room tone + birds at the card
for k in range(6):
    t=25.0+k*0.22+rng.uniform(0,0.1); m=int(0.12*SR); tt=np.arange(m)/SR
    ch=np.sin(2*np.pi*np.cumsum(3200+1500*np.sin(tt*90))/SR)*env(m,0.005,0.04); put(AMB,ch,t,0.06,0.5 if k%2 else -0.5)
# ---------------- SFX ----------------
def sweep(f0,f1,dur,dec): n=int(dur*SR); t=np.arange(n)/SR; f=f0*(f1/f0)**(t/dur); return np.sin(2*np.pi*np.cumsum(f)/SR)*env(n,0.002,dec)
pop=lambda: sweep(380,1100,0.09,0.035)
def step(wet=True):
    n=int(0.12*SR); x=lpf(rng.normal(0,1,n),900)*env(n,0.001,0.025)*2.5; t=np.arange(n)/SR
    y=x+np.sin(2*np.pi*95*t)*env(n,0.001,0.03)*0.5
    if wet: y+=bpf(rng.normal(0,1,n),2000,7000)*env(n,0.01,0.04)*0.6
    return y
def ding(f0=1318,dur=1.4):
    n=int(dur*SR); t=np.arange(n)/SR
    return sum(a*np.sin(2*np.pi*f0*r*t)*np.exp(-t/d) for r,a,d in [(1,1,0.6),(2,0.5,0.35),(3,0.25,0.2),(1.5,0.3,0.4)])*np.minimum(1,t/0.002)
def whoosh(d=0.4):
    n=int(d*SR); t=np.arange(n)/SR; x=bpf(rng.normal(0,1,n),300,3000); return x*np.sin(np.pi*t/d)**2*1.5
def scratch():
    n=int(0.45*SR); t=np.arange(n)/SR; f=900*np.exp(-t*6)+120; saw=2*((np.cumsum(f)/SR)%1)-1
    return (saw*0.6+rng.normal(0,0.3,n))*env(n,0.002,0.15)
plip=lambda: sweep(1500,700,0.08,0.03)
def boing(): n=int(0.35*SR); t=np.arange(n)/SR; f=220+380*t/0.35+40*np.sin(2*np.pi*18*t); return np.sin(2*np.pi*np.cumsum(f)/SR)*env(n,0.003,0.15)
def thud(): n=int(0.25*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*(70+60*np.exp(-t*25))*t)*env(n,0.001,0.08)
def rustle(d=0.35): n=int(d*SR); t=np.arange(n)/SR; return bpf(rng.normal(0,1,n),1500,8000)*(0.5+0.5*np.sin(t*60))*np.sin(np.pi*t/d)
def squeak(d=0.8):
    n=int(d*SR); t=np.arange(n)/SR; f=700+250*np.sin(2*np.pi*3*t)+120*np.sin(2*np.pi*31*t)
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*t/d)*(0.6+0.4*np.sin(2*np.pi*7*t))
def tick(): return bpf(rng.normal(0,1,int(0.02*SR)),2000,6000)*env(int(0.02*SR),0.0005,0.004)
def clap(): n=int(0.12*SR); x=bpf(rng.normal(0,1,n),800,5000); return x*env(n,0.001,0.03)
# footsteps
for k in range(6): put(SFX,step(),(0.25+0.5*k)/0.8,0.35,-0.6+0.12*k)
for k in range(4): put(SFX,step(),11.0+(0.25+0.5*k)/0.9,0.35,-0.4+0.1*k)
for k in range(4): put(SFX,step(),(330+98)/30+k*7/30,0.3,-0.3-0.15*k)
for k in range(4): put(SFX,step(),(330+128)/30+k*7/30,0.3,-0.8+0.2*k)
for k in range(7): put(SFX,step(k<3),21.33+(0.25+0.5*k),0.3,-0.2+0.12*k)
put(SFX,ding(2637,0.8),125/30,0.10,0.2)                       # coin glint
for t,g in [((160+22)/30,0.18),((160+25)/30,0.15),((160+66)/30,0.18)]: put(SFX,pop(),t,g,0.0)
for i in range(3): put(SFX,pop(),(160+118)/30+i*0.15,0.2,0.2+0.1*i)
for i in range(2): put(SFX,pop(),(330+75)/30+i*0.15,0.15,-0.2)
put(SFX,ding(1568,1.0),(330+122)/30,0.10,-0.8); put(SFX,ding(1976,1.0),(330+122)/30+0.18,0.08,-0.8)   # bakery door bell (off-screen)
put(SFX,rustle(0.4),(330+152)/30,0.25); put(SFX,rustle(0.5),(330+208)/30,0.3,0.2)
for c in (330,640,750): put(SFX,whoosh(),c/30-0.3,0.18)
for k in range(9): put(SFX,tick(),25.6+k*0.5,0.3,0.6)
for k in range(3): put(SFX,plip(),26.5+k*0.9,0.08,-0.4)
put(SFX,squeak(0.85),(750+150)/30,0.10,0.2)
put(SFX,scratch(),(750+226)/30,0.22); put(SFX,pop(),(750+228)/30,0.2,-0.3); put(SFX,pop(),(750+238)/30,0.22,-0.4)
for k in range(4): put(SFX,plip(),33.0+k*0.25,0.08,-0.4)
for k in range(6):
    t=(1130+4+36*k)/30
    if t<44: put(SFX,boing(),t,0.13,-0.4); put(SFX,thud(),t+0.6,0.3,-0.4)
pp=rng.normal(0,1,int(0.5*SR)); put(SFX,bpf(pp,1500,9000)*env(len(pp),0.003,0.15),(1130+4)/30,0.25)  # confetti burst
for k in range(10): put(SFX,clap(),38.2+k*0.24+rng.uniform(0,0.04),0.25,0.4)
put(SFX,pop(),1240/30,0.2); put(SFX,ding(1760,1.6),1240/30,0.12); put(SFX,pop(),(1240+18)/30,0.18)
# ---------------- VOICES ----------------
def load(fn):
    w=wave.open(fn); x=np.frombuffer(w.readframes(w.getnframes()),np.int16)/32768; sr=w.getframerate()
    t=np.arange(int(len(x)*SR/sr))/SR; return np.interp(t,np.arange(len(x))/sr,x)
def rs(x,k): t=np.arange(int(len(x)/k)); return np.interp(t*k,np.arange(len(x)),x)
VO=[('n1',1.0,1,0),('n2',5.4,1,0),('n3',11.2,1,0),('s1',16.2,1,-0.15),('o1',18.2,0.92,0.2),('n4',21.4,1,0),('n5',25.4,1,0),
    ('s2',28.0,1,-0.2),('o2',30.8,0.92,0.15),('s3',33.0,1.12,-0.2),('o3',34.0,0.92,0.15),('n6',38.0,1,0)]
mask=np.zeros(N)
for k,t,r,pan in VO:
    x=rs(load(f'v_{k}.wav'),r); x=x/np.abs(x).max()*(0.85 if k[0]!='n' else 0.75)
    if k=='s3': x*=1.15
    put(VOX,x,t,1.0,pan); i=int(t*SR); mask[i:i+len(x)]=1
sm=np.convolve(mask,np.ones(int(0.1*SR))/int(0.1*SR),'same')
# ---------------- MIX ----------------
ir_n=int(1.2*SR); ir=rng.normal(0,1,ir_n)*np.exp(-np.arange(ir_n)/SR/0.35); ir/=np.sqrt((ir**2).sum())
def conv(x): F=1<<int(np.ceil(np.log2(len(x)+ir_n))); return np.fft.irfft(np.fft.rfft(x,F)*np.fft.rfft(ir,F),F)[:len(x)]
MUS=MUS*(1-0.55*sm)+np.stack([conv(MUS[0]),conv(MUS[1])])*0.18
AMB=AMB*(1-0.35*sm)
VOX=VOX+np.stack([conv(VOX[0]),conv(VOX[1])])*0.05
out=MUS*1.0+AMB+SFX+VOX
fade=np.ones(N); fade[-int(1.0*SR):]=np.linspace(1,0,int(1.0*SR)); out*=fade
out/=np.abs(out).max()*1.05
with wave.open('story_mix.wav','wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out.T*32767).astype(np.int16).tobytes())
print('ok')
