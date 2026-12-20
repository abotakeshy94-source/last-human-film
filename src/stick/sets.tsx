// Backgrounds and props for stick-figure stories (SVG, 720x1280 portrait).
import React from "react";
import { noise } from "./anim";

export const W = 720, H = 1280;
const HAND = "PatrickHand";

export const NightSky: React.FC<{ f: number; stars?: number }> = ({ f, stars = 0 }) => (
  <g>
    <defs>
      <linearGradient id="nsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1330" /><stop offset="0.7" stopColor="#24305e" /><stop offset="1" stopColor="#38447a" /></linearGradient>
    </defs>
    <rect width={W} height={H} fill="url(#nsky)" />
    {stars > 0 && Array.from({ length: 40 }).map((_, i) => <circle key={i} cx={(i * 197) % W} cy={(i * 131) % 520 + 40} r={1 + (i % 3) * 0.6} fill="#fff" opacity={stars * (0.4 + 0.4 * Math.sin(f * 0.1 + i))} />)}
  </g>
);

/** far city silhouettes with lit windows */
export const City: React.FC<{ ground: number; seed?: number; color?: string; lit?: string; day?: boolean }> = ({ ground, seed = 1, color = "#151c3a", lit = "#ffd36b", day }) => {
  const b: React.ReactNode[] = [];
  let x = -20, i = 0;
  while (x < W + 20) {
    const w = 70 + ((i * 37 + seed * 11) % 60), h = 220 + ((i * 89 + seed * 23) % 260);
    b.push(<rect key={"b" + i} x={x} y={ground - h} width={w} height={h} fill={color} />);
    for (let r = 0; r < Math.floor(h / 34) - 1; r++) for (let c = 0; c < Math.floor(w / 24); c++) {
      const on = ((i * 7 + r * 13 + c * 5 + seed) % 5) < 2;
      if (on || day) b.push(<rect key={`w${i}_${r}_${c}`} x={x + 8 + c * 24} y={ground - h + 16 + r * 34} width={12} height={18} fill={day ? "#cfe3f3" : lit} opacity={day ? 0.8 : 0.85} />);
    }
    x += w + 6; i++;
  }
  return <g>{b}</g>;
};

export const Street: React.FC<{ ground: number; wet?: boolean }> = ({ ground, wet = true }) => (
  <g>
    <rect x={0} y={ground} width={W} height={H - ground} fill="#2b2f45" />
    <rect x={0} y={ground} width={W} height={14} fill="#3d4260" />
    {wet && [0, 1, 2].map((i) => <ellipse key={i} cx={150 + i * 230} cy={ground + 90 + (i % 2) * 60} rx={90} ry={10} fill="#5a6390" opacity={0.35} />)}
    {[0, 1, 2, 3].map((i) => <rect key={"l" + i} x={30 + i * 190} y={ground + 150} width={100} height={8} fill="#c9c27a" opacity={0.5} />)}
  </g>
);

export const Lamp: React.FC<{ x: number; ground: number; on?: number }> = ({ x, ground, on = 1 }) => (
  <g>
    <defs><radialGradient id={`lg${x}`} cx="0.5" cy="0" r="1"><stop offset="0" stopColor="#ffe9a8" stopOpacity={0.55 * on} /><stop offset="1" stopColor="#ffe9a8" stopOpacity={0} /></radialGradient></defs>
    <path d={`M${x - 10},${ground - 470} L${x - 170},${ground} L${x + 150},${ground}Z`} fill={`url(#lg${x})`} style={{ mixBlendMode: "screen" }} />
    <rect x={x - 5} y={ground - 500} width={10} height={500} fill="#11131f" />
    <path d={`M${x},${ground - 495} q0,-30 -30,-30 h-10`} stroke="#11131f" strokeWidth={8} fill="none" />
    <path d={`M${x - 58},${ground - 520} h36 l-6,14 h-24z`} fill="#11131f" />
    <ellipse cx={x - 40} cy={ground - 503} rx={13} ry={5} fill="#fff6cf" opacity={on} />
  </g>
);

export const Rain: React.FC<{ f: number; n?: number; amt?: number; ground: number }> = ({ f, n = 90, amt = 1, ground }) => (
  <g opacity={amt}>
    {Array.from({ length: n }).map((_, i) => {
      const sp = 26 + (i % 5) * 4;
      const y = ((f * sp + i * 137) % (H + 200)) - 150;
      const x = (i * 73 + (i % 7) * 11) % (W + 80) - 40 - y * 0.12;
      return <line key={i} x1={x} y1={y} x2={x - 4} y2={y + 30} stroke="#b9c6f2" strokeWidth={1.6} opacity={0.55} />;
    })}
    {Array.from({ length: 14 }).map((_, i) => {
      const p = ((f + i * 9) % 18) / 18;
      return <ellipse key={"s" + i} cx={(i * 113) % W} cy={ground + 30 + (i * 37) % 200} rx={4 + p * 18} ry={1 + p * 4} fill="none" stroke="#b9c6f2" strokeWidth={1.4} opacity={(1 - p) * 0.7} />;
    })}
  </g>
);

