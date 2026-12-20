// 16 s, 720x1280 demo of the stick-figure toolkit.
import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, staticFile, interpolate } from "remotion";
import { Stickman } from "./Stickman";
import { POSES, walk, walkSpeed, mix, keys, keysF, idle, addPose, blink, talkGesture, flap, dance, tremble, seg, ease, backOut } from "./anim";
import { QMarks, Exclaim, Bulb, Bubble, SweatBurst, MotionTicks, ImagePuppet } from "./fx";

const W = 720, H = 1280, FPS = 30, GROUND = 900;
const font = `@font-face{font-family:PatrickHand;src:url(${staticFile("PatrickHand.ttf")})}`;

const Paper: React.FC<{ children: React.ReactNode; title: string; sub: string; ground?: boolean }> = ({ children, title, sub, ground = true }) => {
  const f = useCurrentFrame();
  const k = backOut(seg(f, 0, 12));
  return (
    <AbsoluteFill style={{ background: "#f7f4ec" }}>
      <svg width={W} height={H} style={{ position: "absolute" }}>
        {Array.from({ length: 40 }).map((_, i) => <line key={i} x1={0} x2={W} y1={i * 34} y2={i * 34} stroke="#e6e0d2" strokeWidth={1} />)}
        {ground && <path d={`M20,${GROUND} Q${W / 2},${GROUND + 3} ${W - 20},${GROUND - 1}`} stroke="#222" strokeWidth={3} fill="none" strokeLinecap="round" />}
      </svg>
      <div style={{ position: "absolute", top: 110, width: "100%", textAlign: "center", fontFamily: "PatrickHand", transform: `scale(${k})` }}>
        <div style={{ fontSize: 64, color: "#111" }}>{title}</div>
        <div style={{ fontSize: 34, color: "#777" }}>{sub}</div>
      </div>
      {children}
    </AbsoluteFill>
  );
};

// ---- A: walk in, stop, think, idea ----
const SceneA: React.FC = () => {
  const f = useCurrentFrame();
  const sc = 3.4, cyc = 1.1; // cycles per second
  const ph = (Math.min(f, 70) / FPS) * cyc;
  const xStop = 330, x0 = xStop - walkSpeed() * sc * (70 / FPS) * cyc;
  const x = f < 70 ? x0 + walkSpeed() * sc * ph : xStop;
  const walking = walk(ph);
  const base = f < 70 ? walking : f < 84 ? mix(walk((70 / FPS) * cyc), POSES.stand, ease(seg(f, 70, 84))) : POSES.stand;
  const act = keys(f, [[84, base], [96, POSES.stand], [112, POSES.thinkChin], [150, POSES.thinkChin], [158, { ...POSES.cheer, y: -70, squash: 1.08 }, backOut], [166, { ...POSES.cheer, y: 0, squash: 0.88 }], [174, POSES.cheer], [200, POSES.cheer]]);
  const pose = f < 84 ? base : addPose(act, idle(f, FPS, 1));
  const face = keysF(f, [[0, { turn: 0.6, smile: 0.5 }], [80, { turn: 0.6, smile: 0.4 }], [92, { turn: 0, smile: 0.3 }], [112, { turn: 0.15, smile: -0.4, brows: -0.7, look: [0.7, -0.8] }], [148, { turn: 0.15, smile: -0.4, brows: -0.7, look: [0.7, -0.8] }], [152, { eyes: "round", mouth: "o", open: 0.8, brows: -1, browY: 1.2 }], [162, { eyes: "happy", mouth: "open", smile: 1, open: 0.8 }]]);
  const facing = f < 88 ? "right" : "front";
  const headY = GROUND - 128 * sc;
  return (
    <Paper title="Walk · Think · Idea" sub="walk cycle + IK hand-to-chin + ???">
      <svg width={W} height={H} style={{ position: "absolute" }}>
        <Stickman pose={pose} face={{ ...face, blink: blink(f) }} facing={facing as any} x={x} y={GROUND} scale={sc} frame={f} boil={1.2} />
        {f > 112 && f < 152 && <QMarks x={x + 40} y={headY - 30} t={(f - 112) / FPS} size={80} />}
        {f >= 150 && <Bulb x={x} y={headY - 150 + Math.min(0, keys(f, [[150, {}], [158, { y: -70 }], [166, { y: 0 }]]).y ?? 0) * sc} t={(f - 150) / FPS} s={1.8} />}
        {f >= 150 && f < 175 && <Exclaim x={x + 150} y={headY - 20} t={(f - 150) / FPS} size={90} />}
      </svg>
    </Paper>
  );
};

