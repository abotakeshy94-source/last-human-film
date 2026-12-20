// Rigged SVG stick figure for Remotion. Everything is driven by props (pose, face),
// so animation = computing a Pose per frame (see anim.ts).
//
// Angle convention (degrees, screen space, before facing flip):
//   0 = pointing straight down, +90 = pointing screen-right, -90 = screen-left, 180 = up.
//   l* = limb on the screen-left side, r* = screen-right side.
//   Elbow/knee values are relative to the parent bone.
//   lean / head: + = tilt to the screen-right (clockwise).
import React, { useMemo } from "react";

export type Vec = [number, number];
export type HandTarget = Vec | "chin" | "mouth" | "head" | "hip" | "chest" | "ear";

export type Pose = {
  x?: number; y?: number;       // root offset in px (y<0 = up)
  lean?: number; head?: number;
  lSh?: number; lEl?: number; rSh?: number; rEl?: number;
  lHip?: number; lKn?: number; rHip?: number; rKn?: number;
  lFoot?: number; rFoot?: number;          // extra toe rotation
  lHand?: HandTarget; rHand?: HandTarget;  // IK target (overrides lSh/lEl)
  lHandW?: number; rHandW?: number;        // IK weight 0..1 (default 1 when a target is set)
  lBend?: 1 | -1; rBend?: 1 | -1;          // elbow side for IK (default: outward)
  squash?: number;                          // 1 = normal; <1 squashed, >1 stretched (anchored at feet)
};

export type Eyes = "dot" | "oval" | "tall" | "round" | "happy" | "closed" | "x" | "sad" | "none";
export type Face = {
  eyes?: Eyes; eyeSize?: number; look?: Vec; blink?: number; turn?: number;
  brows?: number;      // + angry (inner ends down), - worried (inner ends up); undefined = none
  browY?: number;      // raise (+) or lower (-) the brows
  mouth?: "line" | "open" | "teeth" | "wavy" | "o" | "none";
  smile?: number;      // -1 frown .. 1 smile (for line/open)
  open?: number;       // 0..1 for "open" / "o"
  mouthW?: number;     // width multiplier
  blush?: number; sweat?: number; tears?: number;
};

export type StickStyle = "line" | "oval" | "toon" | "silhouette" | "clay";
export type Outfit = { shirt?: string; pants?: string; shoes?: string; sole?: string; cap?: string; capText?: string; tie?: string; hair?: "none" | "tuft" | "spiky" | "messy" | "bald" | "side"; hairColor?: string; beard?: string; glasses?: boolean; long?: boolean; beanie?: string };

type Props = {
  pose: Pose; face?: Face; style?: StickStyle; outfit?: Outfit;
  facing?: "front" | "right" | "left";
  x?: number; y?: number; scale?: number;  // where the feet touch the ground
  color?: string; skin?: string; width?: number;
  groundLock?: boolean; shadow?: boolean; boil?: number; frame?: number;
  props?: { lHand?: React.ReactNode; rHand?: React.ReactNode }; // drawn at the hands
  prop?: { lHand?: "briefcase" | "dumbbell" | "gun" | "glass"; rHand?: "briefcase" | "dumbbell" | "gun" | "glass" };
};

const R2D = 180 / Math.PI;
export const dir = (a: number): Vec => [Math.sin(a / R2D), Math.cos(a / R2D)];
const add = (p: Vec, q: Vec, s = 1): Vec => [p[0] + q[0] * s, p[1] + q[1] * s];
const angleOf = (v: Vec) => Math.atan2(v[0], v[1]) * R2D;
const len = (v: Vec) => Math.hypot(v[0], v[1]);
const rot = (v: Vec, deg: number): Vec => {
  const c = Math.cos(deg / R2D), s = Math.sin(deg / R2D);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
};

export const BODY = {
  line:       { thigh: 27, shin: 27, torso: 36, upper: 21, fore: 20, headR: 17, neck: 2, w: 3.2, hand: 3.2 },
  oval:       { thigh: 21, shin: 21, torso: 27, upper: 16, fore: 15, headR: 23, neck: 1, w: 2.6, hand: 4.2 },
  toon:       { thigh: 23, shin: 24, torso: 30, upper: 19, fore: 18, headR: 21, neck: 2, w: 4.2, hand: 4.6 },
  silhouette: { thigh: 26, shin: 26, torso: 34, upper: 20, fore: 19, headR: 18, neck: 1, w: 7.5, hand: 5.5 },
  clay:       { thigh: 25, shin: 25, torso: 32, upper: 19, fore: 18, headR: 19, neck: 3, w: 8.5, hand: 5 },
};

