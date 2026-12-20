import React, { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useVideoConfig } from "remotion";
import * as THREE from "three";
import { EARTH_DIR } from "./world";
import { CinePost, CinePostProps } from "./toolkit/Cine";

type V3f = [number, number, number] | (() => [number, number, number]);
export const CameraRig: React.FC<{
  pos: V3f;
  look: V3f;
  fov?: number;
  roll?: number;
}> = ({ pos: pos0, look: look0, fov = 35, roll = 0 }) => {
  const { camera } = useThree();
  const pos = typeof pos0 === "function" ? pos0() : pos0;
  const look = typeof look0 === "function" ? look0() : look0;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...pos);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(...look);
  if (cam.fov !== fov) {
    cam.fov = fov;
  }
  cam.near = 0.02;
  cam.far = 6000;
  cam.updateProjectionMatrix();
  return null;
};

export const EarthLight: React.FC<{
  intensity?: number;
  target?: [number, number, number];
  size?: number;
  color?: string;
  dir?: THREE.Vector3;
}> = ({ intensity = 2.6, target = [0, 0, 0], size = 8, color = "#b8ccff", dir }) => {
  const light = useMemo(() => new THREE.DirectionalLight(color, intensity), [color, intensity]);
  const d = (dir ?? new THREE.Vector3(EARTH_DIR.x, EARTH_DIR.y * 0.55, EARTH_DIR.z).normalize()).clone();
  light.position.set(target[0] + d.x * 60, target[1] + d.y * 60, target[2] + d.z * 60);
  light.target.position.set(...target);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.02;
  const c = light.shadow.camera;
  c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = 140;
  c.updateProjectionMatrix();
  return (
    <>
      <primitive object={light} />
      <primitive object={light.target} />
    </>
  );
};

const GLSetup: React.FC<{ exposure: number }> = ({ exposure }) => {
  const { gl } = useThree();
  useLayoutEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.outputColorSpace = THREE.SRGBColorSpace;
  }, [gl, exposure]);
  gl.toneMappingExposure = exposure;
  return null;
};

export const Stage: React.FC<{ children: React.ReactNode; exposure?: number; post?: CinePostProps | false }> = ({ children, exposure = 1, post = false }) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      camera={{ fov: 35, near: 0.02, far: 6000, position: [0, 2, 8] }}
      style={{ background: "#000" }}
    >
      <GLSetup exposure={exposure} />
      {children}
      {post && <CinePost {...post} />}
    </ThreeCanvas>
  );
};

// easing helpers
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const easeIO = (t: number) => {
  t = Math.min(1, Math.max(0, t));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: number[], b: number[], t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
export const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// mix two poses
export const mixPose = (
  a: Record<string, [number, number, number]>,
  b: Record<string, [number, number, number]>,
  t: number,
) => {
  const out: Record<string, [number, number, number]> = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) out[k] = lerp3(a[k] ?? [0, 0, 0], b[k] ?? [0, 0, 0], t);
  return out;
};
