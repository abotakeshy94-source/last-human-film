import React, { useMemo, useRef } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Astronaut, Pose } from "../Astronaut";
import { EXPR, Face, blinkAt, mixExpr, visemes } from "../toolkit/Face";
import { C1_ENV } from "./lipsync";
import { CameraRig, EarthLight, Stage, ease, easeIO, lerp, lerp3, seg } from "../common";
import { Dust } from "../Dust";
import { Lander } from "../Lander";
import { EARTH_DIR, Earth, MoonEnv, Rocks, Stars, Terrain, groundHeight, glowTex } from "../world";
import {
  FPS, V3, add, drift, shake, GradientEnv, SkyDome, Nebula, SpeedDust, Snow, Glow, Ship, IcePlanet, useStone, Pillar, HoloEarth, RingMachine, Explosion,
} from "./kit";

const G = groundHeight;
// cinematic post presets (bloom, depth of field, grain) per kind of shot
export const POST = {
  wide: { bloom: 0.5, bloomThreshold: 0.85, vignette: 0.3 },
  space: { bloom: 0.7, bloomThreshold: 0.8, vignette: 0.3 },
  close: (focus: number) => ({ bloom: 0.25, bloomThreshold: 2.5, focus, focalLength: 0.025, bokeh: 2.5, vignette: 0.35 }),
  hot: { bloom: 1.0, bloomThreshold: 0.75, vignette: 0.35, aberration: 0.0012 },
};
const SIT: Pose = {
  Hips_pos: [0, -0.43, 0.02],
  LeftUpLeg: [-84, 0, -6],
  RightUpLeg: [-84, 0, 6],
  LeftLeg: [92, 0, 0],
  RightLeg: [92, 0, 0],
  LeftFoot: [-10, 0, 0],
  RightFoot: [-10, 0, 0],
};
export const KNEEL: Pose = {
  Hips_pos: [0, -0.47, -0.05],
  RightUpLeg: [-88, 0, 4],
  RightLeg: [88, 0, 0],
  RightFoot: [0, 0, 0],
  LeftUpLeg: [-4, 0, -4],
  LeftLeg: [92, 0, 0],
  LeftFoot: [40, 0, 0],
  Spine: [8, 0, 0],
};

// =============== SCENE 1 — the Moon ===============
const MoonWorld: React.FC<{ target: V3; size?: number; earthScale?: number }> = ({ target, size = 10, earthScale = 1.5 }) => (
  <>
    <MoonEnv intensity={0.55} />
    <ambientLight intensity={0.02} color="#8fa6ff" />
    <EarthLight target={target} size={size} />
    <Stars />
    <Earth radius={70 * earthScale} dir={EARTH_DIR} />
    <Terrain />
    <Rocks exclude={[[0, 0, 6]]} />
  </>
);
const HERO1: V3 = [1.0, 0, 9.0];

export const S1a: React.FC = () => {
  const f = useCurrentFrame(); // 0..84
  const t = f / FPS;
  const z = lerp(HERO1[2] + 1.2, HERO1[2], ease(seg(f, 0, 70)));
  const hp: V3 = [HERO1[0], G(HERO1[0], z), z];
  const walkW = 1 - seg(f, 55, 75);
  const cam = lerp3([2.6, 0.5, 14.8], [2.0, 0.9, 13.0], easeIO(f / 84));
  const look = lerp3([0.2, 3.8, 4], [0.4, 4.6, 4], easeIO(f / 84));
  const steps = [0.3, 0.95, 1.6, 2.25].map((s, i) => ({ x: HERO1[0] + (i % 2 ? 0.12 : -0.12), z: lerp(HERO1[2] + 1.2, HERO1[2], s / 3), t0: s, n: 50, speed: 0.8 }));
  return (
    <Stage exposure={1.1} post={POST.wide}>
      <MoonWorld target={[0.5, 1, 6]} size={12} earthScale={2.2} />
      <CameraRig pos={add(cam, drift(f, 0.8))} look={look} fov={58} />
      <Lander hatch={1} interior={0.9} />
      <Astronaut
        position={hp}
        rotationY={Math.PI}
        clips={[{ name: "walk", time: t * 0.55, weight: walkW + 0.0001 }, { name: "idle", time: t * 0.7, weight: 1 - walkW + 0.0001 }]}
        pose={{ Neck: [-6 * (1 - walkW), 0, 0] }}
        headRot={[-0.2 * (1 - walkW), 0, 0]}
        innerLight={0.5}
      />
      <Dust events={steps} t={t} />
    </Stage>
  );
};

