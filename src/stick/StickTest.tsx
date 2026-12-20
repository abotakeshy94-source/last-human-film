import React from "react";
import { AbsoluteFill, useCurrentFrame, staticFile } from "remotion";
import { Stickman, StickStyle, Pose, Face } from "./Stickman";
import { POSES, walk, run, dance } from "./anim";

const fontCss = `@font-face{font-family:PatrickHand;src:url(${staticFile("PatrickHand.ttf")})}`;
export const StickTest: React.FC<{ sheet: number }> = ({ sheet }) => {
  const f = useCurrentFrame();
  const styles: StickStyle[] = ["line", "oval", "toon", "silhouette", "clay"];
  const poses: [string, Pose, Face, "front" | "right"][] = [
    ["stand", POSES.stand, { smile: 0.6 }, "front"],
    ["think", POSES.thinkChin, { smile: -0.3, look: [0.6, -0.6], brows: -0.5 }, "front"],
    ["wave", POSES.wave, { mouth: "open", smile: 0.8, open: 0.6, eyes: "happy" }, "front"],
    ["scared", POSES.scared, { eyes: "round", mouth: "teeth", brows: -1, sweat: 1 }, "front"],
    ["walk", walk(f / 30), { smile: 0.5, turn: 0.6 }, "right"],
    ["run", run(f / 20), { mouth: "open", open: 0.4, turn: 0.6 }, "right"],
    ["dance", dance(f), { eyes: "happy", mouth: "open", smile: 1 }, "front"],
    ["sad", POSES.sad, { eyes: "sad", smile: -0.8, tears: 1, brows: -1 }, "front"],
  ];
  if (sheet === 1) return (
    <AbsoluteFill style={{ background: "#f6f3ec" }}>
      <svg width={1280} height={1280}>
        {Array.from({ length: 8 }).map((_, i) => <Stickman key={i} pose={walk(i / 8)} facing="right" face={{ turn: 0.6, smile: 0.5 }} x={i * 160 + 80} y={300} scale={1.4} />)}
        {Array.from({ length: 8 }).map((_, i) => <Stickman key={"r" + i} pose={run(i / 8)} facing="right" face={{ turn: 0.6 }} x={i * 160 + 80} y={620} scale={1.4} />)}
        {Array.from({ length: 8 }).map((_, i) => <Stickman key={"d" + i} pose={dance(i * 4)} face={{ eyes: "happy", mouth: "open", smile: 1 }} style="silhouette" x={i * 160 + 80} y={940} scale={1.3} />)}
        {Array.from({ length: 8 }).map((_, i) => <line key={"g" + i} x1={0} x2={1280} y1={300 + i * 320} y2={300 + i * 320} stroke="#999" />)}
      </svg>
    </AbsoluteFill>);
  return (
    <AbsoluteFill style={{ background: "#f6f3ec" }}>
      <style>{fontCss}</style>
      <svg width={1280} height={1280} viewBox="0 0 1280 1280">
        {poses.map(([n, p, fc, fac], i) =>
          styles.map((s, j) => (
            <g key={n + s}>
              {j === 0 && <text x={i * 160 + 80} y={40} textAnchor="middle" fontFamily="PatrickHand" fontSize={26}>{n}</text>}
              <Stickman pose={p} face={fc} style={s} facing={fac} x={i * 160 + 80} y={j * 245 + 280} scale={1.25} frame={f}
                outfit={s === "toon" ? { shirt: j % 2 ? "#d33" : "#222", pants: "#4a74b8", shoes: "#fff", sole: "#ddd" } : s === "oval" ? { shoes: "#9a5a22", sole: "#7a4416" } : {}} />
            </g>)))}
      </svg>
    </AbsoluteFill>
  );
};
