import React, { useRef } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Astronaut, IK, Pose } from "./Astronaut";
import { CameraRig, EarthLight, Stage, ease, easeIO, lerp, lerp3, mixPose, seg } from "./common";
import { Dust } from "./Dust";
import { Lander } from "./Lander";
import { EARTH_DIR, Earth, MoonEnv, Rocks, Stars, Terrain, glowTex, groundHeight, makeRockGeo } from "./world";

const G = groundHeight;
const FPS = 30;
type V3 = [number, number, number];

// subtle hand-held camera drift
const drift = (f: number, amp = 1): V3 => [
  (Math.sin(f * 0.031) * 0.6 + Math.sin(f * 0.077 + 1) * 0.4) * 0.012 * amp,
  (Math.sin(f * 0.043 + 2) * 0.6 + Math.sin(f * 0.091) * 0.4) * 0.01 * amp,
  0,
];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// ---------- shared poses ----------
const SIT: Pose = {
  Hips_pos: [0, -0.43, 0.02],
  LeftUpLeg: [-84, 0, -6],
  RightUpLeg: [-84, 0, 6],
  LeftLeg: [92, 0, 0],
  RightLeg: [92, 0, 0],
  LeftFoot: [-10, 0, 0],
  RightFoot: [-10, 0, 0],
};
const HUNCH: Pose = { Spine: [22, 0, 0], Spine1: [12, 0, 0], Spine2: [6, 0, 0] };

const World: React.FC<{ earthDir?: THREE.Vector3; warm?: boolean; earthScale?: number; rocksExclude?: [number, number, number][]; lightTarget?: V3; lightSize?: number }> = ({
  earthDir,
  warm = false,
  earthScale = 1,
  rocksExclude = [],
  lightTarget = [0, 0, 6],
  lightSize = 14,
}) => (
  <>
    <MoonEnv intensity={warm ? 0.9 : 0.55} warm={warm} />
    <ambientLight intensity={warm ? 0.08 : 0.02} color={warm ? "#ffd7a8" : "#8fa6ff"} />
    <EarthLight target={lightTarget} size={lightSize} intensity={warm ? 2.2 : 2.6} color={warm ? "#ffe2bd" : "#b8ccff"} />
    <Stars />
    <Earth radius={70 * earthScale} dir={earthDir ?? EARTH_DIR} />
    <Terrain />
    <Rocks exclude={[[0, 0, 6], ...rocksExclude]} />
  </>
);

// the hero's boulder
const SEAT: V3 = [3.4, 0, 10.6];
const seatGeo = makeRockGeo(321, 3);
const Boulder: React.FC = () => (
  <mesh geometry={seatGeo} position={[SEAT[0], G(SEAT[0], SEAT[2]) + 0.1, SEAT[2] + 0.12]} scale={[0.55, 0.62, 0.5]} castShadow receiveShadow>
    <meshStandardMaterial color="#8f8c88" roughness={0.95} />
  </mesh>
);
const SEAT_ROT = Math.PI - 0.35;

// ============ SHOT 1a : the hatch opens ============
export const Shot1a: React.FC = () => {
  const f = useCurrentFrame();
  const hatch = easeIO(seg(f, 6, 46));
  // astronaut steps out through the hatch onto the porch
  const w = seg(f, 34, 75);
  const z = lerp(0.95, 2.15, ease(w));
  const crouch = 1 - seg(z, 1.75, 2.15);
  const cam = lerp3([4.6, 3.4, 10.5], [3.9, 3.35, 9.2], ease(f / 75));
  return (
    <Stage exposure={1.05}>
      <World lightTarget={[0, 2, 2]} lightSize={8} />
      <CameraRig pos={add(cam as V3, drift(f, 0.7))} look={[0, 3.35, 1.9]} fov={30} />
      <Lander hatch={hatch} interior={1} />
      {f > 30 && (
        <Astronaut
          position={[0, 2.885, z]}
          clips={[{ name: "walk", time: (f - 34) / FPS * 0.55 }, { name: "idle", time: f / FPS, weight: 0.0001 }]}
          pose={{ Spine: [14 * crouch, 0, 0], Spine1: [8 * crouch, 0, 0], LeftUpLeg: [-12 * crouch, 0, 0], RightUpLeg: [-12 * crouch, 0, 0], LeftLeg: [20 * crouch, 0, 0], RightLeg: [20 * crouch, 0, 0], Hips_pos: [0, -0.12 * crouch, 0] }}
          innerLight={0.8}
        />
      )}
    </Stage>
  );
};

