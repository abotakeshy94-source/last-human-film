import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader, GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

const gltfCache = new Map<string, Promise<GLTF>>();
const texCache = new Map<string, Promise<THREE.Texture>>();

const loadGLTF = (name: string) => {
  if (!gltfCache.has(name)) {
    gltfCache.set(
      name,
      new Promise((res, rej) =>
        new GLTFLoader().load(staticFile(name), res, undefined, rej),
      ),
    );
  }
  return gltfCache.get(name)!;
};

const loadTex = (name: string, srgb: boolean) => {
  const key = name + srgb;
  if (!texCache.has(key)) {
    texCache.set(
      key,
      new Promise((res, rej) =>
        new THREE.TextureLoader().load(
          staticFile(name),
          (t) => {
            if (srgb) t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = 8;
            res(t);
          },
          undefined,
          rej,
        ),
      ),
    );
  }
  return texCache.get(key)!;
};

function useAsync<T>(fn: () => Promise<T>, label: string): T | null {
  const [v, setV] = useState<T | null>(null);
  const [handle] = useState(() => delayRender(label));
  useEffect(() => {
    fn()
      .then((r) => {
        setV(r);
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
        throw e;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
}

export const useGLTF = (name: string) => useAsync(() => loadGLTF(name), name);
export const useTex = (name: string, srgb = true) =>
  useAsync(() => loadTex(name, srgb), name);
