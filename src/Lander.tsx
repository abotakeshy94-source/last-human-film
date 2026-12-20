import React, { useMemo } from "react";
import * as THREE from "three";
import { foilNormal, glowTex } from "./world";

const useMats = () =>
  useMemo(() => {
    const fn = foilNormal().clone();
    fn.repeat.set(1, 1);
    fn.needsUpdate = true;
    return {
      gold: new THREE.MeshStandardMaterial({ color: "#d9a640", metalness: 1, roughness: 0.4, normalMap: fn, normalScale: new THREE.Vector2(0.45, 0.45), envMapIntensity: 1.6 }),
      silver: new THREE.MeshStandardMaterial({ color: "#c7c9cc", metalness: 0.85, roughness: 0.35, normalMap: fn, normalScale: new THREE.Vector2(0.08, 0.08), envMapIntensity: 1.4 }),
      grey: new THREE.MeshStandardMaterial({ color: "#8d9096", metalness: 0.4, roughness: 0.55 }),
      black: new THREE.MeshStandardMaterial({ color: "#1b1c1f", metalness: 0.3, roughness: 0.5 }),
      dark: new THREE.MeshStandardMaterial({ color: "#2c2d31", metalness: 0.5, roughness: 0.45 }),
      strut: new THREE.MeshStandardMaterial({ color: "#b9b4a6", metalness: 0.8, roughness: 0.35 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#0b0f18", metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.5 }),
      white: new THREE.MeshStandardMaterial({ color: "#e8e6df", roughness: 0.6 }),
    };
  }, []);

const Strut: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; mat: THREE.Material }> = ({ a, b, r, mat }) => {
  const len = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return (
    <mesh position={mid} quaternion={q} material={mat} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, len, 12]} />
    </mesh>
  );
};

