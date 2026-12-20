import React, { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useTex } from "./assets";

// ---------- deterministic noise ----------
export const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const hash2 = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
const vnoise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm = (x: number, y: number, oct = 5) => {
  let f = 0, amp = 0.5, fr = 1;
  for (let i = 0; i < oct; i++) {
    f += amp * vnoise(x * fr, y * fr);
    fr *= 2.03;
    amp *= 0.5;
  }
  return f;
};

// ---------- craters ----------
type Crater = { x: number; z: number; r: number; d: number };
const craters: Crater[] = (() => {
  const r = rng(7);
  const list: Crater[] = [];
  for (let i = 0; i < 140; i++) {
    const rad = 0.6 + Math.pow(r(), 3) * 16;
    list.push({ x: (r() - 0.5) * 220, z: (r() - 0.5) * 220, r: rad, d: rad * 0.22 });
  }
  // keep the main stage (around origin) flat-ish: remove craters there
  return list.filter((c) => Math.hypot(c.x, c.z) > c.r + 9);
})();

export const groundHeight = (x: number, z: number) => {
  let h = (fbm(x * 0.035, z * 0.035, 5) - 0.5) * 3.2;
  h += (fbm(x * 0.4 + 11, z * 0.4 + 3, 3) - 0.5) * 0.18;
  // flatten stage
  const dst = Math.hypot(x, z);
  const flat = THREE.MathUtils.smoothstep(dst, 6, 22);
  h *= 0.25 + 0.75 * flat;
  for (const c of craters) {
    const dd = Math.hypot(x - c.x, z - c.z) / c.r;
    if (dd < 1.6) {
      if (dd < 1) h -= c.d * (1 - dd * dd) - c.d * 0.25 * dd * dd * dd;
      else h += c.d * 0.35 * Math.exp(-((dd - 1) * (dd - 1)) * 18);
    }
  }
  return h;
};

// ---------- Terrain ----------
export const Terrain: React.FC<{ size?: number; seg?: number; ice?: boolean }> = ({
  size = 170,
  seg = 360,
  ice = false,
}) => {
  const moon = useTex("moon_1024.jpg");
  const moonBump = useTex("moon_1024.jpg", false);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, groundHeight(x, z));
      const t = 0.82 + fbm(x * 0.08 + 40, z * 0.08, 3) * 0.3;
      col[i * 3] = t;
      col[i * 3 + 1] = t * 0.985;
      col[i * 3 + 2] = t * 0.97;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [size, seg]);
  const farGeo = useMemo(() => {
    const g = new THREE.RingGeometry(size * 0.45, 2600, 160, 40);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const d = Math.hypot(x, z);
      // lunar curvature: horizon drops away
      const curve = -(d * d) / (2 * 1737) * 0.6;
      p.setY(i, (fbm(x * 0.006, z * 0.006, 5) - 0.45) * 60 * THREE.MathUtils.smoothstep(d, 90, 400) + curve - 1.2);
    }
    g.computeVertexNormals();
    return g;
  }, [size]);
  const mat = useMemo(() => {
    if (!moon || !moonBump) return null;
    const m = moon.clone();
    m.wrapS = m.wrapT = THREE.RepeatWrapping;
    m.repeat.set(7, 7);
    m.needsUpdate = true;
    const b = moonBump.clone();
    b.wrapS = b.wrapT = THREE.RepeatWrapping;
    b.repeat.set(23, 23);
    b.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: m,
      bumpMap: b,
      bumpScale: 0.6,
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      color: new THREE.Color(ice ? "#e8f1fb" : "#b9b6b1"),
      ...(ice ? { roughness: 0.55, metalness: 0.05, bumpScale: 0.25 } : {}),
    });
  }, [moon, moonBump, ice]);
  const farMat = useMemo(() => {
    if (!moon) return null;
    const m = moon.clone();
    m.wrapS = m.wrapT = THREE.RepeatWrapping;
    m.repeat.set(40, 40);
    m.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: m, roughness: ice ? 0.6 : 1, color: ice ? "#dbe7f5" : "#a7a49f" });
  }, [moon, ice]);
  if (!mat || !farMat) return null;
  return (
    <group>
      <mesh geometry={geo} material={mat} receiveShadow />
      <mesh geometry={farGeo} material={farMat} receiveShadow />
    </group>
  );
};

