import React, { useMemo } from "react";
import * as THREE from "three";
import { clone as skClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useGLTF, useTex } from "./assets";
import { fabricNormal, glowTex } from "./world";

export type Pose = Record<string, [number, number, number]>; // degrees, applied after clip
export type ClipMix = { name: string; time: number; weight?: number }[];

const D = THREE.MathUtils.degToRad;

const windowed = (m: THREE.MeshPhysicalMaterial) => {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLp;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLp = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLp;")
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nvec3 dd = normalize(vLp); float ex = dd.x / 0.78; float ey = (dd.y + 0.12) / 0.62; if (dd.z > 0.0 && ex*ex + ey*ey < 1.0) discard;",
      );
  };
  return m;
};

const suitMat = (color: string, inflate: number) => {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.82,
    metalness: 0,
    sheen: 0.6,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color("#ffffff"),
    normalMap: fabricNormal(),
    normalScale: new THREE.Vector2(0.5, 0.5),
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.inflate = { value: inflate };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float inflate;")
      .replace(
        "#include <skinning_vertex>",
        "#include <skinning_vertex>\ntransformed += normalize(objectNormal) * inflate;",
      );
  };
  return m;
};

export const useHeadAsset = () => {
  const head = useGLTF("LeePerrySmith.glb");
  const col = useTex("Map-COL.jpg");
  const nrm = useTex("Infinite-Level_02_Tangent_SmoothUV.jpg", false);
  return useMemo(() => {
    if (!head || !col || !nrm) return null;
    const src = head.scene.getObjectByName("LeePerrySmith") as THREE.Mesh;
    let geo = src.geometry.clone();
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const s = 0.275 / (bb.max.x - bb.min.x);
    const cz = (bb.max.z + bb.min.z) / 2;
    geo.translate(-(bb.max.x + bb.min.x) / 2, -bb.max.y, -cz);
    geo.scale(s, s, s);
    // drop the shoulders/bust: keep triangles above the neck
    geo = geo.index ? geo.toNonIndexed() : geo;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const keep: number[] = [];
    for (let t = 0; t < pos.count; t += 3) {
      const ymin = Math.min(pos.getY(t), pos.getY(t + 1), pos.getY(t + 2));
      if (ymin > -0.19) keep.push(t);
    }
    const ng = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) {
      const a = geo.attributes[name] as THREE.BufferAttribute;
      const arr = new Float32Array(keep.length * 3 * a.itemSize);
      keep.forEach((t, i) => {
        for (let k = 0; k < 3; k++) for (let c = 0; c < a.itemSize; c++) arr[(i * 3 + k) * a.itemSize + c] = a.array[(t + k) * a.itemSize + c];
      });
      ng.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    // top of head at y=+0.115 relative to helmet centre
    ng.translate(0, 0.108, 0.018);
    ng.computeBoundingBox();
    geo = ng;
    // comm cap ("snoopy cap"): copy of the scalp, pushed out along normals
    const top = geo.boundingBox!.max.y;
    const zf = geo.boundingBox!.max.z;
    const gp = geo.attributes.position as THREE.BufferAttribute;
    const gn = geo.attributes.normal as THREE.BufferAttribute;
    const capW: number[] = [], capB: number[] = [];
    const inCap = (i: number) => {
      const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
      if (y > top - 0.062 + Math.max(0, z - (zf - 0.06)) * 0.4) return 1;
      if (Math.abs(x) > 0.045 && y > top - 0.15 && z < zf - 0.07) return 2;
      return 0;
    };
    for (let t = 0; t < gp.count; t += 3) {
      const c = [inCap(t), inCap(t + 1), inCap(t + 2)];
      if (c.every((v) => v === 0)) continue;
      const dst = c.filter((v) => v === 1).length >= 2 ? capW : capB;
      for (let k = 0; k < 3; k++) {
        const i = t + k;
        dst.push(gp.getX(i) + gn.getX(i) * 0.007, gp.getY(i) + gn.getY(i) * 0.007, gp.getZ(i) + gn.getZ(i) * 0.007);
      }
    }
    const mk = (arr: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(arr), 3));
      g.computeVertexNormals();
      return g;
    };
    const capWhite = mk(capW), capBrown = mk(capB);
    const mat = new THREE.MeshPhysicalMaterial({
      map: col,
      normalMap: nrm,
      normalScale: new THREE.Vector2(0.9, -0.9),
      roughness: 0.48,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
      sheen: 0.3,
      sheenColor: new THREE.Color("#ffb59a"),
      color: new THREE.Color("#f2d6c9"),
    });
    return { geo, mat, capWhite, capBrown };
  }, [head, col, nrm]);
};

