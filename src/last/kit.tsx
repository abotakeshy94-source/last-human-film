import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { glowTex, rng, fbm } from "../world";
import { useTex } from "../assets";

export type V3 = [number, number, number];
export const FPS = 24;
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const drift = (f: number, amp = 1): V3 => [
  (Math.sin(f * 0.039) * 0.6 + Math.sin(f * 0.096 + 1) * 0.4) * 0.012 * amp,
  (Math.sin(f * 0.054 + 2) * 0.6 + Math.sin(f * 0.113) * 0.4) * 0.01 * amp,
  0,
];
export const shake = (f: number, amp: number): V3 => [
  (Math.sin(f * 1.7) + Math.sin(f * 2.9 + 1)) * 0.5 * amp,
  (Math.sin(f * 2.3 + 2) + Math.sin(f * 3.7)) * 0.5 * amp,
  (Math.sin(f * 1.3 + 4)) * 0.3 * amp,
];

// ---------- generic environment map built from a gradient sky ----------
export const GradientEnv: React.FC<{ top: string; mid: string; bottom: string; intensity?: number; spot?: { dir: V3; color: string; power?: number } }> = ({
  top,
  mid,
  bottom,
  intensity = 0.6,
  spot,
}) => {
  const { gl, scene } = useThree();
  const key = `${top}${mid}${bottom}${intensity}${JSON.stringify(spot)}`;
  React.useEffect(() => {
    const envScene = new THREE.Scene();
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(50, 64, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          top: { value: new THREE.Color(top) },
          mid: { value: new THREE.Color(mid) },
          bot: { value: new THREE.Color(bottom) },
          sd: { value: new THREE.Vector3(...(spot?.dir ?? [0, 1, 0])).normalize() },
          sc: { value: new THREE.Color(spot?.color ?? "#000") },
          sp: { value: spot?.power ?? 0 },
        },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `uniform vec3 top,mid,bot,sd,sc; uniform float sp; varying vec3 vD;
          void main(){ vec3 d=normalize(vD); vec3 c=d.y>0.0?mix(mid,top,smoothstep(0.0,0.7,d.y)):mix(mid,bot,smoothstep(0.0,-0.5,d.y));
          c+=sc*pow(max(dot(d,sd),0.0),24.0)*sp; gl_FragColor=vec4(c,1.0);} `,
      }),
    );
    envScene.add(sky);
    const pm = new THREE.PMREMGenerator(gl);
    const rt = pm.fromScene(envScene, 0.02);
    scene.environment = rt.texture;
    scene.environmentIntensity = intensity;
    return () => {
      rt.dispose();
      pm.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, key]);
  return null;
};

// ---------- sky dome with vertical gradient (+ optional noise) ----------
export const SkyDome: React.FC<{ top: string; horizon: string; bottom?: string; radius?: number; haze?: number }> = ({
  top,
  horizon,
  bottom,
  radius = 2500,
  haze = 0.0,
}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, bot: { value: new THREE.Color(bottom ?? horizon) }, haze: { value: haze } },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `uniform vec3 top,hor,bot; uniform float haze; varying vec3 vD;
          void main(){ vec3 d=normalize(vD); vec3 c=d.y>0.0?mix(hor,top,pow(smoothstep(0.0,0.6,d.y),0.7)):mix(hor,bot,smoothstep(0.0,-0.2,d.y));
          gl_FragColor=vec4(c,1.0);} `,
      }),
    [top, horizon, bottom, haze],
  );
  return (
    <mesh material={mat} renderOrder={-20} frustumCulled={false}>
      <sphereGeometry args={[radius, 48, 24]} />
    </mesh>
  );
};

