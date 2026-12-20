// "One Dollar" — a 46 s stick-figure Short (720x1280, 30 fps).
import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, staticFile } from "remotion";
import { Stickman, Pose, Outfit, toLocal } from "./Stickman";
import { POSES, walk, walkSpeed, run, mix, keys, keysN, keysF, idle, addPose, blink, talkGesture, flap, tremble, seg, ease, backOut, lerp, clamp01 } from "./anim";
import { QMarks, Exclaim, Bubble, SweatBurst } from "./fx";
import { W, H, NightSky, City, Street, Lamp, Rain, BrickWall, Shop, Bread, Coin, Ticket, Briefcase, Office, Desk, ChairBack, Confetti, Captions, Line } from "./sets";

const FPS = 30, G = 1000;
export const ONE_DOLLAR_FRAMES = 1380;
const font = `@font-face{font-family:PatrickHand;src:url(${staticFile("PatrickHand.ttf")})}`;

// voice lines (seconds) — must match audio_story/mix.py
export const VO: Record<string, Line & { who: "n" | "s" | "o" }> = {
  n1: { t0: 1.0, dur: 1.79, text: "Sam had only one dollar left.", who: "n" },
  n2: { t0: 5.4, dur: 2.58, text: "He could buy a lottery ticket... or a loaf of bread.", who: "n" },
  n3: { t0: 11.2, dur: 2.57, text: "Then he saw an old man, cold and hungry.", who: "n" },
  s1: { t0: 16.2, dur: 1.53, text: "Here. You need this more than me.", who: "s" },
  o1: { t0: 18.2, dur: 2.71, text: "Thank you, son. God bless you.", who: "o" },
  n4: { t0: 21.4, dur: 2.16, text: "Sam went home with nothing... but a smile.", who: "n" },
  n5: { t0: 25.4, dur: 2.04, text: "The next morning, he had a job interview.", who: "n" },
  s2: { t0: 28.0, dur: 1.43, text: "I really need this job...", who: "s" },
  o2: { t0: 30.8, dur: 1.76, text: "We meet again, son.", who: "o" },
  s3: { t0: 33.0, dur: 0.5, text: "YOU?!", who: "s" },
  o3: { t0: 34.0, dur: 3.08, text: "Kindness is the best resume. You're hired!", who: "o" },
  n6: { t0: 38.0, dur: 2.72, text: "One dollar. One choice. It changed everything.", who: "n" },
};
const COL = { n: "#ffffff", s: "#8fd3ff", o: "#ffe066" };
const speaking = (gf: number, who: "s" | "o") => Object.values(VO).some((l) => l.who === who && gf / FPS >= l.t0 && gf / FPS <= l.t0 + l.dur);

const SAM: Outfit = { shirt: "#3f6fb5", pants: "#4b4f5c", shoes: "#f4f4f4", sole: "#bdbdbd", long: true, hair: "messy" };
const OLD: Outfit = { shirt: "#7a5a3a", pants: "#4b4b4b", shoes: "#3a2a1a", sole: "#222", long: true, beard: "#d9d9d9", hair: "bald", hairColor: "#d9d9d9", beanie: "#8a2f2f" };
const BOSS: Outfit = { shirt: "#22304d", pants: "#22304d", shoes: "#111", sole: "#333", long: true, beard: "#d9d9d9", hair: "bald", hairColor: "#d9d9d9", glasses: true, tie: "#c0392b" };
const SC = 3.2;

const Cam: React.FC<{ x?: number; y?: number; z?: number; children: React.ReactNode }> = ({ x = W / 2, y = H / 2, z = 1, children }) =>
  <g transform={`translate(${W / 2},${H / 2}) scale(${z}) translate(${-x},${-y})`}>{children}</g>;
const Tint: React.FC<{ c: string; o: number }> = ({ c, o }) => <rect width={W} height={H} fill={c} opacity={o} style={{ mixBlendMode: "multiply" }} />;
const Vignette = () => (<g><defs><radialGradient id="vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.6" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.55} /></radialGradient></defs><rect width={W} height={H} fill="url(#vig)" /></g>);

