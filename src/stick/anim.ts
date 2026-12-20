// Animation helpers for the Stickman rig: pose mixing, keyframes, cycles, noise.
import type { Pose, Face, HandTarget, Vec } from "./Stickman";
import { BODY } from "./Stickman";

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const backOut = (t: number) => { t = clamp01(t); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));

const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** smooth value noise in [-1,1] */
export const noise = (x: number, seed = 0) => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
};

const NUM: (keyof Pose)[] = ["x", "y", "lean", "head", "lSh", "lEl", "rSh", "rEl", "lHip", "lKn", "rHip", "rKn", "lFoot", "rFoot", "squash"];
const DEF: Partial<Record<keyof Pose, number>> = { lSh: -12, rSh: 12, lHip: -7, rHip: 7, squash: 1 };

const mixHand = (a: Pose, b: Pose, k: "l" | "r", t: number, out: Pose) => {
  const ta = a[`${k}Hand`] as HandTarget | undefined, tb = b[`${k}Hand`] as HandTarget | undefined;
  const wa = ta ? (a[`${k}HandW`] ?? 1) : 0, wb = tb ? (b[`${k}HandW`] ?? 1) : 0;
  const w = lerp(wa, wb, t);
  if (!ta && !tb) return;
  let tgt: HandTarget;
  if (Array.isArray(ta) && Array.isArray(tb)) tgt = [lerp(ta[0], tb[0], t), lerp(ta[1], tb[1], t)];
  else tgt = (!ta || (tb && t >= 0.5) ? tb : ta)!;
  (out as any)[`${k}Hand`] = tgt; (out as any)[`${k}HandW`] = w;
  const bend = (t >= 0.5 ? b : a)[`${k}Bend`] ?? (b[`${k}Bend`] ?? a[`${k}Bend`]);
  if (bend) (out as any)[`${k}Bend`] = bend;
};

/** blend two poses (angles, root, IK weights) */
export const mix = (a: Pose, b: Pose, t: number): Pose => {
  const o: Pose = {};
  for (const k of NUM) (o as any)[k] = lerp((a[k] as number) ?? DEF[k] ?? 0, (b[k] as number) ?? DEF[k] ?? 0, t);
  mixHand(a, b, "l", t, o); mixHand(a, b, "r", t, o);
  return o;
};
/** add an offset pose (additive layer, e.g. breathing on top of a key pose) */
export const addPose = (a: Pose, d: Pose): Pose => {
  const o: Pose = { ...a };
  for (const k of NUM) if (d[k] !== undefined) (o as any)[k] = ((a[k] as number) ?? DEF[k] ?? 0) + (d[k] as number) - (k === "squash" ? 1 : 0);
  return o;
};

export type Key<T> = [number, T, ((t: number) => number)?];
/** keyframed poses: [[frame, pose, ease?], ...] — ease applies to the segment ending at that key */
export const keys = (f: number, ks: Key<Pose>[]): Pose => {
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (f <= ks[i][0]) {
      const [f0, p0] = ks[i - 1], [f1, p1, e] = ks[i];
      return mix(p0, p1, (e ?? ease)((f - f0) / (f1 - f0)));
    }
  }
  return ks[ks.length - 1][1];
};
/** keyframed numbers */
export const keysN = (f: number, ks: Key<number>[]): number => {
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (f <= ks[i][0]) { const [f0, a] = ks[i - 1], [f1, b, e] = ks[i]; return lerp(a, b, (e ?? ease)((f - f0) / (f1 - f0))); }
  return ks[ks.length - 1][1];
};
/** keyframed faces: numbers blend, enums switch at the midpoint */
export const keysF = (f: number, ks: Key<Face>[]): Face => {
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (f <= ks[i][0]) {
    const [f0, a] = ks[i - 1], [f1, b, e] = ks[i];
    const t = (e ?? ease)((f - f0) / (f1 - f0));
    const o: any = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const va = (a as any)[k], vb = (b as any)[k];
      if (typeof va === "number" || typeof vb === "number") o[k] = lerp(va ?? (k === "smile" || k === "brows" ? 0 : 0), vb ?? 0, t);
      else if (Array.isArray(va) && Array.isArray(vb)) o[k] = [lerp(va[0], vb[0], t), lerp(va[1], vb[1], t)];
      else o[k] = t < 0.5 ? (va ?? vb) : (vb ?? va);
    }
    if (a.brows === undefined && b.brows === undefined) delete o.brows;
    return o;
  }
  return ks[ks.length - 1][1];
};