export const S1b: React.FC = () => {
  const f = useCurrentFrame(); // 0..84
  const hp: V3 = [HERO1[0], G(HERO1[0], HERO1[2]), HERO1[2]];
  const helmet = useRef(new THREE.Vector3(hp[0], hp[1] + 1.4, hp[2]));
  const h = helmet.current;
  const up = ease(seg(f, 0, 50));
  const dist = lerp(0.78, 0.6, ease(f / 84));
  const tears: [number, number] = [0.45 + seg(f, 0, 70) * 0.55, seg(f, 20, 84) * 0.85];
  const breath = 0.5 + 0.5 * Math.sin((f / FPS) * Math.PI * 2 * 0.3);
  return (
    <Stage exposure={1.15} post={false}>
      <MoonWorld target={[hp[0], 1, hp[2]]} size={4} earthScale={2.2} />
      <Astronaut
        position={hp}
        rotationY={Math.PI}
        clips={[{ name: "idle", time: f / FPS * 0.5 + 8 }]}
        pose={{ Neck: [6, 0, 0] }}
        headRot={[-0.12 - up * 0.26, 0.04, 0]}
        tears={tears}
        fog={breath * 0.6}
        innerLight={0.5}
        after={(hv) => {
          helmet.current.copy(hv);
          return <CameraRig pos={() => add([h.x + 0.12, h.y - 0.1, h.z - dist], drift(f + 400, 0.25))} look={() => [h.x + 0.01, h.y + 0.0, h.z]} fov={46} />;
        }}
      />
      <pointLight position={[hp[0] + 0.25, hp[1] + 1.7, hp[2] - 0.5]} intensity={0.25} distance={2} color="#cfe0ff" />
    </Stage>
  );
};

// =============== SCENE 2 — the signal ===============
const useScreen = () =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 400;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { c, tex };
  }, []);

