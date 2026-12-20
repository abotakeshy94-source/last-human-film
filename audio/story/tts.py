import sherpa_onnx, numpy as np, wave, json
D='/tmp/claude-0/s/369708821215/scratchpad/dl/'
def mk(v):
    M=D+f'vits-piper-{v}/'
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=M+f'{v}.onnx',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data',noise_scale=0.66,noise_scale_w=0.8),num_threads=4)))
nar=mk('en_US-ryan-high'); sam=mk('en_US-joe-medium'); old=mk('en_GB-alan-medium')
L={
 'n1':(nar,'Sam had only one dollar left.',0.9),
 'n2':(nar,'He could buy a lottery ticket... or a loaf of bread.',0.92),
 'n3':(nar,'Then he saw an old man, cold and hungry.',0.9),
 's1':(sam,'Here. You need this more than me.',0.95),
 'o1':(old,'Thank you, son. God bless you.',0.85),
 'n4':(nar,'Sam went home with nothing... but a smile.',0.9),
 'n5':(nar,'The next morning, he had a job interview.',0.95),
 's2':(sam,'I really need this job...',0.9),
 'o2':(old,'We meet again, son.',0.85),
 's3':(sam,'You?!',0.8),
 'o3':(old,"Kindness is the best resume. You're hired!",0.88),
 'n6':(nar,'One dollar. One choice. It changed everything.',0.88),
}
dur={}
for k,(t,txt,sp) in L.items():
    a=t.generate(txt,sid=0,speed=sp); y=np.array(a.samples); nz=np.where(np.abs(y)>0.01)[0]; y=y[max(0,nz[0]-200):nz[-1]+800]
    with wave.open(f'v_{k}.wav','wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(a.sample_rate);w.writeframes((np.clip(y,-1,1)*32767).astype(np.int16).tobytes())
    dur[k]=round(len(y)/a.sample_rate,2)
print(json.dumps(dur)); json.dump(dur,open('dur.json','w'))
