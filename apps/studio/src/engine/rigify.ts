// Rigify basic rig: the humanoid deform chain of the local Blender metarig,
// posed by the solver's 25 joints. Two layers share one pose: the anatomical
// skeleton (bones, joints, skull) and the athletic mannequin (tapered limbs,
// joint spheres, head, chest, pelvis). The rig's rest proportions split each
// solver segment between the bones that share it; directions and lengths come
// from the record, so the rig dances on the same evidence as the SMPL-X body.
import * as THREE from "three";
import rigifyData from "../assets/rigify-human.json";
import { LIMB_KEYS, type Activation, type LimbKey } from "./activation";

type RigifyJoint = { name: string; parent: string | null; head: number[]; tail: number[] };

// The humanoid deform chain, parents first. The metarig interleaves twist
// bones (.001) that are not drawn; their length is folded into the bone above.
const KEEP = [
  "spine", "spine.001", "spine.002", "spine.003", "spine.004", "spine.005", "spine.006",
  "shoulder.L", "upper_arm.L", "forearm.L", "hand.L",
  "shoulder.R", "upper_arm.R", "forearm.R", "hand.R",
  "thigh.L", "shin.L", "foot.L", "toe.L",
  "thigh.R", "shin.R", "foot.R", "toe.R",
];

// Which solver segment each bone points along. The solver has five spine
// points where rigify has seven bones, so neighbouring bones share a segment
// and split it by the rig's own rest proportions.
export const DRIVE: Record<string, [string, string]> = {
  spine: ["pelvis", "spine"],
  "spine.001": ["spine", "chest"],
  "spine.002": ["spine", "chest"],
  "spine.003": ["chest", "neck"],
  "spine.004": ["chest", "neck"],
  "spine.005": ["neck", "head"],
  "spine.006": ["neck", "head"],
  "shoulder.L": ["l_clavicle", "l_shoulder"],
  "upper_arm.L": ["l_shoulder", "l_elbow"],
  "forearm.L": ["l_elbow", "l_wrist"],
  "hand.L": ["l_elbow", "l_wrist"],
  "shoulder.R": ["r_clavicle", "r_shoulder"],
  "upper_arm.R": ["r_shoulder", "r_elbow"],
  "forearm.R": ["r_elbow", "r_wrist"],
  "hand.R": ["r_elbow", "r_wrist"],
  "thigh.L": ["l_hip", "l_knee"],
  "shin.L": ["l_knee", "l_ankle"],
  "foot.L": ["l_ankle", "l_toe"],
  "toe.L": ["l_ankle", "l_toe"],
  "thigh.R": ["r_hip", "r_knee"],
  "shin.R": ["r_knee", "r_ankle"],
  "foot.R": ["r_ankle", "r_toe"],
  "toe.R": ["r_ankle", "r_toe"],
};

// Leaves run past the last solver joint by the rig's own hand/foot length,
// continuing the segment direction (the solver has no fingertip).
const LEAF = new Set(["hand.L", "hand.R", "toe.L", "toe.R"]);

// Mannequin segments: radius at the bone head and tail in millimetres, tuned
// for a lean athletic build. Every volume is centred on its bone; nothing is
// offset sideways, so the figure stays symmetric whatever way it turns.
const LIMBS: { bone: string; r0: number; r1: number; t0?: number; t1?: number; sx?: number; sz?: number }[] = [
  { bone: "spine", r0: 118, r1: 112, sz: 0.7 },
  { bone: "spine.001", r0: 112, r1: 120, sz: 0.68 },
  { bone: "spine.002", r0: 120, r1: 136, sz: 0.7 },
  { bone: "spine.003", r0: 136, r1: 142, sz: 0.68 },
  // The top of the chest tapers into the neck: its end cap must fit inside the
  // neck-base sphere (r 50), or it reads as a flat collar disc around the neck.
  { bone: "spine.004", r0: 142, r1: 48, sz: 0.6 },
  { bone: "spine.005", r0: 46, r1: 40 },
  { bone: "shoulder.L", r0: 34, r1: 52, t0: 0.15 },
  { bone: "shoulder.R", r0: 34, r1: 52, t0: 0.15 },
  { bone: "upper_arm.L", r0: 52, r1: 36 },
  { bone: "upper_arm.R", r0: 52, r1: 36 },
  { bone: "forearm.L", r0: 40, r1: 22 },
  { bone: "forearm.R", r0: 40, r1: 22 },
  { bone: "hand.L", r0: 22, r1: 12, sz: 0.55 },
  { bone: "hand.R", r0: 22, r1: 12, sz: 0.55 },
  { bone: "thigh.L", r0: 80, r1: 52 },
  { bone: "thigh.R", r0: 80, r1: 52 },
  { bone: "shin.L", r0: 48, r1: 26 },
  { bone: "shin.R", r0: 48, r1: 26 },
  { bone: "foot.L", r0: 28, r1: 16, sz: 0.7 },
  { bone: "foot.R", r0: 28, r1: 16, sz: 0.7 },
  // The toe continues the foot: same cross-section, and it starts inside the
  // foot so the two ends overlap instead of meeting as a ringed step.
  { bone: "toe.L", r0: 16, r1: 12, t0: -0.2, sz: 0.7 },
  { bone: "toe.R", r0: 16, r1: 12, t0: -0.2, sz: 0.7 },
];