export const BrickWall: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} fill="#5b3a3a" />
    {Array.from({ length: Math.ceil(h / 28) }).map((_, r) => Array.from({ length: Math.ceil(w / 60) + 1 }).map((_, c) =>
      <rect key={`${r}_${c}`} x={x + c * 60 - (r % 2) * 30} y={y + r * 28} width={56} height={24} fill="#6e4646" stroke="#3e2626" strokeWidth={2} />))}
  </g>
);

/** shop front with a glowing sign */
export const Shop: React.FC<{ x: number; ground: number; w: number; name: string; color: string; signColor: string; window?: "bread" | "tickets"; f: number }> = ({ x, ground, w, name, color, signColor, window, f }) => {
  const h = 420;
  const flick = 0.85 + 0.15 * Math.sin(f * 0.4 + x);
  return (
    <g>
      <rect x={x} y={ground - h} width={w} height={h} fill={color} stroke="#111" strokeWidth={3} />
      <rect x={x + 18} y={ground - h + 18} width={w - 36} height={70} rx={10} fill="#1a1a1a" stroke="#111" strokeWidth={3} />
      <text x={x + w / 2} y={ground - h + 70} textAnchor="middle" fontFamily={HAND} fontSize={50} fill={signColor} opacity={flick} style={{ filter: `drop-shadow(0 0 8px ${signColor})` }}>{name}</text>
      <rect x={x + 22} y={ground - h + 120} width={w - 44} height={170} fill="#ffdc8a" stroke="#111" strokeWidth={3} />
      {window === "bread" && [0, 1, 2].map((i) => <g key={i} transform={`translate(${x + 60 + i * ((w - 120) / 2)},${ground - h + 240}) rotate(-15)`}><Bread s={1.3} /></g>)}
      {window === "tickets" && [0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${x + 50 + i * ((w - 100) / 3)},${ground - h + 200}) rotate(${-8 + i * 5})`}><Ticket s={0.8} /></g>)}
      <rect x={x + w / 2 - 35} y={ground - 120} width={70} height={120} fill="#3a2a1e" stroke="#111" strokeWidth={3} />
      <path d={`M${x - 10},${ground - h + 100} h${w + 20} l-15,25 h-${w - 10}z`} fill={signColor} stroke="#111" strokeWidth={3} />
    </g>
  );
};

export const Bread: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <g transform={`scale(${s})`}>
    <ellipse cx={0} cy={0} rx={26} ry={9} fill="#d9963f" stroke="#6b3d10" strokeWidth={2} />
    {[-12, 0, 12].map((x) => <path key={x} d={`M${x - 4},-5 q4,3 8,-1`} stroke="#8a4f18" strokeWidth={2} fill="none" />)}
  </g>
);
export const Coin: React.FC<{ s?: number; glint?: number }> = ({ s = 1, glint = 0 }) => (
  <g transform={`scale(${s})`}>
    <circle r={9} fill="#f2c230" stroke="#8a6a00" strokeWidth={1.8} />
    <text y={4.5} textAnchor="middle" fontFamily="Arial" fontWeight={900} fontSize={12} fill="#8a6a00">1</text>
    {glint > 0 && <path d="M8,-12 l2,6 l6,2 l-6,2 l-2,6 l-2,-6 l-6,-2 l6,-2z" fill="#fff" opacity={glint} />}
  </g>
);
export const Ticket: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <g transform={`scale(${s})`}>
    <rect x={-40} y={-22} width={80} height={44} rx={5} fill="#ffe25c" stroke="#111" strokeWidth={2.5} />
    <text y={-2} textAnchor="middle" fontFamily={HAND} fontSize={16} fill="#c0392b">LOTTERY</text>
    <text y={16} textAnchor="middle" fontFamily={HAND} fontSize={15} fill="#111">$1,000,000</text>
  </g>
);
export const Briefcase: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <g transform={`scale(${s})`}><rect x={-14} y={2} width={28} height={20} rx={3} fill="#6b4422" stroke="#111" strokeWidth={1.6} /><path d="M-5,2 v-4 h10 v4" fill="none" stroke="#111" strokeWidth={2} /></g>
);

/** office interior: wall, window with day city, plant, clock */
export const Office: React.FC<{ ground: number; f: number }> = ({ ground, f }) => (
  <g>
    <rect width={W} height={H} fill="#efe6d4" />
    <rect x={0} y={ground} width={W} height={H - ground} fill="#9c7a55" />
    {Array.from({ length: 12 }).map((_, i) => <line key={i} x1={i * 70} y1={ground} x2={i * 70 - 60} y2={H} stroke="#856544" strokeWidth={2} />)}
    <rect x={150} y={ground - 640} width={420} height={330} fill="#bfe1f7" stroke="#5a4632" strokeWidth={10} />
    <g transform={`translate(0,${0})`}>
      <svg x={155} y={ground - 635} width={410} height={320}><City ground={330} seed={3} color="#7f9cb8" day /></svg>
    </g>
    <line x1={360} y1={ground - 640} x2={360} y2={ground - 310} stroke="#5a4632" strokeWidth={8} />
    <g transform={`translate(640,${ground - 680})`}>
      <circle r={36} fill="#fff" stroke="#333" strokeWidth={5} />
      <line x1={0} y1={0} x2={0} y2={-24} stroke="#333" strokeWidth={4} strokeLinecap="round" transform={`rotate(${f * 0.5})`} />
      <line x1={0} y1={0} x2={16} y2={0} stroke="#333" strokeWidth={4} strokeLinecap="round" />
    </g>
    <g transform={`translate(70,${ground})`}>
      <path d="M-28,0 l6,-70 h44 l6,70z" fill="#c4643a" stroke="#111" strokeWidth={3} />
      {[-40, -15, 10, 35].map((a, i) => <ellipse key={i} cx={Math.sin(a / 57) * 40} cy={-110 - (i % 2) * 30} rx={14} ry={45} fill="#3f9a4b" stroke="#1d5a25" strokeWidth={2.5} transform={`rotate(${a} ${Math.sin(a / 57) * 40} -110)`} />)}
    </g>
  </g>
);
export const Desk: React.FC<{ x: number; ground: number }> = ({ x, ground }) => (
  <g>
    <rect x={x - 190} y={ground - 200} width={380} height={26} fill="#6a4426" stroke="#111" strokeWidth={3} />
    <rect x={x - 175} y={ground - 175} width={350} height={175} fill="#80542f" stroke="#111" strokeWidth={3} />
    <rect x={x - 70} y={ground - 150} width={140} height={44} rx={4} fill="#d7b46a" stroke="#111" strokeWidth={2.5} />
    <text x={x} y={ground - 118} textAnchor="middle" fontFamily={HAND} fontSize={30} fill="#3a2a10">CEO</text>
    <rect x={x + 90} y={ground - 236} width={60} height={36} fill="#ddd" stroke="#111" strokeWidth={2} />
  </g>
);
/** big office chair seen from behind; spin 0..1 rotates it around */
export const ChairBack: React.FC<{ x: number; y: number; spin: number }> = ({ x, y, spin }) => {
  const sx = Math.cos(spin * Math.PI);
  return (
    <g transform={`translate(${x},${y}) scale(${Math.abs(sx) < 0.02 ? 0.02 : sx},1)`}>
      <rect x={-105} y={-300} width={210} height={300} rx={60} fill={sx > 0 ? "#1d1d24" : "#2c2c36"} stroke="#000" strokeWidth={4} />
      {sx > 0 && <rect x={-70} y={-260} width={140} height={200} rx={40} fill="#2a2a33" />}
    </g>
  );
};

/** confetti burst */
export const Confetti: React.FC<{ f: number; x: number; y: number; n?: number }> = ({ f, x, y, n = 60 }) => {
  if (f < 0) return null;
  const cols = ["#e74c3c", "#f1c40f", "#2ecc71", "#3498db", "#9b59b6", "#e67e22"];
  return (<g>{Array.from({ length: n }).map((_, i) => {
    const a = (i / n) * Math.PI * 2 + noise(i, 3);
    const v = 9 + (i % 7) * 2.2;
    const t = f;
    const px = x + Math.cos(a) * v * t * 0.9 + noise(t * 0.1, i) * 12;
    const py = y - Math.abs(Math.sin(a)) * v * t * 1.1 + 0.45 * t * t;
    return <rect key={i} x={px} y={py} width={10} height={6} fill={cols[i % cols.length]} transform={`rotate(${t * (8 + i % 5) + i * 30} ${px} ${py})`} opacity={Math.max(0, 1 - t / 80)} />;
  })}</g>);
};

/** Shorts-style captions: line split into word chunks that pop in proportionally to the voice length */
export type Line = { t0: number; dur: number; text: string; color?: string };
export const Captions: React.FC<{ f: number; fps: number; lines: Line[]; y?: number }> = ({ f, fps, lines, y = 1110 }) => {
  const t = f / fps;
  const ln = lines.find((l) => t >= l.t0 - 0.05 && t <= l.t0 + l.dur + 0.35);
  if (!ln) return null;
  const words = ln.text.split(" ");
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += 3) chunks.push(words.slice(i, i + 3).join(" "));
  const total = ln.text.length;
  let acc = 0, idx = 0;
  const p = (t - ln.t0) / ln.dur;
  for (let i = 0; i < chunks.length; i++) { if (acc / total <= p) idx = i; acc += chunks[i].length + 1; }
  const startT = ln.t0 + (chunks.slice(0, idx).join(" ").length / total) * ln.dur;
  const k = Math.min(1, (t - startT) / 0.12);
  const s = 0.85 + 0.15 * k;
  return (
    <text x={W / 2} y={y} textAnchor="middle" fontFamily={HAND} fontSize={64} fill={ln.color ?? "#fff"} stroke="#000" strokeWidth={11} paintOrder="stroke" strokeLinejoin="round"
      transform={`translate(${W / 2},${y}) scale(${s}) translate(${-W / 2},${-y})`}>{chunks[idx]}</text>
  );
};
