// Cartoon effects for stick-figure videos: ??? / ! / sweat / motion lines / bulb / bubbles / image puppet.
import React from "react";
import { Img, staticFile } from "remotion";
import { backOut, clamp01, noise, easeOut } from "./anim";

const HAND = "PatrickHand";

/** popping question marks above a head (like the "???" sticker) */
export const QMarks: React.FC<{ x: number; y: number; t: number; n?: number; color?: string; size?: number }> = ({ x, y, t, n = 3, color = "#111", size = 34 }) => (
  <g>{Array.from({ length: n }).map((_, i) => {
    const k = backOut(clamp01((t - i * 0.15) / 0.35));
    if (k <= 0) return null;
    const wob = Math.sin(t * 7 + i * 2) * 7;
    const s = size * (0.75 + i * 0.2);
    return <g key={i} transform={`translate(${x + (i - (n - 1) / 2) * size * 0.7},${y - i * size * 0.25}) rotate(${-18 + i * 14 + wob}) scale(${k})`}>
      <text fontFamily={HAND} fontSize={s} fill={color} textAnchor="middle" stroke={color} strokeWidth={1.2}>?</text></g>;
  })}</g>
);
export const Exclaim: React.FC<{ x: number; y: number; t: number; size?: number; color?: string }> = ({ x, y, t, size = 50, color = "#e23" }) => {
  const k = backOut(clamp01(t / 0.25));
  return <g transform={`translate(${x},${y}) scale(${k})`}><text fontFamily={HAND} fontSize={size} fill={color} textAnchor="middle" stroke="#111" strokeWidth={1.5}>!</text></g>;
};
export const Bulb: React.FC<{ x: number; y: number; t: number; s?: number }> = ({ x, y, t, s = 1 }) => {
  const k = backOut(clamp01(t / 0.3));
  const glow = 0.5 + 0.5 * Math.sin(t * 12);
  return (<g transform={`translate(${x},${y}) scale(${k * s})`}>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1={0} y1={-30} x2={0} y2={-38 - glow * 4} stroke="#f5b800" strokeWidth={3} strokeLinecap="round" transform={`rotate(${a} 0 -12)`} />)}
    <circle cx={0} cy={-12} r={14} fill="#ffe14d" stroke="#111" strokeWidth={2.2} />
    <rect x={-6} y={0} width={12} height={8} rx={2} fill="#bbb" stroke="#111" strokeWidth={2} />
  </g>);
};
/** drops flying off the head */
export const SweatBurst: React.FC<{ x: number; y: number; t: number; n?: number; spread?: number }> = ({ x, y, t, n = 4, spread = 1 }) => (
  <g>{Array.from({ length: n }).map((_, i) => {
    const ph = (t * 1.6 + i / n) % 1;
    const side = i % 2 ? 1 : -1;
    const px = x + side * (20 + ph * 40 * spread), py = y - 10 - Math.sin(ph * Math.PI) * 30 + ph * 20;
    return <path key={i} transform={`translate(${px},${py}) rotate(${side * (30 + ph * 50)}) scale(${2 * (1 - ph * 0.5)})`} d="M0,-6 Q4,0 3,3 Q0,6 -3,3 Q-4,0 0,-6Z" fill="#7cc7f2" stroke="#2b7fb0" strokeWidth={0.8} opacity={1 - ph} />;
  })}</g>
);
/** little "shake" ticks next to something (like the walking sticker) */
export const MotionTicks: React.FC<{ x: number; y: number; f: number; side?: 1 | -1; color?: string; s?: number }> = ({ x, y, f, side = 1, color = "#111", s = 1.6 }) => {
  const o = Math.floor(f / 3) % 2 ? 2 : 0;
  return <g transform={`translate(${x + side * o},${y}) scale(${s})`} stroke={color} strokeWidth={2} strokeLinecap="round" fill="none">
    <path d={`M${side * 8},-8 q${side * 4},4 0,8`} /><path d={`M${side * 14},-11 q${side * 6},6 0,13`} /></g>;
};
export const Anger: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) => {
  const k = 1 + Math.sin(t * 18) * 0.12;
  return <g transform={`translate(${x},${y}) scale(${k})`} stroke="#e22" strokeWidth={3.2} fill="none" strokeLinecap="round">
    <path d="M-9,-3 q6,0 6,-6 M3,-9 q0,6 6,6 M9,3 q-6,0 -6,6 M-3,9 q0,-6 -6,-6" /></g>;
};