// Helmet built around origin = centre of head
const tearMat = new THREE.MeshPhysicalMaterial({
  color: "#dfe8f2",
  roughness: 0.0,
  metalness: 0.0,
  transparent: true,
  opacity: 0.42,
  clearcoat: 1,
  envMapIntensity: 1.6,
  specularIntensity: 1,
});
const streakMat = new THREE.MeshPhysicalMaterial({
  color: "#e9d6cf",
  roughness: 0.02,
  transparent: true,
  opacity: 0.22,
  clearcoat: 1,
  envMapIntensity: 1.6,
});

// tears: [progress left, progress right] 0..1 (can exceed 1 to fall off the chin)
const Tears: React.FC<{ geo: THREE.BufferGeometry; prog: [number, number] }> = ({ geo, prog }) => {
  const paths = useMemo(() => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    let ny = 0, nz = -1;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getX(i)) < 0.02 && pos.getZ(i) > nz) { nz = pos.getZ(i); ny = pos.getY(i); }
    }
    const rc = new THREE.Raycaster();
    return [-1, 1].map((side) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const x = side * (0.027 + t * 0.014 + Math.sin(t * 3) * 0.003);
        const y = ny + 0.03 - t * 0.075;
        rc.set(new THREE.Vector3(x, y, 0.4), new THREE.Vector3(0, 0, -1));
        const hit = rc.intersectObject(mesh, false)[0];
        if (hit) {
          const n = hit.face!.normal.clone();
          pts.push(hit.point.clone().add(n.multiplyScalar(0.0016)));
        }
      }
      return new THREE.CatmullRomCurve3(pts);
    });
  }, [geo]);
  return (
    <group>
      {paths.map((c, i) => {
        const p = prog[i];
        if (p <= 0) return null;
        const pp = Math.min(p, 1);
        const head = c.getPointAt(pp);
        const sub = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, k) => c.getPointAt((k / 11) * pp)));
        return (
          <group key={i}>
            {pp > 0.02 && (
              <mesh material={streakMat}>
                <tubeGeometry args={[sub, 24, 0.0007, 6, false]} />
              </mesh>
            )}
            {p < 1.05 && (
              <mesh material={tearMat} position={head} scale={[1, 1.35, 0.7]}>
                <sphereGeometry args={[0.0026, 12, 10]} />
              </mesh>
            )}
            {/* pooled tear at the lower lid */}
            <mesh material={tearMat} position={c.getPointAt(0)} scale={[2.2, 0.8, 0.6]}>
              <sphereGeometry args={[0.0028, 12, 8]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

export const Helmet: React.FC<{
  head: ReturnType<typeof useHeadAsset>;
  visorGold?: number; // 0 raised, 1 down
  headRot?: [number, number, number];
  innerLight?: number;
  showHead?: boolean;
  tears?: [number, number];
  fog?: number;
}> = ({ head, visorGold = 0, headRot = [0, 0, 0], innerLight = 0.6, showHead = true, tears, fog = 0 }) => {
  const mats = useMemo(
    () => ({
      shell: windowed(new THREE.MeshPhysicalMaterial({ color: "#f3f1ec", roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide })),
      clear: new THREE.MeshPhysicalMaterial({
        color: "#dfe7ff",
        roughness: 0.03,
        metalness: 0.1,
        transparent: true,
        opacity: 0.16,
        clearcoat: 1,
        envMapIntensity: 2.5,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      gold: new THREE.MeshPhysicalMaterial({ color: "#d8a84a", metalness: 1, roughness: 0.12, envMapIntensity: 2, side: THREE.DoubleSide }),
      ring: new THREE.MeshStandardMaterial({ color: "#9aa0a8", metalness: 0.9, roughness: 0.3 }),
      dark: new THREE.MeshStandardMaterial({ color: "#1c1d21", roughness: 0.6 }),
      inner: windowed(new THREE.MeshPhysicalMaterial({ color: "#1a1a19", roughness: 0.95, side: THREE.BackSide })),
      cap: new THREE.MeshStandardMaterial({ color: "#e6e1d6", roughness: 0.95, normalMap: fabricNormal(), side: THREE.DoubleSide }),
      capB: new THREE.MeshStandardMaterial({ color: "#3b2c22", roughness: 0.9, side: THREE.DoubleSide }),
    }),
    [],
  );
  return (
    <group>
      {/* shell: back of the helmet + top cover */}
      <mesh material={mats.shell} castShadow>
        <sphereGeometry args={[0.172, 96, 64, 0, Math.PI * 2, 0, Math.PI * 0.86]} />
      </mesh>
      <mesh material={mats.inner}>
        <sphereGeometry args={[0.166, 64, 48, 0, Math.PI * 2, 0, Math.PI * 0.86]} />
      </mesh>
      {/* gold sun visor (rotates down over the face) */}
      <mesh material={mats.gold} rotation={[-1.75 + visorGold * 1.85, 0, 0]}>
        <sphereGeometry args={[0.181, 64, 32, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.24, Math.PI * 0.34]} />
      </mesh>
      {/* clear pressure visor */}
      <mesh material={mats.clear} renderOrder={5}>
        <sphereGeometry args={[0.176, 64, 48, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.12, Math.PI * 0.62]} />
      </mesh>
      {/* neck ring */}
      <mesh material={mats.ring} position={[0, -0.155, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.105, 0.022, 16, 48]} />
      </mesh>
      <mesh material={mats.dark} position={[0, -0.16, 0]}>
        <cylinderGeometry args={[0.104, 0.11, 0.05, 32, 1, false]} />
      </mesh>
      <mesh material={mats.dark} position={[0, -0.115, 0.012]}>
        <cylinderGeometry args={[0.056, 0.075, 0.1, 24, 1, false]} />
      </mesh>
      {/* side lamps */}
      {[-1, 1].map((s) => (
        <group key={s} position={[0.165 * s, 0.03, 0.02]}>
          <mesh material={mats.shell} castShadow>
            <boxGeometry args={[0.035, 0.05, 0.07]} />
          </mesh>
          <mesh position={[0, 0, 0.036]}>
            <circleGeometry args={[0.014, 16]} />
            <meshBasicMaterial color={innerLight > 0.3 ? "#fff3dd" : "#333"} />
          </mesh>
        </group>
      ))}
      {head && showHead && (
        <group rotation={headRot} position={[0, -0.005, -0.01]}>
          <mesh geometry={head.geo} material={head.mat} castShadow />
          {tears && <Tears geo={head.geo} prog={tears} />}
          <mesh geometry={head.capWhite} material={mats.cap} />
          <mesh geometry={head.capBrown} material={mats.capB} />
        </group>
      )}
      {fog > 0.01 && (
        <mesh position={[0, -0.055, 0.165]} rotation={[0.35, 0, 0]} renderOrder={6}>
          <circleGeometry args={[0.07, 32]} />
          <meshBasicMaterial map={glowTex()} color="#dfe6ee" transparent opacity={fog * 0.28} depthWrite={false} />
        </mesh>
      )}
      {innerLight > 0 && <pointLight position={[0, 0.07, 0.12]} intensity={innerLight * 0.08} distance={0.5} color="#ffe2c4" decay={2} />}
    </group>
  );
};

export type IK = { target: [number, number, number]; pole: [number, number, number]; w: number };

const solveArm = (
  root: THREE.Object3D,
  up: THREE.Bone,
  lo: THREE.Bone,
  hand: THREE.Bone,
  ik: IK,
) => {
  if (ik.w <= 0) return;
  root.updateMatrixWorld(true);
  const S = up.getWorldPosition(new THREE.Vector3());
  const E = lo.getWorldPosition(new THREE.Vector3());
  const H = hand.getWorldPosition(new THREE.Vector3());
  const T = H.clone().lerp(root.localToWorld(new THREE.Vector3(...ik.target)), ik.w);
  const P = root.localToWorld(new THREE.Vector3(...ik.pole));
  const a = S.distanceTo(E), b = E.distanceTo(H);
  const dv = T.clone().sub(S);
  const d = Math.min(Math.max(dv.length(), Math.abs(a - b) + 1e-3), a + b - 1e-3);
  dv.normalize();
  const x = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const pole = P.clone().sub(S);
  pole.sub(dv.clone().multiplyScalar(pole.dot(dv))).normalize();
  const E2 = S.clone().add(dv.clone().multiplyScalar(x)).add(pole.multiplyScalar(h));
  const rot = (bone: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3) => {
    const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize());
    const bw = bone.getWorldQuaternion(new THREE.Quaternion());
    const pw = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(pw.invert().multiply(q.multiply(bw)));
    root.updateMatrixWorld(true);
  };
  rot(up, E.clone().sub(S), E2.clone().sub(S));
  const E3 = lo.getWorldPosition(new THREE.Vector3());
  const H3 = hand.getWorldPosition(new THREE.Vector3());
  rot(lo, H3.sub(E3), T.clone().sub(E3));
};

type Props = {
  after?: (helmet: THREE.Vector3) => React.ReactNode;
  onHelmet?: (worldPos: THREE.Vector3) => void;
  tears?: [number, number];
  fog?: number;
  ikL?: IK;
  ikR?: IK;
  position?: [number, number, number];
  rotationY?: number;
  clips: ClipMix;
  pose?: Pose;
  visorGold?: number;
  headRot?: [number, number, number];
  innerLight?: number;
  showHead?: boolean;
  tint?: string;
  scale?: number;
};

export const Astronaut: React.FC<Props> = ({
  position = [0, 0, 0],
  rotationY = 0,
  clips,
  pose = {},
  visorGold = 0,
  headRot = [0, 0, 0],
  innerLight = 0.6,
  showHead = true,
  tint = "#f4f2ed",
  scale = 1,
  ikL,
  ikR,
  tears,
  fog = 0,
  onHelmet,
  after,
}) => {
  const gltf = useGLTF("Xbot.glb");
  const head = useHeadAsset();
  const rig = useMemo(() => {
    if (!gltf) return null;
    const root = skClone(gltf.scene) as THREE.Group;
    const surf = suitMat(tint, 0.035);
    const joints = suitMat("#d8d6d0", 0.045);
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        m.material = m.name.includes("Joints") ? joints : surf;
      }
    });
    const mixer = new THREE.AnimationMixer(root);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const c of gltf.animations) {
      const a = mixer.clipAction(c);
      a.play();
      a.setEffectiveWeight(0);
      actions[c.name] = a;
    }
    const bones: Record<string, THREE.Bone> = {};
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) bones[o.name.replace(/^mixamorig:?/, "")] = o as THREE.Bone;
    });
    // attachments: helmet on head, backpack on spine
    const headAnchor = new THREE.Group();
    const backAnchor = new THREE.Group();
    const chestAnchor = new THREE.Group();
    bones.Head.add(headAnchor);
    bones.Spine2.add(backAnchor);
    bones.Spine2.add(chestAnchor);
    root.updateMatrixWorld(true);
    const ws = new THREE.Vector3();
    bones.Head.getWorldScale(ws);
    for (const a of [backAnchor, chestAnchor]) a.scale.setScalar(1 / ws.x);
    // hide the mannequin's own head: shrink the head bone, counter-scale the helmet anchor
    bones.Head.remove(headAnchor);
    bones.Spine2.add(headAnchor);
    headAnchor.scale.setScalar(1 / ws.x);
    // place helmet centre where the head sits in rest pose
    const hw = new THREE.Vector3(0, 0.11, 0.015).applyMatrix4(bones.Head.matrixWorld.clone()
      .multiply(new THREE.Matrix4().makeScale(1 / ws.x, 1 / ws.x, 1 / ws.x)));
    bones.Head.getWorldPosition(new THREE.Vector3());
    const hl = bones.Spine2.worldToLocal(hw.clone());
    headAnchor.position.copy(hl);
    const restRel = bones.Spine2.getWorldQuaternion(new THREE.Quaternion()).invert()
      .multiply(bones.Head.getWorldQuaternion(new THREE.Quaternion()));
    backAnchor.position.set(0, -0.1 / ws.x, -0.27 / ws.x);
    chestAnchor.position.set(0, -0.02 / ws.x, 0.16 / ws.x);
    // hand/glove + boot anchors
    const extra: { bone: string; anchor: THREE.Group }[] = [];
    for (const b of ["LeftHand", "RightHand", "LeftFoot", "RightFoot", "LeftForeArm", "RightForeArm"]) {
      const g = new THREE.Group();
      g.scale.setScalar(1 / ws.x);
      bones[b].add(g);
      extra.push({ bone: b, anchor: g });
    }
    return { root, mixer, actions, bones, headAnchor, backAnchor, chestAnchor, extra, restRel };
  }, [gltf, tint]);

  if (!rig) return null;

  // ----- evaluate animation deterministically -----
  for (const a of Object.values(rig.actions)) a.setEffectiveWeight(0);
  const total = clips.reduce((s, c) => s + (c.weight ?? 1), 0) || 1;
  for (const c of clips) {
    const a = rig.actions[c.name];
    a.setEffectiveWeight((c.weight ?? 1) / total);
    a.time = c.time % a.getClip().duration;
  }
  rig.mixer.update(0);
  rig.bones.Head.scale.setScalar(0.02);
  const tmpQ = new THREE.Quaternion();
  for (const [b, [x, y, z]] of Object.entries(pose)) {
    const bone = rig.bones[b];
    if (!bone) continue;
    tmpQ.setFromEuler(new THREE.Euler(D(x), D(y), D(z), "XYZ"));
    if (b === "Hips_pos") continue;
    bone.quaternion.multiply(tmpQ);
  }
  if (pose.Hips_pos) {
    const [x, y, z] = pose.Hips_pos;
    rig.bones.Hips.position.x += x * 100;
    rig.bones.Hips.position.y += y * 100;
    rig.bones.Hips.position.z += z * 100;
  }

  if (ikL) solveArm(rig.root, rig.bones.LeftArm, rig.bones.LeftForeArm, rig.bones.LeftHand, ikL);
  if (ikR) solveArm(rig.root, rig.bones.RightArm, rig.bones.RightForeArm, rig.bones.RightHand, ikR);
  rig.root.updateMatrixWorld(true);
  const rel = rig.bones.Spine2.getWorldQuaternion(new THREE.Quaternion()).invert()
    .multiply(rig.bones.Head.getWorldQuaternion(new THREE.Quaternion()));
  const delta = rel.multiply(rig.restRel.clone().invert());
  const e = new THREE.Euler().setFromQuaternion(delta);
  const hr: [number, number, number] = [e.x + headRot[0], e.y + headRot[1], e.z + headRot[2]];
  let helmetWorld = new THREE.Vector3();
  {
    const wp = rig.headAnchor.getWorldPosition(new THREE.Vector3());
    const lp = wp.applyMatrix4(rig.root.matrixWorld.clone().invert());
    lp.multiplyScalar(scale).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotationY).add(new THREE.Vector3(...position));
    helmetWorld = lp;
    if (onHelmet) onHelmet(lp);
  }
  return (
    <>
    {after && after(helmetWorld)}
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <primitive object={rig.root} />
      <Portal target={rig.headAnchor}>
        <Helmet head={head} visorGold={visorGold} headRot={hr} innerLight={innerLight} showHead={showHead} tears={tears} fog={fog} />
      </Portal>
      <Portal target={rig.backAnchor}>
        <Backpack />
      </Portal>
      <Portal target={rig.chestAnchor}>
        <ChestBox />
      </Portal>
      {rig.extra.map(({ bone, anchor }) => (
        <Portal key={bone} target={anchor}>
          {bone.includes("Hand") ? <Glove left={bone.startsWith("Left")} /> : bone.includes("Foot") ? <Boot /> : null}
        </Portal>
      ))}
    </group>
    </>
  );
};

