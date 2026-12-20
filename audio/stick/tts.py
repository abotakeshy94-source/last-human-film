import sherpa_onnx, numpy as np, wave
D='/tmp/claude-0/s/369708821215/scratchpad/dl/'
def mk(v):
    M=D+f'vits-piper-{v}/'
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=M+f'{v}.onnx',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data',noise_scale=0.7,noise_scale_w=0.8),num_threads=4)))
ryan=mk('en_US-ryan-high'); alan=mk('en_GB-alan-medium'); amy=mk('en_US-amy-medium')
L={'hmm':(ryan,'Hmm... let me think.',0.95),'got':(ryan,'I got it!',1.0),
   'guess':(amy,'Guess what... our Short hit one million views!',1.05),
   'what':(alan,'What?!',0.7)}
for k,(t,txt,sp) in L.items():
    a=t.generate(txt,sid=0,speed=sp); y=np.array(a.samples); nz=np.where(np.abs(y)>0.01)[0]; y=y[max(0,nz[0]-200):nz[-1]+800]
    with wave.open(f'v_{k}.wav','wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(a.sample_rate);w.writeframes((np.clip(y,-1,1)*32767).astype(np.int16).tobytes())
    print(k,a.sample_rate,round(len(y)/a.sample_rate,2))
