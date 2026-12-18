// The 3D rig stage for a multiview bundle: MediaPipe Pose's 33 landmarks are
// triangulated between the two views and mapped onto the solver's 25-joint
// rig. RIG25 and RIG_BONES mirror packages/bf/src/bf/rig.py and are pinned
// against it by test/mvrig.test.ts; a mapping row is a weighted mean, so a rig
// joint is only as good as its sources - it exists when all of them
// triangulate, and it carries the worst of their residuals.
//
// Scale: a two-view bundle fixes 3D up to the baseline, so the rig's shape is
// measured and its size is not. Nothing here is a metric claim.
import type { MvInstant } from "../../../../packages/contracts/src/index";
import {
  asMat3,
  asMat4,
  cameraCentre,
  jointVisible,
  planePoint,
  type Mat3,
  type Mat4,
  type Vec3,
} from "./multiview.ts";

export class MvRigError extends Error {
  readonly field: string;

  constructor(field: string, detail: string) {
    super(`mv-rig refused: ${field} ${detail}`);
    this.name = "MvRigError";
    this.field = field;
  }
}

// MediaPipe Pose landmark order, from the Pose Landmarker docs (33 landmarks).
export const MP33: readonly string[] = [
  "nose",
  "left_eye_inner", "left_eye", "left_eye_outer",
  "right_eye_inner", "right_eye", "right_eye_outer",
  "left_ear", "right_ear",
  "mouth_left", "mouth_right",
  "left_shoulder", "right_shoulder",
  "left_elbow", "right_elbow",
  "left_wrist", "right_wrist",
  "left_pinky", "right_pinky",
  "left_index", "right_index",
  "left_thumb", "right_thumb",
  "left_hip", "right_hip",
  "left_knee", "right_knee",
  "left_ankle", "right_ankle",
  "left_heel", "right_heel",
  "left_foot_index", "right_foot_index",
];

// The solver's rig, in its own order: rig.py JOINTS.
export const RIG25: readonly string[] = [
  "pelvis", "spine", "chest", "neck", "head",
  "l_clavicle", "l_shoulder", "l_elbow", "l_wrist", "l_hand",
  "r_clavicle", "r_shoulder", "r_elbow", "r_wrist", "r_hand",
  "l_hip", "l_knee", "l_ankle", "l_heel", "l_toe",
  "r_hip", "r_knee", "r_ankle", "r_heel", "r_toe",
];

// rig.py BONES, by name.
export const RIG_BONES: readonly (readonly [string, string])[] = [
  ["pelvis", "spine"], ["spine", "chest"], ["chest", "neck"], ["neck", "head"],
  ["chest", "l_clavicle"], ["l_clavicle", "l_shoulder"], ["l_shoulder", "l_elbow"], ["l_elbow", "l_wrist"], ["l_wrist", "l_hand"],
  ["chest", "r_clavicle"], ["r_clavicle", "r_shoulder"], ["r_shoulder", "r_elbow"], ["r_elbow", "r_wrist"], ["r_wrist", "r_hand"],
  ["pelvis", "l_hip"], ["l_hip", "l_knee"], ["l_knee", "l_ankle"], ["l_ankle", "l_heel"], ["l_ankle", "l_toe"],
  ["pelvis", "r_hip"], ["r_hip", "r_knee"], ["r_knee", "r_ankle"], ["r_ankle", "r_heel"], ["r_ankle", "r_toe"],
];

// Body-only MediaPipe topology for the 2D phase views (the face mesh is
// omitted: it is 10 landmarks of clutter at this size). Mirrored left/right.
export const MP33_BONES: readonly (readonly [number, number])[] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
  [23, 25], [25, 27], [27, 29], [27, 31], [29, 31],
  [24, 26], [26, 28], [28, 30], [28, 32], [30, 32],
];

const rigIndex = (name: string): number => RIG25.indexOf(name);

// The torso surface as two triangles between the shoulder line and the hip
// line - structure, not volume: the data cannot support more than a span.
export const RIG_TORSO: readonly (readonly [number, number, number])[] = [
  [rigIndex("l_shoulder"), rigIndex("r_shoulder"), rigIndex("r_hip")],
  [rigIndex("l_shoulder"), rigIndex("r_hip"), rigIndex("l_hip")],
];

// Each rig joint as a weighted mean of MediaPipe landmarks (weights sum to 1).
// The trunk is midpoints of measured pairs; clavicles and spine are points on
// those lines; the head centre is the ear midpoint (nose, eyes and mouth are
// surface points, not the head's centre); a hand is the palm centre of the
// three finger landmarks.
export const RIG_FROM_MP: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  pelvis: [[23, 0.5], [24, 0.5]],
  spine: [[23, 0.25], [24, 0.25], [11, 0.25], [12, 0.25]],
  chest: [[11, 0.5], [12, 0.5]],
  neck: [[11, 0.25], [12, 0.25], [7, 0.25], [8, 0.25]],
  head: [[7, 0.5], [8, 0.5]],
  l_clavicle: [[11, 0.75], [12, 0.25]],
  l_shoulder: [[11, 1]],
  l_elbow: [[13, 1]],
  l_wrist: [[15, 1]],
  l_hand: [[17, 1 / 3], [19, 1 / 3], [21, 1 / 3]],
  r_clavicle: [[11, 0.25], [12, 0.75]],
  r_shoulder: [[12, 1]],
  r_elbow: [[14, 1]],
  r_wrist: [[16, 1]],
  r_hand: [[18, 1 / 3], [20, 1 / 3], [22, 1 / 3]],
  l_hip: [[23, 1]],
  l_knee: [[25, 1]],
  l_ankle: [[27, 1]],
  l_heel: [[29, 1]],
  l_toe: [[31, 1]],
  r_hip: [[24, 1]],
  r_knee: [[26, 1]],
  r_ankle: [[28, 1]],
  r_heel: [[30, 1]],
  r_toe: [[32, 1]],
};