// ---- B: conversation (toon vs oval-eyes) ----
const SceneB: React.FC = () => {
  const f = useCurrentFrame();
  const talkA = f > 10 && f < 80;
  const shock = f >= 86;
  const pA = addPose(addPose(POSES.talk, talkGesture(f, FPS, talkA ? 1 : 0.2, 3)), idle(f, FPS, 1, 1));
  const tr = tremble(f, shock ? 3 : 0);
  const pB0 = keys(f, [[0, POSES.stand], [84, POSES.stand], [92, { ...POSES.scared, y: -40 }, backOut], [100, POSES.scared]]);
  const pB = addPose({ ...pB0, x: (pB0.x ?? 0) + tr[0] }, idle(f, FPS, 1, 2));
  return (
    <Paper title="Talk · React" sub="lip flap + gestures + emotions">
      <svg width={W} height={H} style={{ position: "absolute" }}>
        <Stickman pose={pA} style="toon" outfit={{ shirt: "#1c1c1c", pants: "#4a74b8", shoes: "#fff", sole: "#cfcfcf" }} x={200} y={GROUND} scale={3.0} frame={f}
          face={{ eyes: "oval", mouth: talkA ? "open" : "line", smile: 0.6, open: talkA ? flap(f) : 0, turn: 0.35, look: [0.8, 0], blink: blink(f, FPS, 2), brows: talkA ? -0.3 : undefined }} />
        <Stickman pose={pB} style="oval" outfit={{ shoes: "#9a5a22", sole: "#6e3c12" }} facing="front" x={530} y={GROUND} scale={3.2} frame={f}
          face={shock ? { eyes: "round", mouth: "teeth", brows: -1, browY: 1, sweat: 1, mouthW: 1.2, eyeSize: 1.1, look: [-0.6, 0] } : { eyes: "tall", smile: 0.2, turn: -0.3, look: [-0.8, 0], blink: blink(f, FPS, 5) }} />
        {shock && <SweatBurst x={530} y={GROUND - 330} t={(f - 86) / FPS} n={6} />}
        <Bubble x={260} y={340} w={420} text="Guess what... our Short hit 1 MILLION views!" t={(f - 8) / FPS} tail={[-20, 70]} size={34} />
        {f > 92 && <Bubble x={520} y={500} w={240} text="WHAT?!" t={(f - 92) / FPS} tail={[30, 60]} size={56} />}
      </svg>
    </Paper>
  );
};

// ---- C: dance + gym ----
const SceneC: React.FC = () => {
  const f = useCurrentFrame();
  const rep = (f / FPS) * 0.9 % 1;
  const curl = Math.sin(rep * Math.PI);
  const pC = addPose(POSES.curl(curl), { x: tremble(f, 1.2)[0] });
  return (
    <Paper title="Dance · Gym" sub="beat-synced moves + effort shake">
      <svg width={W} height={H} style={{ position: "absolute" }}>
        <Stickman pose={dance(f, FPS, 120)} style="silhouette" face={{ eyes: "happy", mouth: "open", smile: 1, open: 0.5 }} x={190} y={GROUND} scale={3.1} frame={f} />
        <Stickman pose={pC} style="clay" prop={{ rHand: "dumbbell", lHand: "dumbbell" }} face={{ eyes: "oval", mouth: curl > 0.6 ? "teeth" : "line", smile: -0.3, brows: 0.8, sweat: 1, turn: 0.1 }} x={535} y={GROUND} scale={3.2} frame={f} />
        {curl > 0.6 && <MotionTicks x={640} y={GROUND - 270} f={f} />}
        {Array.from({ length: 3 }).map((_, i) => {
          const t = ((f + i * 20) % 60) / 60;
          return <text key={i} x={90 + i * 80 + Math.sin(t * 6) * 10} y={GROUND - 450 - t * 160} fontSize={48} opacity={1 - t} fill="#111">♪</text>;
        })}
      </svg>
    </Paper>
  );
};

// ---- D: your own stickers, animated as image puppets ----
const SceneD: React.FC = () => {
  const f = useCurrentFrame();
  const items: [string, ("bob" | "breathe" | "sway" | "shake" | "hop" | "boil" | "pop" | "walk")[]][] = [
    ["01_thinking_chin_hip", ["sway", "breathe", "boil"]], ["03_blob_confused_qmarks", ["bob", "breathe"]], ["05_oval_eyes_wave", ["hop"]],
    ["13_tiny_happy_walk", ["walk", "boil"]], ["16_weightlifter_lineart", ["shake", "breathe"]], ["17_casual_tshirt_smile", ["sway", "breathe"]],
    ["19_oval_eyes_sad_walk", ["walk"]], ["20_silhouette_dance", ["hop", "sway"]], ["12_two_talking_bubble", ["bob", "boil"]],
  ];
  return (
    <Paper title="Your stickers, alive" sub="image puppets: breathe · hop · sway · boil" ground={false}>
      {items.map(([n, m], i) => {
        const cx = 130 + (i % 3) * 230, cy = 560 + Math.floor(i / 3) * 290;
        const d = i * 4;
        return (f >= d ? <ImagePuppet key={n} src={`stickman/cut/${n}.png`} f={f - d} x={cx} y={cy} h={n.startsWith("13") ? 140 : n.startsWith("03") ? 170 : 230} mode={[...m, "pop"]} seed={i} multiply={false} /> : null);
      })}
    </Paper>
  );
};

export const StickDemo: React.FC = () => {
  const f = useCurrentFrame();
  const cuts = [0, 200, 330, 420, 510];
  const flash = Math.max(...cuts.slice(1, -1).map((c) => interpolate(Math.abs(f - c), [0, 5], [1, 0], { extrapolateRight: "clamp" })));
  return (
    <AbsoluteFill style={{ background: "#f7f4ec" }}>
      <style>{font}</style>
      <Sequence from={cuts[0]} durationInFrames={cuts[1] - cuts[0]}><SceneA /></Sequence>
      <Sequence from={cuts[1]} durationInFrames={cuts[2] - cuts[1]}><SceneB /></Sequence>
      <Sequence from={cuts[2]} durationInFrames={cuts[3] - cuts[2]}><SceneC /></Sequence>
      <Sequence from={cuts[3]} durationInFrames={cuts[4] - cuts[3]}><SceneD /></Sequence>
      <AbsoluteFill style={{ background: "#fff", opacity: flash * 0.55 }} />
    </AbsoluteFill>
  );
};
export const STICK_DEMO_FRAMES = 510;