// ============ SHOT 1b : first step onto the surface ============
export const Shot1b: React.FC = () => {
  const f = useCurrentFrame(); // 0..75
  const t = f / FPS;
  const z = lerp(4.15, 5.75, ease(seg(f, 4, 75)) * 0.5 + seg(f, 4, 75) * 0.5);
  const onPad = z < 4.75;
  const y = onPad ? 0.19 : G(0.15, z);
  const yy = onPad ? y : lerp(0.19, y, seg(z, 4.75, 4.95));
  const cam = lerp3([2.6, 0.55, 9.0], [2.2, 0.6, 8.4], ease(f / 75));
  const steps = [0.75, 1.42, 2.1].map((s, i) => ({ x: 0.15 + (i % 2 ? 0.12 : -0.12), z: lerp(4.15, 5.75, s / 2.5) + 0.15, t0: s, n: 70, speed: 0.9, dir: [0, 0.6] as [number, number] }));
  return (
    <Stage exposure={1.08}>
      <World lightTarget={[0, 0.5, 4.5]} lightSize={7} />
      <CameraRig pos={add(cam as V3, drift(f + 75, 0.8))} look={[0.15, 1.15, 4.9]} fov={34} />
      <Lander hatch={1} interior={1} />
      <Astronaut position={[0.15, yy, z]} clips={[{ name: "walk", time: t * 0.62 + 0.3 }]} innerLight={0.8} />
      <Dust events={steps} t={t} />
    </Stage>
  );
};

// ============ SHOT 2 : alone under the earthlight, orbit to his face ============
const HERO2: V3 = [1.0, 0, 9.0];
export const Shot2: React.FC = () => {
  const f = useCurrentFrame(); // 0..180
  const p = easeIO(f / 180);
  const hp: V3 = [HERO2[0], G(HERO2[0], HERO2[2]), HERO2[2]];
  const helmet = useRef(new THREE.Vector3(...hp).add(new THREE.Vector3(0, 1.4, 0)));
  // orbit from behind (looking at lander + Earth) to a 3/4 front on his face
  const a0 = 0.05, a1 = Math.PI + 0.62; // angle around the hero, 0 = behind (+z)
  const ang = lerp(a0, a1, p);
  const rad = lerp(3.4, 1.05, p);
  const camPos: V3 = [hp[0] + Math.sin(ang) * rad, hp[1] + lerp(2.0, 1.42, p), hp[2] + Math.cos(ang) * rad];
  const far: V3 = [0.6, 1.3, -2];
  const look = () => lerp3(far, [helmet.current.x, helmet.current.y - 0.02, helmet.current.z], 0.45 + 0.55 * ease(seg(p, 0.25, 0.85)));
  const tearL = seg(f, 120, 175) * 0.55;
  return (
    <Stage exposure={1.1}>
      <World lightTarget={[hp[0], 1, hp[2]]} lightSize={6} />
      <Astronaut
        position={hp}
        rotationY={Math.PI}
        clips={[{ name: "idle", time: f / FPS * 0.7 + 2 }]}
        pose={{ Neck: [6, 0, 0], Spine2: [3, 0, 0] }}
        headRot={[0.05 - 0.1 * p, 0, 0]}
        tears={[tearL, 0]}
        innerLight={0.55}
        after={(hv) => {
          helmet.current.copy(hv);
          return <CameraRig pos={add(camPos, drift(f + 200, 0.6))} look={look} fov={lerp(36, 30, p)} />;
        }}
      />
      <Lander hatch={1} interior={0.9} />
    </Stage>
  );
};

