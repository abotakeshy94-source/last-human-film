"""Builds the full 40 s soundtrack: voice, radio, breathing, heartbeat, piano + strings, liftoff rumble."""
import numpy as np, wave

SR = 48000
DUR = 40.0
N = int(SR * DUR)
rng = np.random.default_rng(4)


def read(path):
    with wave.open(path) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        if w.getnchannels() == 2:
            x = x.reshape(-1, 2).mean(1)
    return x


def write(path, st):
    st = np.clip(st, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())


def place(buf, x, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    x = x[: max(0, N - i)]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    buf[i : i + len(x), 0] += x * gain * l * 1.414
    buf[i : i + len(x), 1] += x * gain * r * 1.414


def fft_filter(x, lo, hi, order=2.0):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** (2 * order))
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(X * g, len(x))


def conv(x, ir):
    n = len(x) + len(ir) - 1
    nf = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nf) * np.fft.rfft(ir, nf), nf)[:n]


def reverb_ir(sec=3.2, decay=2.6, seed=1):
    r = np.random.default_rng(seed)
    t = np.arange(int(sec * SR)) / SR
    ir = r.standard_normal(len(t)) * np.exp(-t * (6.9 / decay))
    ir = fft_filter(ir, 120, 7000)
    ir[: int(0.012 * SR)] = 0
    return ir / np.sqrt(np.sum(ir ** 2)) * 0.9


voice = np.zeros((N, 2))
music = np.zeros((N, 2))
fx = np.zeros((N, 2))

# ---------------- voice ----------------
lines = [("l1", 5.8), ("l2", 11.0), ("l3", 17.0), ("l4", 27.0), ("l5", 30.8), ("l6", 34.6)]
for k, t in lines:
    place(voice, read(f"p_{k}.wav"), t, 0.95)
# radio friend with quindar tones + static
f1 = read("p_f1.wav")
tq = np.arange(int(0.25 * SR)) / SR
q1 = np.sin(2 * np.pi * 2525 * tq) * 0.12 * np.minimum(1, np.minimum(tq, 0.25 - tq) * 200)
q2 = np.sin(2 * np.pi * 2475 * tq) * 0.12 * np.minimum(1, np.minimum(tq, 0.25 - tq) * 200)
place(voice, q1, 22.35, 1, 0.1)
place(voice, f1, 22.7, 0.3, 0.1)
static = fft_filter(rng.standard_normal(int(3.6 * SR)), 1500, 6000) * 0.008
static *= 1 + 0.8 * (rng.random(len(static)) > 0.997)
place(voice, static, 22.6, 1, 0.1)
place(voice, q2, 22.7 + len(f1) / SR + 0.05, 1, 0.1)

# ---------------- breathing inside the helmet ----------------
def breath(dur, inhale=True, amp=1.0, shaky=0.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    if inhale:
        b = fft_filter(noise, 700, 3800)
        env = np.sin(np.pi * t / dur) ** 1.5
    else:
        b = fft_filter(noise, 300, 2200)
        env = np.sin(np.pi * np.minimum(t / dur * 1.6, 1)) ** 1.2 * np.exp(-t / dur * 1.2)
    if shaky:
        env *= 1 - shaky * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (7 + 3 * rng.random()) * t)))
        env = fft_filter(env, 0, 40)
    return b * env * amp * 0.05


# (time, level, shaky)
t = 0.4
while t < 39.5:
    if 16.2 < t < 22.0:
        lvl, sh, ib, eb = 1.5, 0.75, 0.9, 1.3     # crying, sobbing breaths
    elif 22.0 <= t < 30.0:
        lvl, sh, ib, eb = 0.35, 0.0, 1.4, 2.0      # memory: distant
    elif t >= 30.0:
        lvl, sh, ib, eb = 1.0, 0.25, 1.4, 2.1
    else:
        lvl, sh, ib, eb = 0.9, 0.0, 1.3, 1.9
    # leave space under spoken words
    talking = any(s - 0.2 < t < s + d for s, d in [(5.8, 3.5), (11.0, 4.8), (17.0, 4.0), (27.0, 1.7), (30.8, 1.0), (34.6, 4.7)])
    if talking:
        lvl *= 0.25
    place(fx, breath(ib, True, lvl, sh), t, 1, -0.05)
    place(fx, breath(eb, False, lvl * 0.8, sh * 0.6), t + ib + 0.05, 1, 0.05)
    t += ib + eb + 0.3 + rng.random() * 0.6