const sadWalk = (ph: number): Pose => ({ ...walk(ph, { stride: 16, arm: 10, knee: 26, lean: 3 }), head: 14 });

// ---------------- 1. last dollar ----------------
const S1: React.FC = () => {
  const f = useCurrentFrame();
  const cyc = 0.8, ws = walkSpeed({ stride: 16 }, "toon") * SC;
  const xStop = 330, x0 = xStop - ws * (110 / FPS) * cyc;
  const ph = (Math.min(f, 110) / FPS) * cyc;
  const x = x0 + ws * ph;
  const hold: Pose = { ...POSES.stand, head: 16, rHand: [26, -58], lSh: -12 };
  const pose = f < 110 ? sadWalk(ph) : addPose(mix(sadWalk((110 / FPS) * cyc), hold, ease(seg(f, 110, 128))), idle(f, FPS, 0.6));
  const z = keysN(f, [[0, 1], [112, 1], [140, 1.9]]);
  const cx = keysN(f, [[0, W / 2], [112, W / 2], [140, xStop + 80]]), cy = keysN(f, [[0, H / 2], [112, H / 2], [140, 700]]);
  const hookK = backOut(seg(f, 4, 16)) * (1 - seg(f, 130, 150));
  return (
    <svg width={W} height={H}>
      <Cam x={cx} y={cy} z={z}>
        <NightSky f={f} /><City ground={G - 40} /><Street ground={G} /><Lamp x={600} ground={G} />
        <Stickman pose={pose} style="toon" outfit={SAM} facing="right" x={x} y={G} scale={SC} frame={f}
          face={{ eyes: "oval", smile: -0.5, brows: -0.6, turn: 0.4, look: f > 115 ? [0.6, 0.9] : [0.5, 0.3], blink: blink(f) }}
          props={{ rHand: f > 112 ? <Coin s={1.1} glint={Math.max(0, Math.sin((f - 125) * 0.25))} /> : null }} />
        <Rain f={f} ground={G} />
      </Cam>
      <Tint c="#5d6fb0" o={0.35} /><Vignette />
      <g transform={`translate(${W / 2},230) scale(${hookK})`}>
        <text textAnchor="middle" fontFamily="PatrickHand" fontSize={56} fill="#fff" stroke="#000" strokeWidth={10} paintOrder="stroke">What would YOU do</text>
        <text y={66} textAnchor="middle" fontFamily="PatrickHand" fontSize={56} fill="#ffd94a" stroke="#000" strokeWidth={10} paintOrder="stroke">with your last $1?</text>
      </g>
    </svg>
  );
};

// ---------------- 2. ticket or bread ----------------
const S2: React.FC = () => {
  const f = useCurrentFrame();
  const look = keysF(f, [[0, { look: [0, 0.3], turn: 0 }], [20, { look: [-1, 0], turn: -0.35 }], [62, { look: [-1, 0], turn: -0.35 }], [70, { look: [1, 0], turn: 0.35 }], [110, { look: [1, 0], turn: 0.35 }], [118, { look: [0, -0.6], turn: 0 }]]);
  const pose = addPose(keys(f, [[0, POSES.stand], [110, POSES.stand], [125, POSES.scratch]]), idle(f, FPS, 1));
  const z = keysN(f, [[0, 1], [170, 1.12]]);
  return (
    <svg width={W} height={H}>
      <Cam z={z} y={H / 2 + 40}>
        <NightSky f={f} /><City ground={G - 60} seed={2} /><Street ground={G} />
        <Shop x={14} ground={G} w={300} name="LOTTERY" color="#b8323a" signColor="#ffe25c" window="tickets" f={f} />
        <Shop x={406} ground={G} w={300} name="BAKERY" color="#d9b98e" signColor="#ff8a3d" window="bread" f={f} />
        <Stickman pose={pose} style="toon" outfit={SAM} facing="front" x={360} y={G + 40} scale={SC} frame={f}
          face={{ eyes: "oval", smile: -0.2, brows: -0.4, ...look, blink: blink(f, FPS, 3) }} />
        {f >= 22 && f < 118 && <Bubble x={360} y={420} w={200} text=" " t={(f - 22) / FPS} think tail={[0, 0]} size={60} />}
        {f >= 25 && f < 66 && <g transform={`translate(360,412) scale(${backOut(seg(f, 25, 35)) * 1.3})`}><Ticket /></g>}
        {f >= 66 && f < 116 && <g transform={`translate(360,412) scale(${backOut(seg(f, 66, 76)) * 2})`}><Bread /></g>}
        {f >= 118 && <QMarks x={430} y={500} t={(f - 118) / FPS} size={80} color="#fff" />}
        <Rain f={f + 160} ground={G} />
      </Cam>
      <Tint c="#5d6fb0" o={0.3} /><Vignette />
    </svg>
  );
};

