import React, { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

// Image-based lighting from an equirectangular .hdr in public/ (e.g. venice_sunset_1k.hdr)
export const HDREnv: React.FC<{ file: string; intensity?: number; background?: boolean; blur?: number }> = ({ file, intensity = 1, background = false, blur = 0.3 }) => {
  const { scene, gl } = useThree();
  useEffect(() => {
    const h = delayRender("hdr " + file);
    let tex: THREE.Texture | null = null;
    new RGBELoader().load(staticFile(file), (t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(gl);
      tex = pm.fromEquirectangular(t).texture;
      scene.environment = tex;
      scene.environmentIntensity = intensity;
      if (background) {
        scene.background = t;
        scene.backgroundBlurriness = blur;
      }
      pm.dispose();
      continueRender(h);
    });
    return () => tex?.dispose();
  }, [file, intensity, background, blur, scene, gl]);
  return null;
};