// Joint spheres, radius in millimetres at the bone head.
const JOINTS: { bone: string; r: number }[] = [
  { bone: "spine.005", r: 50 },   // neck base
  { bone: "upper_arm.L", r: 54 },
  { bone: "upper_arm.R", r: 54 },
  { bone: "forearm.L", r: 36 },
  { bone: "forearm.R", r: 36 },
  { bone: "hand.L", r: 24 },
  { bone: "hand.R", r: 24 },
  { bone: "thigh.L", r: 78 },
  { bone: "thigh.R", r: 78 },
  { bone: "shin.L", r: 48 },
  { bone: "shin.R", r: 48 },
  { bone: "foot.L", r: 28 },
  { bone: "foot.R", r: 28 },
];

// Torso volumes, axis-centred: chest over the ribcage, pelvis over the hips.
const TORSO: { bone: string; t: number; r: [number, number, number] }[] = [
  { bone: "spine.003", t: 0.45, r: [128, 150, 84] },  // ribcage
  { bone: "spine", t: 0.3, r: [118, 96, 76] },        // pelvis
];

// Which contact limb each mannequin bone belongs to: activation is a share of
// the plate load, and a limb's volume grows with its share. Torso and head
// belong to no limb and stay at rest.
const LIMB_BONES: Record<LimbKey, string[]> = {
  l_hand: ["shoulder.L", "upper_arm.L", "forearm.L", "hand.L"],
  r_hand: ["shoulder.R", "upper_arm.R", "forearm.R", "hand.R"],
  l_leg: ["thigh.L", "shin.L", "foot.L", "toe.L"],
  r_leg: ["thigh.R", "shin.R", "foot.R", "toe.R"],
};
const BONE_LIMB = new Map<string, LimbKey>(
  LIMB_KEYS.flatMap((k) => LIMB_BONES[k].map((b) => [b, k] as [string, LimbKey])),
);
// A full share grows a limb's cross-section by half; rest is 1x.
const ACTIVATION_GAIN = 0.5;

const UP = new THREE.Vector3(0, 1, 0);

export type RigifyRig = {
  group: THREE.Group;
  names: string[];
  setPose(pose: number[][], jointNames: string[]): void;
  setColor(color: number): void;
  setSkin(color: number): void;
  setMuscles(on: boolean): void;
  setSkeleton(on: boolean): void;
  muscles(): boolean;
  setActivation(a: Activation | null): void;
  posed(name: string): { head: THREE.Vector3; tail: THREE.Vector3 } | null;
};