// ============ SHOT 3 : extreme close-up, looking up, tears ============
export const Shot3: React.FC = () => {
  const f = useCurrentFrame(); // 0..150
  const hp: V3 = [HERO2[0], G(HERO2[0], HERO2[2]), HERO2[2]];
  const helmet = useRef(new THREE.Vector3(hp[0], hp[1] + 1.4, hp[2]));
  const up = ease(seg(f, 10, 80));
  const h = helmet.current;
  // camera in front of the visor (hero faces -z), slightly below, slow push
  const dist = lerp(0.62, 0.48, ease(f / 150));
  const camPos = (): V3 => [h.x + 0.1, h.y - 0.07, h.z - dist];
  const tears: [number, number] = [0.55 + seg(f, 0, 110) * 0.45, seg(f, 45, 150) * 0.9];
  const breath = 0.5 + 0.5 * Math.sin((f / FPS) * Math.PI * 2 * 0.28);
  return (
    <Stage exposure={1.15}>
      <World lightTarget={[hp[0], 1, hp[2]]} lightSize={4} />
      <Astronaut
        position={hp}
        rotationY={Math.PI}
        clips={[{ name: "idle", time: f / FPS * 0.5 + 8 }]}
        pose={{ Neck: [6, 0, 0] }}
        headRot={[-0.05 - up * 0.32, 0.03, 0]}
        tears={tears}
        fog={breath * 0.6}
        innerLight={0.5}
        after={(hv) => {
          helmet.current.copy(hv);
          return <CameraRig pos={() => add(camPos(), drift(f + 400, 0.25))} look={() => [h.x + 0.01, h.y - 0.01, h.z]} fov={30} />;
        }}
      />
      <pointLight position={[hp[0] + 0.25, hp[1] + 1.7, hp[2] - 0.5]} intensity={0.25} distance={2} color="#cfe0ff" />
    </Stage>
  );
};

// ============ SHOT 4 : sits on the rock and breaks down ============
export const Shot4: React.FC = () => {
  const f = useCurrentFrame(); // 0..180
  const t = f / FPS;
  const sp: V3 = [SEAT[0], G(SEAT[0], SEAT[2]), SEAT[2]];
  const sit = easeIO(seg(f, 0, 42));
  const hands = easeIO(seg(f, 40, 78));
  const bend = easeIO(seg(f, 60, 110));
  // sobbing: irregular shudders
  const sob = (Math.sin(t * 9.1) * 0.6 + Math.sin(t * 13.7 + 1) * 0.4) * seg(f, 85, 100) * (0.6 + 0.4 * Math.sin(t * 1.7));
  const pose = mixPose({}, SIT, sit);
  const hunch = mixPose({}, HUNCH, Math.max(sit * 0.5, bend));
  for (const k of Object.keys(hunch)) pose[k] = lerp3(pose[k] ?? [0, 0, 0], [(pose[k]?.[0] ?? 0) + hunch[k][0], 0, 0], 1);
  pose.Spine1 = [(pose.Spine1?.[0] ?? 0) + sob * 2.6 + bend * 8, 0, 0];
  pose.LeftShoulder = [0, 0, sob * 2.5];
  pose.RightShoulder = [0, 0, -sob * 2.5];
  const ikL: IK = { target: [0.19, 1.02 - bend * 0.12, 0.3 + bend * 0.06], pole: [0.9, 0.4, 0.1], w: hands };
  const ikR: IK = { target: [-0.19, 1.02 - bend * 0.12, 0.3 + bend * 0.06], pole: [-0.9, 0.4, 0.1], w: hands };
  const fwd = new THREE.Vector3(Math.sin(SEAT_ROT), 0, Math.cos(SEAT_ROT));
  const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const camBase = new THREE.Vector3(...sp).add(fwd.clone().multiplyScalar(lerp(3.4, 2.7, ease(f / 180)))).add(side.multiplyScalar(-1.2));
  camBase.y = sp[1] + lerp(0.95, 0.85, f / 180);
  return (
    <Stage exposure={1.1}>
      <World lightTarget={[sp[0], 0.8, sp[2]]} lightSize={5} rocksExclude={[[SEAT[0], SEAT[2], 2]]} />
      <Boulder />
      <Astronaut
        position={sp}
        rotationY={SEAT_ROT}
        clips={[{ name: "idle", time: t * 0.5 + 4 }]}
        pose={pose}
        ikL={ikL}
        ikR={ikR}
        headRot={[0.25 * bend + sob * 0.02, 0, 0]}
        tears={[1, 0.9]}
        fog={0.4 + 0.3 * Math.abs(sob)}
        innerLight={0.55}
      />
      <Dust events={[{ x: sp[0] - 0.05, z: sp[2] + 0.2, t0: 1.05, n: 50, speed: 0.5 }]} t={t} />
      <CameraRig pos={add([camBase.x, camBase.y, camBase.z], drift(f + 600, 0.9))} look={[sp[0], sp[1] + 0.7, sp[2]]} fov={34} />
    </Stage>
  );
};

