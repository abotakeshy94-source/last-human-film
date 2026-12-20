import sherpa_onnx, numpy as np, wave
D='/tmp/claude-0/s/369708821215/scratchpad/dl/'
def mk(v):
    M=D+f'vits-piper-{v}/'
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=M+f'{v}.onnx',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data',noise_scale=0.62,noise_scale_w=0.75),num_threads=4)))
hero=mk('en_US-ryan-high'); friend=mk('en_GB-alan-medium'); kid=mk('en_US-amy-medium')
L={
 'n1':(hero,'Across the endless universe...|one man was left behind.',0.82,0.5),
 'n2':(hero,'He thought he was alone...|until a mysterious signal changed everything.',0.88,0.45),
 'n3':(hero,'Beyond the stars,|he discovered a world that humanity had forgotten.',0.9,0.4),
 'c1':(kid,'Are you here to save us?',0.95,0.3),
 'h1':(hero,'I will do everything I can.',0.85,0.3),
 'f1':(friend,"Don't leave me again!",1.0,0.3),
 'h2':(hero,'This time...|I will save everyone.',0.86,0.4),
 'n4':(hero,'Even if the universe forgets your name...|love will remember your soul.',0.84,0.5),
}
for k,(t,txt,sp,gap) in L.items():
    ch=[]
    for i,p in enumerate(txt.split('|')):
        a=t.generate(p,sid=0,speed=sp); y=np.array(a.samples); nz=np.where(np.abs(y)>0.01)[0]; y=y[max(0,nz[0]-200):nz[-1]+800]
        ch.append(y)
        if i<len(txt.split('|'))-1: ch.append(np.zeros(int(a.sample_rate*gap)))
    x=(np.clip(np.concatenate(ch),-1,1)*32767).astype(np.int16)
    with wave.open(f'{k}.wav','wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(a.sample_rate);w.writeframes(x.tobytes())
    print(k,round(len(x)/a.sample_rate,2))