// two-bone IK; returns absolute (screen) angles of upper & lower bones
function ik(s: Vec, t: Vec, a: number, b: number, outward: number, bend?: 1 | -1) {
  const v: Vec = [t[0] - s[0], t[1] - s[1]];
  const d = Math.min(Math.max(len(v), Math.abs(a - b) + 0.01), a + b - 0.01);
  const th = angleOf(v);
  const al = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)))) * R2D;
  const pick = (sg: number) => {
    const up = th + sg * al;
    const e = add(s, dir(up), a);
    return { up, lo: angleOf([t[0] - e[0], t[1] - e[1]]), ex: e[0] };
  };
  const A = pick(1), B = pick(-1);
  if (bend) return bend === 1 ? A : B;
  return (A.ex - s[0]) * outward >= (B.ex - s[0]) * outward ? A : B;
}
const lerpAng = (a: number, b: number, t: number) => {
  let d = ((b - a + 540) % 360) - 180;
  return a + d * t;
};

export const solve = (pose: Pose, style: StickStyle = "line") => {
  const B = BODY[style];
  const lean = pose.lean ?? 0, hip: Vec = [0, 0];
  const torsoDir = dir(180 - lean);
  const neck = add(hip, torsoDir, B.torso);
  const shoulder = add(hip, torsoDir, B.torso * 0.86);
  const headAng = lean + (pose.head ?? 0);
  const headC = add(neck, dir(180 - headAng), B.headR + B.neck);
  const headLocal = (p: Vec) => add(headC, rot(p, headAng));
  const named = (t: HandTarget, side: number): Vec => {
    if (Array.isArray(t)) return t;
    const R = B.headR;
    switch (t) {
      case "chin": return headLocal([side * R * 0.18, R * 0.98]);
      case "mouth": return headLocal([0, R * 0.55]);
      case "head": return headLocal([side * R * 0.75, -R * 0.75]);
      case "ear": return headLocal([side * R * 1.05, 0]);
      case "chest": return add(hip, torsoDir, B.torso * 0.6);
      case "hip": return [side * 9, -B.thigh * 0.12];
    }
  };
  const arm = (side: -1 | 1) => {
    const k = side < 0 ? "l" : "r";
    const sh = (pose as any)[k + "Sh"] ?? side * 17, el = (pose as any)[k + "El"] ?? 0;
    let up = sh - lean, lo = up + el;
    const tgt: HandTarget | undefined = (pose as any)[k + "Hand"];
    if (tgt) {
      const w = (pose as any)[k + "HandW"] ?? 1;
      const s = ik(shoulder, named(tgt, side), B.upper, B.fore, side, (pose as any)[k + "Bend"]);
      up = lerpAng(up, s.up, w); lo = lerpAng(lo, s.lo, w);
    }
    const e = add(shoulder, dir(up), B.upper);
    return { s: shoulder, e, h: add(e, dir(lo), B.fore), lo };
  };
  const leg = (side: -1 | 1) => {
    const k = side < 0 ? "l" : "r";
    const h = (pose as any)[k + "Hip"] ?? side * 7, kn = (pose as any)[k + "Kn"] ?? 0;
    const knee = add(hip, dir(h), B.thigh);
    const lo = h + kn;
    return { s: hip, e: knee, h: add(knee, dir(lo), B.shin), lo, foot: (pose as any)[k + "Foot"] ?? 0 };
  };
  return { B, lean, hip, neck, shoulder, headC, headAng, L: arm(-1), R: arm(1), LL: leg(-1), RL: leg(1) };
};