// ---------------- 3. the old man ----------------
const OLD_SIT: Pose = { lean: -6, head: 20, lHip: 140, lKn: -97, rHip: 128, rKn: -92, lHand: [16, -14], rHand: [21, -10], lBend: -1, rBend: -1 };
const KNEEL: Pose = { lean: 14, head: 6, lHip: 80, lKn: -95, rHip: -25, rKn: -75, lSh: 10, lEl: 20, rSh: 60, rEl: -10 };
const S3: React.FC = () => {
  const f = useCurrentFrame();
  const gf = f + 330;
  const ws = walkSpeed({ stride: 20 }, "toon") * SC, cyc = 0.9;
  // Sam root x and pose over time
  let sx = 230, facing: "right" | "left" = "right", pose: Pose;
  const hasBread = f >= 128;
  if (f < 60) { const ph = (f / FPS) * cyc; sx = 230 - ws * (60 / FPS) * cyc + ws * ph; pose = walk(ph, { stride: 20, knee: 30 }); }
  else if (f < 95) { pose = addPose(mix(walk((60 / FPS) * cyc, { stride: 20, knee: 30 }), { ...POSES.stand, head: 4 }, ease(seg(f, 60, 74))), idle(f, FPS, 0.8)); }
  else if (f < 118) { facing = "left"; sx = lerp(230, -140, seg(f, 98, 118)); pose = f < 98 ? POSES.stand : run((f - 98) / 14); }
  else if (f < 150) { sx = lerp(-140, 300, ease(seg(f, 128, 150)) * 0.15 + seg(f, 128, 150) * 0.85); pose = f < 128 ? POSES.stand : run((f - 128) / 14); }
  else { sx = 300; pose = mix(run((150 - 128) / 14), KNEEL, ease(seg(f, 150, 164))); }
  // offer the bread to the meeting point
  const MP: [number, number] = [452, keysN(f, [[0, 840], [200, 840], [215, 830]])];
  if (f >= 160) {
    const tgt = toLocal(MP[0] - 10, MP[1], { x: sx, y: G, scale: SC, facing, pose, style: "toon" });
    pose = { ...pose, rHand: tgt, rHandW: ease(seg(f, 160, 176)) * (1 - ease(seg(f, 218, 232))), rBend: -1 };
  }
  // old man
  const oX = 560, oSc = 3.0;
  const tr = tremble(f, f < 215 ? 2.2 : 0.4);
  let op: Pose = { ...OLD_SIT, x: tr[0] / oSc };
  const lookUp = ease(seg(f, 178, 192));
  op = { ...op, head: lerp(20, 2, lookUp) };
  if (f >= 192) {
    const reach = toLocal(MP[0] + 12, MP[1], { x: oX, y: G, scale: oSc, facing: "left", pose: op, style: "toon" });
    const chest: [number, number] = [24, -40];
    const r = ease(seg(f, 192, 210)), back = ease(seg(f, 218, 236));
    op = { ...op, rHand: [lerp(lerp(21, reach[0], r), chest[0], back), lerp(lerp(-10, reach[1], r), chest[1], back)] };
  }
  const oldTalk = speaking(gf, "o"), samTalk = speaking(gf, "s");
  const z = keysN(f, [[0, 1], [150, 1], [190, 1.45]]);
  const cx = keysN(f, [[0, W / 2], [150, W / 2], [190, 470]]), cy = keysN(f, [[0, H / 2], [150, H / 2], [190, 790]]);
  const rain = 1 - seg(f, 250, 310) * 0.6;
  return (
    <svg width={W} height={H}>
      <Cam x={cx} y={cy} z={z}>
        <NightSky f={f} /><BrickWall x={0} y={G - 560} w={W} h={560} /><Street ground={G} /><Lamp x={680} ground={G} />
        <Stickman pose={op} style="toon" outfit={OLD} facing="left" x={oX} y={G} scale={oSc} frame={f}
          face={{ eyes: f > 225 ? "happy" : "oval", smile: f > 222 ? 0.8 : -0.6, brows: f > 222 ? undefined : -0.8, turn: -0.3, look: [-0.8, lookUp > 0.5 ? -0.2 : 0.6],
            mouth: oldTalk ? "open" : "line", open: oldTalk ? flap(gf, 2) * 0.7 : 0, blink: blink(f, FPS, 4), tears: f > 230 ? 0.8 : 0 }}
          props={{ rHand: f >= 216 ? <g transform="rotate(-60)"><Bread s={0.6} /></g> : null }} />
        <Stickman pose={pose} style="toon" outfit={SAM} facing={facing} x={sx} y={G} scale={SC} frame={f}
          face={{ eyes: "oval", smile: f > 228 ? 0.8 : f > 150 ? 0.3 : -0.3, brows: f < 150 && f > 62 ? -0.8 : undefined, turn: 0.4, look: [0.9, 0.2],
            mouth: samTalk ? "open" : "line", open: samTalk ? flap(gf, 5) * 0.7 : 0, blink: blink(f, FPS, 6) }}
          props={{ rHand: hasBread && f < 216 ? <Bread s={0.6} /> : null }} />
        {f > 75 && f < 96 && <QMarks x={sx + 20} y={560} t={(f - 75) / FPS} size={60} color="#fff" n={2} />}
        <Rain f={f + 330} ground={G} amt={rain} />
      </Cam>
      <Tint c="#5d6fb0" o={0.32} /><Vignette />
    </svg>
  );
};