# ---------------- heartbeat ----------------
def thump(f=48, d=0.18, a=1.0):
    tt = np.arange(int(d * SR)) / SR
    return np.sin(2 * np.pi * f * tt * (1 - tt * 1.5)) * np.exp(-tt * 28) * a


hb_t = 0.0
while hb_t < 38.5:
    lvl = 0.10
    if 16 < hb_t < 22: lvl = 0.22
    if 22 < hb_t < 30: lvl = 0.05
    if hb_t > 34: lvl = 0.14
    place(fx, thump(46, 0.2, lvl), hb_t)
    place(fx, thump(52, 0.16, lvl * 0.7), hb_t + 0.24)
    hb_t += 60 / (64 if 16 < hb_t < 22 else 56)

# ---------------- hatch clunk + footsteps (felt through the suit) ----------------
place(fx, thump(70, 0.3, 0.5) + fft_filter(rng.standard_normal(int(0.3 * SR)), 200, 1200) * np.exp(-np.arange(int(0.3 * SR)) / SR * 20) * 0.08, 0.35)
for st in [2.6, 3.35, 4.1, 4.85]:
    place(fx, thump(60, 0.22, 0.35), st)
    place(fx, fft_filter(rng.standard_normal(int(0.25 * SR)), 150, 900) * np.exp(-np.arange(int(0.25 * SR)) / SR * 22) * 0.06, st)
# sitting down on the rock
place(fx, thump(55, 0.3, 0.45), 17.6)

# ---------------- liftoff rumble (memory, muffled) ----------------
n = int(5.5 * SR)
tt = np.arange(n) / SR
rum = fft_filter(rng.standard_normal(n), 25, 260) * 0.5 + fft_filter(rng.standard_normal(n), 200, 1200) * 0.08
env = np.minimum(1, tt / 0.25) * np.exp(-np.maximum(0, tt - 1.2) / 1.6)
place(fx, rum * env * 0.2, 26.0)

# ---------------- music: piano + strings ----------------
A4 = 440.0
def hz(n):  # midi
    return A4 * 2 ** ((n - 69) / 12)


def piano(midi, dur=4.0, vel=0.5):
    f0 = hz(midi)
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    B = 0.00035
    for k in range(1, 11):
        fk = f0 * k * np.sqrt(1 + B * k * k)
        if fk > 12000: break
        a = (1 / k ** 1.25) * (1.2 if k == 2 else 1)
        dec = (2.8 + 3.5 * (60 / midi)) / (1 + 0.45 * (k - 1))
        out += a * np.sin(2 * np.pi * fk * t + rng.random() * 6) * np.exp(-t / dec)
    att = np.minimum(1, t / 0.004)
    rel = np.minimum(1, (dur - t) / 0.4)
    hammer = fft_filter(rng.standard_normal(n), 800, 5000) * np.exp(-t * 90) * 0.15
    return (out * att * rel + hammer) * vel * 0.06


def strings(midis, dur, amp=0.05, att=2.0, rel=2.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for m in midis:
        for det in (-0.07, 0.0, 0.06):
            f = hz(m + det)
            vib = 1 + 0.0025 * np.sin(2 * np.pi * 5.2 * t + rng.random() * 6)
            ph = 2 * np.pi * np.cumsum(f * vib) / SR
            saw = sum(np.sin(k * ph) / k for k in range(1, 12))
            out += saw
    out = fft_filter(out, 90, 2600)
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel)
    return out * env * amp / len(midis)