export function createRigify(color: number, skin: number): RigifyRig {
  const joints = new Map((rigifyData.joints as RigifyJoint[]).map((j) => [j.name, j]));
  const lengthOf = (j: RigifyJoint) => new THREE.Vector3(...j.tail).sub(new THREE.Vector3(...j.head)).length() * 1000;
  // Full rest length: the metarig's twist bones sit between the chain bones,
  // so a kept bone owns its own span plus any single-child unkept tail.
  const kept = new Set(KEEP);
  const kids = new Map<string, string[]>();
  for (const j of rigifyData.joints as RigifyJoint[]) {
    if (!j.parent) continue;
    if (!kids.has(j.parent)) kids.set(j.parent, []);
    kids.get(j.parent)!.push(j.name);
  }
  const rest = new Map<string, number>();
  for (const name of KEEP) {
    let len = lengthOf(joints.get(name)!);
    let cur = name;
    for (;;) {
      const next = (kids.get(cur) ?? []).filter((k) => !kept.has(k));
      if (next.length !== 1) break;
      cur = next[0];
      len += lengthOf(joints.get(cur)!);
    }
    rest.set(name, len);
  }
  // Nearest kept ancestor, for the leaf bones only.
  const parentOf = new Map<string, string | null>();
  for (const name of KEEP) {
    let p = joints.get(name)?.parent ?? null;
    while (p && !kept.has(p)) p = joints.get(p)?.parent ?? null;
    parentOf.set(name, p);
  }
  // Bones sharing a solver segment tile it in rig order, by rest proportion.
  const groups = new Map<string, string[]>();
  for (const name of KEEP) {
    if (LEAF.has(name)) continue;
    const key = DRIVE[name].join(">");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(name);
  }
  const spanOf = new Map<string, [number, number]>();
  for (const names of groups.values()) {
    const total = names.reduce((s, n) => s + rest.get(n)!, 0);
    let cursor = 0;
    for (const n of names) {
      const a = cursor / total;
      cursor += rest.get(n)!;
      spanOf.set(n, [a, cursor / total]);
    }
  }

  const group = new THREE.Group();
  const skelG = new THREE.Group();
  const muscleG = new THREE.Group();
  muscleG.visible = false;
  group.add(skelG, muscleG);

  // Skeleton layer: bone lines, joint points, skull. Depth-free and drawn last:
  // the overlay must read over a mesh body too, where the bones sit inside it.
  // Left and right are tinted apart so a tangled freeze still says which limb
  // is which; the tint is light so a custom skeleton colour stays itself.
  const LEFT = new THREE.Color(0x5b8cff);
  const RIGHT = new THREE.Color(0xff8a4c);
  const SKEL_TINT = 0.18;
  const sideOf = (name: string) => (name.endsWith(".L") ? "L" : name.endsWith(".R") ? "R" : "C");
  const tint = (hex: number, side: string) => {
    const c = new THREE.Color(hex);
    if (side === "L") c.lerp(LEFT, SKEL_TINT);
    else if (side === "R") c.lerp(RIGHT, SKEL_TINT);
    return c;
  };
  const lineGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(KEEP.length * 6);
  lineGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const lineColors = new Float32Array(KEEP.length * 6);
  KEEP.forEach((name, i) => {
    const c = tint(color, sideOf(name));
    for (let v = 0; v < 2; v++) lineColors.set([c.r, c.g, c.b], i * 6 + v * 3);
  });
  lineGeo.setAttribute("color", new THREE.BufferAttribute(lineColors, 3));
  const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false });
  skelG.add(new THREE.LineSegments(lineGeo, lineMat));
  const dotMats = new Map<string, THREE.MeshStandardMaterial>();
  const dotMat = (name: string) => {
    const side = sideOf(name);
    let m = dotMats.get(side);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: tint(color, side), roughness: 0.55, metalness: 0.05, transparent: true, depthTest: false, depthWrite: false });
      dotMats.set(side, m);
    }
    return m;
  };
  // The skull is an orientation cue, not a mask over the neck: translucent and
  // smaller than the mannequin's head so the shoulder line stays readable.
  const skullMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), skullMat);
  skull.scale.set(70, 80, 74);
  skelG.add(skull);
  const skelDots = KEEP.map((bone) => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(15, 10, 8), dotMat(bone));
    dot.userData.bone = bone;
    skelG.add(dot);
    return dot;
  });
  skelG.traverse((o) => { o.renderOrder = 2; });

  // Mannequin layer: one skin material per side, many primitives, transforms
  // updated in place per pose so playback never rebuilds geometry. Left and
  // right sit a shade apart (the skeleton's tint at a fraction) so a turned
  // figure still reads which limb is which without colouring the body.
  const BODY_TINT = 0.15;
  const skinColor = (hex: number, side: string) => {
    const c = new THREE.Color(hex);
    if (side === "L") c.lerp(LEFT, BODY_TINT);
    else if (side === "R") c.lerp(RIGHT, BODY_TINT);
    return c;
  };
  const skinMats = new Map<string, THREE.MeshStandardMaterial>();
  for (const side of ["C", "L", "R"]) {
    skinMats.set(side, new THREE.MeshStandardMaterial({ color: skinColor(skin, side), roughness: 0.62, metalness: 0.02 }));
  }
  const skinMat = (bone: string) => skinMats.get(sideOf(bone))!;
  // Per-limb activation multipliers, 1 at rest. They scale a limb's
  // cross-section only; the posed length stays the bone's.
  const mul = new Map<LimbKey, number>(LIMB_KEYS.map((k) => [k, 1]));
  const limbScale = (bone: string) => {
    const g = BONE_LIMB.get(bone);
    return g ? mul.get(g)! : 1;
  };
  const limbs = LIMBS.map((m) => {
    const t0 = m.t0 ?? 0, t1 = m.t1 ?? 1;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(m.r1, m.r0, 1, 16, 1), skinMat(m.bone));
    mesh.name = `muscle:${m.bone}`;
    mesh.scale.x = m.sx ?? 1;
    mesh.scale.z = m.sz ?? 1;
    muscleG.add(mesh);
    return { ...m, t0, t1, mesh };
  });
  const jointSpheres = JOINTS.map((j) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skinMat(j.bone));
    muscleG.add(mesh);
    return { ...j, mesh };
  });
  const torsos = TORSO.map((t) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), skinMat(t.bone));
    muscleG.add(mesh);
    return { ...t, mesh };
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), skinMat("spine.006"));
  head.scale.set(84, 96, 88);
  muscleG.add(head);

  const heads = new Map<string, THREE.Vector3>();
  const tails = new Map<string, THREE.Vector3>();
  const q = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  const spanV = new THREE.Vector3();
  const mid = new THREE.Vector3();

  function align(mesh: THREE.Mesh, headV: THREE.Vector3, tailV: THREE.Vector3) {
    spanV.copy(tailV).sub(headV);
    dir.copy(spanV).normalize();
    q.setFromUnitVectors(UP, dir);
    mesh.quaternion.copy(q);
    return spanV.length();
  }

  function place(mesh: THREE.Mesh, headV: THREE.Vector3, tailV: THREE.Vector3, t0: number, t1: number) {
    const len = align(mesh, headV, tailV);
    mid.copy(headV).addScaledVector(dir, ((t0 + t1) / 2) * len);
    mesh.position.copy(mid);
    mesh.scale.y = (t1 - t0) * len;
  }

  function setPose(pose: number[][], jointNames: string[]) {
    const at = (name: string) => {
      const i = jointNames.indexOf(name);
      return i >= 0 ? (pose[i] ?? null) : null;
    };
    KEEP.forEach((name, i) => {
      const [a, b] = DRIVE[name];
      const pa = at(a), pb = at(b);
      const segment = pa && pb ? new THREE.Vector3(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) : new THREE.Vector3(0, 0, 1);
      const d = segment.clone().normalize();
      let headV: THREE.Vector3;
      let tailV: THREE.Vector3;
      if (LEAF.has(name)) {
        headV = tails.get(parentOf.get(name) ?? "")?.clone() ?? new THREE.Vector3();
        tailV = headV.clone().addScaledVector(d, rest.get(name)!);
      } else {
        const [t0, t1] = spanOf.get(name)!;
        headV = (pa ? new THREE.Vector3(...pa) : new THREE.Vector3()).addScaledVector(segment, t0);
        tailV = (pa ? new THREE.Vector3(...pa) : new THREE.Vector3()).addScaledVector(segment, t1);
      }
      heads.set(name, headV);
      tails.set(name, tailV);
      positions.set([headV.x, headV.y, headV.z, tailV.x, tailV.y, tailV.z], i * 6);
    });
    (lineGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;

    const headAt = heads.get("spine.006") ?? new THREE.Vector3();
    skull.position.copy(headAt);
    for (const dot of skelDots) dot.position.copy(heads.get(dot.userData.bone as string) ?? new THREE.Vector3());

    head.position.copy(headAt);
    for (const m of limbs) {
      const h = heads.get(m.bone), t = tails.get(m.bone);
      if (h && t) place(m.mesh, h, t, m.t0, m.t1);
    }
    for (const j of jointSpheres) {
      const h = heads.get(j.bone);
      if (!h) continue;
      j.mesh.position.copy(h);
      j.mesh.scale.setScalar(j.r * limbScale(j.bone));
    }
    for (const t of torsos) {
      const h = heads.get(t.bone), tl = tails.get(t.bone);
      if (!h || !tl) continue;
      align(t.mesh, h, tl);
      t.mesh.position.copy(h).addScaledVector(dir, t.t * spanV.length());
      t.mesh.scale.set(t.r[0], t.r[1], t.r[2]);
    }
  }

  function setColor(hex: number) {
    KEEP.forEach((name, i) => {
      const c = tint(hex, sideOf(name));
      lineColors.set([c.r, c.g, c.b], i * 6);
      lineColors.set([c.r, c.g, c.b], i * 6 + 3);
    });
    (lineGeo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    for (const [side, m] of dotMats) m.color.copy(tint(hex, side));
    skullMat.color.setHex(hex);
  }

  return {
    group,
    names: KEEP,
    setPose,
    setColor,
    setSkin: (hex: number) => {
      for (const [side, m] of skinMats) m.color.copy(skinColor(hex, side));
    },
    setMuscles: (on: boolean) => {
      muscleG.visible = on;
    },
    setSkeleton: (on: boolean) => {
      skelG.visible = on;
    },
    muscles: () => muscleG.visible,
    // Shares arrive already normalised per limb; null is rest. The next pose
    // re-reads the multipliers for the joint spheres, the limb meshes here.
    setActivation: (a: Activation | null) => {
      for (const k of LIMB_KEYS) mul.set(k, 1 + ACTIVATION_GAIN * (a?.[k] ?? 0));
      for (const m of limbs) {
        const f = limbScale(m.bone);
        m.mesh.scale.x = (m.sx ?? 1) * f;
        m.mesh.scale.z = (m.sz ?? 1) * f;
      }
    },
    posed: (name) => {
      const headV = heads.get(name), tailV = tails.get(name);
      return headV && tailV ? { head: headV, tail: tailV } : null;
    },
  };
}
