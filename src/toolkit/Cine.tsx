import React from "react";
import { useFrame } from "@react-three/fiber";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, KernelSize, ToneMappingMode } from "postprocessing";
import * as THREE from "three";

// Cinematic post stack. Put it as the LAST child inside <Stage>.
export type CinePostProps = {
  bloom?: number; // intensity, 0 = off
  bloomThreshold?: number;
  focus?: number; // focus distance in metres, 0 = no depth of field
  focalLength?: number;
  bokeh?: number;
  vignette?: number;
  grain?: number;
  aberration?: number;
  tone?: boolean; // apply ACES inside the composer
};
// Custom ShaderMaterials write display-ready colour (no colorspace_fragment). The composer's final pass
// converts linear -> sRGB, which would wash them out, so pre-linearise their output once.
const LinearizeShaders: React.FC = () => {
  // runs right before the composer renders each frame (scene is fully mounted by then)
  useFrame(({ scene }) => scene.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    for (const m of (Array.isArray(mats) ? mats : mats ? [mats] : []) as THREE.Material[]) {
      const sm = m as THREE.ShaderMaterial;
      if (!sm.isShaderMaterial || (sm as THREE.RawShaderMaterial).isRawShaderMaterial || sm.userData.lin) continue;
      const fs = sm.fragmentShader;
      const k = fs.lastIndexOf("}");
      sm.fragmentShader = fs.slice(0, k) + "\n  gl_FragColor.rgb = pow(max(gl_FragColor.rgb, vec3(0.0)), vec3(2.2));\n" + fs.slice(k);
      sm.userData.lin = true;
      sm.needsUpdate = true;
    }
  }), 0);
  return null;
};

export const CinePost: React.FC<CinePostProps> = ({ bloom = 0.8, bloomThreshold = 0.75, focus = 0, focalLength = 0.04, bokeh = 3, vignette = 0.45, grain = 0, aberration = 0.0006, tone = true }) => (
  <>
  <LinearizeShaders />
  <EffectComposer multisampling={4} enableNormalPass={false}>
    <>{bloom > 0 && <Bloom intensity={bloom} luminanceThreshold={bloomThreshold} luminanceSmoothing={0.05} kernelSize={KernelSize.MEDIUM} />}</>
    <>{focus > 0 && <DepthOfField worldFocusDistance={focus} worldFocusRange={focalLength * 20} bokehScale={bokeh} />}</>
    <>{tone && <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />}</>
    <>{aberration > 0 && <ChromaticAberration offset={new THREE.Vector2(aberration, aberration)} radialModulation={false} modulationOffset={0} />}</>
    <>{grain > 0 && <Noise opacity={grain} blendFunction={BlendFunction.OVERLAY} />}</>
    <>{vignette > 0 && <Vignette eskil={false} offset={0.25} darkness={vignette} />}</>
  </EffectComposer>
  </>
);