# chords (A minor): Am  F  C  G  | Am  F  Dm  E
prog = [
    [45, 57, 60, 64, 71], [41, 53, 57, 60, 67], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67],
    [45, 57, 60, 64, 69], [41, 53, 57, 62, 65], [38, 50, 57, 62, 65], [40, 52, 56, 59, 64],
]
# intro: lone notes
for tt_, m, v in [(1.2, 69, 0.35), (2.6, 64, 0.3), (3.9, 60, 0.28)]:
    place(music, piano(m, 5, v), tt_, 1, 0.1 * (m - 64) / 5)
# main body 5 -> 22 : broken chords every 2.1 s
t0 = 5.2
ci = 0
while t0 < 21.8:
    ch = prog[ci % len(prog)]
    place(music, piano(ch[0], 4.5, 0.35), t0, 1, -0.3)
    for j, m in enumerate(ch[1:]):
        place(music, piano(m, 3.5, 0.22 + 0.04 * (j == 3)), t0 + 0.18 + j * 0.26, 1, -0.2 + j * 0.15)
    t0 += 2.1
    ci += 1
# memory 22 -> 30 : strings swell + higher piano melody
place(music, strings([57, 64, 69, 72], 8.5, 0.03, 2.5, 2.5), 21.8, 1, 0)
place(music, strings([45, 52], 8.5, 0.025, 2.0, 2.5), 21.8, 1, 0)
mel = [(22.4, 76), (23.4, 74), (24.4, 72), (25.4, 71), (26.6, 72), (27.6, 69), (28.8, 67)]
for tt_, m in mel:
    place(music, piano(m, 3.5, 0.32), tt_, 1, 0.2)
for tt_, ch in [(22.2, prog[1]), (24.3, prog[2]), (26.4, prog[3]), (28.5, prog[0])]:
    place(music, piano(ch[0], 4, 0.3), tt_, 1, -0.3)
    place(music, piano(ch[2], 3, 0.16), tt_ + 0.3, 1, 0)
# 30 -> 34 : thin out
for tt_, m, v in [(30.4, 64, 0.22), (32.0, 60, 0.2), (33.3, 57, 0.18)]:
    place(music, piano(m, 4, v), tt_, 1, 0)
# 34 -> 38 : final resolution, then silence
place(music, strings([45, 52, 57, 60, 64], 4.6, 0.035, 1.4, 1.6), 33.9, 1, 0)
for j, m in enumerate([33, 45, 52, 57, 60, 64, 71]):
    place(music, piano(m, 4.4, 0.3 if j < 2 else 0.2), 34.2 + j * 0.2, 1, -0.3 + j * 0.1)
# hard limit: no music in the last 1.6 s
fade_i = int(37.6 * SR)
music[fade_i:] *= np.linspace(1, 0, N - fade_i)[:, None] ** 2

# reverb on music (long hall) and a touch on fx
irL, irR = reverb_ir(3.4, 3.0, 1), reverb_ir(3.4, 3.0, 2)
wetL = conv(music[:, 0], irL)[:N]
wetR = conv(music[:, 1], irR)[:N]
music_out = music * 0.75 + np.stack([wetL, wetR], 1) * 0.55
music_out[fade_i:] *= np.linspace(1, 0, N - fade_i)[:, None] ** 2

# memory section: everything else muffled & distant
mem = (np.arange(N) / SR > 22.0) & (np.arange(N) / SR < 30.0)

mix = voice * 1.6 + fx * 0.9 + music_out * 0.8
# gentle fade in/out
mix[: int(0.4 * SR)] *= np.linspace(0, 1, int(0.4 * SR))[:, None]
mix[-int(0.5 * SR):] *= np.linspace(1, 0, int(0.5 * SR))[:, None]
peak = np.max(np.abs(mix))
mix = mix / peak * 0.89
write("soundtrack.wav", mix)
print("peak", peak, "written soundtrack.wav")
def rms(a): return round(20*np.log10(np.sqrt((a**2).mean())+1e-9),1)
for nm, st in [("voice", voice*1.6), ("fx", fx*0.9), ("music", music_out*0.8)]:
    print(nm, [rms(st[int(s*SR):int((s+4)*SR)]) for s in range(0,40,4)])