/** natural blinks: returns 0..1 */
export const blink = (f: number, fps = 30, seed = 1) => {
  const period = fps * 3.1;
  const local = (f + seed * 37) % period;
  const d = Math.abs(local - period * 0.5);
  return d < 3 ? 1 - d / 3 : 0;
};

/** breathing / idle sway, additive */
export const idle = (f: number, fps = 30, amt = 1, seed = 0): Pose => {
  const t = f / fps;
  return {
    lean: noise(t * 0.6, seed) * 1.5 * amt, head: noise(t * 0.5, seed + 3) * 3 * amt,
    lSh: Math.sin(t * 2.2) * 2 * amt, rSh: -Math.sin(t * 2.2) * 2 * amt,
    squash: 1 + Math.sin(t * 2.2) * 0.008 * amt,
  };
};

// ---------- presets (front view) ----------
export const POSES = {
  stand: { lSh: -17, rSh: 17, lEl: 6, rEl: -6, lHip: -6, rHip: 6 } as Pose,
  thinkChin: { lSh: -15, lEl: 25, lHip: -5, rHip: 6, head: 6, rHand: "chin", lHand: "hip", lBend: -1 } as Pose,
  handsHips: { lHand: "hip", rHand: "hip", lHip: -10, rHip: 10 } as Pose,
  wave: { lSh: -17, lEl: 6, rSh: 100, rEl: 55, lHip: -6, rHip: 6, head: -5 } as Pose,
  shrug: { lSh: -55, lEl: -95, rSh: 55, rEl: 95, lHip: -7, rHip: 7, head: 8 } as Pose,
  cheer: { lSh: -135, lEl: -20, rSh: 135, rEl: 20, lHip: -14, rHip: 14 } as Pose,
  scared: { lSh: -55, lEl: -115, rSh: 55, rEl: 115, lHip: -13, rHip: 13, lKn: 12, rKn: -12, squash: 0.94 } as Pose,
  pocketsOut: { lSh: -22, lEl: 18, rSh: 22, rEl: -18, lHip: -9, rHip: 9 } as Pose,
  sad: { lean: 0, head: 14, lSh: -9, rSh: 9, lEl: 3, rEl: -3, lHip: -4, rHip: 4 } as Pose,
  point: { lSh: -17, rSh: 100, rEl: 0, lHip: -6, rHip: 6 } as Pose,
  facepalm: { lSh: -17, rHand: "mouth", head: -10, lHip: -6, rHip: 6 } as Pose,
  scratch: { lSh: -17, rHand: "head", head: 8, lHip: -6, rHip: 6 } as Pose,
  liftOverhead: { lSh: -160, lEl: -10, rSh: 160, rEl: 10, lHip: -16, rHip: 16, squash: 0.97 } as Pose,
  curl: (t: number): Pose => ({ lSh: -8, lEl: 0, rSh: 12, rEl: -lerp(0, 140, t), lHip: -8, rHip: 8, lean: -2 }),
  talk: { lSh: -30, lEl: -55, rSh: 30, rEl: 55, lHip: -6, rHip: 6 } as Pose,
};