// render children into an existing THREE object (bone anchor)
import { createPortal } from "@react-three/fiber";
const Portal: React.FC<{ target: THREE.Object3D; children: React.ReactNode }> = ({ target, children }) =>
  createPortal(<>{children}</>, target);

const white = new THREE.MeshPhysicalMaterial({ color: "#efede7", roughness: 0.7, sheen: 0.4, normalMap: fabricNormal(), normalScale: new THREE.Vector2(0.4, 0.4) });
const hard = new THREE.MeshPhysicalMaterial({ color: "#e9e7e2", roughness: 0.45, clearcoat: 0.4 });
const grey = new THREE.MeshStandardMaterial({ color: "#6f747c", roughness: 0.5, metalness: 0.6 });
const darkM = new THREE.MeshStandardMaterial({ color: "#26282c", roughness: 0.7 });
const flag = new THREE.MeshStandardMaterial({ color: "#a8352e", roughness: 0.8 });

const Backpack = () => (
  <group>
    <mesh material={white} castShadow receiveShadow>
      <boxGeometry args={[0.46, 0.56, 0.22]} />
    </mesh>
    <mesh material={hard} position={[0, 0.33, 0]} castShadow>
      <boxGeometry args={[0.4, 0.06, 0.2]} />
    </mesh>
    <mesh material={grey} position={[0.16, 0.22, -0.11]}>
      <cylinderGeometry args={[0.025, 0.025, 0.04, 12]} />
    </mesh>
    <mesh material={darkM} position={[-0.12, 0.38, -0.02]}>
      <cylinderGeometry args={[0.006, 0.006, 0.18, 6]} />
    </mesh>
    {[-0.2, 0, 0.2].map((y) => (
      <mesh key={y} material={hard} position={[0, y, -0.112]}>
        <boxGeometry args={[0.43, 0.012, 0.01]} />
      </mesh>
    ))}
  </group>
);