/** vertical offset the ground-lock applies (hip y relative to the feet line) */
export const rootOffset = (pose: Pose, style: StickStyle = "line") => {
  const S = solve(pose, style);
  return -(Math.max(S.LL.h[1], S.RL.h[1]) + (style === "toon" ? 6 : style === "clay" ? 5 : 3));
};
/** convert a screen point into the hip-local coordinates used by IK targets (ignores squash) */
export const toLocal = (X: number, Y: number, o: { x: number; y: number; scale: number; facing?: string; pose: Pose; style?: StickStyle }): [number, number] => {
  const flip = o.facing === "left" ? -1 : 1;
  const base = { ...o.pose, lHand: undefined, rHand: undefined };
  const oy = rootOffset(base, o.style);
  return [((X - o.x) / o.scale) * flip - (o.pose.x ?? 0), (Y - o.y) / o.scale - (o.pose.y ?? 0) - oy];
};
const limbPath = (a: Vec, b: Vec, c: Vec) => `M${a[0]},${a[1]} L${b[0]},${b[1]} L${c[0]},${c[1]}`;

export const Stickman: React.FC<Props> = ({
  pose, face = {}, style = "line", outfit = {}, facing = "front",
  x = 0, y = 0, scale = 1, color, skin, width, groundLock = true, shadow = true, boil = 0, frame = 0, props, prop,
}) => {
  const S = solve(pose, style);
  const { B } = S;
  const ink = color ?? (style === "clay" ? "#c9c9c9" : "#111");
  const W = width ?? B.w;
  const headFill = skin ?? (style === "silhouette" ? ink : style === "clay" ? "url(#clayHead)" : "#fff");
  const side = facing === "front";
  const fid = useMemo(() => "b" + Math.random().toString(36).slice(2, 8), []);

  // ground: lowest foot touches y=0
  const footY = Math.max(S.LL.h[1], S.RL.h[1]) + (style === "toon" ? 6 : style === "clay" ? 5 : 3);
  const oy = groundLock ? -footY : 0;
  const sq = pose.squash ?? 1;
  const flip = facing === "left" ? -1 : 1;

  const limb = (l: { s: Vec; e: Vec; h: Vec }, c = ink, w = W) => {
    if (style === "clay")
      return (<g>
        <path d={limbPath(l.s, l.e, l.h)} stroke="#9d9d9d" strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={limbPath(l.s, l.e, l.h)} stroke="#f1f1f1" strokeWidth={w * 0.62} fill="none" strokeLinecap="round" strokeLinejoin="round" transform="translate(-1.1,-1.1)" />
      </g>);
    return <path d={limbPath(l.s, l.e, l.h)} stroke={c} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  };

  const foot = (l: ReturnType<typeof solve>["LL"], s: -1 | 1) => {
    // toe direction: side view → +x; front view → outward
    const toe = side ? s : 1;
    const a = l.foot * toe;
    const c = l.h;
    if (style === "toon" || outfit.shoes) {
      const col = outfit.shoes ?? "#222", sole = outfit.sole ?? "#f4f4f4";
      return (<g transform={`translate(${c[0]},${c[1]}) rotate(${a}) scale(${toe},1)`}>
        <path d="M-6,-5 Q-6,-9 0,-9 Q7,-8 11,-3 Q13,1 10,3 L-7,3 Q-9,0 -6,-5Z" fill={col} stroke="#111" strokeWidth={1.8} />
        <path d="M-8,1.5 L11.5,1.5 Q12,4.5 9,5 L-6,5 Q-8.5,4.5 -8,1.5Z" fill={sole} stroke="#111" strokeWidth={1.6} />
      </g>);
    }
    if (style === "silhouette") return <ellipse cx={c[0] + toe * 4} cy={c[1] + 1} rx={8} ry={4.5} fill={ink} transform={`rotate(${a} ${c[0]} ${c[1]})`} />;
    if (style === "clay") return <ellipse cx={c[0] + toe * 4} cy={c[1] + 1} rx={8} ry={4.2} fill="#e6e6e6" stroke="#a8a8a8" strokeWidth={1.4} transform={`rotate(${a} ${c[0]} ${c[1]})`} />;
    return <path d={`M${c[0]},${c[1]} q${toe * 9},-1 ${toe * 10},2 q-2,2 ${-toe * 9},1.5 z`} fill="#fff" stroke={ink} strokeWidth={W * 0.8} strokeLinejoin="round" transform={`rotate(${a} ${c[0]} ${c[1]})`} />;
  };

  const hand = (h: Vec, k: "lHand" | "rHand") => {
    const r = B.hand;
    const p = prop?.[k];
    const extra = props?.[k];
    let item: React.ReactNode = null;
    if (p === "briefcase") item = <g transform={`translate(${h[0]},${h[1]})`}><rect x={-13} y={2} width={26} height={19} rx={3} fill="#2fb3d6" stroke="#1d7f9a" strokeWidth={1.5} /><path d="M-5,2 v-4 h10 v4" fill="none" stroke="#1d7f9a" strokeWidth={2} /><line x1={-13} y1={9} x2={13} y2={9} stroke="#1d7f9a" strokeWidth={1.2} /></g>;
    if (p === "dumbbell") item = <g transform={`translate(${h[0]},${h[1]})`}><rect x={-13} y={-1.6} width={26} height={3.2} fill="#444" /><rect x={-15} y={-7} width={5} height={14} rx={1.5} fill="#333" /><rect x={10} y={-7} width={5} height={14} rx={1.5} fill="#333" /></g>;
    if (p === "gun") item = <g transform={`translate(${h[0]},${h[1]}) scale(${flip === -1 ? 1 : 1},1)`}><path d="M-2,-5 h17 v5 h-9 l-2,7 h-5 z" fill="#f08a24" stroke="#7a3d00" strokeWidth={1.3} /></g>;
    if (p === "glass") item = <g transform={`translate(${h[0]},${h[1] - 4})`}><path d="M-5,-6 h10 l-1,12 h-8z" fill="#ffffffaa" stroke="#333" strokeWidth={1.2} /><path d="M-4.4,0 h8.8 l-0.5,5.5 h-7.8z" fill="#d68a1c" /></g>;
    const fist = style === "clay"
      ? <circle cx={h[0]} cy={h[1]} r={r} fill="#ededed" stroke="#a8a8a8" strokeWidth={1.3} />
      : style === "line" || style === "oval"
        ? <circle cx={h[0]} cy={h[1]} r={r} fill={style === "oval" ? "#fff" : ink} stroke={ink} strokeWidth={1.6} />
        : <circle cx={h[0]} cy={h[1]} r={r} fill={ink} />;
    return <g>{item}{fist}{extra && <g transform={`translate(${h[0]},${h[1]})`}>{extra}</g>}</g>;
  };

  // ---------- torso / clothes ----------
  const torso = () => {
    const hp = S.hip;
    if (style === "toon") {
      const shirt = outfit.shirt ?? "#222";
      const pants = outfit.pants ?? "#4a74b8";
      const n = rot([1, 0], -S.lean);
      const p = (o: Vec, s: number, k = 1): Vec => [o[0] + n[0] * s * k, o[1] + n[1] * s * k];
      const top = add(S.neck, dir(-S.lean), 1);
      // shorts (thick thighs drawn as strokes)
      const thighs = [S.LL, S.RL].map((l, i) => {
        const end = add(l.s, [(l.e[0] - l.s[0]) * 0.62, (l.e[1] - l.s[1]) * 0.62]);
        const ank = add(l.e, [(l.h[0] - l.e[0]) * 0.9, (l.h[1] - l.e[1]) * 0.9]);
        const d = outfit.long ? limbPath(l.s, l.e, ank) : `M${l.s[0]},${l.s[1]} L${end[0]},${end[1]}`;
        return (<g key={i}>
          <path d={d} stroke="#111" strokeWidth={outfit.long ? 12.5 : 15} strokeLinecap="butt" strokeLinejoin="round" fill="none" />
          <path d={d} stroke={pants} strokeWidth={outfit.long ? 9.5 : 11.5} strokeLinecap="butt" strokeLinejoin="round" fill="none" />
        </g>);
      });
      const sleeves = [S.L, S.R].map((a, i) => {
        const end = add(a.s, [(a.e[0] - a.s[0]) * 0.55, (a.e[1] - a.s[1]) * 0.55]);
        const wr = add(a.e, [(a.h[0] - a.e[0]) * 0.78, (a.h[1] - a.e[1]) * 0.78]);
        const d = outfit.long ? limbPath(a.s, a.e, wr) : `M${a.s[0]},${a.s[1]} L${end[0]},${end[1]}`;
        return (<g key={i}>
          <path d={d} stroke="#111" strokeWidth={outfit.long ? 11 : 13} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d={d} stroke={shirt} strokeWidth={outfit.long ? 8 : 9.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>);
      });
      const a1 = p(top, -12), a2 = p(top, 12), b1 = p(hp, -10.5), b2 = p(hp, 10.5);
      return { under: <g>{thighs}<path d={`M${b1[0]},${b1[1] - 2} L${b2[0]},${b2[1] - 2} L${b2[0]},${b2[1] + 4} L${b1[0]},${b1[1] + 4}Z`} fill={pants} stroke="#111" strokeWidth={2} /></g>,
        body: <g><path d={`M${a1[0]},${a1[1]} Q${S.neck[0]},${S.neck[1] + 4} ${a2[0]},${a2[1]} L${b2[0]},${b2[1]} L${b1[0]},${b1[1]} Z`} fill={shirt} stroke="#111" strokeWidth={2.2} strokeLinejoin="round" />{outfit.tie && <path d={`M${S.neck[0]},${S.neck[1] + 3} l-2.5,4 l2.5,14 l2.5,-14z`} fill={outfit.tie} />}</g>,
        sleeves };
    }
    const body = style === "clay"
      ? <g><path d={`M${S.neck[0]},${S.neck[1]} L${hp[0]},${hp[1]}`} stroke="#9d9d9d" strokeWidth={W * 1.25} strokeLinecap="round" /><path d={`M${S.neck[0]},${S.neck[1]} L${hp[0]},${hp[1]}`} stroke="#f2f2f2" strokeWidth={W * 0.85} strokeLinecap="round" transform="translate(-1.2,-1)" /></g>
      : <path d={`M${S.neck[0]},${S.neck[1]} L${hp[0]},${hp[1]}`} stroke={ink} strokeWidth={W} strokeLinecap="round" />;
    const tie = outfit.tie ? <path d={`M${S.neck[0]},${S.neck[1] + 1} l-3,3 l3,17 l3,-17z`} fill={outfit.tie} /> : null;
    return { under: null, body: <g>{body}{tie}</g>, sleeves: null };
  };
  const T = torso();

  return (
    <g transform={`translate(${x},${y}) scale(${scale * flip},${scale})`} filter={boil ? `url(#${fid})` : undefined}>
      {boil > 0 && (
        <defs>
          <filter id={fid} x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency={0.045} numOctaves={2} seed={Math.floor(frame / 3) % 7} />
            <feDisplacementMap in="SourceGraphic" scale={boil} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      )}
      <defs>
        <radialGradient id="clayHead" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stopColor="#ffffff" /><stop offset="0.6" stopColor="#ececec" /><stop offset="1" stopColor="#b9b9b9" /></radialGradient>
      </defs>
      {shadow && <ellipse cx={(S.LL.h[0] + S.RL.h[0]) / 2 + (pose.x ?? 0)} cy={0} rx={22 + Math.abs(S.LL.h[0] - S.RL.h[0]) / 2} ry={4.5}
        fill="#000" opacity={0.16 * Math.max(0.2, 1 + (pose.y ?? 0) / 150)} />}
      <g transform={`translate(${pose.x ?? 0},${(pose.y ?? 0)}) scale(${1 / Math.sqrt(sq)},${sq}) translate(0,${oy})`}>
        {limb(S.LL)}{limb(S.RL)}
        {T.under}
        {foot(S.LL, -1)}{foot(S.RL, 1)}
        {T.body}
        <Head S={S} style={style} face={face} fill={headFill} ink={ink} W={W} frame={frame} outfit={outfit} facing={facing} />
        {limb(S.L)}{limb(S.R)}
        {T.sleeves}
        {hand(S.L.h, "lHand")}{hand(S.R.h, "rHand")}
      </g>
    </g>
  );
};

const Head: React.FC<{ S: ReturnType<typeof solve>; style: StickStyle; face: Face; fill: string; ink: string; W: number; frame: number; outfit: Outfit; facing: string }> = ({ S, style, face, fill, ink, W, frame, outfit }) => {
  const R = S.B.headR;
  const turn = face.turn ?? 0;
  const fx = turn * R * 0.38;
  const featInk = style === "silhouette" ? "#fff" : style === "clay" ? "#2a2a2a" : ink;
  const blink = Math.min(1, Math.max(0, face.blink ?? 0));
  const es = face.eyeSize ?? 1;
  const look = face.look ?? [0, 0];
  const eyes = face.eyes ?? (style === "oval" ? "tall" : style === "toon" ? "oval" : style === "clay" ? "oval" : "dot");
  const ex = R * (style === "oval" ? 0.3 : 0.34) * (1 - Math.abs(turn) * 0.25);
  const ey = style === "oval" ? -R * 0.05 : -R * 0.1;
  const eye = (s: number) => {
    const cx = fx + s * ex, cy = ey;
    const lx = look[0] * R * 0.1, ly = look[1] * R * 0.1;
    const sy = 1 - blink * 0.92;
    switch (eyes) {
      case "none": return null;
      case "dot": return <ellipse cx={cx + lx} cy={cy + ly} rx={R * 0.085 * es} ry={R * 0.13 * es * sy} fill={featInk} />;
      case "oval": return (<g><ellipse cx={cx + lx * 0.6} cy={cy + ly * 0.6} rx={R * 0.13 * es} ry={R * 0.2 * es * sy} fill={featInk} />
        {style === "clay" && sy > 0.5 && <circle cx={cx + lx * 0.6 - R * 0.04} cy={cy + ly * 0.6 - R * 0.08} r={R * 0.04} fill="#fff" />}</g>);
      case "tall": return <rect x={cx + lx - R * 0.055 * es} y={cy + ly - R * 0.3 * es * sy} width={R * 0.11 * es} height={R * 0.6 * es * sy} rx={R * 0.055} fill={featInk} />;
      case "round": return (<g>
        <ellipse cx={cx} cy={cy} rx={R * 0.27 * es} ry={R * 0.3 * es * sy} fill="#fff" stroke={featInk} strokeWidth={1.8} />
        {sy > 0.3 && <circle cx={cx + lx * 1.2} cy={cy + ly * 1.2} r={R * 0.12 * es} fill={featInk} />}
      </g>);
      case "happy": return <path d={`M${cx - R * 0.13},${cy + R * 0.05} Q${cx},${cy - R * 0.17} ${cx + R * 0.13},${cy + R * 0.05}`} stroke={featInk} strokeWidth={2.2} fill="none" strokeLinecap="round" />;
      case "sad": return <path d={`M${cx - R * 0.13},${cy - R * 0.03} Q${cx},${cy + R * 0.12} ${cx + R * 0.13},${cy - R * 0.03}`} stroke={featInk} strokeWidth={2.2} fill="none" strokeLinecap="round" />;
      case "closed": return <path d={`M${cx - R * 0.13},${cy} L${cx + R * 0.13},${cy}`} stroke={featInk} strokeWidth={2.2} strokeLinecap="round" />;
      case "x": return <path d={`M${cx - R * 0.1},${cy - R * 0.1} L${cx + R * 0.1},${cy + R * 0.1} M${cx + R * 0.1},${cy - R * 0.1} L${cx - R * 0.1},${cy + R * 0.1}`} stroke={featInk} strokeWidth={2.2} strokeLinecap="round" />;
    }
  };
  const brow = (s: number) => {
    if (face.brows === undefined) return null;
    const cx = fx + s * ex, cy = ey - R * (eyes === "round" ? 0.45 : 0.36) - (face.browY ?? 0) * R * 0.12;
    const t = face.brows * 0.16 * R; // inner end offset
    return <path d={`M${cx - s * R * 0.16},${cy + t} L${cx + s * R * 0.16},${cy - t * 0.4}`} stroke={featInk} strokeWidth={2.3} strokeLinecap="round" />;
  };
  const mouth = () => {
    const m = face.mouth ?? "line";
    if (m === "none") return null;
    const w = R * 0.32 * (face.mouthW ?? 1), cy = R * (style === "oval" ? 0.42 : 0.42), cx = fx * 1.1;
    const sm = face.smile ?? 0, op = face.open ?? 0.5;
    if (m === "line") return <path d={`M${cx - w},${cy - sm * R * 0.06} Q${cx},${cy + sm * R * 0.3} ${cx + w},${cy - sm * R * 0.06}`} stroke={featInk} strokeWidth={2.2} fill="none" strokeLinecap="round" />;
    if (m === "o") return <ellipse cx={cx} cy={cy + R * 0.05} rx={R * 0.1 * (0.6 + op)} ry={R * 0.13 * (0.6 + op)} fill={featInk} />;
    if (m === "wavy") return <path d={`M${cx - w},${cy} q${w / 4},-${R * 0.08} ${w / 2},0 t${w / 2},0 t${w / 2},0 t${w / 2},0`} stroke={featInk} strokeWidth={2} fill="none" strokeLinecap="round" />;
    if (m === "teeth") {
      const h = R * 0.22;
      return (<g><rect x={cx - w} y={cy - h / 2} width={w * 2} height={h} rx={h * 0.45} fill="#fff" stroke={featInk} strokeWidth={1.8} />
        <line x1={cx - w} y1={cy} x2={cx + w} y2={cy} stroke={featInk} strokeWidth={1.2} />
        {[-0.5, 0, 0.5].map((k) => <line key={k} x1={cx + k * w} y1={cy - h / 2} x2={cx + k * w} y2={cy + h / 2} stroke={featInk} strokeWidth={1.2} />)}</g>);
    }
    // open
    const top = cy - sm * R * 0.05, bot = top + R * 0.1 + op * R * 0.35;
    return (<g>
      <path d={`M${cx - w},${top} Q${cx},${top + sm * R * 0.12} ${cx + w},${top} Q${cx},${bot + sm * R * 0.12} ${cx - w},${top}Z`} fill={style === "silhouette" ? "#fff" : "#3a1414"} stroke={featInk} strokeWidth={1.8} strokeLinejoin="round" />
      {op > 0.35 && <ellipse cx={cx} cy={(top + bot) / 2 + R * 0.08} rx={w * 0.45} ry={R * 0.06} fill="#e46a6a" />}
    </g>);
  };
  const hair = () => {
    const h = outfit.hair ?? (style === "line" ? "tuft" : "none");
    if (h === "none") return null;
    const hc = outfit.hairColor ?? "#111";
    if (h === "bald" || h === "side") return <g fill={hc} stroke="#111" strokeWidth={1.2}>
      <path d={`M${-R * 0.98},${R * 0.05} Q${-R * 1.12},${-R * 0.45} ${-R * 0.72},${-R * 0.62} Q${-R * 0.85},${-R * 0.2} ${-R * 0.82},${R * 0.12}Z`} />
      <path d={`M${R * 0.98},${R * 0.05} Q${R * 1.12},${-R * 0.45} ${R * 0.72},${-R * 0.62} Q${R * 0.85},${-R * 0.2} ${R * 0.82},${R * 0.12}Z`} />
      {h === "side" && <path d={`M${-R * 0.75},${-R * 0.6} Q0,${-R * 1.25} ${R * 0.75},${-R * 0.6} Q0,${-R * 0.95} ${-R * 0.75},${-R * 0.6}Z`} />}
    </g>;
    if (h === "tuft") return <path d={`M${-R * 0.05},${-R * 0.98} q${R * 0.05},-${R * 0.25} ${R * 0.22},-${R * 0.3} M${R * 0.08},${-R * 0.98} q${R * 0.1},-${R * 0.16} ${R * 0.3},-${R * 0.12}`} stroke={ink} strokeWidth={1.8} fill="none" strokeLinecap="round" />;
    if (h === "spiky") return <path d={`M${-R * 0.85},${-R * 0.45} L${-R * 0.7},${-R * 1.25} L${-R * 0.35},${-R * 0.85} L${-R * 0.1},${-R * 1.4} L${R * 0.15},${-R * 0.9} L${R * 0.5},${-R * 1.3} L${R * 0.55},${-R * 0.8} L${R * 0.9},${-R * 0.95} L${R * 0.85},${-R * 0.4} Q0,${-R * 0.75} ${-R * 0.85},${-R * 0.45}Z`} fill="#111" />;
    return <path d={`M${-R * 0.6},${-R * 0.8} q${R * 0.1},-${R * 0.35} ${R * 0.35},-${R * 0.2} q${R * 0.1},-${R * 0.3} ${R * 0.4},-${R * 0.1} q${R * 0.2},-${R * 0.2} ${R * 0.4},${R * 0.1}`} stroke={ink} strokeWidth={2} fill="none" strokeLinecap="round" />;
  };
  const cap = () => outfit.cap && (<g>
    <path d={`M${-R * 1.02},${-R * 0.15} Q${-R},${-R * 1.12} 0,${-R * 1.1} Q${R},${-R * 1.12} ${R * 1.02},${-R * 0.15} Z`} fill={outfit.cap} stroke="#111" strokeWidth={2} />
    <path d={`M${R * 0.2},${-R * 0.2} Q${R * 1.4},${-R * 0.35} ${R * 1.55},${-R * 0.05} L${R * 0.6},${-R * 0.02}Z`} fill={outfit.cap} stroke="#111" strokeWidth={2} />
    {outfit.capText && <text x={-R * 0.05} y={-R * 0.45} fontSize={R * 0.26} fontWeight={800} fill="#fff" textAnchor="middle" fontFamily="Arial">{outfit.capText}</text>}
  </g>);
  const drop = (x: number, y: number, s: number, o = 1) => <path transform={`translate(${x},${y}) scale(${s})`} d="M0,-6 Q4,0 3,3 Q0,6 -3,3 Q-4,0 0,-6Z" fill="#6ec3f0" stroke="#2b7fb0" strokeWidth={0.8} opacity={o} />;
  return (
    <g transform={`translate(${S.headC[0]},${S.headC[1]}) rotate(${S.headAng})`}>
      <circle r={R} fill={fill} stroke={style === "clay" ? "none" : ink} strokeWidth={style === "silhouette" ? 0 : W * 0.9} />
      {hair()}
      {face.blush ? <g opacity={face.blush}><ellipse cx={fx - R * 0.55} cy={R * 0.2} rx={R * 0.16} ry={R * 0.09} fill="#f2a0a0" /><ellipse cx={fx + R * 0.55} cy={R * 0.2} rx={R * 0.16} ry={R * 0.09} fill="#f2a0a0" /></g> : null}
      {eye(-1)}{eye(1)}{brow(-1)}{brow(1)}{mouth()}
      {face.sweat ? drop(R * 0.78, -R * 0.35 + ((frame * 0.6) % 10), R * 0.09, face.sweat) : null}
      {face.tears ? <g opacity={face.tears}>{[-1, 1].map((s) => <path key={s} d={`M${fx + s * ex},${ey + R * 0.2} q${s * 2},${R * 0.4} 0,${R * 0.75}`} stroke="#6ec3f0" strokeWidth={R * 0.1} fill="none" strokeLinecap="round" />)}</g> : null}
      {outfit.beard && <path d={`M${-R * 0.78},${R * 0.2} Q${-R * 0.7},${R * 1.15} 0,${R * 1.28} Q${R * 0.7},${R * 1.15} ${R * 0.78},${R * 0.2} Q${R * 0.45},${R * 0.75} ${fx + R * 0.3},${R * 0.62} Q${fx},${R * 0.5} ${fx - R * 0.3},${R * 0.62} Q${-R * 0.45},${R * 0.75} ${-R * 0.78},${R * 0.2}Z`} fill={outfit.beard} stroke="#111" strokeWidth={1.6} strokeLinejoin="round" />}
      {outfit.beard && <path d={`M${fx - R * 0.34},${R * 0.3} Q${fx},${R * 0.18} ${fx + R * 0.34},${R * 0.3} Q${fx},${R * 0.4} ${fx - R * 0.34},${R * 0.3}Z`} fill={outfit.beard} stroke="#111" strokeWidth={1.4} />}
      {outfit.glasses && <g fill="none" stroke="#111" strokeWidth={2}><circle cx={fx - ex} cy={ey} r={R * 0.24} /><circle cx={fx + ex} cy={ey} r={R * 0.24} /><path d={`M${fx - ex + R * 0.24},${ey} L${fx + ex - R * 0.24},${ey}`} /></g>}
      {outfit.beanie && <g><path d={`M${-R * 1.0},${-R * 0.3} Q${-R * 1.05},${-R * 1.15} 0,${-R * 1.12} Q${R * 1.05},${-R * 1.15} ${R * 1.0},${-R * 0.3}Z`} fill={outfit.beanie} stroke="#111" strokeWidth={2} /><rect x={-R * 1.06} y={-R * 0.48} width={R * 2.12} height={R * 0.26} rx={R * 0.1} fill={outfit.beanie} stroke="#111" strokeWidth={2} /><circle cx={0} cy={-R * 1.15} r={R * 0.16} fill={outfit.beanie} stroke="#111" strokeWidth={1.6} /></g>}
      {cap()}
    </g>
  );
};
