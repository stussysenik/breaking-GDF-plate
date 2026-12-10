// SMPL-X body: a skinned human mesh driven by the solver's 25 joint positions.
// The asset is the exported neutral template (see scripts/export-smplx.py):
// vertices, faces, top-4 skin weights, rest joints and the joint tree. Each
// frame maps the solver pose onto the SMPL-X joint tree as bone directions,
// then Linear Blend Skinning does the rest on the GPU.
import * as THREE from "three";
import neutralData from "../assets/smplx-neutral.json";
import femaleData from "../assets/smplx-female.json";
import maleData from "../assets/smplx-male.json";

type SmplxAsset = {
  joint_names: string[];
  parents: number[];
  joints: number[][];
  vertices: number[][];
  faces: number[];
  skin_index: number[];
  skin_weight: number[];
};

// The SMPL-X family shares one topology: the model id only swaps the template
// shape, so the bones, skin indices and joint map are identical across them.
export type BodyModelId = "neutral" | "female" | "male";
export const ASSETS: Record<BodyModelId, SmplxAsset> = {
  neutral: neutralData as SmplxAsset,
  female: femaleData as SmplxAsset,
  male: maleData as SmplxAsset,
};
export const BODY_MODELS: { id: BodyModelId; label: string }[] = [
  { id: "neutral", label: "Neutral" },
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
];

// Solver joint -> SMPL-X joint, limited to what a direction can constrain.
// The solver's 25 joints are the only pose evidence; unmapped joints (spine2,
// fingers, face) inherit their parent's orientation.
export const JOINT_MAP: Record<string, string> = {
  pelvis: "Pelvis",
  spine: "Spine1",
  chest: "Spine3",
  neck: "Neck",
  head: "Head",
  l_clavicle: "L_Collar",
  l_shoulder: "L_Shoulder",
  l_elbow: "L_Elbow",
  l_wrist: "L_Wrist",
  r_clavicle: "R_Collar",
  r_shoulder: "R_Shoulder",
  r_elbow: "R_Elbow",
  r_wrist: "R_Wrist",
  l_hip: "L_Hip",
  l_knee: "L_Knee",
  l_ankle: "L_Ankle",
  l_toe: "L_Foot",
  r_hip: "R_Hip",
  r_knee: "R_Knee",
  r_ankle: "R_Ankle",
  r_toe: "R_Foot",
};

// Direction constraints: the segment from SMPL-X joint A toward joint B is
// aligned with the solver segment sa->sb. A joint's orientation drives the
// segments to its descendants, so each proximal joint appears once; the free
// twist about the axis is unobservable from joint positions.
const DRIVES: [string, string, string, string][] = [
  ["Pelvis", "Spine1", "pelvis", "spine"],
  ["Spine1", "Spine3", "spine", "chest"],
  ["Spine3", "Neck", "chest", "neck"],
  ["Neck", "Head", "neck", "head"],
  ["L_Collar", "L_Shoulder", "l_clavicle", "l_shoulder"],
  ["L_Shoulder", "L_Elbow", "l_shoulder", "l_elbow"],
  ["L_Elbow", "L_Wrist", "l_elbow", "l_wrist"],
  ["R_Collar", "R_Shoulder", "r_clavicle", "r_shoulder"],
  ["R_Shoulder", "R_Elbow", "r_shoulder", "r_elbow"],
  ["R_Elbow", "R_Wrist", "r_elbow", "r_wrist"],
  ["L_Hip", "L_Knee", "l_hip", "l_knee"],
  ["L_Knee", "L_Ankle", "l_knee", "l_ankle"],
  ["L_Ankle", "L_Foot", "l_ankle", "l_toe"],
  ["R_Hip", "R_Knee", "r_hip", "r_knee"],
  ["R_Knee", "R_Ankle", "r_knee", "r_ankle"],
  ["R_Ankle", "R_Foot", "r_ankle", "r_toe"],
];

// The record space is Z-up millimetres; SMPL-X is Y-up metres. One rotation
// about X: (x, y, z) -> (x, z, -y).
export const toSmplx = (p: number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[2], -p[1]);

