import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { continueRender, delayRender, staticFile } from "remotion";
import { Shot1a, Shot1b, Shot2, Shot3, Shot4, Shot5a, Shot5b, Shot6, Shot7 } from "./Shots";

const fontFamily = "Cormorant";
const italic = "Cormorant";
const fontHandle = delayRender("fonts");
Promise.all([
  new FontFace("Cormorant", `url(${staticFile("Cormorant.ttf")})`, { weight: "300 700" }).load(),
  new FontFace("Cormorant", `url(${staticFile("CormorantItalic.ttf")})`, { style: "italic", weight: "300 700" }).load(),
]).then((faces) => {
  faces.forEach((f) => document.fonts.add(f));
  continueRender(fontHandle);
});

export const SHOTS = [
  { C: Shot1a, from: 0, dur: 75, memory: false },
  { C: Shot1b, from: 75, dur: 75, memory: false },
  { C: Shot2, from: 150, dur: 180, memory: false },
  { C: Shot3, from: 330, dur: 150, memory: false },
  { C: Shot4, from: 480, dur: 180, memory: false },
  { C: Shot5a, from: 660, dur: 105, memory: true },
  { C: Shot5b, from: 765, dur: 135, memory: true },
  { C: Shot6, from: 900, dur: 120, memory: false },
  { C: Shot7, from: 1020, dur: 180, memory: false },
];

const SUBS: { a: number; b: number; text: string; radio?: boolean }[] = [
  { a: 5.8, b: 7.3, text: "There were four of us." },
  { a: 7.3, b: 9.6, text: "And now... no one can hear me." },
  { a: 11.0, b: 12.6, text: "Earth is right there." },
  { a: 12.6, b: 16.0, text: "So close. And so far away." },
  { a: 17.0, b: 19.0, text: "I was never afraid of the dark." },
  { a: 19.0, b: 21.3, text: "I was afraid of being alone." },
  { a: 22.7, b: 26.3, text: "We'll come back for you. Just hold on.", radio: true },
  { a: 27.0, b: 29.0, text: "Go. I'll be fine." },
  { a: 30.8, b: 32.4, text: "I lied to them." },
  { a: 34.6, b: 36.2, text: "Goodbye, my friends." },
  { a: 36.2, b: 39.4, text: "When you look at the Moon... I'm here." },
];

const BAR = 138; // 2.39:1 letterbox on 1920x1080

const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ mixBlendMode: "overlay", opacity: 0.22, pointerEvents: "none" }}>
      <svg width="100%" height="100%">
        <filter id="g">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={f % 97} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const shot = SHOTS.find((s) => frame >= s.from && frame < s.from + s.dur) ?? SHOTS[0];
  const memory = shot.memory;
  const flicker = memory ? 1 + 0.03 * Math.sin(frame * 1.7) + 0.02 * Math.sin(frame * 4.1) : 1;
  const grade = memory
    ? `sepia(0.42) saturate(1.25) hue-rotate(-10deg) brightness(${1.06 * flicker}) contrast(0.9) blur(0.7px)`
    : "saturate(0.88) contrast(1.06)";
  // warm flash into / out of the memory
  const flash = Math.max(
    interpolate(frame, [652, 660, 672], [0, 0.85, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(frame, [894, 900, 912], [0, 0.7, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const fadeIn = interpolate(frame, [0, 18], [1, 0], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [1150, 1192], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const title = interpolate(frame, [1110, 1135, 1175, 1195], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sub = SUBS.find((s) => t >= s.a && t < s.b);
  const subO = sub ? Math.min(1, (t - sub.a) * 5, (sub.b - t) * 5) : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <AbsoluteFill style={{ filter: grade }}>
        {SHOTS.map(({ C, from, dur }, i) => (
          <Sequence key={i} from={from} durationInFrames={dur} premountFor={0}>
            <C />
          </Sequence>
        ))}
      </AbsoluteFill>
      {memory && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse at 70% 30%, rgba(255,190,110,0.22), rgba(255,140,60,0.05) 55%, rgba(40,20,0,0.55) 100%)`,
            mixBlendMode: "screen",
          }}
        />
      )}
      {/* vignette */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }} />
      <Grain />
      <AbsoluteFill style={{ backgroundColor: "#ffe1b8", opacity: flash, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ backgroundColor: "black", opacity: Math.max(fadeIn, fadeOut) }} />
      {/* letterbox */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: BAR, background: "black" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: BAR, background: "black" }} />
      {/* subtitles in the lower bar */}
      {sub && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: BAR,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: sub.radio ? italic : fontFamily,
            fontStyle: sub.radio ? "italic" : "normal",
            fontSize: 44,
            letterSpacing: 0.5,
            color: sub.radio ? "#ffd9a8" : "#eef2f8",
            opacity: subO,
          }}
        >
          {sub.radio ? `— ${sub.text} —` : sub.text}
        </div>
      )}
      {/* end title */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: title }}>
        <div style={{ fontFamily, fontWeight: 400, fontSize: 64, letterSpacing: 26, color: "#e9eef7", textIndent: 26 }}>EARTHLIGHT</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