// ---------- Rocks ----------
export const makeRockGeo = (seed: number, detail = 2) => {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  const r = rng(seed);
  const ox = r() * 10, oy = r() * 10;
  const sx = 0.8 + r() * 0.6, sy = 0.45 + r() * 0.4, sz = 0.8 + r() * 0.5;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.6 + ox, v.y * 1.6 + v.z * 1.3 + oy, 4);
    v.multiplyScalar(0.75 + n * 0.55);
    // flat-ish facets
    v.x *= sx; v.y *= sy; v.z *= sz;
    if (v.y < -0.15) v.y = -0.15 + (v.y + 0.15) * 0.3;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
};

export const Rocks: React.FC<{ count?: number; seed?: number; exclude?: [number, number, number][] }> = ({
  count = 420,
  seed = 3,
  exclude = [],
}) => {
  const bump = useTex("moon_1024.jpg", false);
  const data = useMemo(() => {
    const geos = [1, 2, 3, 4].map((s) => makeRockGeo(s * 17 + seed));
    const r = rng(seed);
    const per: THREE.Matrix4[][] = [[], [], [], []];
    for (let i = 0; i < count; i++) {
      const ang = r() * Math.PI * 2;
      const d = 2.5 + Math.pow(r(), 0.7) * 70;
      const x = Math.cos(ang) * d, z = Math.sin(ang) * d;
      if (exclude.some(([ex, ez, er]) => Math.hypot(x - ex, z - ez) < er)) continue;
      const s = 0.04 + Math.pow(r(), 4.5) * 1.1;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, groundHeight(x, z) + s * 0.05, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.4, r() * 6.28, r() * 0.4)),
        new THREE.Vector3(s, s, s),
      );
      per[i % 4].push(m);
    }
    return { geos, per };
  }, [count, seed, exclude]);
  const mat = useMemo(() => {
    if (!bump) return null;
    const b = bump.clone();
    b.wrapS = b.wrapT = THREE.RepeatWrapping;
    b.repeat.set(3, 3);
    b.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: "#8f8c88", roughness: 0.95, bumpMap: b, bumpScale: 0.5 });
  }, [bump]);
  if (!mat) return null;
  return (
    <group>
      {data.geos.map((g, i) => (
        <instancedMesh
          key={i}
          args={[g, mat, data.per[i].length]}
          castShadow
          receiveShadow
          ref={(im) => {
            if (!im) return;
            data.per[i].forEach((m, k) => im.setMatrixAt(k, m));
            im.instanceMatrix.needsUpdate = true;
          }}
        />
      ))}
    </group>
  );
};