const drawScreen = (c: HTMLCanvasElement, f: number, on: number) => {
  const g = c.getContext("2d")!;
  const W = c.width, H = c.height;
  g.fillStyle = "#020a10";
  g.fillRect(0, 0, W, H);
  if (on <= 0) return;
  g.globalAlpha = on;
  // grid
  g.strokeStyle = "rgba(40,170,220,0.18)";
  g.lineWidth = 1;
  for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // header
  g.fillStyle = "#6fe3ff";
  g.font = "bold 28px monospace";
  const blink = Math.floor(f / 6) % 2 === 0;
  if (blink) g.fillText("▲ INCOMING SIGNAL", 24, 44);
  g.font = "18px monospace";
  g.fillStyle = "#3fb4d8";
  g.fillText("SOURCE: UNKNOWN   DIST: 4.2 LY", 24, 74);
  g.fillText(`FREQ 1420.4${(f % 97).toString().padStart(2, "0")} MHz`, 24, 98);
  // waveform
  g.strokeStyle = "#8ff0ff";
  g.lineWidth = 3;
  g.shadowColor = "#4fd8ff";
  g.shadowBlur = 12;
  g.beginPath();
  for (let x = 0; x <= W; x += 3) {
    const u = x / W;
    const env = Math.exp(-Math.pow((u - 0.5 - 0.15 * Math.sin(f * 0.05)) * 3, 2));
    const y = H * 0.62 + Math.sin(u * 60 + f * 0.6) * 60 * env * (0.6 + 0.4 * Math.sin(f * 0.21)) + Math.sin(u * 230 + f) * 8 * env;
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.shadowBlur = 0;
  // bars
  for (let i = 0; i < 24; i++) {
    const v = Math.abs(Math.sin(i * 1.3 + f * 0.31) * Math.cos(i * 0.7 + f * 0.17));
    g.fillStyle = `rgba(90,220,255,${0.4 + v * 0.6})`;
    g.fillRect(24 + i * 24, H - 24 - v * 70, 16, v * 70);
  }
  // scan line
  g.fillStyle = "rgba(160,240,255,0.08)";
  g.fillRect(0, (f * 9) % H, W, 14);
  g.globalAlpha = 1;
};

const Cockpit: React.FC<{ f: number; screenOn: number }> = ({ f, screenOn }) => {
  const scr = useScreen();
  drawScreen(scr.c, f, screenOn);
  scr.tex.needsUpdate = true;
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a2f36", metalness: 0.6, roughness: 0.5 }), []);
  const panel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#14171c", metalness: 0.5, roughness: 0.6 }), []);
  const flick = screenOn * (0.85 + 0.15 * Math.sin(f * 1.9) * Math.sin(f * 0.7));
  const buttons = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ x: -0.75 + (i % 14) * 0.11, r: Math.floor(i / 14), c: ["#ff4a3a", "#ffb340", "#40ff8a", "#40c8ff"][(i * 7) % 4] })), []);
  return (
    <group>
      <Stars count={3000} />
      {/* floor + ceiling */}
      <mesh material={wall} position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[3, 0.04, 3.4]} />
      </mesh>
      <mesh material={wall} position={[0, 2.3, 0]}>
        <boxGeometry args={[3, 0.04, 3.4]} />
      </mesh>
      {/* side walls */}
      {[-1.4, 1.4].map((x) => (
        <mesh key={x} material={wall} position={[x, 1.15, 0]} receiveShadow>
          <boxGeometry args={[0.06, 2.3, 3.4]} />
        </mesh>
      ))}
      <mesh material={wall} position={[0, 1.15, -1.6]}>
        <boxGeometry args={[3, 2.3, 0.06]} />
      </mesh>
      {/* window frame (front) */}
      <mesh material={panel} position={[0, 1.95, 1.3]}>
        <boxGeometry args={[3, 0.7, 0.1]} />
      </mesh>
      {/* seat */}
      <mesh material={panel} position={[0, 0.25, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.5, 0.55]} />
      </mesh>
      <mesh material={panel} position={[0, 0.85, -0.38]} rotation={[-0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.62, 1.1, 0.12]} />
      </mesh>
      {/* console */}
      <mesh material={panel} position={[0, 0.72, 0.95]} rotation={[-0.5, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.5, 0.7]} />
      </mesh>
      {buttons.map((b, i) => (
        <mesh key={i} position={[b.x, 0.9 - b.r * 0.06, 0.72 + b.r * 0.1]} rotation={[-0.5 - Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.018, 12]} />
          <meshBasicMaterial color={new THREE.Color(b.c).multiplyScalar(Math.sin(f * 0.2 + i) > -0.3 ? 1.4 : 0.25)} toneMapped={false} />
        </mesh>
      ))}
      {/* main screen facing the pilot (-z) */}
      <group position={[0, 1.36, 0.92]} rotation={[0.18, Math.PI, 0]}>
        <mesh material={panel}>
          <boxGeometry args={[0.86, 0.58, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <planeGeometry args={[0.78, 0.49]} />
          <meshBasicMaterial map={scr.tex} toneMapped={false} color={new THREE.Color(1, 1, 1).multiplyScalar(0.4 + flick * 1.2)} />
        </mesh>
      </group>
      <pointLight position={[0, 1.36, 0.7]} intensity={2.6 * flick} distance={3} color="#56d4ff" decay={2} />
      <pointLight position={[0.0, 2.1, -0.6]} intensity={0.35} distance={3} color="#ffb98a" decay={2} />
      <Glow position={[0, 1.36, 0.85]} size={1.6} color="#2fb8ff" opacity={0.25 * flick} />
    </group>
  );
};