// ---------- nebula: procedural volumetric-looking backdrop ----------
export const Nebula: React.FC<{ t: number }> = ({ t }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { t: { value: 0 } },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `uniform float t; varying vec3 vD;
          float h(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float n(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
            return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
          float fb(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5;} return s; }
          void main(){ vec3 d=normalize(vD);
            vec3 q=d*2.2+vec3(0.0,0.0,t*0.01);
            float w=fb(q+fb(q*1.3)*1.6);
            float band=exp(-pow((d.y-0.1+0.25*sin(d.x*2.0))*2.2,2.0));
            float dens=smoothstep(0.35,0.95,w)*band;
            float dust=smoothstep(0.55,0.8,fb(q*3.0+5.0));
            vec3 c1=vec3(0.55,0.12,0.55), c2=vec3(0.05,0.45,0.75), c3=vec3(1.0,0.55,0.25);
            vec3 col=mix(c2,c1,smoothstep(0.3,0.8,fb(q*0.7+3.0)));
            col=mix(col,c3,pow(smoothstep(0.75,1.0,w),2.0)*0.8);
            vec3 c=col*dens*1.25;
            c*=1.0-dust*0.65*band;
            c+=vec3(0.02,0.02,0.05)*band;
            gl_FragColor=vec4(c,1.0);} `,
      }),
    [],
  );
  mat.uniforms.t.value = t;
  return (
    <mesh material={mat} renderOrder={-30} frustumCulled={false}>
      <sphereGeometry args={[2800, 64, 32]} />
    </mesh>
  );
};

// ---------- streaking space dust for speed ----------
export const SpeedDust: React.FC<{ t: number; speed?: number; count?: number; box?: number }> = ({ t, speed = 40, count = 900, box = 60 }) => {
  const base = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: count }, () => [(r() - 0.5) * box, (r() - 0.5) * box, r() * box]);
  }, [count, box]);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const pos: number[] = [];
  for (const [x, y, z0] of base) {
    let z = ((z0 + t * speed) % box) - box / 2; // moves toward +z
    pos.push(x, y, z, x, y, z - 0.6);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return (
    <lineSegments geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#9fc7ff" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  );
};

// ---------- snow ----------
export const Snow: React.FC<{ t: number; center: V3; box?: number; count?: number; wind?: number; color?: string; size?: number }> = ({
  t,
  center,
  box = 16,
  count = 2500,
  wind = 0.8,
  color = "#eef5ff",
  size = 0.035,
}) => {
  const base = useMemo(() => {
    const r = rng(31);
    return Array.from({ length: count }, () => [r() * box, r() * box, r() * box, 0.5 + r(), r() * 6.28]);
  }, [count, box]);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const pos: number[] = [];
  for (const [x, y, z, s, ph] of base) {
    const yy = (((y - t * 0.9 * s) % box) + box) % box;
    const xx = (((x + t * wind * s + Math.sin(t * 1.3 + ph) * 0.3) % box) + box) % box;
    pos.push(center[0] + xx - box / 2, center[1] + yy - box / 2, center[2] + z - box / 2);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: glowTex() }, col: { value: new THREE.Color(color) }, size: { value: size } },
        vertexShader: `uniform float size; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=size*900.0/(-mv.z); }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 col; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(col,a*0.85); }`,
      }),
    [color, size],
  );
  return <points geometry={geo} material={mat} frustumCulled={false} />;
};

