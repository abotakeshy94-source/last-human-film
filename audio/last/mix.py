"""Soundtrack for THE LAST HUMAN IN THE UNIVERSE (40 s): voices, orchestral score, sound design."""
from helpers import *

voice = np.zeros((N, 2)); music = np.zeros((N, 2)); fx = np.zeros((N, 2))
T = lambda s: np.arange(int(s * SR)) / SR

# ---------------- voices ----------------
for k, t, g in [("n1", 1.0, 1.0), ("n2", 7.6, 1.0), ("n3", 14.0, 1.0), ("c1", 21.2, 0.9), ("h1", 23.4, 0.95), ("h2", 30.6, 1.0), ("n4", 34.4, 1.0)]:
    place(voice, read(f"p_{k}.wav"), t, g)
f1 = read("p_f1.wav")
place(voice, f1, 28.8, 0.55, 0.15)
place(voice, fft_filter(rng.standard_normal(int(1.6 * SR)), 1500, 6000) * 0.01, 28.7, 1, 0.15)

# ---------------- instruments ----------------
def brass(midis, dur, amp=0.05, att=1.2, rel=1.5):
    t = T(dur); out = np.zeros(len(t))
    for m in midis:
        for det in (-0.05, 0.05):
            ph = 2 * np.pi * np.cumsum(np.full(len(t), hz(m + det))) / SR
            out += sum(np.sin(k * ph) / k ** 0.9 for k in range(1, 16))
    env = np.minimum(1, t / att) ** 2 * np.minimum(1, np.maximum(0, dur - t) / rel)
    # brightness opens with the swell
    out = fft_filter(out, 60, 1400) * 0.7 + fft_filter(out, 60, 3200) * 0.3 * env
    return out * env * amp / len(midis)

def timp(f=55, d=2.0, a=1.0):
    t = T(d)
    body = np.sin(2 * np.pi * f * t * (1 + 0.04 * np.exp(-t * 6))) * np.exp(-t * 2.2)
    hit = fft_filter(rng.standard_normal(len(t)), 60, 1500) * np.exp(-t * 30) * 0.4
    return (body + hit) * a * 0.35

def choir(midis, dur, amp=0.03, att=2.5, rel=2.5):
    t = T(dur); out = np.zeros(len(t))
    for m in midis:
        for det in (-0.12, 0, 0.1):
            vib = 1 + 0.004 * np.sin(2 * np.pi * 5 * t + rng.random() * 6)
            ph = 2 * np.pi * np.cumsum(hz(m + det) * vib) / SR
            out += sum(np.sin(k * ph) / k ** 1.6 for k in range(1, 10))
    # "aah" formants
    out = fft_filter(out, 500, 1300, 1.5) * 1.5 + fft_filter(out, 80, 3000) * 0.4
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel)
    return out * env * amp / len(midis)

def stacc(m, a=0.04):
    t = T(0.28)
    ph = 2 * np.pi * hz(m) * t
    s = sum(np.sin(k * ph) / k for k in range(1, 12))
    return fft_filter(s, 80, 3000) * np.exp(-t * 12) * np.minimum(1, t / 0.01) * a

# chords
Dm = [38, 50, 57, 62, 65]; Bb = [34, 46, 53, 58, 62]; F = [41, 53, 57, 60, 65]; C = [36, 48, 55, 60, 64]
Gm = [43, 55, 58, 62, 67]; A = [45, 57, 61, 64, 69]; D = [38, 50, 57, 62, 66, 69]

# --- 0-7: lonely piano + strings pad
place(music, strings(Dm[1:], 7.5, 0.05, 3, 2), 0.0)
for t0, m, v in [(0.4, 69, 0.35), (1.9, 65, 0.3), (3.2, 62, 0.3), (4.6, 64, 0.28), (5.6, 65, 0.3), (6.3, 57, 0.25)]:
    place(music, piano(m, 5, v), t0, 1, 0.1)
place(music, piano(38, 6, 0.4), 0.4, 1, -0.2)

# --- 7-13: mystery pulse (signal)
place(music, strings([50, 57, 62], 6.5, 0.045, 1.5, 1.5), 7.0)
place(music, strings([46, 53, 58], 3.0, 0.03, 1.0, 1.5), 10.2, 1, 0.2)
for i, t0 in enumerate(np.arange(7.0, 13.0, 0.5)):
    place(music, stacc(38 if i % 4 < 2 else 34, 0.05), t0, 1, -0.1)
