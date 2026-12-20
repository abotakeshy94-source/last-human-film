import sherpa_onnx, numpy as np, wave
D='/tmp/claude-0/s/369708821215/scratchpad/dl/'
def mk(v):
    M=D+f'vits-piper-{v}/'
    cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=M+f'{v}.onnx',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data',noise_scale=0.62,noise_scale_w=0.75,length_scale=1.0),num_threads=4))
    return sherpa_onnx.OfflineTts(cfg)
hero=mk('en_US-ryan-high'); friend=mk('en_GB-alan-medium')
lines={
 'l1':(hero,'There were four of us.|And now... no one can hear me.',0.8),
 'l2':(hero,'Earth is right there.|So close.|And so far away.',0.8),
 'l3':(hero,'I was never afraid of the dark.|I was afraid of being alone.',0.82),
 'f1':(friend,"We'll come back for you.|Just hold on.",0.92),
 'l4':(hero,"Go.|I'll be fine.",0.78),
 'l5':(hero,'I lied to them.',0.74),
 'l6':(hero,"Goodbye, my friends.|When you look at the Moon...|I'm here.",0.8),
}
for k,(t,txt,sp) in lines.items():
    parts=[p.strip() for p in txt.split('|')]
    chunks=[]
    for i,p in enumerate(parts):
        a=t.generate(p,sid=0,speed=sp)
        y=np.array(a.samples)
        # trim edge silence
        nz=np.where(np.abs(y)>0.01)[0]
        y=y[max(0,nz[0]-200):nz[-1]+800]
        chunks.append(y)
        if i<len(parts)-1: chunks.append(np.zeros(int(a.sample_rate*0.62)))
    x=(np.clip(np.concatenate(chunks),-1,1)*32767).astype(np.int16)
    with wave.open(f'{k}.wav','wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(a.sample_rate);w.writeframes(x.tobytes())
    print(k,a.sample_rate,round(len(x)/a.sample_rate,2))