// ---------- Stars ----------
export const Stars: React.FC<{ count?: number; radius?: number }> = ({ count = 6000, radius = 3000 }) => {
  const geo = useMemo(() => {
    const r = rng(99);
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      // band of the milky way
      let y = u;
      if (i % 3 === 0) y = (r() - 0.5) * 0.25 + Math.sin(th * 1.0) * 0.35;
      pos[i * 3] = Math.cos(th) * s * radius;
      pos[i * 3 + 1] = Math.abs(y) * radius * 0.9 + 20;
      pos[i * 3 + 2] = Math.sin(th) * s * radius;
      size[i] = 0.6 + Math.pow(r(), 9) * 5.5;
      const t = r();
      const c = t < 0.2 ? [0.75, 0.82, 1] : t < 0.85 ? [1, 1, 1] : [1, 0.86, 0.7];
      col.set(c, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("size", new THREE.BufferAttribute(size, 1));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [count, radius]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { scale: { value: 1 } },
        vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; varying float vS;
          uniform float scale;
          void main(){ vC=color; vS=size; vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_Position=projectionMatrix*mv; gl_PointSize=size*2.2*scale; }`,
        fragmentShader: `varying vec3 vC; varying float vS;
          void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d);
          float a=exp(-r*r*28.0); a*=clamp(vS*0.45,0.25,1.0);
          gl_FragColor=vec4(vC*a*1.6,a); }`,
      }),
    [],
  );
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={-10} />;
};

// ---------- Earth ----------
export const EARTH_DIR = new THREE.Vector3(-0.3, 0.3, -1).normalize();
export const Earth: React.FC<{ distance?: number; radius?: number; spin?: number; dir?: THREE.Vector3 }> = ({
  distance = 1400,
  radius = 70,
  spin = 0,
  dir = EARTH_DIR,
}) => {
  const day = useTex("earth_atmos_2048.jpg");
  const clouds = useTex("earth_clouds_1024.png");
  const mat = useMemo(() => {
    if (!day || !clouds) return null;
    return new THREE.ShaderMaterial({
      uniforms: {
        day: { value: day },
        clouds: { value: clouds },
        sunDir: { value: new THREE.Vector3(0.9, 0.25, 0.55).normalize() },
      },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal);
        vec4 wp=modelMatrix*vec4(position,1.0); vV=normalize(cameraPosition-wp.xyz);
        gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform sampler2D day; uniform sampler2D clouds; uniform vec3 sunDir;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vec3 n=normalize(vN); float l=dot(n,sunDir);
        float lit=smoothstep(-0.08,0.35,l);
        vec3 d=texture2D(day,vUv).rgb; d=pow(d,vec3(1.0));
        float c=texture2D(clouds,vUv).r;
        vec3 col=mix(d*1.25,vec3(1.0),c*0.9)*lit;
        vec3 h=normalize(sunDir+vV); float spec=pow(max(dot(n,h),0.0),40.0)*(1.0-c)*0.6*lit;
        float fr=pow(1.0-max(dot(n,vV),0.0),2.5);
        col+=vec3(0.3,0.55,1.0)*fr*(0.25+lit*1.2);
        col+=spec*vec3(1.0,0.95,0.85);
        gl_FragColor=vec4(col,1.0); }`,
    });
  }, [day, clouds]);
  const atmo = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        uniforms: { sunDir: { value: new THREE.Vector3(0.9, 0.25, 0.55).normalize() } },
        vertexShader: `varying vec3 vN; varying vec3 vV;
          void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 wp=modelMatrix*vec4(position,1.0);
          vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }`,
        fragmentShader: `uniform vec3 sunDir; varying vec3 vN; varying vec3 vV;
          void main(){ float f=pow(1.0+dot(normalize(vN),vV)*1.0,0.0); float rim=1.0-abs(dot(normalize(vN),vV));
          float a=pow(rim,3.0); float lit=smoothstep(-0.4,0.5,dot(normalize(vN),sunDir));
          gl_FragColor=vec4(vec3(0.35,0.6,1.0)*a*lit*1.6*f,a); }`,
      }),
    [],
  );
  if (!mat) return null;
  const p = dir.clone().multiplyScalar(distance);
  return (
    <group position={p}>
      <mesh material={mat} rotation={[0.25, -1.9 + spin, 0.41]} renderOrder={-5}>
        <sphereGeometry args={[radius, 96, 96]} />
      </mesh>
      <mesh material={atmo} renderOrder={-4}>
        <sphereGeometry args={[radius * 1.06, 64, 64]} />
      </mesh>
      <sprite scale={[radius * 4.2, radius * 4.2, 1]} renderOrder={-6}>
        <spriteMaterial map={glowTex()} color="#5d86ff" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
};

