import React, { useMemo } from "react";
import * as THREE from "three";
import { glowTex, groundHeight, rng } from "./world";

// Ballistic lunar dust: no air, so every grain flies on a clean parabola and drops.
export type DustEvent = { x: number; y?: number; z: number; t0: number; n?: number; speed?: number; dir?: [number, number] };

export const Dust: React.FC<{ events: DustEvent[]; t: number; color?: string; size?: number }> = ({
  events,
  t,
  color = "#b8b4ad",
  size = 0.05,
}) => {
  const seeds = useMemo(
    () =>
      events.map((e, i) => {
        const r = rng(100 + i * 7);
        const n = e.n ?? 60;
        return Array.from({ length: n }, () => {
          const a = r() * Math.PI * 2;
          const sp = (0.2 + r() * 0.9) * (e.speed ?? 1);
          let vx = Math.cos(a) * sp, vz = Math.sin(a) * sp;
          if (e.dir) {
            vx = vx * 0.5 + e.dir[0] * sp;
            vz = vz * 0.5 + e.dir[1] * sp;
          }
          return { vx, vz, vy: (0.3 + r() * 0.9) * (e.speed ?? 1), s: 0.4 + r() * 1.2 };
        });
      }),
    [events],
  );
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const pts: number[] = [];
  const alpha: number[] = [];
  const sz: number[] = [];
  events.forEach((e, i) => {
    const dt = t - e.t0;
    if (dt < 0 || dt > 4) return;
    const y0 = e.y ?? groundHeight(e.x, e.z);
    for (const p of seeds[i]) {
      const x = e.x + p.vx * dt;
      const z = e.z + p.vz * dt;
      let y = y0 + 0.02 + p.vy * dt - 0.5 * 1.62 * dt * dt;
      const g = (e.y ?? groundHeight(x, z)) + 0.01;
      const landed = y < g;
      if (landed) y = g;
      pts.push(x, y, z);
      alpha.push(landed ? 0 : Math.min(1, dt * 8) * 0.8);
      sz.push(p.s);
    }
  });
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute("alpha", new THREE.Float32BufferAttribute(alpha, 1));
  geo.setAttribute("sz", new THREE.Float32BufferAttribute(sz, 1));
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: glowTex() }, col: { value: new THREE.Color(color) }, size: { value: size } },
        vertexShader: `attribute float alpha; attribute float sz; varying float vA; uniform float size;
          void main(){ vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;
          gl_PointSize = size*sz*900.0/(-mv.z); }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 col; varying float vA;
          void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(col, a*vA); }`,
      }),
    [color, size],
  );
  if (pts.length === 0) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} />;
};