const ChestBox = () => (
  <group>
    <mesh material={hard} castShadow>
      <boxGeometry args={[0.26, 0.12, 0.09]} />
    </mesh>
    {[-0.08, -0.03, 0.02, 0.07].map((x, i) => (
      <mesh key={x} material={i === 3 ? flag : grey} position={[x, 0.02, 0.048]}>
        <cylinderGeometry args={[0.012, 0.012, 0.02, 12]} />
      </mesh>
    ))}
    <mesh material={darkM} position={[0, -0.03, 0.046]}>
      <boxGeometry args={[0.18, 0.025, 0.005]} />
    </mesh>
    {/* hoses */}
    {[-1, 1].map((s) => (
      <mesh key={s} material={s < 0 ? flag : new THREE.MeshStandardMaterial({ color: "#2f5fa8", roughness: 0.6 })} position={[0.11 * s, -0.1, 0.02]} rotation={[0.3, 0, 0.2 * s]}>
        <torusGeometry args={[0.05, 0.012, 8, 16, Math.PI]} />
      </mesh>
    ))}
  </group>
);

const Glove: React.FC<{ left: boolean }> = ({ left }) => (
  <group>
    <mesh material={darkM} position={[0, 0.0, 0]} rotation={[0, 0, 0]}>
      <cylinderGeometry args={[0.048, 0.05, 0.04, 20]} />
    </mesh>
    <mesh material={white} position={[0, 0.06, 0.005]} scale={[1, 1.25, 0.62]} castShadow>
      <sphereGeometry args={[0.052, 20, 16]} />
    </mesh>
    <mesh material={darkM} position={[left ? 0.0 : 0.0, 0.085, 0.022]} scale={[1, 1.2, 0.5]}>
      <sphereGeometry args={[0.044, 16, 12]} />
    </mesh>
  </group>
);
export const Cuff = () => (
  <mesh material={grey} position={[0, 0.24, 0]} castShadow>
    <cylinderGeometry args={[0.058, 0.058, 0.035, 20]} />
  </mesh>
);
const Boot = () => (
  <group>
    <mesh material={white} position={[0, 0.02, 0.05]} scale={[1, 0.8, 1.6]} castShadow receiveShadow>
      <sphereGeometry args={[0.075, 20, 16]} />
    </mesh>
    <mesh material={darkM} position={[0, -0.04, 0.06]} castShadow>
      <boxGeometry args={[0.13, 0.04, 0.27]} />
    </mesh>
  </group>
);