// ============ SHOT 5a : memory — friends waving goodbye ============
const wave = (t: number, side: 1 | -1, phase = 0, w = 1): IK => ({
  target: [side * (0.32 + 0.1 * Math.sin(t * 6.5 + phase)), 1.78 + 0.03 * Math.cos(t * 13 + phase), 0.12],
  pole: [side * 0.6, 0.0, -0.6],
  w,
});
export const Shot5a: React.FC = () => {
  const f = useCurrentFrame(); // 0..105
  const t = f / FPS;
  const cam = lerp3([1.0, 1.55, 13.4], [0.8, 1.6, 12.4], ease(f / 105));
  const wv = ease(seg(f, 5, 25));
  return (
    <Stage exposure={1.2}>
      <World warm lightTarget={[0, 1.5, 4]} lightSize={9} />
      <CameraRig pos={add(cam as V3, drift(f + 900, 1))} look={[0, 1.75, 3.4]} fov={34} />
      <Lander variant="b" hatch={1} interior={1} />
      <Astronaut position={[0, 2.885, 2.3]} clips={[{ name: "idle", time: t + 1 }]} ikR={wave(t, -1, 0, wv)} visorGold={0.15} innerLight={0.6} tint="#f6f1e6" />
      <Astronaut position={[-1.5, G(-1.5, 5.2), 5.2]} rotationY={0.3} clips={[{ name: "idle", time: t + 3 }]} ikR={wave(t, -1, 1.3, wv)} visorGold={1} innerLight={0} tint="#f2efe8" />
      <Astronaut position={[1.6, G(1.6, 5.5), 5.5]} rotationY={-0.35} clips={[{ name: "idle", time: t + 5 }]} ikL={wave(t, 1, 2.1, wv)} visorGold={1} innerLight={0} tint="#f4f0e4" />
    </Stage>
  );
};

// ============ SHOT 5b : memory — the ship leaves without him ============
export const Shot5b: React.FC = () => {
  const f = useCurrentFrame(); // 0..135
  const t = f / FPS;
  const t0 = 0.55; // ignition
  const tl = Math.max(0, t - t0);
  const lift = 0.5 * 2.6 * tl * tl;
  const flame = Math.min(1, tl * 6) * (0.85 + 0.15 * Math.sin(f * 2.3));
  const hero: V3 = [2.5, G(2.5, 13.7), 13.7];
  const cam = lerp3([3.5, 1.75, 16.4], [3.7, 1.6, 16.9], ease(f / 135));
  const look: V3 = [0.6, lerp(2.2, 2.4 + Math.min(lift * 0.6, 13), ease(seg(f, 20, 135))), 0];
  const debris = [{ x: 0, y: 2.8, z: 0, t0: t0 + 0.05, n: 140, speed: 3.2 }];
  const ring = [{ x: 0, z: 0, t0: t0 + 0.1, n: 220, speed: 2.4 }];
  return (
    <Stage exposure={1.2}>
      <World warm lightTarget={[1, 2, 6]} lightSize={14} />
      <CameraRig pos={add(cam as V3, drift(f + 1200, 1.2 + flame * 1.5))} look={look} fov={42} />
      <Lander variant="b" hatch={0} interior={0} lift={lift} flame={flame} tilt={Math.min(0.06, tl * 0.02)} />
      <Astronaut position={hero} rotationY={Math.PI + 0.15} clips={[{ name: "idle", time: t * 0.6 + 2 }]} pose={{ Neck: [-14 * ease(seg(f, 20, 120)), 0, 0] }} innerLight={0.3} />
      <Dust events={debris} t={t} color="#e9c37a" size={0.06} />
      <Dust events={ring} t={t} color="#cdbfa8" size={0.09} />
    </Stage>
  );
};