// ---------- glow sprite ----------
export const Glow: React.FC<{ position: V3; size: number; color: string; opacity?: number }> = ({ position, size, color, opacity = 1 }) => (
  <sprite position={position} scale={[size, size, 1]}>
    <spriteMaterial map={glowTex()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
  </sprite>
);

// ---------- procedural spaceship ----------
export const Ship: React.FC<{ thrust?: number; t?: number; down?: number; gear?: number }> = ({ thrust = 1, t = 0, down = 0, gear = 0 }) => {
  const m = useMemo(() => {
    const hull = new THREE.MeshPhysicalMaterial({ color: "#d9dce0", metalness: 0.55, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: "#2b2e34", metalness: 0.7, roughness: 0.45 });
    const panel = new THREE.MeshStandardMaterial({ color: "#8c939c", metalness: 0.8, roughness: 0.35 });
    const glass = new THREE.MeshPhysicalMaterial({ color: "#10161e", metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.5 });
    const stripe = new THREE.MeshStandardMaterial({ color: "#c2532d", roughness: 0.5 });
    return { hull, dark, panel, glass, stripe };
  }, []);
  const body = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    // profile along length (y), radius (x). nose at y = +4
    const prof = [
      [0.0, 4.2], [0.25, 4.05], [0.55, 3.6], [0.82, 2.8], [0.98, 1.7], [1.05, 0.2], [1.02, -1.6], [0.92, -2.6], [0.7, -3.0], [0.66, -3.05],
    ];
    for (const [r, y] of prof) pts.push(new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, 64);
    g.rotateX(Math.PI / 2); // length along +z
    g.scale(1, 0.72, 1);
    return g;
  }, []);
  const wing = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 1.2);
    s.lineTo(3.4, -1.6);
    s.lineTo(3.5, -2.4);
    s.lineTo(0, -2.2);
    s.lineTo(0, 1.2);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2 });
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const fl = thrust * (0.85 + 0.15 * Math.sin(t * 40) * Math.sin(t * 23 + 1));
  const Engine = ({ x }: { x: number }) => (
    <group position={[x, -0.05, -2.2]}>
      <mesh material={m.panel} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.5, 2.4, 32]} />
      </mesh>
      <mesh material={m.dark} position={[0, 0, -1.25]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.5, 0.36, 0.25, 32, 1, true]} />
      </mesh>
      {fl > 0.01 && (
        <>
          <mesh position={[0, 0, -1.3]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.36, 32]} />
            <meshBasicMaterial color={new THREE.Color("#bfe2ff").multiplyScalar(2 * fl)} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -1.3 - 1.6 * fl]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.32, 3.2 * fl, 24, 1, true]} />
            <meshBasicMaterial color="#6fb6ff" transparent opacity={0.35 * fl} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <Glow position={[0, 0, -1.6]} size={3.2 * fl} color="#7fc0ff" />
          <Glow position={[0, 0, -1.4]} size={1.2 * fl} color="#ffffff" />
          <pointLight position={[0, 0, -2]} intensity={6 * fl} distance={12} color="#8cc8ff" />
        </>
      )}
    </group>
  );
  const blink = Math.sin(t * 6) > 0.6 ? 1 : 0;
  return (
    <group>
      <mesh geometry={body} material={m.hull} castShadow receiveShadow />
      {/* cockpit canopy */}
      <mesh material={m.glass} position={[0, 0.42, 2.25]} scale={[0.62, 0.42, 1.25]} castShadow>
        <sphereGeometry args={[1, 40, 24]} />
      </mesh>
      {/* dorsal spine */}
      <mesh material={m.panel} position={[0, 0.72, -0.6]} castShadow>
        <boxGeometry args={[0.32, 0.22, 3.2]} />
      </mesh>
      <mesh material={m.stripe} position={[0, 0.02, 1.0]} scale={[1.06, 0.76, 1]}>
        <cylinderGeometry args={[1.0, 1.0, 0.18, 64, 1, true]} />
      </mesh>
      {/* wings */}
      <mesh geometry={wing} material={m.hull} position={[0.7, -0.15, 0]} castShadow receiveShadow />
      <mesh geometry={wing} material={m.hull} position={[-0.7, -0.15, 0]} scale={[-1, 1, 1]} castShadow receiveShadow />
      <mesh material={m.dark} position={[3.9, -0.12, -1.6]} castShadow>
        <boxGeometry args={[0.12, 0.7, 1.4]} />
      </mesh>
      <mesh material={m.dark} position={[-3.9, -0.12, -1.6]} castShadow>
        <boxGeometry args={[0.12, 0.7, 1.4]} />
      </mesh>
      {/* tail fin */}
      <mesh material={m.hull} position={[0, 0.95, -2.2]} rotation={[0.5, 0, 0]} castShadow>
        <boxGeometry args={[0.1, 1.1, 1.2]} />
      </mesh>
      <Engine x={1.05} />
      <Engine x={-1.05} />
      {/* nav lights */}
      <Glow position={[4.0, 0.25, -1.2]} size={0.7} color="#ff3030" opacity={0.4 + blink * 0.6} />
      <Glow position={[-4.0, 0.25, -1.2]} size={0.7} color="#30ff70" opacity={0.4 + blink * 0.6} />
      {/* belly thrusters for landing */}
      {down > 0.01 &&
        [[0.6, 1.6], [-0.6, 1.6], [0.6, -1.4], [-0.6, -1.4]].map(([x, z], i) => (
          <group key={i} position={[x, -0.75, z]}>
            <Glow position={[0, -0.2, 0]} size={1.6 * down} color="#9fd0ff" />
            <mesh position={[0, -0.9 * down, 0]}>
              <coneGeometry args={[0.18, 1.6 * down, 16, 1, true]} />
              <meshBasicMaterial color="#8cc8ff" transparent opacity={0.4 * down} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
      {down > 0.01 && <pointLight position={[0, -1.6, 0]} intensity={14 * down} distance={14} color="#a9d6ff" />}
      {/* landing gear */}
      {gear > 0 &&
        [[0.7, 1.8], [-0.7, 1.8], [1.4, -1.6], [-1.4, -1.6]].map(([x, z], i) => (
          <mesh key={i} material={m.dark} position={[x, -0.7 - 0.45 * gear, z]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.9 * gear, 8]} />
          </mesh>
        ))}
    </group>
  );
};

// ---------- icy planet seen from space ----------
export const IcePlanet: React.FC<{ position: V3; radius: number; sun: V3 }> = ({ position, radius, sun }) => {
  const tex = useTex("moon_1024.jpg");
  const mat = useMemo(() => {
    if (!tex) return null;
    return new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, sun: { value: new THREE.Vector3(...sun).normalize() } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 wp=modelMatrix*vec4(position,1.0);
        vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 sun; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vec3 n=normalize(vN); float l=dot(n,sun); float lit=smoothstep(-0.1,0.5,l);
        float m=texture2D(map,vUv*vec2(2.0,1.0)).r;
        vec3 ice=mix(vec3(0.55,0.68,0.82),vec3(0.95,0.98,1.0),m);
        vec3 col=ice*lit*1.1;
        float fr=pow(1.0-max(dot(n,vV),0.0),3.0);
        col+=vec3(0.35,0.75,1.0)*fr*(0.2+lit);
        gl_FragColor=vec4(col,1.0);} `,
    });
  }, [tex, sun]);
  if (!mat) return null;
  return (
    <group position={position}>
      <mesh material={mat} renderOrder={-8} rotation={[0.3, 0.4, 0.1]}>
        <sphereGeometry args={[radius, 96, 64]} />
      </mesh>
      <mesh renderOrder={-7}>
        <sphereGeometry args={[radius * 1.035, 64, 48]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          uniforms={{ sun: { value: new THREE.Vector3(...sun).normalize() } }}
          vertexShader={`varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 wp=modelMatrix*vec4(position,1.0); vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }`}
          fragmentShader={`uniform vec3 sun; varying vec3 vN; varying vec3 vV; void main(){ float rim=1.0-abs(dot(normalize(vN),vV)); float a=pow(rim,4.0); float lit=smoothstep(-0.5,0.4,dot(normalize(vN),sun)); gl_FragColor=vec4(vec3(0.4,0.8,1.0)*a*lit*1.8,a); }`}
        />
      </mesh>
    </group>
  );
};

// ---------- ruins: broken stone pillars and an arch ----------
const stoneTex = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const r = rng(5);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const v = 120 + fbm(x * 0.05, y * 0.05, 4) * 90 + r() * 20;
      g.fillStyle = `rgb(${v},${v},${v + 6})`;
      g.fillRect(x, y, 1, 1);
    }
  g.strokeStyle = "rgba(40,40,50,0.6)";
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo(0, i * 42 + r() * 6);
    g.lineTo(256, i * 42 + r() * 6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
let _stone: THREE.Texture | null = null;
export const useStone = (color = "#9aa3ad") =>
  useMemo(() => {
    _stone = _stone ?? stoneTex();
    return new THREE.MeshStandardMaterial({ map: _stone, bumpMap: _stone, bumpScale: 0.6, color, roughness: 0.9 });
  }, [color]);

export const Pillar: React.FC<{ position: V3; h: number; r?: number; tilt?: number; ry?: number; mat: THREE.Material; snow?: boolean }> = ({
  position,
  h,
  r = 0.45,
  tilt = 0,
  ry = 0,
  mat,
  snow = false,
}) => (
  <group position={position} rotation={[tilt, ry, tilt * 0.4]}>
    <mesh material={mat} position={[0, 0.15, 0]} castShadow receiveShadow>
      <boxGeometry args={[r * 2.6, 0.3, r * 2.6]} />
    </mesh>
    <mesh material={mat} position={[0, h / 2 + 0.3, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[r * 0.92, r, h, 12]} />
    </mesh>
    {Array.from({ length: Math.floor(h / 0.9) }, (_, i) => (
      <mesh key={i} material={mat} position={[0, 0.3 + (i + 1) * 0.9, 0]} castShadow>
        <cylinderGeometry args={[r * 1.02, r * 1.02, 0.07, 12]} />
      </mesh>
    ))}
    {snow && (
      <mesh position={[0, h + 0.33, 0]} scale={[1, 0.25, 1]}>
        <sphereGeometry args={[r * 0.95, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#f4f8ff" roughness={0.6} />
      </mesh>
    )}
  </group>
);

// ---------- holographic Earth ----------
export const HoloEarth: React.FC<{ position: V3; radius: number; t: number; strength?: number }> = ({ position, radius, t, strength = 1 }) => {
  const day = useTex("earth_atmos_2048.jpg");
  const mat = useMemo(() => {
    if (!day) return null;
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { map: { value: day }, t: { value: 0 }, s: { value: 1 } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
        void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 wp=modelMatrix*vec4(position,1.0); vY=wp.y;
        vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform sampler2D map; uniform float t,s; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
        void main(){ vec3 c=texture2D(map,vUv+vec2(t*0.02,0.0)).rgb;
        float land=smoothstep(0.08,0.25,c.g-c.b*0.55+c.r*0.3);
        float fr=pow(1.0-abs(dot(normalize(vN),vV)),2.0);
        float scan=0.65+0.35*sin(vY*420.0-t*8.0);
        float grid=max(smoothstep(0.985,1.0,abs(sin(vUv.x*3.14159*24.0))),smoothstep(0.985,1.0,abs(sin(vUv.y*3.14159*12.0))));
        float flick=0.9+0.1*sin(t*37.0)*sin(t*13.0);
        vec3 col=vec3(0.25,0.85,1.0)*(land*0.9+0.12+fr*1.2+grid*0.35)*scan*flick*s;
        gl_FragColor=vec4(col,1.0);} `,
    });
  }, [day]);
  if (!mat) return null;
  mat.uniforms.t.value = t;
  mat.uniforms.s.value = strength;
  return (
    <group position={position}>
      <mesh material={mat} rotation={[0.4, t * 0.25, 0]}>
        <sphereGeometry args={[radius, 64, 48]} />
      </mesh>
      <Glow position={[0, 0, 0]} size={radius * 5} color="#3fb8ff" opacity={0.45 * strength} />
      {/* projector beam */}
      <mesh position={[0, -radius - 0.45, 0]}>
        <cylinderGeometry args={[radius * 0.9, 0.16, 0.9, 32, 1, true]} />
        <meshBasicMaterial color="#38b6ff" transparent opacity={0.12 * strength} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -radius - 0.95, 0]}>
        <cylinderGeometry args={[0.3, 0.38, 0.12, 32]} />
        <meshStandardMaterial color="#20262e" metalness={0.8} roughness={0.35} emissive="#1aa6ff" emissiveIntensity={0.25 * strength} />
      </mesh>
      <pointLight intensity={3.2 * strength} distance={6} color="#56c6ff" />
    </group>
  );
};