export const S2: React.FC<{ part: 0 | 1 }> = ({ part }) => {
  const f0 = useCurrentFrame();
  const f = f0 + (part === 1 ? 72 : 0); // 0..144
  const helmet = useRef(new THREE.Vector3(0, 1.45, 0));
  const h = helmet.current;
  const screenOn = part === 0 ? (f0 < 10 ? 0 : f0 < 22 ? (Math.floor(f0 / 2) % 2) * 0.7 : 1) : 1;
  const lean = ease(seg(f, 60, 130));
  return (
    <Stage exposure={1.2} post={false /* helmet close-ups look cleaner without the composer */}>
      <GradientEnv top="#05070a" mid="#0c1218" bottom="#05070a" intensity={0.5} spot={{ dir: [0, 0, 1], color: "#2fb8ff", power: screenOn * 3 }} />
      <ambientLight intensity={0.03} color="#6f8fff" />
      <Cockpit f={f} screenOn={screenOn} />
      <Astronaut
        position={[0, 0.5, 0]}
        rotationY={0}
        clips={[{ name: "idle", time: f / FPS * 0.4 + 3 }]}
        pose={{ ...SIT, Spine: [6 + lean * 10, 0, 0], Spine1: [4 + lean * 6, 0, 0], Neck: [-4, 0, 0] }}
        headRot={[0.06 - lean * 0.05, part === 0 ? 0.0 : -0.04, 0]}
        innerLight={0.25}
        ikL={{ target: [0.24, 0.42, 0.52], pole: [0.8, -0.2, -0.2], w: 0.8 }}
        ikR={{ target: [-0.2, 0.42, 0.5], pole: [-0.8, -0.2, -0.2], w: 0.8 }}
        after={(hv) => {
          helmet.current.copy(hv);
          return part === 0 ? (
            <CameraRig
              pos={() => add([h.x - 0.48 + f0 * 0.0012, h.y + 0.2, h.z - 0.9 + f0 * 0.0025], drift(f, 0.4))}
              look={() => [0.0, 1.32, 0.92]}
              fov={50}
            />
          ) : (
            <CameraRig pos={() => add([h.x + 0.1, h.y - 0.13, h.z + lerp(0.8, 0.62, ease(f0 / 72))], drift(f + 90, 0.3))} look={() => [h.x, h.y - 0.03, h.z]} fov={44} />
          );
        }}
      />
    </Stage>
  );
};

// =============== SCENE 3 — the journey ===============
export const S3a: React.FC = () => {
  const f = useCurrentFrame(); // 0..84
  const t = f / FPS;
  const p = easeIO(f / 84);
  const bank = Math.sin(t * 0.9) * 0.15 - 0.1;
  const cam = lerp3([-9, -2.8, 17], [8, 1.6, -13], p);
  return (
    <Stage exposure={1.15} post={POST.space}>
      <GradientEnv top="#2a1a3a" mid="#0c1a2a" bottom="#081420" intensity={0.8} spot={{ dir: [0.6, 0.5, -0.4], color: "#ffd2a0", power: 2 }} />
      <ambientLight intensity={0.05} color="#7a5cff" />
      <directionalLight position={[60, 50, -40]} intensity={3.2} color="#ffe1bd" />
      <directionalLight position={[-40, -20, 30]} intensity={0.6} color="#6fb7ff" />
      <Nebula t={t} />
      <Stars count={5000} radius={2600} />
      <IcePlanet position={[150, -1150, -1500]} radius={1250} sun={[0.6, 0.5, -0.4]} />
      <SpeedDust t={t} speed={35} />
      <group rotation={[0.04, 0, bank]}>
        <Ship thrust={1} t={t} />
      </group>
      <CameraRig pos={add(cam, shake(f, 0.04))} look={[0, 0, -1.5 + p * 3]} fov={52} roll={-bank * 0.5} />
    </Stage>
  );
};