export type SmplxBody = {
  mesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  setPose(pose: number[][], jointNames: string[]): void;
  heightMm: number;
};

export function createSmplx(color: number, opacity = 1, model: BodyModelId = "neutral"): SmplxBody {
  const asset = ASSETS[model];
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array(asset.vertices.length * 3);
  for (let i = 0; i < asset.vertices.length; i++) {
    verts[i * 3] = asset.vertices[i][0] * 1000;
    verts[i * 3 + 1] = asset.vertices[i][1] * 1000;
    verts[i * 3 + 2] = asset.vertices[i][2] * 1000;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(asset.faces), 1));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(asset.skin_index), 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(new Float32Array(asset.skin_weight), 4));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.7, metalness: 0.02,
    transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
  });
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.name = "smplx";
  mesh.frustumCulled = false;

  const n = asset.parents.length;
  const bones: THREE.Bone[] = [];
  for (let i = 0; i < n; i++) {
    const b = new THREE.Bone();
    b.name = asset.joint_names[i] ?? `joint_${i}`;
    bones.push(b);
  }
  const rest = asset.joints.map((j) => new THREE.Vector3(j[0] * 1000, j[1] * 1000, j[2] * 1000));
  const parentOf = (i: number) => {
    const p = asset.parents[i];
    return p >= 0 && p < n && p !== i ? p : -1;
  };
  for (let i = 0; i < n; i++) {
    const p = parentOf(i);
    if (p >= 0) {
      bones[i].position.copy(rest[i]).sub(rest[p]);
      bones[p].add(bones[i]);
    } else {
      bones[i].position.copy(rest[i]);
      mesh.add(bones[i]);
    }
  }
  // Bind at the rest pose: the skeleton's inverses come from the bones'
  // world matrices, so they must be current before bind().
  mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);

  const smIndex = new Map<string, number>();
  asset.joint_names.forEach((name, i) => smIndex.set(name, i));
  const drives = DRIVES.map(([a, b, sa, sb]) => {
    const i = smIndex.get(a), d = smIndex.get(b);
    if (i === undefined || d === undefined) throw new Error(`SMPL-X joint missing: ${a} / ${b}`);
    return { i, d, sa, sb, restDir: rest[d].clone().sub(rest[i]).normalize() };
  });
  const driveOf = new Map(drives.map((dr) => [dr.i, dr]));

  const heightMm = (() => {
    let lo = Infinity, hi = -Infinity;
    for (const v of asset.vertices) { lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); }
    return (hi - lo) * 1000;
  })();

  const W: THREE.Quaternion[] = Array.from({ length: n }, () => new THREE.Quaternion());
  const targets = new Array<THREE.Vector3 | null>(n).fill(null);
  const want = new THREE.Vector3();
  const q = new THREE.Quaternion();

  function setPose(pose: number[][], jointNames: string[]): void {
    for (let i = 0; i < n; i++) targets[i] = null;
    for (let j = 0; j < pose.length; j++) {
      const sm = JOINT_MAP[jointNames[j] ?? ""];
      if (!sm || !pose[j]) continue;
      const i = smIndex.get(sm);
      if (i !== undefined) targets[i] = toSmplx(pose[j]);
    }
    bones[0].position.copy(targets[0] ?? new THREE.Vector3());
    // Tree order: every joint's world orientation is fixed before its
    // children read it. A driven joint turns its rest segment onto the
    // solver segment; the rest inherit.
    for (let i = 0; i < n; i++) {
      const p = parentOf(i);
      const parentQ = p >= 0 ? W[p] : IDENTITY;
      const dr = driveOf.get(i);
      if (dr && targets[i] && targets[dr.d]) {
        want.copy(targets[dr.d]!).sub(targets[i]!).normalize();
        W[i].setFromUnitVectors(dr.restDir, want);
      } else {
        W[i].copy(parentQ);
      }
      bones[i].quaternion.copy(parentQ).invert().multiply(W[i]);
    }
    bones[0].updateMatrixWorld(true);
  }

  return { mesh, bones, setPose, heightMm };
}

const IDENTITY = new THREE.Quaternion();

export const smplxAsset = ASSETS.neutral;
