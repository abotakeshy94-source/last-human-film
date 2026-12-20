import React from "react";
import { useCurrentFrame } from "remotion";
import { CameraRig, Stage } from "../common";
import { Glow } from "../last/kit";
import { CinePost } from "./Cine";
import { EXPR, Face, blinkAt } from "./Face";
import { HDREnv } from "./HDR";

export const FaceTest: React.FC<{ expr: string; post?: boolean }> = ({ expr, post = false }) => {
  const f = useCurrentFrame();
  return (
    <Stage exposure={1.1}>
      <HDREnv file="venice_sunset_1k.hdr" intensity={0.6} background={post} blur={0.5} />
      <directionalLight position={[2, 3, 4]} intensity={1.6} color="#fff1e0" castShadow />
      <Face expr={EXPR[expr]} blink={blinkAt(f / 24)} look={[Math.sin(f / 10) * 0.5, 0.1]} scale={0.1} position={[0, -0.02, 0]} />
      <Face expr={EXPR.softSmile} scale={0.1} position={[0.25, -0.02, -0.6]} rotation={[0, -0.4, 0]} />
      <Glow position={[-0.12, 0.1, -0.2]} size={0.12} color="#ffd08a" />
      <CameraRig pos={[0.08, 0.02, 0.75]} look={[0, 0.0, 0]} fov={22} />
      {post && <CinePost bloom={1.2} focus={0.75} />}
    </Stage>
  );
};
