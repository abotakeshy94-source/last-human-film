import sherpa_onnx, numpy as np, wave, sys
M='/tmp/claude-0/s/369708821215/scratchpad/dl/vits-piper-ar_JO-kareem-medium/'
cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=M+'ar_JO-kareem-medium.onnx',tokens=M+'tokens.txt',data_dir=M+'espeak-ng-data',noise_scale=0.6,length_scale=1.0),num_threads=4))
tts=sherpa_onnx.OfflineTts(cfg)
lines={
 'l1':'كُنَّا أَرْبَعَة... وَاليَوْمَ، لا يَسْمَعُنِي أَحَد.',
 'l2':'الأَرْضُ هُنَاك... قَرِيبَةٌ جِدًّا، وَبَعِيدَةٌ جِدًّا.',
 'l3':'لَمْ أَكُنْ أَخَافُ الظَّلام... كُنْتُ أَخَافُ أَنْ أَبْقَى وَحْدِي.',
 'f1':'سَنَعُودُ مِنْ أَجْلِك... اِنْتَظِرْنَا.',
 'l4':'اِذْهَبُوا... سَأَكُونُ بِخَيْر.',
 'l5':'كَذَبْتُ عَلَيْهِم.',
 'l6':'إِلَى اللِّقَاءِ يَا أَصْدِقَائِي... إِذَا نَظَرْتُمْ إِلَى القَمَر، فَأَنَا هُنَا.',
}
for k,t in lines.items():
    sp=1.0 if k=='f1' else 0.82
    a=tts.generate(t,sid=0,speed=sp)
    x=(np.clip(np.array(a.samples),-1,1)*32767).astype(np.int16)
    with wave.open(f'/home/user/moon-film/audio_src/{k}.wav','wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(a.sample_rate);w.writeframes(x.tobytes())
    print(k,a.sample_rate,len(x)/a.sample_rate)