// ---------- cycles ----------
/** side-view walk, facing screen-right; phase in cycles. Use walkSpeed for root motion. */
export const walk = (phase: number, o: { stride?: number; knee?: number; arm?: number; lean?: number; bounce?: number } = {}): Pose => {
  const A = o.stride ?? 26, K = o.knee ?? 36, C = o.arm ?? 28;
  const p = phase * Math.PI * 2, s = Math.sin(p), c = Math.cos(p);
  // swing knee peaks a little before the thigh passes vertical
  const knee = (cc: number, ss: number) => -(4 + K * Math.max(0, cc * 0.8 - ss * 0.6) ** 1.2 + 6 * Math.max(0, -ss));
  return {
    lean: (o.lean ?? 4) + Math.abs(c) * 1.5, head: -2 + Math.sin(p * 2) * 1.5,
    lHip: A * s, lKn: knee(c, s), rHip: -A * s, rKn: knee(-c, -s),
    lFoot: Math.max(0, -s) * 18 * Math.max(0, c), rFoot: Math.max(0, s) * 18 * Math.max(0, -c),
    lSh: -C * s, lEl: 22 + 10 * Math.max(0, -s), rSh: C * s, rEl: 22 + 10 * Math.max(0, s),
  };
};
export const walkSpeed = (o: { stride?: number } = {}, style: keyof typeof BODY = "line") => {
  const B = BODY[style], L = B.thigh + B.shin, A = (o.stride ?? 26) * Math.PI / 180;
  return 2 * 2 * L * Math.sin(A) * 0.93; // px per cycle
};
export const run = (phase: number): Pose => {
  const p = phase * Math.PI * 2, s = Math.sin(p), c = Math.cos(p);
  return {
    lean: 14, head: -6,
    lHip: 40 * s + 5, lKn: -(15 + 85 * Math.max(0, c)), rHip: -40 * s + 5, rKn: -(15 + 85 * Math.max(0, -c)),
    lSh: -50 * s, lEl: 85, rSh: 50 * s, rEl: 85,
  };
};
/** front-facing dance on a beat grid */
export const dance = (f: number, fps = 30, bpm = 118): Pose => {
  const beat = (f / fps) * (bpm / 60);
  const moves: Pose[] = [
    { lSh: -125, lEl: -30, rSh: 45, rEl: 70, lHip: -20, rHip: 8, rKn: -20, lean: -6, head: -8 },
    { lSh: -45, lEl: -70, rSh: 125, rEl: 30, lHip: -8, rHip: 20, lKn: 20, lean: 6, head: 8 },
    { lSh: -95, lEl: -80, rSh: 95, rEl: 80, lHip: -18, rHip: 18, lKn: 15, rKn: -15, squash: 0.92 },
    { lSh: -140, lEl: -15, rSh: 140, rEl: 15, lHip: -12, rHip: 12, squash: 1.06 },
  ];
  const i = Math.floor(beat), t = beat - i;
  const a = moves[i % moves.length], b = moves[(i + 1) % moves.length];
  const hit = backOut(clamp01(t / 0.45));
  const p = mix(a, b, hit);
  return { ...p, y: -Math.max(0, Math.sin(t * Math.PI)) * 10 };
};
/** gestures while talking: additive arm noise */
export const talkGesture = (f: number, fps = 30, amt = 1, seed = 0): Pose => {
  const t = f / fps;
  return {
    lSh: noise(t * 1.3, seed) * 22 * amt, lEl: noise(t * 1.7, seed + 1) * 30 * amt,
    rSh: noise(t * 1.2, seed + 2) * 22 * amt, rEl: noise(t * 1.6, seed + 3) * 30 * amt,
    head: noise(t * 1.1, seed + 4) * 6 * amt, lean: noise(t * 0.8, seed + 5) * 3 * amt,
  };
};
/** fake lip-flap for talking: 0..1 */
export const flap = (f: number, seed = 0) => clamp01(0.5 + 0.5 * noise(f * 0.55, seed) + 0.3 * Math.sin(f * 1.3));
/** shake / tremble offset */
export const tremble = (f: number, amt = 1): Vec => [noise(f * 0.9, 11) * amt, noise(f * 0.9, 23) * amt];
