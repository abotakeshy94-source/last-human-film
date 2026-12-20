import React from "react";
import { useCurrentFrame } from "remotion";
import { Astronaut } from "./Astronaut";
import { CameraRig, EarthLight, Stage } from "./common";
import { Lander } from "./Lander";
import { Earth, MoonEnv, Rocks, Stars, Terrain, groundHeight } from "./world";

export const Test: React.FC<{ cam: number; clip: string; pose?: any; ikL?: any; ikR?: any }> = ({ cam, clip, pose, ikL, ikR }) => {
  const f = useCurrentFrame();
  const cams: [number[], number[], number][] = [
    [[2.2, 1.4, 4.2], [0, 1.0, 0], 32],
    [[0.15, 1.62, 0.75], [0, 1.58, 0], 30],
    [[0.8, 1.5, -3.2], [0, 1.0, 0], 32], [[0.1, 1.36, -0.6], [0, 1.33, 0], 30], [[7, 2.2, 6], [0, 2.8, -6], 38], [[3.2, 1.0, 0.01], [0, 0.8, 0], 35], [[0.3, 1.0, -3.2], [0, 0.8, 0], 35],
  ];
  const [p, l, fov] = cams[cam];
  return (
    <Stage exposure={1.1}>
      <MoonEnv />
      <CameraRig pos={p as any} look={l as any} fov={fov} />
      <ambientLight intensity={0.03} />
      <EarthLight target={[0, 0, 0]} />
      <Stars />
      <Earth />
      <Terrain />
      <Rocks exclude={[[0, 0, 2], [0, -8, 6]]} />
      <group position={[0, groundHeight(0, -8), -8]}><Lander hatch={0.7} /></group>
      <Astronaut position={[0, groundHeight(0, 0), 0]} clips={[{ name: clip, time: f / 30 }]} pose={pose} ikL={ikL} ikR={ikR} rotationY={Math.PI} />
    </Stage>
  );
};