// ---------------- 4. home with a smile ----------------
const S4: React.FC = () => {
  const f = useCurrentFrame();
  const ws = walkSpeed({ stride: 24 }, "toon") * SC, cyc = 1.0;
  const ph = (f / FPS) * cyc;
  const x = 180 + ws * ph * 0.92;
  return (
    <svg width={W} height={H}>
      <NightSky f={f} stars={seg(f, 0, 50)} /><City ground={G - 40} seed={5} /><Street ground={G} wet={false} /><Lamp x={120} ground={G} />
      <circle cx={560} cy={260} r={60} fill="#fff6d8" opacity={0.9} />
      <Stickman pose={{ ...walk(ph, { stride: 24, arm: 30 }), head: -6 }} style="toon" outfit={SAM} facing="right" x={x} y={G} scale={SC} frame={f}
        face={{ eyes: "happy", smile: 1, turn: 0.4 }} />
      <Rain f={f + 640} ground={G} amt={0.4 * (1 - seg(f, 0, 40))} />
      <Tint c="#6a7cc0" o={0.25} /><Vignette />
    </svg>
  );
};

// ---------------- 5. the interview ----------------
const S5: React.FC<{ tail?: boolean }> = ({ tail }) => {
  const lf = useCurrentFrame();
  const f = tail ? lf + 380 : lf;         // S6 continues the same set
  const gf = f + 750;
  const samTalk = speaking(gf, "s"), bossTalk = speaking(gf, "o");
  const spin = ease(seg(f, 150, 175));
  const shock = f >= 228;
  const tr = tremble(f, f < 150 ? 1.4 : 0);
  let sam: Pose = addPose({ ...POSES.stand, lSh: -14, x: tr[0] / SC }, idle(f, FPS, 1));
  if (shock) sam = keys(f, [[228, sam], [236, { ...POSES.scared, y: -45 }, backOut], [246, { ...POSES.scared, y: 0 }], [300, POSES.scared], [330, POSES.stand]]);
  if (tail) {
    const j = (lf - 4) / 18;
    const hop = lf > 4 ? Math.max(0, Math.sin(j * Math.PI)) : 0;
    sam = { ...POSES.cheer, y: -hop * 60, squash: 1 + (hop > 0.05 ? 0.05 : -0.1 * (1 - hop)) };
  }
  let boss: Pose = addPose({ ...POSES.stand, lHand: "chest", rHand: "chest", lBend: -1, rBend: 1 }, idle(f, FPS, 0.7, 4));
  if (bossTalk) boss = addPose({ ...boss, lHandW: 0.3, rHandW: 0.3, lSh: -40, lEl: -70, rSh: 40, rEl: 70 }, talkGesture(f, FPS, 0.8, 2));
  if (tail) boss = addPose({ ...POSES.wave, rSh: 110, rEl: 40 }, idle(f, FPS, 1));
  const z = keysN(f, [[0, 1], [268, 1], [288, 1.55], [360, 1.55], [378, 1]]);
  const cx = keysN(f, [[0, W / 2], [268, W / 2], [288, 470], [360, 470], [378, W / 2]]);
  const cy = keysN(f, [[0, H / 2], [268, H / 2], [288, 600], [360, 600], [378, H / 2]]);
  const card = tail ? 0 : 1 - seg(f, 28, 42);
  return (
    <svg width={W} height={H}>
      <Cam x={cx} y={cy} z={z}>
        <Office ground={G} f={f} />
        {spin >= 0.5 && <ChairBack x={470} y={G - 140} spin={spin} />}
        {spin >= 0.5 && <Stickman pose={boss} style="toon" outfit={BOSS} facing="front" x={470} y={G - 40} scale={3.0} frame={f}
          face={{ eyes: "oval", smile: 0.6, look: [-0.8, 0], turn: -0.2, mouth: bossTalk ? "open" : "line", open: bossTalk ? flap(gf, 7) * 0.7 : 0, blink: blink(f, FPS, 8) }} />}
        <Desk x={470} ground={G} />
        {spin < 0.5 && <ChairBack x={470} y={G - 140} spin={spin} />}
        <Stickman pose={sam} style="toon" outfit={SAM} facing="right" x={160} y={G} scale={SC} frame={f}
          face={tail ? { eyes: "happy", mouth: "open", smile: 1, open: 0.8 } : shock && f < 300 ? { eyes: "round", mouth: samTalk ? "o" : "teeth", open: 0.9, brows: -1, browY: 1, sweat: 1, eyeSize: 1.1, look: [0.8, 0] }
            : { eyes: "oval", mouth: samTalk ? "open" : "wavy", open: samTalk ? flap(gf, 9) * 0.6 : 0, brows: -0.7, sweat: 1, turn: 0.35, look: [0.8, 0], blink: blink(f, FPS, 2) }}
          props={{ lHand: <Briefcase s={1.1} /> }} />
        {shock && !tail && f < 300 && <SweatBurst x={170} y={560} t={(f - 228) / FPS} n={6} />}
        {f >= 238 && f < 272 && !tail && <Bubble x={200} y={420} w={200} text="YOU?!" t={(f - 238) / FPS} size={64} tail={[-10, 50]} />}
        {f >= 228 && f < 250 && !tail && <Exclaim x={300} y={520} t={(f - 228) / FPS} size={110} />}
        {tail && <Confetti f={lf - 4} x={360} y={520} n={80} />}
      </Cam>
      {card > 0 && (
        <g opacity={card}>
          <rect width={W} height={H} fill="#ffd27a" />
          <circle cx={W / 2} cy={560} r={120 + seg(lf, 0, 40) * 30} fill="#fff1c4" />
          <text x={W / 2} y={760} textAnchor="middle" fontFamily="PatrickHand" fontSize={78} fill="#5a3a10">THE NEXT MORNING</text>
        </g>
      )}
    </svg>
  );
};

