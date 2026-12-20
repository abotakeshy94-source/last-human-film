import numpy as np, wave
SR=48000
DUR=40.0
N=int(SR*DUR)
rng=np.random.default_rng(9)
A4=440.0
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

def thump(f=48, d=0.18, a=1.0):
    tt = np.arange(int(d * SR)) / SR
    return np.sin(2 * np.pi * f * tt * (1 - tt * 1.5)) * np.exp(-tt * 28) * a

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