// ---------- energy ring machine ----------
export const RingMachine: React.FC<{ position: V3; ry?: number; t: number; charge: number; alarm?: number }> = ({ position, ry = 0, t, charge, alarm = 0 }) => {
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#5d636b", metalness: 0.85, roughness: 0.35 }), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1d2026", metalness: 0.6, roughness: 0.5 }), []);
  const core = new THREE.Color("#ffb347").lerp(new THREE.Color("#fff1c9"), charge).multiplyScalar(0.3 + charge * 4);
  return (
    <group position={position} rotation={[0, ry, 0]}>
      <mesh material={metal} position={[0, 2.0, 0]} castShadow receiveShadow>
        <torusGeometry args={[1.7, 0.22, 24, 96]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + t * charge * 2;
        return (
          <mesh key={i} material={dark} position={[Math.cos(a) * 1.7, 2.0 + Math.sin(a) * 1.7, 0]} rotation={[0, 0, a]}>
            <boxGeometry args={[0.5, 0.25, 0.6]} />
          </mesh>
        );
      })}
      <mesh position={[0, 2.0, 0]}>
        <circleGeometry args={[1.5, 64]} />
        <meshBasicMaterial color={core} transparent opacity={0.15 + charge * 0.85} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <Glow position={[0, 2.0, 0.1]} size={3 + charge * 12} color="#ffc46b" opacity={0.25 + charge} />
      <pointLight position={[0, 2.0, 0.8]} intensity={1 + charge * 60} distance={30} color="#ffbf66" />
      <mesh material={dark} position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 0.4, 1.4]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={metal} position={[s * 1.9, 0.9, 0]} castShadow>
          <boxGeometry args={[0.35, 1.4, 0.7]} />
        </mesh>
      ))}
      {alarm > 0 && <Glow position={[0, 4.0, 0]} size={1.2} color="#ff2a1a" opacity={alarm} />}
    </group>
  );
};

