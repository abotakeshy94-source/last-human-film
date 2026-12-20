import React, { useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "../assets";

// ARKit-style 52-blendshape head (three.js "facecap"), converted to plain glTF: public/facecap_plain.glb
export type Expr = Partial<Record<string, number>>;

export const EXPR: Record<string, Expr> = {
  neutral: {},
  sad: { browInnerUp: 0.75, browDown_L: 0.15, browDown_R: 0.15, mouthFrown_L: 0.6, mouthFrown_R: 0.6, mouthShrugLower: 0.35, eyeSquint_L: 0.2, eyeSquint_R: 0.2, eyeLookDown_L: 0.25, eyeLookDown_R: 0.25 },
  crying: { browInnerUp: 1, mouthFrown_L: 0.85, mouthFrown_R: 0.85, mouthStretch_L: 0.35, mouthStretch_R: 0.35, mouthShrugLower: 0.5, eyeSquint_L: 0.55, eyeSquint_R: 0.55, cheekSquint_L: 0.4, cheekSquint_R: 0.4, jawOpen: 0.12, noseSneer_L: 0.25, noseSneer_R: 0.25 },
  awe: { browInnerUp: 0.55, browOuterUp_L: 0.5, browOuterUp_R: 0.5, eyeWide_L: 0.45, eyeWide_R: 0.45, jawOpen: 0.12, eyeLookUp_L: 0.35, eyeLookUp_R: 0.35 },
  fear: { browInnerUp: 0.9, browOuterUp_L: 0.6, browOuterUp_R: 0.6, eyeWide_L: 0.8, eyeWide_R: 0.8, mouthStretch_L: 0.5, mouthStretch_R: 0.5, jawOpen: 0.25 },
  determined: { browDown_L: 0.6, browDown_R: 0.6, eyeSquint_L: 0.35, eyeSquint_R: 0.35, mouthPress_L: 0.5, mouthPress_R: 0.5, jawForward: 0.15, noseSneer_L: 0.15, noseSneer_R: 0.15 },
  softSmile: { mouthSmile_L: 0.45, mouthSmile_R: 0.45, cheekSquint_L: 0.25, cheekSquint_R: 0.25, browInnerUp: 0.25, eyeSquint_L: 0.2, eyeSquint_R: 0.2 },
  surprise: { browInnerUp: 0.8, browOuterUp_L: 0.9, browOuterUp_R: 0.9, eyeWide_L: 1, eyeWide_R: 1, jawOpen: 0.45, mouthFunnel: 0.2 },
};

export const mixExpr = (a: Expr, b: Expr, t: number): Expr => {
  const out: Expr = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = (a[k] ?? 0) * (1 - t) + (b[k] ?? 0) * t;
  return out;
};

// natural blinks at deterministic times (seconds); returns 0..1 eyelid closure
export const blinkAt = (t: number, seed = 1) => {
  let s = seed * 9.13, time = 0.6;
  while (time < t + 1) {
    const d = t - time;
    if (d >= 0 && d < 0.16) return Math.sin((d / 0.16) * Math.PI);
    s = (s * 16807) % 2147483647 || 7;
    time += 2.2 + ((s % 1000) / 1000) * 3.2;
  }
  return 0;
};

// mouth shapes from a per-frame loudness envelope (see toolkit/lipsync.py)
export const visemes = (env: number[], frame: number): Expr => {
  const a = env[Math.max(0, Math.min(env.length - 1, frame))] ?? 0;
  const b = env[Math.max(0, Math.min(env.length - 1, frame - 2))] ?? 0;
  const open = Math.min(1, a * 1.1);
  return { jawOpen: open * 0.32, mouthLowerDown_L: open * 0.25, mouthLowerDown_R: open * 0.25, mouthFunnel: Math.max(0, b - a) * 0.8, mouthClose: (1 - open) * 0.1 };
};

const skin = () =>
  new THREE.MeshPhysicalMaterial({ color: "#c79a83", roughness: 0.48, sheen: 0.6, sheenColor: new THREE.Color("#ffb59a"), sheenRoughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.6 });
const eyeMat = (iris = "#4a2e1a") => {
  // iris/pupil drawn from the eyeball's own forward axis (object-space normal), so no UVs are needed
  const m = new THREE.MeshPhysicalMaterial({ color: "#f1ede6", roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.irisCol = { value: new THREE.Color(iris) };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObjN;").replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvObjN = normalize(normal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObjN; uniform vec3 irisCol;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float z = vObjN.y; // eye forward is +Y inside the rotated grp_scale
        float iris = smoothstep(0.87, 0.89, z);
        float pupil = smoothstep(0.962, 0.97, z);
        float fib = 0.75 + 0.25 * sin(atan(vObjN.z, vObjN.x) * 40.0);
        vec3 ic = mix(irisCol * 0.55, irisCol * 1.4, smoothstep(0.89, 0.96, z)) * fib;
        diffuseColor.rgb = mix(diffuseColor.rgb, ic, iris);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01), pupil);
        diffuseColor.rgb *= mix(0.82, 1.0, smoothstep(0.0, 0.5, z));`);
  };
  return m;
};

export const Face: React.FC<{
  expr?: Expr;
  blink?: number;
  look?: [number, number]; // x (-1 left .. 1 right), y (-1 down .. 1 up)
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  skinColor?: string;
}> = ({ expr = {}, blink = 0, look = [0, 0], position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, skinColor }) => {
  const gltf = useGLTF("facecap_plain.glb");
  const rig = useMemo(() => {
    if (!gltf) return null;
    const root = gltf.scene.clone(true);
    const morphs: THREE.Mesh[] = [];
    const eyes: THREE.Object3D[] = [];
    const sk = skin();
    if (skinColor) sk.color = new THREE.Color(skinColor);
    const em = eyeMat();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (o.name.startsWith("grp_eye")) eyes.push(o);
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      const isEye = m.parent?.name.startsWith("eye") || m.name.startsWith("eye");
      m.material = isEye ? em : m.parent?.name === "teeth" ? new THREE.MeshStandardMaterial({ color: "#e8e2d6", roughness: 0.4 }) : sk;
      if (m.morphTargetDictionary) morphs.push(m);
    });
    return { root, morphs, eyes };
  }, [gltf, skinColor]);
  if (!rig) return null;
  const e: Expr = { ...expr };
  e.eyeBlink_L = Math.min(1, (e.eyeBlink_L ?? 0) + blink);
  e.eyeBlink_R = Math.min(1, (e.eyeBlink_R ?? 0) + blink);
  for (const m of rig.morphs) {
    const d = m.morphTargetDictionary!;
    m.morphTargetInfluences!.fill(0);
    for (const [k, v] of Object.entries(e)) if (d[k] !== undefined) m.morphTargetInfluences![d[k]] = v ?? 0;
  }
  for (const g of rig.eyes) {
    if (!g.userData.q0) g.userData.q0 = g.quaternion.clone();
    // forward is +Y here: yaw about local Z, pitch about local X
    g.quaternion.copy(g.userData.q0).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(look[1] * 0.35, 0, look[0] * 0.45)));
  }
  return <primitive object={rig.root} position={position} rotation={rotation} scale={scale} />;
};
