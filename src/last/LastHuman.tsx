import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, continueRender, delayRender, staticFile } from "remotion";
import { S1a, S1b, S2, S3a, S3b, S4, S5a, S5b, S6a, S6b } from "./Scenes";

const h = delayRender("fonts-last");
Promise.all([
  new FontFace("Naskh", `url(${staticFile("NotoNaskhArabic.ttf")})`, { weight: "400 700" }).load(),
  new FontFace("Cormorant", `url(${staticFile("Cormorant.ttf")})`, { weight: "300 700" }).load(),
]).then((fs) => {
  fs.forEach((f) => document.fonts.add(f));
  continueRender(h);
});

const S = 24;
type Shot = { from: number; dur: number; C: React.FC; grade: string };
export const SHOTS: Shot[] = [
  { from: 0, dur: 84, C: S1a, grade: "contrast(1.08) saturate(0.85)" },
  { from: 84, dur: 84, C: S1b, grade: "contrast(1.06) saturate(0.9)" },
  { from: 168, dur: 72, C: () => <S2 part={0} />, grade: "contrast(1.12) saturate(1.05)" },
  { from: 240, dur: 72, C: () => <S2 part={1} />, grade: "contrast(1.1) saturate(1.05)" },
  { from: 312, dur: 84, C: S3a, grade: "contrast(1.08) saturate(1.15)" },
  { from: 396, dur: 84, C: S3b, grade: "contrast(1.05) saturate(0.9)" },
  { from: 480, dur: 72, C: () => <S4 part={0} />, grade: "contrast(1.1) saturate(1.1)" },
  { from: 552, dur: 120, C: () => <S4 part={1} />, grade: "contrast(1.1) saturate(1.1)" },
  { from: 672, dur: 60, C: S5a, grade: "contrast(1.15) saturate(1.1)" },
  { from: 732, dur: 84, C: S5b, grade: "contrast(1.12) saturate(1.1)" },
  { from: 816, dur: 60, C: S6a, grade: "contrast(1.05) saturate(1.1) sepia(0.15)" },
  { from: 876, dur: 84, C: S6b, grade: "contrast(1.06) saturate(1.05)" },
];

// English subtitles: [start s, end s, text]
const SUBS: [number, number, string][] = [
  [1.0, 4.9, "Across the endless universe… one man was left behind."],
  [7.6, 12.4, "He thought he was alone… until a mysterious signal changed everything."],
  [14.0, 18.4, "Beyond the stars, he discovered a world that humanity had forgotten."],
  [21.2, 22.9, "“Are you here to save us?”"],
  [23.4, 25.4, "“I will do everything I can.”"],
  [28.8, 30.2, "“Don't leave me again!”"],
  [30.6, 33.2, "“This time… I will save everyone.”"],
  [34.4, 38.6, "Even if the universe forgets your name… love will remember your soul."],
];

const Subs: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / S;
  const cur = SUBS.find(([a, b]) => t >= a && t < b);
  if (!cur) return null;
  const [a, b, txt] = cur;
  const op = interpolate(t, [a, a + 0.2, b - 0.25, b], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 120 }}>
      <div
        style={{
                    fontFamily: "Cormorant",
          fontWeight: 600,
          fontSize: 40,
          lineHeight: 1.5,
          color: "#fff",
          textAlign: "center",
          maxWidth: 640,
          opacity: op,
          textShadow: "0 2px 6px rgba(0,0,0,0.95), 0 0 18px rgba(0,0,0,0.8)",
        }}
      >
        {txt}
      </div>
    </AbsoluteFill>
  );
};

const Title: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / S;
  const a = interpolate(t, [37.0, 38.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = interpolate(t, [39.4, 40], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (a <= 0) return null;
  const sp = interpolate(t, [37, 40], [14, 6]);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: a * out, paddingBottom: 260 }}>
      <div style={{ fontFamily: "Cormorant", fontWeight: 500, color: "#f6ead0", textAlign: "center", textShadow: "0 0 30px rgba(255,200,120,0.55)" }}>
        <div style={{ fontSize: 30, letterSpacing: sp, opacity: 0.85 }}>THE LAST HUMAN</div>
        <div style={{ fontSize: 22, letterSpacing: sp * 0.8, margin: "10px 0", opacity: 0.7 }}>IN THE</div>
        <div style={{ fontSize: 56, letterSpacing: sp * 0.9, fontWeight: 600 }}>UNIVERSE</div>
      </div>
    </AbsoluteFill>
  );
};

export const LastHuman: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / S;
  // golden whiteout around the cut from S5b to S6
  const gold = interpolate(f, [790, 818, 836, 876, 892], [0, 0.85, 0.45, 0.35, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // explosion flash
  const flash = interpolate(f, [680, 683, 700], [0, 0.85, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeIn = interpolate(f, [0, 18], [1, 0], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(f, [945, 960], [0, 1], { extrapolateLeft: "clamp" });
  // short dips to black between scenes
  const dips = [168, 312, 480, 672].map((c) => interpolate(Math.abs(f - c), [0, 5], [0.9, 0], { extrapolateRight: "clamp" }));
  const dip = Math.max(...dips);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {SHOTS.map(({ from, dur, C, grade }, i) => (
        <Sequence key={i} from={from} durationInFrames={dur} premountFor={0}>
          <AbsoluteFill style={{ filter: grade }}>
            <C />
          </AbsoluteFill>
        </Sequence>
      ))}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,214,140,0.9) 0%, rgba(255,170,70,0.75) 45%, rgba(120,60,10,0.2) 100%)", opacity: gold, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: "#ffd9a0", opacity: flash, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }} />
      <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay" }}>
        <svg width="100%" height="100%">
          <filter id="g">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 30} />
          </filter>
          <rect width="100%" height="100%" filter="url(#g)" />
        </svg>
      </AbsoluteFill>
      <Title />
      <Subs />
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, fadeOut, dip) }} />
      {t < 0 && null}
    </AbsoluteFill>
  );
};