// ============ SHOT 6 : back to the present, he lifts his head ============
export const Shot6: React.FC = () => {
  const f = useCurrentFrame(); // 0..120
  const sp: V3 = [SEAT[0], G(SEAT[0], SEAT[2]), SEAT[2]];
  const helmet = useRef(new THREE.Vector3(sp[0], sp[1] + 1.0, sp[2]));
  const rise = easeIO(seg(f, 8, 100));
  const pose = { ...SIT, Spine: [22 - rise * 16, 0, 0] as V3, Spine1: [12 - rise * 10, 0, 0] as V3 };
  const h = helmet.current;
  const fwd = new THREE.Vector3(Math.sin(SEAT_ROT), 0, Math.cos(SEAT_ROT));
  const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const cp = () => {
    const c = h.clone().add(fwd.clone().multiplyScalar(0.55)).add(side.clone().multiplyScalar(-0.3));
    c.y = h.y - 0.05 + rise * 0.03;
    return c;
  };
  const handsL: IK = { target: [0.2, 0.62, 0.42], pole: [0.8, 0.3, -0.2], w: 1 };
  const handsR: IK = { target: [-0.2, 0.62, 0.42], pole: [-0.8, 0.3, -0.2], w: 1 };
  return (
    <Stage exposure={1.15}>
      <World lightTarget={[sp[0], 0.8, sp[2]]} lightSize={4} rocksExclude={[[SEAT[0], SEAT[2], 2]]} />
      <Boulder />
      <Astronaut
        position={sp}
        rotationY={SEAT_ROT}
        clips={[{ name: "idle", time: f / FPS * 0.5 + 1 }]}
        pose={pose}
        ikL={handsL}
        ikR={handsR}
        headRot={[0.38 - rise * 0.72, 0.05, 0]}
        tears={[1, 0.95]}
        fog={0.35 + 0.25 * Math.sin(f * 0.18)}
        innerLight={0.55}
        after={(hv) => {
          helmet.current.copy(hv);
          return <CameraRig pos={() => { const c = cp(); return add([c.x, c.y, c.z], drift(f + 1500, 0.3)); }} look={() => [h.x, h.y - 0.01, h.z]} fov={30} />;
        }}
      />
    </Stage>
  );
};

// ============ SHOT 7 : farewell — extreme wide, crane up ============
const E7 = new THREE.Vector3(-0.75, 0.115, -1).normalize();
export const Shot7: React.FC = () => {
  const f = useCurrentFrame(); // 0..180
  const t = f / FPS;
  const sp: V3 = [SEAT[0], G(SEAT[0], SEAT[2]), SEAT[2]];
  const p = easeIO(f / 180);
  const raise = easeIO(seg(f, 25, 70));
  const sway = Math.sin(t * 1.4) * 0.04 * raise;
  const ikR: IK = { target: [-0.3 + sway, 1.85 + 0.06 * raise, 0.25], pole: [-0.8, 0, -0.4], w: raise };
  const pose = { ...SIT, Spine: [4, 0, 0] as V3, Neck: [-18 * raise, 0, 0] as V3 };
  const ED = E7;
  const hz = new THREE.Vector3(ED.x, 0, ED.z).normalize();
  const sideV = new THREE.Vector3(hz.z, 0, -hz.x);
  const cpos = new THREE.Vector3(...sp).add(hz.clone().multiplyScalar(-lerp(3.4, 12, p))).add(sideV.multiplyScalar(lerp(0.35, 0.8, p)));
  cpos.y = sp[1] + lerp(1.1, 3.7, p);
  const camPos: V3 = [cpos.x, cpos.y, cpos.z];
  const pitch = lerp(0.035, -0.06, p);
  const lookAt = (_hv: THREE.Vector3): V3 => {
    const l = cpos.clone().add(hz.clone().multiplyScalar(Math.cos(pitch) * 10)).add(new THREE.Vector3(0, Math.sin(pitch) * 10, 0));
    return [l.x, l.y, l.z];
  };
  // the departing ship: a tiny light drifting across the stars
  const shipDir = new THREE.Vector3(-0.68 + t * 0.012, 0.2 + t * 0.006, -1).normalize();
  const ship = new THREE.Vector3(...sp).add(shipDir.multiplyScalar(900));
  return (
    <Stage exposure={1.1}>
      <World earthDir={E7} earthScale={1.2} lightTarget={[sp[0], 1, sp[2]]} lightSize={10} rocksExclude={[[SEAT[0], SEAT[2], 2]]} />
      <Boulder />
      <group position={[7.5, G(7.5, 1), 1]} rotation={[0, -0.6, 0]}>
        <Lander hatch={1} interior={0.7} lights={1} />
      </group>
      <Astronaut position={sp} rotationY={Math.atan2(E7.x, E7.z)} clips={[{ name: "idle", time: t * 0.5 }]} pose={pose} ikR={ikR} ikL={{ target: [0.22, 0.62, 0.4], pole: [0.8, 0.3, -0.2], w: 1 }} headRot={[-0.4 * raise, 0, 0]} innerLight={0.6} />
      <CameraRig pos={add(camPos, drift(f + 1800, 0.5))} look={lookAt(new THREE.Vector3(sp[0], sp[1] + 0.95, sp[2]))} fov={40} />
      <sprite position={ship} scale={[7, 7, 1]}>
        <spriteMaterial map={glowTex()} color="#fff1d6" transparent opacity={0.9 * (0.75 + 0.25 * Math.sin(f * 0.9))} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </Stage>
  );
};