for t0 in np.arange(7.4, 12.8, 0.31):   # signal bleeps
    if rng.random() < 0.6:
        tt = T(0.07)
        b = np.sin(2 * np.pi * (1800 + 600 * rng.random()) * tt) * np.minimum(1, np.minimum(tt, 0.07 - tt) * 300) * 0.025
        place(fx, b, t0, 1, rng.random() - 0.5)

# --- 13-20: journey, broad and rising
place(music, timp(49, 3, 0.9), 13.0)
place(music, strings(Bb[1:] + [70], 3.6, 0.07, 1.2, 1.2), 13.0, 1, -0.1)
place(music, brass([46, 53, 58], 3.6, 0.06, 1.5, 1.0), 13.1)
place(music, strings(F[1:] + [72], 3.6, 0.075, 1.2, 1.5), 16.4, 1, 0.1)
place(music, brass([41, 53, 57, 60], 3.6, 0.065, 1.2, 1.5), 16.4)
place(music, choir([65, 69, 72], 4.0, 0.035, 2, 2), 16.4)
place(music, timp(55, 2, 0.7), 16.4)
# engine roar + landing thrusters
eng = fft_filter(rng.standard_normal(int(4 * SR)), 30, 400) * 0.35 + fft_filter(rng.standard_normal(int(4 * SR)), 800, 4000) * 0.04
eng *= np.minimum(1, T(4) / 0.4) * np.minimum(1, (4 - T(4)) / 1.0)
place(fx, eng * 0.5, 12.9)
thr = fft_filter(rng.standard_normal(int(3.6 * SR)), 200, 2500) * np.minimum(1, T(3.6) / 0.3) * np.minimum(1, (3.6 - T(3.6)) / 0.4) * 0.12
place(fx, thr, 16.5, 1, 0.05)
place(fx, thump(55, 0.5, 0.6), 19.6)
wind = fft_filter(rng.standard_normal(int(4 * SR)), 300, 1200) * (0.5 + 0.5 * np.sin(T(4) * 1.3)) * 0.03
place(fx, wind, 16.5, 1, -0.3)

# --- 20-28: tender (child)
for i, (ch, t0) in enumerate([(F, 20.0), (C, 22.0), (Dm, 24.0), (Bb, 26.0)]):
    place(music, strings(ch[1:], 2.6, 0.045, 0.8, 1.0), t0)
    place(music, piano(ch[0] + 12, 3, 0.3), t0, 1, -0.2)
    for j, m in enumerate(ch[2:]):
        place(music, piano(m + 12, 2.2, 0.16), t0 + 0.35 + j * 0.42, 1, -0.1 + j * 0.15)
hum = np.sin(2 * np.pi * 110 * T(8)) * 0.01 + np.sin(2 * np.pi * 220.7 * T(8)) * 0.006
hum *= np.minimum(1, T(8) / 0.6) * np.minimum(1, (8 - T(8)) / 0.6)
place(fx, hum, 20.0)
# build-up before the explosion
place(music, strings([50, 57, 62, 69], 1.5, 0.04, 1.4, 0.05), 26.6)

# --- 28-34: alarm, explosion, drive to the climax
for i, t0 in enumerate(np.arange(28.0, 33.9, 0.25)):
    m = [38, 38, 50, 38, 41, 38, 50, 45][i % 8]
    place(music, stacc(m, 0.055 + 0.03 * (t0 - 28) / 6), t0, 1, -0.15 + 0.3 * (i % 2))
place(music, strings([50, 57, 62, 65], 3.0, 0.06, 0.5, 0.6), 28.0)
place(music, strings([46, 53, 58, 62], 3.2, 0.075, 0.3, 0.4), 31.0)
place(music, brass([34, 46, 53], 3.2, 0.07, 1.5, 0.3), 31.0)
for t0 in np.arange(28.0, 34.0, 1.0):   # two-tone alarm
    tt = T(0.5)
    a = np.sign(np.sin(2 * np.pi * 660 * tt)) * 0.6 + np.sin(2 * np.pi * 660 * tt)
    place(fx, fft_filter(a, 300, 3000) * np.minimum(1, np.minimum(tt, 0.5 - tt) * 60) * 0.025, t0, 1, -0.4)
    place(fx, fft_filter(np.sin(2 * np.pi * 520 * tt) * 1.0, 300, 3000) * np.minimum(1, np.minimum(tt, 0.5 - tt) * 60) * 0.025, t0 + 0.5, 1, -0.4)
