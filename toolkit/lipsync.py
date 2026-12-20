"""Per-frame mouth-open envelope (0..1) from a voice WAV, for Face visemes().
usage: python3 lipsync.py voice.wav 24 out.json [start_seconds]"""
import json, sys, wave
import numpy as np

path, fps, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
start = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0
with wave.open(path) as w:
    sr = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    if w.getnchannels() == 2:
        x = x.reshape(-1, 2).mean(1)
hop = int(sr / fps)
env = []
for i in range(0, len(x), hop):
    seg = x[i:i + hop]
    env.append(float(np.sqrt((seg ** 2).mean() + 1e-12)))
env = np.array(env)
env = np.clip((20 * np.log10(env + 1e-6) + 50) / 32, 0, 1)  # -50 dB -> 0, -18 dB -> 1
env = np.convolve(env, [0.25, 0.5, 0.25], "same")
pad = [0.0] * int(round(start * fps))
json.dump(pad + [round(v, 3) for v in env.tolist()], open(out, "w"))
print(out, len(pad) + len(env), "frames")