const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const k = backOut(seg(f, 0, 14)), k2 = backOut(seg(f, 18, 32));
  const beat = 1 + 0.06 * Math.max(0, Math.sin(f * 0.35));
  return (
    <AbsoluteFill>
      <svg width={W} height={H}>
        <rect width={W} height={H} fill="#000" opacity={0.6 * seg(f, 0, 10)} />
        <g transform={`translate(${W / 2},380) scale(${k * beat * 2.4})`}>
          <path d="M0,18 C-30,-5 -22,-26 -10,-26 C-3,-26 0,-20 0,-16 C0,-20 3,-26 10,-26 C22,-26 30,-5 0,18Z" fill="#e74c3c" stroke="#fff" strokeWidth={2.5} />
        </g>
        <g transform={`translate(${W / 2},560) scale(${k})`}>
          <text textAnchor="middle" fontFamily="PatrickHand" fontSize={72} fill="#fff" stroke="#000" strokeWidth={10} paintOrder="stroke">Kindness is</text>
          <text y={84} textAnchor="middle" fontFamily="PatrickHand" fontSize={72} fill="#ffd94a" stroke="#000" strokeWidth={10} paintOrder="stroke">never wasted.</text>
        </g>
        <g transform={`translate(${W / 2},820) scale(${k2})`}>
          <text textAnchor="middle" fontFamily="PatrickHand" fontSize={52} fill="#fff" stroke="#000" strokeWidth={9} paintOrder="stroke">Would YOU do the same?</text>
          <text y={70} textAnchor="middle" fontFamily="PatrickHand" fontSize={40} fill="#8fd3ff" stroke="#000" strokeWidth={8} paintOrder="stroke">Follow for more stories</text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

export const OneDollar: React.FC = () => {
  const f = useCurrentFrame();
  const cuts = [0, 160, 330, 640, 750, 1130, ONE_DOLLAR_FRAMES];
  const dip = Math.max(...[330, 640, 750].map((c) => clamp01(1 - Math.abs(f - c) / 6)));
  const lines = Object.values(VO).map((l) => ({ ...l, color: COL[l.who] }));
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <style>{font}</style>
      <Sequence from={cuts[0]} durationInFrames={cuts[1]}><S1 /></Sequence>
      <Sequence from={cuts[1]} durationInFrames={cuts[2] - cuts[1]}><S2 /></Sequence>
      <Sequence from={cuts[2]} durationInFrames={cuts[3] - cuts[2]}><S3 /></Sequence>
      <Sequence from={cuts[3]} durationInFrames={cuts[4] - cuts[3]}><S4 /></Sequence>
      <Sequence from={cuts[4]} durationInFrames={cuts[5] - cuts[4]}><S5 /></Sequence>
      <Sequence from={cuts[5]} durationInFrames={cuts[6] - cuts[5]}><S5 tail /></Sequence>
      <Sequence from={1240} durationInFrames={140}><EndCard /></Sequence>
      <AbsoluteFill style={{ background: "#000", opacity: dip }} />
      <AbsoluteFill><svg width={W} height={H}><Captions f={f} fps={FPS} lines={lines} y={1150} /></svg></AbsoluteFill>
      {f > 1370 && <AbsoluteFill style={{ background: "#000", opacity: (f - 1370) / 10 }} />}
    </AbsoluteFill>
  );
};
