// Skinned humanoid: one mesh and one bone tree driven by the solver's 25
// joint positions. An asset supplies topology, skin and rest joints; the
// joint map says which bone each solver joint is, and every mapped solver
// segment turns its proximal bone toward its distal neighbour and scales the
// rest offsets along it to the solver's segment length, so a body of any
// proportions lands its joints on the record. The free twist about that axis
// is unobservable from joint positions, so it inherits.
import * as THREE from "three";

export type HumanoidAsset = {
  joint_names: string[];
  parents: number[];
  joints: number[][];
  vertices: number[][];
  faces: number[];
  skin_index: number[];
  skin_weight: number[];
};

export type Humanoid = {
  mesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  setPose(pose: number[][], jointNames: string[]): void;
  heightMm: number;
};

// The solver segments a body can follow: each proximal joint turns toward its
// distal neighbour. A segment drives only when both ends are mapped, so an
// asset without toes or clavicles simply drives fewer bones.
const SEGMENTS: [string, string][] = [
  ["pelvis", "spine"], ["spine", "chest"], ["chest", "neck"], ["neck", "head"],
  ["l_clavicle", "l_shoulder"], ["l_shoulder", "l_elbow"], ["l_elbow", "l_wrist"],
  ["r_clavicle", "r_shoulder"], ["r_shoulder", "r_elbow"], ["r_elbow", "r_wrist"],
  ["l_hip", "l_knee"], ["l_knee", "l_ankle"], ["l_ankle", "l_toe"],
  ["r_hip", "r_knee"], ["r_knee", "r_ankle"], ["r_ankle", "r_toe"],
];

// The record space is Z-up millimetres; human assets are Y-up metres. One
// rotation about X: (x, y, z) -> (x, z, -y).
export const toYUp = (p: number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[2], -p[1]);

const IDENTITY = new THREE.Quaternion();