// ---------- explosion ----------
export const Explosion: React.FC<{ position: V3; t: number }> = ({ position, t }) => {
  const sparks = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: 260 }, () => {
      const a = r() * Math.PI * 2, u = r() * 1.6 - 0.3;
      const s = 3 + r() * 9;
      return [Math.cos(a) * s, u * s * 0.8 + 2, Math.sin(a) * s * 0.6 + 2, 0.4 + r()];
    });
  }, []);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  if (t < 0) return null;
  const pos: number[] = [];
  for (const [vx, vy, vz, l] of sparks) {
    if (t > l * 1.6) continue;
    const x = vx * t, y = vy * t - 4.9 * t * t, z = vz * t;
    pos.push(position[0] + x, Math.max(0.02, position[1] + y), position[2] + z);
    const dt = 0.03;
    pos.push(position[0] + vx * (t - dt), Math.max(0.02, position[1] + vy * (t - dt) - 4.9 * (t - dt) * (t - dt)), position[2] + vz * (t - dt));
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const ball = Math.min(1, t / 0.25);
  const fade = Math.max(0, 1 - t / 2.2);
  return (
    <group>
      <lineSegments geometry={geo} frustumCulled={false}>
        <lineBasicMaterial color="#ffc070" transparent opacity={fade} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      <Glow position={position} size={(2 + ball * 7) * (0.6 + 0.4 * fade)} color="#ff7a26" opacity={fade} />
      <Glow position={position} size={(1 + ball * 3) * fade} color="#fff2c0" opacity={fade} />
      <Glow position={[position[0], position[1] + 1.2 * t, position[2]]} size={4 + t * 4} color="#401a10" opacity={Math.min(1, t) * 0.0} />
      <pointLight position={[position[0], position[1] + 0.5, position[2] + 1]} intensity={80 * fade * fade} distance={25} color="#ff8a3a" />
    </group>
  );
};