const RUINS: { p: V3; h: number; r: number; tilt: number }[] = [
  { p: [-5.5, 0, -3], h: 5.2, r: 0.55, tilt: 0 },
  { p: [-5.5, 0, 2.5], h: 3.1, r: 0.55, tilt: 0.05 },
  { p: [5.8, 0, -4], h: 6.2, r: 0.6, tilt: 0 },
  { p: [6.2, 0, 1.5], h: 2.2, r: 0.6, tilt: -0.08 },
  { p: [-10, 0, -10], h: 7.5, r: 0.7, tilt: 0 },
  { p: [9, 0, -12], h: 4.0, r: 0.7, tilt: 0.12 },
  { p: [-2.5, 0, -14], h: 8.5, r: 0.8, tilt: 0 },
  { p: [3.5, 0, -15], h: 8.5, r: 0.8, tilt: 0 },
];
const IceWorld: React.FC<{ t: number; snowCenter: V3; down?: number }> = ({ t, snowCenter }) => {
  const stone = useStone("#a6b1be");
  return (
    <>
      <fog attach="fog" args={["#9fb6cc", 8, 70]} />
      <GradientEnv top="#5a7590" mid="#a9bfd4" bottom="#c8d6e4" intensity={0.9} />
      <SkyDome top="#33485f" horizon="#a7bccf" />
      <hemisphereLight args={["#bcd3ea", "#e6eef7", 0.55]} />
      <directionalLight position={[-30, 40, -20]} intensity={1.6} color="#e9f2ff" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} />
      <Terrain ice />
      {RUINS.map((r, i) => (
        <Pillar key={i} position={[r.p[0], G(r.p[0], r.p[2]) - 0.2, r.p[2]]} h={r.h} r={r.r} tilt={r.tilt} mat={stone} snow />
      ))}
      {/* lintel across the two tall pillars (a gate) */}
      <mesh material={stone} position={[0.5, G(0.5, -14.5) + 9.0, -14.5]} castShadow>
        <boxGeometry args={[7.6, 0.9, 1.4]} />
      </mesh>
      <Snow t={t} center={snowCenter} box={18} count={3000} />
    </>
  );
};

export const S3b: React.FC = () => {
  const f = useCurrentFrame(); // 0..84
  const t = f / FPS;
  const d = ease(seg(f, 0, 76));
  const y = G(0, 0) + lerp(11, 1.45, d);
  const gear = seg(f, 30, 60);
  const cam: V3 = lerp3([3.0, 1.0, 13.5], [2.4, 1.3, 11.5], easeIO(f / 84));
  const lookY = lerp(6.5, 2.4, ease(seg(f, 0, 80)));
  const blast = (1 - seg(y - G(0, 0), 1.5, 6)) * (1 - seg(f, 78, 84));
  const ev = blast > 0.05 ? [0, 1, 2, 3, 4].map((i) => ({ x: (i - 2) * 0.8, z: (i % 2) * 1.2 - 0.6, t0: 1.6 + i * 0.25, n: 90, speed: 2.6 })) : [];
  return (
    <Stage exposure={1.0} post={POST.wide}>
      <IceWorld t={t} snowCenter={[1.5, 3, 6]} />
      <group position={[0, y, 0]} rotation={[0.04 * (1 - d), 0.5, 0]}>
        <Ship thrust={0.2 * (1 - d)} t={t} down={0.4 + 0.6 * (1 - seg(f, 70, 84))} gear={gear} />
      </group>
      <Dust events={ev} t={t} color="#eef4fb" size={0.09} />
      <CameraRig pos={add(cam, drift(f, 1.2))} look={[0, lookY, -1]} fov={56} />
    </Stage>
  );
};