let _glow: THREE.Texture | null = null;
export const glowTex = () => {
  if (_glow) return _glow;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(255,255,255,0.45)");
  g.addColorStop(0.5, "rgba(255,255,255,0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  _glow = new THREE.CanvasTexture(c);
  _glow.colorSpace = THREE.SRGBColorSpace;
  return _glow;
};

// ---------- Environment map (for reflections on visor / foil / suit) ----------
export const MoonEnv: React.FC<{ intensity?: number; warm?: boolean }> = ({ intensity = 0.55, warm = false }) => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const envScene = new THREE.Scene();
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(50, 64, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { earth: { value: EARTH_DIR }, warm: { value: warm ? 1 : 0 } },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `uniform vec3 earth; uniform float warm; varying vec3 vD;
          void main(){ vec3 d=normalize(vD);
          vec3 ground=mix(vec3(0.20,0.20,0.205),vec3(0.07),smoothstep(0.0,-0.6,d.y));
          vec3 sky=vec3(0.002,0.003,0.006);
          vec3 c=mix(ground,sky,smoothstep(-0.03,0.04,d.y));
          float e=pow(max(dot(d,earth),0.0),400.0);
          c+=vec3(0.5,0.75,1.6)*e*30.0 + vec3(0.25,0.4,0.9)*pow(max(dot(d,earth),0.0),18.0)*0.6;
          c=mix(c,c*vec3(1.6,1.1,0.7)+vec3(0.08,0.04,0.0)*step(-0.03,d.y)*0.0,warm);
          gl_FragColor=vec4(c,1.0);} `,
      }),
    );
    envScene.add(sky);
    const pm = new THREE.PMREMGenerator(gl);
    const rt = pm.fromScene(envScene, 0.02);
    scene.environment = rt.texture;
    scene.environmentIntensity = intensity;
    scene.background = new THREE.Color("#000000");
    return () => {
      rt.dispose();
      pm.dispose();
    };
  }, [gl, scene, intensity, warm]);
  return null;
};

// ---------- procedural crinkled foil normal map ----------
let _foil: THREE.Texture | null = null;
export const foilNormal = () => {
  if (_foil) return _foil;
  const N = 512;
  const h = new Float32Array(N * N);
  const r = rng(5);
  for (let k = 0; k < 900; k++) {
    // random crease lines
    const x0 = r() * N, y0 = r() * N, a = r() * Math.PI, len = 20 + r() * 120, amp = (r() - 0.5) * 2;
    for (let t = 0; t < len; t += 0.5) {
      const x = Math.floor(x0 + Math.cos(a) * t) & (N - 1), y = Math.floor(y0 + Math.sin(a) * t) & (N - 1);
      for (let o = -2; o <= 2; o++) {
        const xx = (x + Math.round(-Math.sin(a) * o)) & (N - 1), yy = (y + Math.round(Math.cos(a) * o)) & (N - 1);
        h[yy * N + xx] += amp * (1 - Math.abs(o) / 3);
      }
    }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] += (fbm(x * 0.05, y * 0.05, 4) - 0.5) * 6;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = h[y * N + ((x + 1) & (N - 1))] - h[y * N + ((x - 1) & (N - 1))];
      const dy = h[((y + 1) & (N - 1)) * N + x] - h[((y - 1) & (N - 1)) * N + x];
      const v = new THREE.Vector3(-dx * 0.6, -dy * 0.6, 1).normalize();
      const i = (y * N + x) * 4;
      data[i] = (v.x * 0.5 + 0.5) * 255;
      data[i + 1] = (v.y * 0.5 + 0.5) * 255;
      data[i + 2] = (v.z * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  _foil = t;
  return t;
};

// ---------- fabric normal map for suit ----------
let _fab: THREE.Texture | null = null;
export const fabricNormal = () => {
  if (_fab) return _fab;
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const wx = Math.sin((x / N) * Math.PI * 2 * 48) * 0.25;
      const wy = Math.sin((y / N) * Math.PI * 2 * 48) * 0.25;
      const n = (fbm(x * 0.06, y * 0.06, 3) - 0.5) * 0.8;
      const v = new THREE.Vector3(wx + n, wy - n * 0.5, 1).normalize();
      const i = (y * N + x) * 4;
      data[i] = (v.x * 0.5 + 0.5) * 255;
      data[i + 1] = (v.y * 0.5 + 0.5) * 255;
      data[i + 2] = (v.z * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.needsUpdate = true;
  _fab = t;
  return t;
};