/** comic speech / thought bubble with typewriter text (size is computed from the full text) */
export const Bubble: React.FC<{ x: number; y: number; w: number; text: string; t: number; tail?: [number, number]; size?: number; think?: boolean; cps?: number }> = ({ x, y, w, text, t, tail = [0, 60], size = 30, think, cps = 22 }) => {
  const k = backOut(clamp01(t / 0.25));
  if (k <= 0) return null;
  const maxCh = Math.max(1, Math.floor(w / (size * 0.45)));
  const full: string[] = []; let cur = "";
  for (const wd of text.split(" ")) { if ((cur + " " + wd).trim().length > maxCh) { full.push(cur.trim()); cur = wd; } else cur += " " + wd; }
  full.push(cur.trim());
  let left = Math.floor(Math.max(0, t - 0.15) * cps);
  const lines = full.map((l) => { const s = l.slice(0, Math.max(0, left)); left -= l.length + 1; return s; });
  const h = full.length * size * 1.15 + size * 0.8;
  return (<g transform={`translate(${x},${y}) scale(${k})`}>
    {think ? (<g>
      <ellipse cx={0} cy={0} rx={w / 2 + 14} ry={h / 2 + 10} fill="#fff" stroke="#111" strokeWidth={3} />
      <circle cx={tail[0] * 0.55} cy={h / 2 + 18} r={9} fill="#fff" stroke="#111" strokeWidth={2.5} />
      <circle cx={tail[0] * 0.85} cy={h / 2 + 38} r={5} fill="#fff" stroke="#111" strokeWidth={2.5} />
    </g>) : (<g>
      <path d={`M${-12},${h / 2 - 2} L${tail[0]},${h / 2 + tail[1]} L${14},${h / 2 - 2}`} fill="#fff" stroke="#111" strokeWidth={3} strokeLinejoin="round" />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={18} fill="#fff" stroke="#111" strokeWidth={3} />
      <rect x={-14} y={h / 2 - 6} width={30} height={8} fill="#fff" />
    </g>)}
    {lines.map((l, i) => <text key={i} x={0} y={-h / 2 + size * 1.05 + i * size * 1.15} fontFamily={HAND} fontSize={size} textAnchor="middle" fill="#111">{l}</text>)}
  </g>);
};

export type PuppetMode = "bob" | "breathe" | "sway" | "shake" | "hop" | "boil" | "pop" | "walk";
/** animate a flat picture (one of the reference stickers) without a rig.
 *  Use the transparent cut-outs in public/stickman/cut (cropped so the bottom edge = feet). */
export const ImagePuppet: React.FC<{
  src: string; f: number; x: number; y: number; h: number; mode?: PuppetMode[]; seed?: number; multiply?: boolean; fps?: number; flip?: boolean;
}> = ({ src, f, x, y, h, mode = ["breathe"], seed = 0, multiply = false, fps = 30, flip }) => {
  const t = f / fps;
  let tx = 0, ty = 0, rot = 0, sx = 1, sy = 1;
  if (mode.includes("breathe")) { const b = Math.sin(t * 2.4 + seed) * 0.02; sy += b; sx -= b * 0.6; }
  if (mode.includes("bob")) ty += Math.sin(t * 4 + seed) * h * 0.015;
  if (mode.includes("sway")) rot += Math.sin(t * 1.8 + seed) * 3.5;
  if (mode.includes("shake")) { tx += noise(f * 1.1, seed) * 3; ty += noise(f * 1.1, seed + 9) * 2; }
  if (mode.includes("hop")) { const p = (t * 1.6 + seed * 0.3) % 1; const j = Math.sin(p * Math.PI); ty -= j * h * 0.12; const land = p < 0.12 ? 1 - p / 0.12 : 0; sy -= land * 0.08; sx += land * 0.06; }
  if (mode.includes("walk")) { rot += Math.sin(t * 9 + seed) * 4; ty -= Math.abs(Math.sin(t * 9 + seed)) * h * 0.025; }
  const pop = mode.includes("pop") ? backOut(clamp01(t / 0.4)) : 1;
  const boilId = `ib${seed}`;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}>
      {mode.includes("boil") && (
        <svg width={0} height={0} style={{ position: "absolute" }}><filter id={boilId}><feTurbulence type="fractalNoise" baseFrequency={0.03} numOctaves={2} seed={(Math.floor(f / 4) % 5) + seed} /><feDisplacementMap in="SourceGraphic" scale={4} /></filter></svg>
      )}
      <Img src={staticFile(src)} style={{
        position: "absolute", height: h, left: 0, bottom: 0,
        transform: `translate(-50%,0) translate(${tx}px,${ty}px) rotate(${rot}deg) scale(${sx * pop * (flip ? -1 : 1)},${sy * pop})`, transformOrigin: "50% 100%",
        mixBlendMode: multiply ? "multiply" : undefined, filter: mode.includes("boil") ? `url(#${boilId})` : undefined,
      }} />
    </div>
  );
};
export const popIn = (t: number) => easeOut(t);