export const Lander: React.FC<{
  hatch?: number; // 0 closed .. 1 open
  lift?: number; // metres the ascent stage has risen
  flame?: number; // 0..1 engine glow
  interior?: number; // cabin light
  lights?: number; // flood lights
  tilt?: number;
  variant?: "a" | "b";
  showAscent?: boolean;
}> = ({ hatch = 0, lift = 0, flame = 0, interior = 0.8, lights = 1, tilt = 0, variant = "a", showAscent = true }) => {
  const m0 = useMats();
  const m = useMemo(() => {
    if (variant === "a") return m0;
    const gold = m0.gold.clone();
    gold.color = new THREE.Color("#d8d4cb");
    gold.roughness = 0.3;
    return { ...m0, gold };
  }, [m0, variant]);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const legs = [0, 1, 2, 3].map((i) => {
    const a = (i * Math.PI) / 2;
    const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
    return { a, d, side };
  });
  return (
    <group>
      {/* ---------- descent stage ---------- */}
      <group>
        <mesh position={[0, 2.0, 0]} rotation={[0, Math.PI / 8, 0]} material={m.gold} castShadow receiveShadow>
          <cylinderGeometry args={[2.05, 2.05, 1.6, 8]} />
        </mesh>
        {/* black panels */}
        {legs.map(({ a }, i) => (
          <mesh key={i} position={[Math.sin(a + Math.PI / 4) * 1.9, 2.0, Math.cos(a + Math.PI / 4) * 1.9]} rotation={[0, a + Math.PI / 4, 0]} material={m.black} castShadow>
            <boxGeometry args={[1.45, 1.5, 0.05]} />
          </mesh>
        ))}
        {/* engine bell */}
        <mesh position={[0, 0.95, 0]} material={m.dark}>
          <cylinderGeometry args={[0.35, 0.75, 0.6, 24, 1, true]} />
        </mesh>
        {/* legs */}
        {legs.map(({ d, side }, i) => {
          const top = d.clone().multiplyScalar(2.0).add(V(0, 2.5, 0));
          const foot = d.clone().multiplyScalar(4.3).add(V(0, 0.3, 0));
          const knee = d.clone().multiplyScalar(3.2).add(V(0, 1.4, 0));
          const low1 = d.clone().multiplyScalar(1.85).add(side.clone().multiplyScalar(0.8)).add(V(0, 1.3, 0));
          const low2 = d.clone().multiplyScalar(1.85).add(side.clone().multiplyScalar(-0.8)).add(V(0, 1.3, 0));
          return (
            <group key={i}>
              <Strut a={top} b={foot} r={0.09} mat={m.gold} />
              <Strut a={foot.clone().add(V(0, 0.1, 0))} b={knee} r={0.12} mat={m.gold} />
              <Strut a={low1} b={knee} r={0.04} mat={m.strut} />
              <Strut a={low2} b={knee} r={0.04} mat={m.strut} />
              <mesh position={[foot.x, 0.12, foot.z]} material={m.gold} castShadow receiveShadow>
                <cylinderGeometry args={[0.48, 0.42, 0.14, 24]} />
              </mesh>
              {/* contact probe */}
              {i !== 0 && <Strut a={V(foot.x, 0.1, foot.z)} b={V(foot.x * 1.02, -0.6, foot.z * 1.02)} r={0.012} mat={m.strut} />}
            </group>
          );
        })}
        {/* ladder on the front (+z) leg */}
        {(() => {
          const top = V(0, 2.75, 2.25);
          const foot = V(0, 0.55, 3.95);
          const rails = [-0.28, 0.28].map((x) => (
            <Strut key={x} a={top.clone().add(V(x, 0, 0))} b={foot.clone().add(V(x, 0, 0))} r={0.025} mat={m.strut} />
          ));
          const rungs = [];
          for (let k = 1; k < 9; k++) {
            const p = top.clone().lerp(foot, k / 9);
            rungs.push(
              <mesh key={k} position={p} rotation={[0, 0, Math.PI / 2]} material={m.strut} castShadow>
                <cylinderGeometry args={[0.018, 0.018, 0.56, 8]} />
              </mesh>,
            );
          }
          return (
            <group>
              {rails}
              {rungs}
            </group>
          );
        })()}
        {/* porch */}
        <mesh position={[0, 2.86, 2.2]} material={m.strut} castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.05, 0.75]} />
        </mesh>
        {[-0.45, 0.45].map((x) => (
          <Strut key={x} a={V(x, 2.86, 2.55)} b={V(x * 1.05, 3.6, 2.5)} r={0.015} mat={m.strut} />
        ))}
      </group>

      {/* ---------- ascent stage ---------- */}
      <group position={[0, lift, 0]} rotation={[tilt, 0, tilt * 0.4]} visible={showAscent}>
        {/* cabin */}
        <mesh position={[0, 3.95, 0.2]} rotation={[0, 0, Math.PI / 2]} material={m.silver} castShadow receiveShadow>
          <cylinderGeometry args={[1.15, 1.15, 2.5, 10]} />
        </mesh>
        {/* front face, slanted */}
        <mesh position={[0, 3.75, 1.3]} rotation={[-0.12, 0, 0]} material={m.silver} castShadow receiveShadow>
          <boxGeometry args={[2.3, 1.9, 0.5]} />
        </mesh>
        {/* windows */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.72 * s, 4.5, 1.5]} rotation={[-0.4, 0.35 * s, 0]} material={m.glass}>
            <circleGeometry args={[0.22, 3, s > 0 ? Math.PI : 0]} />
          </mesh>
        ))}
        {/* hatch frame + door */}
        <mesh position={[0, 3.62, 1.58]} rotation={[-0.08, 0, 0]} material={m.black}>
          <boxGeometry args={[1.08, 1.58, 0.05]} />
        </mesh>
        <group position={[-0.46, 3.62, 1.63]} rotation={[-0.08, 0, 0]}>
          <group rotation={[0, -hatch * 1.85, 0]}>
            <mesh position={[0.46, 0, 0.02]} material={m.silver} castShadow>
              <boxGeometry args={[0.92, 1.5, 0.06]} />
            </mesh>
            <mesh position={[0.75, 0, 0.06]} material={m.dark}>
              <boxGeometry args={[0.06, 0.18, 0.04]} />
            </mesh>
          </group>
        </group>
        {/* interior glow behind the hatch */}
        <mesh position={[0, 3.62, 1.545]} rotation={[-0.08, 0, 0]}>
          <planeGeometry args={[0.96, 1.48]} />
          <meshBasicMaterial color={new THREE.Color("#ffcf96").multiplyScalar(0.08 + interior * 0.45 * hatch)} />
        </mesh>
        {interior * hatch > 0.01 && (
          <pointLight position={[0, 3.7, 2.1]} intensity={interior * hatch * 8} distance={7} decay={2} color="#ffd6a8" />
        )}
        {/* rear equipment bay */}
        <mesh position={[0, 4.0, -1.35]} material={m.black} castShadow>
          <boxGeometry args={[2.2, 1.5, 1.0]} />
        </mesh>
        <mesh position={[0, 3.0, 0]} rotation={[0, Math.PI / 8, 0]} material={m.dark} castShadow>
          <cylinderGeometry args={[1.5, 1.6, 0.4, 8]} />
        </mesh>
        {/* gold side tanks */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[1.55 * s, 3.55, -0.3]} material={m.gold} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 1.2, 16]} />
          </mesh>
        ))}
        {/* RCS quads */}
        {[
          [1.45, 4.5, 1.15],
          [-1.45, 4.5, 1.15],
          [1.45, 4.5, -1.1],
          [-1.45, 4.5, -1.1],
        ].map((p, i) => (
          <group key={i} position={p as [number, number, number]}>
            <mesh material={m.grey} castShadow>
              <boxGeometry args={[0.3, 0.3, 0.3]} />
            </mesh>
            {[
              [0, 0.25, 0, 0],
              [0, -0.25, 0, Math.PI],
              [Math.sign(p[0]) * 0.25, 0, 0, -Math.sign(p[0]) * Math.PI / 2],
            ].map(([x, y, z, r], k) => (
              <mesh key={k} position={[x, y, z]} rotation={[0, 0, r]} material={m.dark}>
                <cylinderGeometry args={[0.04, 0.08, 0.2, 12, 1, true]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* antennas */}
        <Strut a={V(0.6, 5.0, -0.4)} b={V(1.0, 5.9, -0.8)} r={0.03} mat={m.strut} />
        <mesh position={[1.05, 5.95, -0.85]} rotation={[0.7, 0, -0.5]} material={m.white} castShadow>
          <sphereGeometry args={[0.45, 24, 12, 0, Math.PI * 2, 0, 0.6]} />
        </mesh>
        <Strut a={V(-0.6, 5.0, 0.2)} b={V(-0.75, 5.8, 0.25)} r={0.012} mat={m.strut} />
        <mesh position={[0, 5.12, 0.25]} material={m.silver} castShadow>
          <cylinderGeometry args={[0.35, 0.4, 0.2, 16]} />
        </mesh>
        {/* flood light */}
        {lights > 0 && (
          <>
            <mesh position={[1.0, 4.85, 1.35]}>
              <sphereGeometry args={[0.06, 12, 8]} />
              <meshBasicMaterial color="#fff6e8" />
            </mesh>
            <sprite position={[1.0, 4.85, 1.42]} scale={[0.9 * lights, 0.9 * lights, 1]}>
              <spriteMaterial map={glowTex()} color="#ffe9c8" transparent opacity={0.6 * lights} depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          </>
        )}
        {/* ascent engine flame */}
        {flame > 0 && (
          <group position={[0, 2.6, 0]}>
            <mesh position={[0, -1.2 * flame, 0]}>
              <coneGeometry args={[0.55 * flame, 2.6 * flame, 24, 1, true]} />
              <meshBasicMaterial color="#ffd7a0" transparent opacity={0.35 * flame} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
            <sprite position={[0, -0.4, 0]} scale={[6 * flame, 6 * flame, 1]}>
              <spriteMaterial map={glowTex()} color="#ffb870" transparent opacity={0.85 * flame} depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
            <pointLight intensity={flame * 140} distance={60} decay={1.6} color="#ffc48a" position={[0, -0.6, 0]} />
          </group>
        )}
      </group>
    </group>
  );
};
