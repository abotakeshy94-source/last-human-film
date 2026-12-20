import React from "react";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";

// Cinematic post stack. Put it as the LAST child inside <Stage>.
export const CinePost: React.FC<{
  bloom?: number; // intensity, 0 = off
  bloomThreshold?: number;
  focus?: number; // focus distance in metres, 0 = no depth of field
  focalLength?: number;
  bokeh?: number;
  vignette?: number;
  grain?: number;
  aberration?: number;
}> = ({ bloom = 0.8, bloomThreshold = 0.75, focus = 0, focalLength = 0.04, bokeh = 3, vignette = 0.45, grain = 0.06, aberration = 0.0006 }) => (
  <EffectComposer multisampling={4} enableNormalPass={false}>
    <>{bloom > 0 && <Bloom intensity={bloom} luminanceThreshold={bloomThreshold} luminanceSmoothing={0.2} mipmapBlur />}</>
    <>{focus > 0 && <DepthOfField target={undefined} focusDistance={0} worldFocusDistance={focus} worldFocusRange={focalLength * 20} bokehScale={bokeh} />}</>
    <ChromaticAberration offset={new THREE.Vector2(aberration, aberration)} radialModulation={false} modulationOffset={0} />
    <Noise opacity={grain} blendFunction={BlendFunction.OVERLAY} />
    <Vignette eskil={false} offset={0.25} darkness={vignette} />
  </EffectComposer>
);