export const RIG_BONE_INDEX: readonly (readonly [number, number])[] =
  RIG_BONES.map(([a, b]) => [RIG25.indexOf(a), RIG25.indexOf(b)] as const);

// The 33 names when this instant really is MediaPipe-33 in landmark order, or
// null. Declared names must agree; an undeclared set is trusted by count only,
// which is why the widget says which mapping it draws.
export const mpJointNames = (instant: MvInstant, declared?: string[]): string[] | null => {
  if (instant.joints_A.length !== MP33.length) return null;
  if (declared && (declared.length !== MP33.length || declared.some((n, k) => n !== MP33[k]))) return null;
  return [...MP33];
};

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A direction in B's camera frame, read in A's: R^T v (bToA without the shift).
const directionToA = (T: Mat4, v: Vec3): Vec3 => [
  T[0] * v[0] + T[4] * v[1] + T[8] * v[2],
  T[1] * v[0] + T[5] * v[1] + T[9] * v[2],
  T[2] * v[0] + T[6] * v[1] + T[10] * v[2],
];

// Two-view triangulation: the midpoint of the closest approach of the two
// rays, in view A's camera frame. Null when a pixel has no ray, the rays are
// parallel, or the point falls behind either camera - a matched pair that
// cannot be in front of both is not a 3D point.
export const triangulate = (
  K_A: Mat3,
  K_B: Mat3,
  T: Mat4,
  xyA: readonly [number, number],
  xyB: readonly [number, number],
): Vec3 | null => {
  const u = planePoint(K_A, xyA);
  const w = planePoint(K_B, xyB);
  if (!u || !w) return null;
  const v = directionToA(T, w);
  const cB = cameraCentre(T);
  const a = dot(u, u);
  const b = dot(u, v);
  const c = dot(v, v);
  const d = dot(u, cB);
  const e = dot(v, cB);
  const denom = a * c - b * b;
  if (!(Math.abs(denom) > 1e-9 * a * c)) return null;
  const sA = (d * c - b * e) / denom;
  const sB = (b * d - a * e) / denom;
  if (!(sA > 0) || !(sB > 0)) return null;
  const pA: Vec3 = [sA * u[0], sA * u[1], sA * u[2]];
  const pB: Vec3 = [cB[0] + sB * v[0], cB[1] + sB * v[1], cB[2] + sB * v[2]];
  return [(pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2, (pA[2] + pB[2]) / 2];
};

export type RigPoint = { name: string; point: Vec3; residual_px: number | null };
export type RigInstant = { points: (RigPoint | null)[]; bones: [number, number][] };

// One instant's 2D pairs as the 3D rig. Points are in view A's camera frame
// with the bundle's unit baseline; the gate is the caller's to judge.
export const rigFromInstant = (instant: MvInstant): RigInstant => {
  const n = instant.joints_A.length;
  if (n !== MP33.length) throw new MvRigError("joints_A", `has ${n} joints; the rig mapping is MediaPipe Pose 33`);
  const K_A = asMat3(instant.K_A);
  const K_B = asMat3(instant.K_B);
  const T = asMat4(instant.T_AB);
  const tri: (Vec3 | null)[] = instant.joints_A.map((jA, k) => {
    const jB = instant.joints_B[k];
    if (!jointVisible(jA) || !jointVisible(jB)) return null;
    return triangulate(K_A, K_B, T, jA.xy, jB.xy);
  });
  const points = RIG25.map((name): RigPoint | null => {
    let x = 0, y = 0, z = 0;
    let residual: number | null = null;
    for (const [k, w] of RIG_FROM_MP[name]) {
      const p = tri[k];
      if (!p) return null;
      x += w * p[0];
      y += w * p[1];
      z += w * p[2];
      const r = instant.residuals_px[k];
      if (r !== null && r !== undefined && (residual === null || r > residual)) residual = r;
    }
    return { name, point: [x, y, z], residual_px: residual };
  });
  return { points, bones: RIG_BONE_INDEX.map(([a, b]) => [a, b]) };
};

// --- Rig drawing ---------------------------------------------------------
export type Point2 = [number, number];

// Orthographic projections of a studio point (x right, y depth, z up) into a
// drawing plane whose second axis points down. iso is the reading view; side
// looks along +x so depth reads horizontally; front looks along +y.
export const PROJECT = {
  iso: ([x, y, z]: Vec3): Point2 => [(x - y) * 0.866, (x + y) * 0.5 - z],
  side: ([, y, z]: Vec3): Point2 => [y, -z],
  front: ([x, , z]: Vec3): Point2 => [x, -z],
} satisfies Record<string, (p: Vec3) => Point2>;

export type Projection = keyof typeof PROJECT;

// Fit projected points into a square: one scale for both axes (proportions
// survive), centred, with `pad` px of margin.
export const fitSquare = (pts: readonly Point2[], size = 240, pad = 20): Point2[] => {
  if (!pts.length) return [];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const scale = (size - 2 * pad) / (Math.max(x1 - x0, y1 - y0) || 1);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return pts.map(([x, y]) => [size / 2 + (x - cx) * scale, size / 2 + (y - cy) * scale]);
};