# explosion at 28.33 s
ex = T(4)
boom = fft_filter(rng.standard_normal(len(ex)), 20, 180) * np.exp(-ex * 1.1) * 1.4 + fft_filter(rng.standard_normal(len(ex)), 300, 7000) * np.exp(-ex * 3.0) * 0.5
boom += np.sin(2 * np.pi * 38 * ex) * np.exp(-ex * 2.5) * 0.8
place(fx, boom * 0.5, 28.33, 1, -0.2)
crack = fft_filter(rng.standard_normal(int(2.5 * SR)), 1200, 8000) * (rng.random(int(2.5 * SR)) > 0.985) * np.exp(-T(2.5) * 1.5)
place(fx, crack * 0.3, 28.4, 1, -0.4)
place(music, timp(41, 2.0, 1.2), 28.33)
for t0 in np.arange(32.0, 33.9, 0.12):   # timpani roll crescendo
    place(music, timp(49, 0.6, 0.15 + 0.3 * (t0 - 32) / 2), t0)
# footsteps running
for t0 in np.arange(28.15, 30.5, 0.33):
    place(fx, thump(80, 0.12, 0.3), t0, 1, 0.1)
# reverse swell into the golden light
sw = T(2.0)
place(fx, fft_filter(rng.standard_normal(len(sw)), 2000, 12000) * (sw / 2) ** 3 * 0.14, 32.1, 1, 0)
place(music, strings([62, 69, 74], 2.0, 0.05, 1.9, 0.05), 32.1)

# --- 34-40: golden light, D major resolution, fade to silence
place(music, timp(36.7, 3, 1.1), 34.0)
place(music, strings(D, 6.0, 0.1, 0.3, 4.0), 34.0)
place(music, brass([38, 50, 57, 62, 66], 5.0, 0.08, 0.4, 3.5), 34.0)
place(music, choir([62, 66, 69, 74], 6.0, 0.05, 1.0, 4.0), 34.0)
for t0, m, v in [(36.2, 74, 0.3), (37.0, 69, 0.26), (37.8, 66, 0.24), (38.6, 62, 0.28)]:
    place(music, piano(m, 3.5, v), t0, 1, 0.15)
shim = sum(np.sin(2 * np.pi * hz(m) * T(5)) for m in [86, 90, 93]) * np.minimum(1, T(5) / 0.5) * np.exp(-T(5) * 0.6) * 0.006
place(fx, shim, 34.1, 1, 0.3)

# ---------------- space ambience drone under everything ----------------
dr = fft_filter(rng.standard_normal(N), 30, 160) * 0.08 + np.sin(2 * np.pi * 36.7 * np.arange(N) / SR) * 0.012
place(fx, dr, 0)

# ---------------- reverb + mix ----------------
ir = reverb_ir(3.8, 3.2, 2)
mus = np.stack([conv(music[:, c], ir)[:N] * 0.55 + music[:, c] for c in range(2)], 1)
vir = reverb_ir(1.6, 1.2, 5)
vo = np.stack([conv(voice[:, c], vir)[:N] * 0.12 + voice[:, c] for c in range(2)], 1)
# duck music under voice
env = np.abs(voice).max(1)
k = int(0.25 * SR)
env = np.convolve(env, np.ones(k) / k, "same")
duck = 1 - np.clip(env * 6, 0, 0.45)
out = vo * 1.0 + mus * duck[:, None] * 0.9 + fx * 0.8
tt = np.arange(N) / SR
out *= np.clip((40 - tt) / 1.2, 0, 1)[:, None] * np.clip(tt / 0.3, 0, 1)[:, None]
out /= max(1e-6, np.abs(out).max()) / 0.9
write("soundtrack.wav", out)
print("done", np.abs(out).max())