// =============== SCENE 4 — the child ===============
const Hall: React.FC<{ t: number; alarm?: number; red?: number }> = ({ t, alarm = 0, red = 0 }) => {
  const stone = useStone("#5f6a78");
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a3038", roughness: 0.4, metalness: 0.3 }), []);
  const cols = useMemo(() => Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2 + 0.3), []);
  const blink = alarm * (0.5 + 0.5 * Math.sign(Math.sin(t * 7)));
  return (
    <group>
      <GradientEnv top="#05080c" mid="#0c1620" bottom="#081018" intensity={0.5} spot={{ dir: [0, 0.3, -1], color: red > 0 ? "#ff3020" : "#2fb8ff", power: 1.5 }} />
      <fog attach="fog" args={[red > 0 ? "#1a0604" : "#03080e", 4, 22]} />
      <ambientLight intensity={0.08} color={red > 0 ? "#ff6a50" : "#4a7cff"} />
      <pointLight position={[0, 3.5, 2.5]} intensity={red > 0 ? 2 : 3} distance={10} color={red > 0 ? "#ff4a30" : "#6fc8ff"} />
      <mesh material={floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[14, 64]} />
      </mesh>
      {cols.map((a, i) => (
        <Pillar key={i} position={[Math.cos(a) * 7, 0, Math.sin(a) * 7 - 1]} h={6} r={0.5} mat={stone} />
      ))}
      {/* cyan floor channels */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[2.0 + i * 2.2, 2.05 + i * 2.2, 96]} />
          <meshBasicMaterial color={red > 0 ? "#ff3a20" : "#2ab8ff"} transparent opacity={0.55 - i * 0.15} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      {/* hanging light strips */}
      {[-3, 0, 3].map((x) => (
        <group key={x} position={[x, 4.2, -4]}>
          <mesh>
            <boxGeometry args={[1.4, 0.05, 0.05]} />
            <meshBasicMaterial color={red > 0 ? "#ff5a40" : "#9fe4ff"} toneMapped={false} />
          </mesh>
          <Glow position={[0, 0, 0]} size={2.2} color={red > 0 ? "#ff3a20" : "#3fb8ff"} opacity={0.35} />
        </group>
      ))}
      {alarm > 0 && (
        <>
          <pointLight position={[-2, 3.8, -2]} intensity={14 * blink} distance={14} color="#ff2010" />
          <pointLight position={[3, 3.8, 1]} intensity={10 * (alarm - blink)} distance={12} color="#ff2a10" />
          <Glow position={[-2, 3.8, -2]} size={2.5} color="#ff2010" opacity={blink} />
        </>
      )}
    </group>
  );
};

const HERO4: V3 = [-0.62, 0, 0.55];
const KID: V3 = [0.5, 0, 0.45];
export const S4: React.FC<{ part: 0 | 1 }> = ({ part }) => {
  const f0 = useCurrentFrame();
  const f = f0 + (part ? 72 : 0); // 0..192
  const t = f / FPS;
  const heroH = useRef(new THREE.Vector3(HERO4[0], 1.0, HERO4[2]));
  const kidH = useRef(new THREE.Vector3(KID[0], 0.9, KID[2]));
  const kn = part === 0 ? ease(seg(f0, 0, 30)) : 1;
  const kneel: Pose = Object.fromEntries(Object.entries(KNEEL).map(([k, v]) => [k, v.map((x) => x * kn) as V3]));
  const holo: V3 = [1.55, 1.25, -0.35];
  return (
    <Stage exposure={1.25} post={part === 0 ? POST.close(lerp(1.98, 1.52, ease(seg(f0, 0, 60)))) : false}>
      <Hall t={t} />
      <HoloEarth position={holo} radius={0.42} t={t} />
      <Astronaut
        position={KID}
        rotationY={-Math.PI / 2 - 0.15}
        clips={[{ name: "idle", time: t * 0.8 + 1 }]}
        pose={{ Neck: [-14, 0, 0] }}
        headRot={[-0.25, part === 0 ? 0.05 * Math.sin(t * 2) : 0, 0.06]}
        visorGold={0}
        innerLight={1.2}
        tint="#e6ded0"
        showHead={false}
        after={(hv) => {
          kidH.current.copy(hv);
          if (part !== 0) return null;
          // expressive child face: sad -> hopeful awe while asking, lips follow the voice
          const hope = ease(seg(f0, 20, 60));
          const e = { ...mixExpr(EXPR.sad, EXPR.awe, hope * 0.6), ...visemes(C1_ENV, f0) };
          return (
            <Face
              expr={e}
              blink={blinkAt(t, 3)}
              look={[0.05, 0.25]}
              position={[hv.x - 0.01, hv.y + 0.0, hv.z]}
              rotation={[-0.12, -Math.PI / 2 - 0.15, 0]}
              scale={0.066}
              skinColor="#d3a58c"
            />
          );
        }}
        scale={0.6}
      />
      <Astronaut
        position={HERO4}
        rotationY={Math.PI / 2 + 0.1}
        clips={[{ name: "idle", time: t * 0.5 + 4 }]}
        pose={{ ...kneel, Neck: [4, 0, 0] }}
        headRot={[0.12 * kn, part ? -0.05 : 0.0, 0]}
        innerLight={0.5}
        tears={part ? [0.3 + seg(f0, 0, 100) * 0.5, 0.2] : undefined}
        after={(hv) => {
          heroH.current.copy(hv);
          const k = kidH.current, h = heroH.current;
          return part === 0 ? (
            <CameraRig pos={() => add(lerp3([h.x - 0.75, h.y + 0.1, h.z + 0.65], [h.x - 0.38, h.y + 0.03, h.z + 0.4], ease(seg(f0, 0, 60))), drift(f, 0.4))} look={() => lerp3([k.x + 0.25, k.y - 0.05, k.z - 0.2], [k.x, k.y - 0.01, k.z], ease(seg(f0, 0, 60)))} fov={lerp(50, 40, ease(seg(f0, 0, 60)))} />
          ) : (
            <CameraRig pos={() => add([h.x + lerp(0.85, 0.68, ease(f0 / 120)), h.y - 0.16, h.z - 0.22], drift(f, 0.3))} look={() => [h.x, h.y - 0.03, h.z]} fov={44} />
          );
        }}
      />
    </Stage>
  );
};