export function createHumanoid(asset: HumanoidAsset, jointMap: Record<string, string>, color: number, opacity = 1): Humanoid {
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
  mesh.name = "humanoid";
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
  // The bind inverses are the pristine map; each pose rewrites a driven
  // bone's inverse as bind⁻¹ × stretch (see setPose).
  const bindInverses = skeleton.boneInverses.map((m) => m.clone());
  const stretch = new THREE.Matrix4();

  const boneIndex = new Map<string, number>();
  asset.joint_names.forEach((name, i) => boneIndex.set(name, i));
  const drives = SEGMENTS.flatMap(([sa, sb]) => {
    const a = jointMap[sa], b = jointMap[sb];
    if (!a || !b) return [];
    const i = boneIndex.get(a), d = boneIndex.get(b);
    if (i === undefined || d === undefined) throw new Error(`Humanoid joint missing: ${a} / ${b}`);
    return [{ i, d, restDir: rest[d].clone().sub(rest[i]).normalize() }];
  });
  const driveOf = new Map(drives.map((dr) => [dr.i, dr]));

  // The pelvis is the one joint whose twist the record can see: the hip line
  // lies in it too. The root is set from a full basis (hip line across,
  // pelvis->spine up) instead of a shortest arc, so the mesh faces the same
  // way as the skeleton; every child still inherits below it.
  const pelvis = jointMap.pelvis ? boneIndex.get(jointMap.pelvis) : undefined;
  const spine = jointMap.spine ? boneIndex.get(jointMap.spine) : undefined;
  const lHip = jointMap.l_hip ? boneIndex.get(jointMap.l_hip) : undefined;
  const rHip = jointMap.r_hip ? boneIndex.get(jointMap.r_hip) : undefined;
  const rootAt = [pelvis, spine, lHip, rHip].every((v) => v !== undefined)
    ? { root: pelvis!, spine: spine!, lHip: lHip!, rHip: rHip! }
    : null;
  const restBasisInv = new THREE.Matrix4();
  if (rootAt) {
    const up = rest[rootAt.spine].clone().sub(rest[rootAt.root]).normalize();
    const right = rest[rootAt.rHip].clone().sub(rest[rootAt.lHip]);
    right.addScaledVector(up, -right.dot(up)).normalize();
    restBasisInv.makeBasis(right, up, new THREE.Vector3().crossVectors(right, up)).transpose();
  }

  const heightMm = (() => {
    let lo = Infinity, hi = -Infinity;
    for (const v of asset.vertices) { lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); }
    return (hi - lo) * 1000;
  })();

  const W: THREE.Quaternion[] = Array.from({ length: n }, () => new THREE.Quaternion());
  const targets = new Array<THREE.Vector3 | null>(n).fill(null);
  const restOffset = bones.map((b) => b.position.clone());
  const worldPos = Array.from({ length: n }, () => new THREE.Vector3());
  const want = new THREE.Vector3();
  const restWorld = new THREE.Vector3();
  const swing = new THREE.Quaternion();
  const invQ = new THREE.Quaternion();
  const rootUp = new THREE.Vector3();
  const rootRight = new THREE.Vector3();
  const rootBack = new THREE.Vector3();
  const rootBasis = new THREE.Matrix4();
  const rootQ = new THREE.Quaternion();

  function setPose(pose: number[][], jointNames: string[]): void {
    for (let i = 0; i < n; i++) targets[i] = null;
    for (let j = 0; j < pose.length; j++) {
      const sm = jointMap[jointNames[j] ?? ""];
      if (!sm || !pose[j]) continue;
      const i = boneIndex.get(sm);
      if (i !== undefined) targets[i] = toYUp(pose[j]);
    }
    let hasRoot = false;
    if (rootAt && targets[rootAt.root] && targets[rootAt.spine] && targets[rootAt.lHip] && targets[rootAt.rHip]) {
      rootUp.copy(targets[rootAt.spine]!).sub(targets[rootAt.root]!).normalize();
      rootRight.copy(targets[rootAt.rHip]!).sub(targets[rootAt.lHip]!).addScaledVector(rootUp, -rootRight.dot(rootUp));
      if (rootRight.lengthSq() > 1e-8) {
        rootRight.normalize();
        rootBack.crossVectors(rootRight, rootUp);
        rootBasis.makeBasis(rootRight, rootUp, rootBack);
        rootQ.setFromRotationMatrix(rootBasis.multiply(restBasisInv));
        hasRoot = true;
      }
    }
    // Tree order: every joint's world orientation is fixed before its
    // children read it. A driven joint swings from where the parent already
    // points it onto the solver segment, so the twist about that segment
    // inherits down the chain instead of resetting to a shortest arc at every
    // bone; undriven joints inherit outright.
    for (let i = 0; i < n; i++) {
      const p = parentOf(i);
      const parentQ = p >= 0 ? W[p] : IDENTITY;
      const dr = driveOf.get(i);
      if (i === rootAt?.root && hasRoot) {
        W[i].copy(rootQ);
      } else if (dr && targets[i] && targets[dr.d]) {
        want.copy(targets[dr.d]!).sub(targets[i]!).normalize();
        restWorld.copy(dr.restDir).applyQuaternion(parentQ);
        swing.setFromUnitVectors(restWorld, want);
        W[i].copy(swing).multiply(parentQ);
      } else {
        W[i].copy(parentQ);
      }
      bones[i].quaternion.copy(parentQ).invert().multiply(W[i]);
    }
    // Positions after orientations: a mapped joint sits exactly on its solver
    // point, an unmapped bone hangs off its parent at the rest offset. Every
    // branch (clavicles, hips) lands without a per-segment special case, and
    // a joint shared by two segments is one placement, not two scales.
    for (let i = 0; i < n; i++) {
      const p = parentOf(i);
      const t = targets[i];
      if (p < 0) {
        if (t) worldPos[i].copy(t);
        else worldPos[i].set(0, 0, 0);
        bones[i].position.copy(worldPos[i]);
        continue;
      }
      if (t) worldPos[i].copy(t);
      else worldPos[i].copy(restOffset[i]).applyQuaternion(W[p]).add(worldPos[p]);
      invQ.copy(W[p]).invert();
      bones[i].position.copy(worldPos[i]).sub(worldPos[p]).applyQuaternion(invQ);
    }
    bones[0].updateMatrixWorld(true);
    // A rigid map sends every rest point at u along the bone to u along the
    // posed segment, so the mesh's span and the record's difference lands all
    // at the joint as a pinch. Stretching the map along the rest axis by the
    // length ratio sends u to u × pose/rest instead: the same endpoints, the
    // difference spread over the span. The scale sits in the per-bone bind
    // inverse, which children never inherit, so no child offset needs
    // compensating and no other bone's skin sees it.
    for (const dr of driveOf.values()) {
      const inv = skeleton.boneInverses[dr.i];
      inv.copy(bindInverses[dr.i]);
      const ti = targets[dr.i], td = targets[dr.d];
      if (!ti || !td) continue;
      const restLen = rest[dr.d].distanceTo(rest[dr.i]);
      const poseLen = ti.distanceTo(td);
      if (restLen < 1e-6 || poseLen < 1e-6) continue;
      const s = THREE.MathUtils.clamp(poseLen / restLen, 0.5, 2);
      if (Math.abs(s - 1) < 1e-6) continue;
      // Q(p) = h + s (p - h) along a: the head must stay fixed, so the
      // stretch pivots at the bone's rest world head, not at the origin.
      const k = s - 1;
      const a = dr.restDir;
      const h = rest[dr.i];
      stretch.set(
        1 + k * a.x * a.x, k * a.x * a.y, k * a.x * a.z, 0,
        k * a.y * a.x, 1 + k * a.y * a.y, k * a.y * a.z, 0,
        k * a.z * a.x, k * a.z * a.y, 1 + k * a.z * a.z, 0,
        0, 0, 0, 1,
      );
      stretch.premultiply(new THREE.Matrix4().makeTranslation(h.x, h.y, h.z));
      stretch.multiply(new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z));
      inv.multiply(stretch);
    }
    skeleton.update();
  }

  return { mesh, bones, setPose, heightMm };
}