// =============== SCENE 5 — the explosion ===============
const MACH: V3 = [4.6, 0, -1.4];
export const S5a: React.FC = () => {
  const f = useCurrentFrame(); // 0..60
  const t = f / FPS;
  const x = lerp(-2.2, 2.8, seg(f, 4, 60));
  const hp: V3 = [x, 0, 0.6];
  const helmet = useRef(new THREE.Vector3(x, 1.5, 0.6));
  const exT = t - 0.35;
  const shk = Math.max(0, 1 - Math.max(0, exT) / 1.2) * (exT > 0 ? 1 : 0);
  return (
    <Stage exposure={1.15} post={POST.hot}>
      <Hall t={t} alarm={1} red={1} />
      <RingMachine position={MACH} ry={-0.9} t={t} charge={0.05} alarm={1} />
      <Explosion position={[-1.8, 1.4, -3.2]} t={exT} />
      <Astronaut
        position={hp}
        rotationY={Math.PI / 2}
        clips={[{ name: "run", time: t * 0.95 }]}
        innerLight={0.5}
        after={(hv) => {
          helmet.current.copy(hv);
          const h = helmet.current;
          return <CameraRig pos={() => add([h.x - 0.6, 1.25, 4.2], shake(f, 0.06 * shk + 0.012))} look={() => [h.x + 0.6, 1.2, h.z]} fov={56} />;
        }}
      />
    </Stage>
  );
};

export const S5b: React.FC = () => {
  const f = useCurrentFrame(); // 0..84
  const t = f / FPS + 2.5;
  const hp: V3 = [MACH[0] - 1.3, 0, MACH[2] + 1.2];
  const helmet = useRef(new THREE.Vector3(hp[0], 1.5, hp[2]));
  const charge = ease(seg(f, 40, 84));
  const ry = Math.PI / 2 - 0.9 - 0.05;
  return (
    <Stage exposure={1.15} post={false}>
      <Hall t={t} alarm={1 - charge * 0.7} red={1} />
      <RingMachine position={MACH} ry={-0.9} t={t} charge={charge} alarm={1 - charge} />
      {/* control pedestal */}
      <group position={[hp[0] + Math.sin(ry) * 0.62, 0, hp[2] + Math.cos(ry) * 0.62]} rotation={[0, ry, 0]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[0.7, 1.0, 0.35]} />
          <meshStandardMaterial color="#2a2e35" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.02, 0]} rotation={[-0.4, 0, 0]}>
          <boxGeometry args={[0.72, 0.04, 0.4]} />
          <meshStandardMaterial color="#111" emissive="#ff9a3a" emissiveIntensity={0.3 + charge * 1.5} />
        </mesh>
      </group>
      <Astronaut
        position={hp}
        rotationY={ry}
        clips={[{ name: "idle", time: t * 1.2 }]}
        pose={{ Neck: [-4, 0, 0] }}
        headRot={[0.05 - charge * 0.03, 0, 0]}
        innerLight={0.5}
        fog={0.3 + 0.3 * Math.sin(t * 6)}
        ikL={{ target: [0.18, 1.0, 0.5], pole: [0.8, 0.2, -0.3], w: 1 }}
        ikR={{ target: [-0.16, 1.0 - 0.08 * ease(seg(f, 28, 40)), 0.5], pole: [-0.8, 0.2, -0.3], w: 1 }}
        after={(hv) => {
          helmet.current.copy(hv);
          const h = helmet.current;
          const fwd: V3 = [Math.sin(ry), 0, Math.cos(ry)];
          const side: V3 = [Math.cos(ry), 0, -Math.sin(ry)];
          const d = lerp(1.05, 0.8, ease(f / 84));
          return (
            <CameraRig
              pos={() => add([h.x + fwd[0] * d + side[0] * 0.22, h.y - 0.12, h.z + fwd[2] * d + side[2] * 0.22], shake(f, 0.008 + charge * 0.01))}
              look={() => [h.x, h.y - 0.02, h.z]}
              fov={46}
            />
          );
        }}
      />
    </Stage>
  );
};

// =============== SCENE 6 — golden light, Earth ===============
export const S6a: React.FC = () => {
  const f = useCurrentFrame(); // 0..60
  const t = f / FPS + 6;
  const hp: V3 = [MACH[0] - 1.3, 0, MACH[2] + 1.2];
  const ry = Math.PI / 2 - 0.9;
  const fwd: V3 = [Math.sin(ry), 0, Math.cos(ry)];
  const back = lerp(2.2, 4.0, ease(f / 60));
  return (
    <Stage exposure={1.05} post={POST.wide}>
      <Hall t={t} alarm={0} red={1} />
      <RingMachine position={MACH} ry={-0.9} t={t} charge={0.55} />
      <Astronaut
        position={hp}
        rotationY={ry}
        clips={[{ name: "idle", time: t }]}
        pose={{ Neck: [-16, 0, 0] }}
        innerLight={0.2}
      />
      <CameraRig pos={add([hp[0] - fwd[0] * back + 0.3, 1.1 + 0.1 * (f / 60), hp[2] - fwd[2] * back], drift(f, 0.5))} look={[MACH[0], 1.8, MACH[2]]} fov={52} />
    </Stage>
  );
};

export const S6b: React.FC = () => {
  const f = useCurrentFrame(); // 0..84
  const star = ease(seg(f, 6, 40));
  const tw = 0.85 + 0.15 * Math.sin(f * 0.7) * Math.sin(f * 0.31);
  const dir = new THREE.Vector3(0, 0, -1);
  const cam = lerp3([0, 95, 140], [0, 80, 60], easeIO(f / 84));
  return (
    <Stage exposure={1.1} post={POST.space}>
      <ambientLight intensity={0.0} />
      <Stars count={7000} />
      <Earth radius={80} distance={700} dir={dir} spin={f * 0.0015} />
      <group position={[95, 150, -620]}>
        <Glow position={[0, 0, 0]} size={70 * star * tw} color="#ffe3a8" opacity={star} />
        <Glow position={[0, 0, 0]} size={14 * star} color="#ffffff" opacity={star} />
        <mesh rotation={[0, 0, 0.0]}>
          <planeGeometry args={[220 * star * tw, 1.4]} />
          <meshBasicMaterial color="#fff2cc" transparent opacity={0.55 * star} blending={THREE.AdditiveBlending} depthWrite={false} map={glowTex()} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <planeGeometry args={[150 * star * tw, 1.4]} />
          <meshBasicMaterial color="#fff2cc" transparent opacity={0.45 * star} blending={THREE.AdditiveBlending} depthWrite={false} map={glowTex()} />
        </mesh>
      </group>
      <CameraRig pos={cam} look={[20, 110, -700]} fov={50} />
    </Stage>
  );
};
