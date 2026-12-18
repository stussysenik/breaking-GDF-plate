// The mv-bundle-1 loader. A bundle is self-describing or it is refused: the
// format, the units and every instant's joint counts are checked here, and a
// refusal names the field so the producer can be fixed from the message alone.
// The 25 px gate lives here too, so the stage and the residual table cannot
// disagree about what "pass" means.
import { Effect } from "effect";
import type { MvBundle, MvInstant, MvJoint2D } from "../../../../packages/contracts/src/index";

export const MV_GATE_PX = 25;

export class MvBundleError extends Error {
  readonly field: string;

  constructor(field: string, detail: string) {
    super(`mv-bundle-1 refused: ${field} ${detail}`);
    this.name = "MvBundleError";
    this.field = field;
  }
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

const isNumArray = (v: unknown, n: number): v is number[] =>
  Array.isArray(v) && v.length === n && v.every(isNum);

const isVec3 = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every(isNum);

const isJoint = (v: unknown): v is MvJoint2D =>
  typeof v === "object" && v !== null &&
  Array.isArray((v as MvJoint2D).xy) && (v as MvJoint2D).xy.length === 2 &&
  (v as MvJoint2D).xy.every(isNum);

const checkInstant = (raw: unknown, i: number): MvInstant => {
  const at = `instants[${i}]`;
  if (typeof raw !== "object" || raw === null) throw new MvBundleError(at, "is not an object");
  const inst = raw as Record<string, unknown>;

  if (!isNum(inst.t)) throw new MvBundleError(`${at}.t`, "is missing or not a finite number");
  if (!isNum(inst.d)) throw new MvBundleError(`${at}.d`, "is missing or not a finite number");
  if (!isNumArray(inst.T_AB, 16)) throw new MvBundleError(`${at}.T_AB`, "must be 16 numbers (row-major 4x4)");
  if (!isNumArray(inst.K_A, 9)) throw new MvBundleError(`${at}.K_A`, "must be 9 numbers (row-major 3x3)");
  if (!isNumArray(inst.K_B, 9)) throw new MvBundleError(`${at}.K_B`, "must be 9 numbers (row-major 3x3)");
  if (!Array.isArray(inst.room) || !inst.room.every(isVec3)) {
    throw new MvBundleError(`${at}.room`, "must be an array of [x, y, z] meter points");
  }

  const a = inst.joints_A;
  const b = inst.joints_B;
  if (!Array.isArray(a) || !a.every(isJoint)) throw new MvBundleError(`${at}.joints_A`, "must be an array of { xy: [x, y] }");
  if (!Array.isArray(b) || !b.every(isJoint)) throw new MvBundleError(`${at}.joints_B`, "must be an array of { xy: [x, y] }");
  if (a.length !== b.length) {
    throw new MvBundleError(`${at}.joints_B`, `has ${b.length} joints but joints_A has ${a.length}`);
  }

  const r = inst.residuals_px;
  if (!Array.isArray(r) || r.length !== a.length || !r.every((v) => v === null || isNum(v))) {
    throw new MvBundleError(`${at}.residuals_px`, `must be ${a.length} numbers or nulls, one per joint`);
  }

  return inst as MvInstant;
};

export const checkMvBundle = (raw: unknown): MvBundle => {
  if (typeof raw !== "object" || raw === null) throw new MvBundleError("bundle", "is not an object");
  const b = raw as Record<string, unknown>;

  if (b.format !== "mv-bundle-1") {
    throw new MvBundleError("format", `expected "mv-bundle-1", got ${JSON.stringify(b.format)}`);
  }
  const units = b.units as Record<string, unknown> | undefined;
  if (typeof units !== "object" || units === null) {
    throw new MvBundleError("units", "is missing (world meters, image pixels)");
  }
  if (units.world !== "m") throw new MvBundleError("units.world", `expected "m", got ${JSON.stringify(units.world)}`);
  if (units.image !== "px") throw new MvBundleError("units.image", `expected "px", got ${JSON.stringify(units.image)}`);
  if (typeof b.take_A !== "string" || !b.take_A) throw new MvBundleError("take_A", "is missing");
  if (typeof b.take_B !== "string" || !b.take_B) throw new MvBundleError("take_B", "is missing");
  if (!isNum(b.fps) || b.fps <= 0) throw new MvBundleError("fps", "must be a positive number");
  if (!Array.isArray(b.instants) || b.instants.length === 0) {
    throw new MvBundleError("instants", "must be a non-empty array");
  }

  const instants = b.instants.map(checkInstant);

  if (b.joint_names !== undefined) {
    const names = b.joint_names;
    if (!Array.isArray(names) || !names.every((n) => typeof n === "string")) {
      throw new MvBundleError("joint_names", "must be an array of strings");
    }
    if (names.length !== instants[0].joints_A.length) {
      throw new MvBundleError("joint_names", `has ${names.length} names but instants[0] has ${instants[0].joints_A.length} joints`);
    }
  }

  return { ...(b as unknown as MvBundle), instants };
};

// Median over the joints both views measured; null when no joint was paired.
export const medianResidual = (instant: MvInstant): number | null => {
  const values = instant.residuals_px.filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

// Joint indices over the gate, in table order; the stage highlights exactly these.
export const failingJoints = (instant: MvInstant): number[] =>
  instant.residuals_px.flatMap((v, i) => (v !== null && v > MV_GATE_PX ? [i] : []));

export const loadMvBundle = (url: string) =>
  Effect.tryPromise({
    try: async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      return checkMvBundle(await res.json());
    },
    catch: (e) => (e instanceof Error ? e : new Error(String(e))),
  });

// --- Stage math -----------------------------------------------------------
// The widget draws in view A's optical frame (x right, y down, z forward;
// metres) and maps to the Studio's z-up millimetre world only for display.
// Pure functions: the drawing conventions are testable without WebGL.

export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];
export type Vec3 = readonly [number, number, number];
export type Mat4 = readonly number[];

const EPS = 1e-12;

export const asMat3 = (a: readonly number[]): Mat3 => {
  if (a.length !== 9 || !a.every(isNum)) throw new Error(`mat3 needs 9 finite numbers, got ${a.length}`);
  return a as unknown as Mat3;
};

export const asMat4 = (a: readonly number[]): Mat4 => {
  if (a.length !== 16 || !a.every(isNum)) throw new Error(`mat4 needs 16 finite numbers, got ${a.length}`);
  return a;
};

export const invert3 = (m: Mat3): Mat3 | null => {
  const [a, b, c, d, e, f, g, h, i] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (!(Math.abs(det) > EPS)) return null;
  const s = 1 / det;
  return [
    (e * i - f * h) * s, (c * h - b * i) * s, (b * f - c * e) * s,
    (f * g - d * i) * s, (a * i - c * g) * s, (c * d - a * f) * s,
    (d * h - e * g) * s, (b * g - a * h) * s, (a * e - b * d) * s,
  ];
};

export const mul3 = (a: Mat3, b: Mat3): Mat3 => {
  const out = new Array<number>(9);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      out[3 * r + c] = a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c];
  return out as unknown as Mat3;
};

export const mulVec3 = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

export const transpose3 = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

export const translation = (T: Mat4): Vec3 => [T[3], T[7], T[11]];

// B's camera centre in A coordinates: x_B = 0, x_B = R x_A + t, so x_A = -R^T t.
export const cameraCentre = (T: Mat4): Vec3 => {
  const [t0, t1, t2] = translation(T);
  return [
    -(T[0] * t0 + T[4] * t1 + T[8] * t2),
    -(T[1] * t0 + T[5] * t1 + T[9] * t2),
    -(T[2] * t0 + T[6] * t1 + T[10] * t2),
  ];
};

// A point given in B's camera frame, mapped back into A's.
export const bToA = (T: Mat4, p: Vec3): Vec3 => {
  const q0 = p[0] - T[3], q1 = p[1] - T[7], q2 = p[2] - T[11];
  return [
    T[0] * q0 + T[4] * q1 + T[8] * q2,
    T[1] * q0 + T[5] * q1 + T[9] * q2,
    T[2] * q0 + T[6] * q1 + T[10] * q2,
  ];
};

// Pixel -> the z = 1 point of that camera's image plane, or null behind it.
export const planePoint = (K: Mat3, xy: readonly [number, number]): Vec3 | null => {
  const inv = invert3(K);
  if (!inv) return null;
  const p = mulVec3(inv, [xy[0], xy[1], 1]);
  return p[2] > EPS ? [p[0] / p[2], p[1] / p[2], 1] : null;
};

// The bundle carries no frame size, and the EXIF-built K keeps the principal
// point at the image centre, so the pinhole's own numbers give the size back.
export const imageSize = (K: Mat3): [number, number] => [2 * K[2], 2 * K[5]];

// F = K_B^-T [t]_x R K_A^-1, so l_B = F x_A is A's joint epipolar line in B.
export const fundamental = (K_A: Mat3, K_B: Mat3, T: Mat4): Mat3 | null => {
  const iA = invert3(K_A);
  const iB = invert3(K_B);
  if (!iA || !iB) return null;
  const [t0, t1, t2] = translation(T);
  const tx: Mat3 = [0, -t2, t1, t2, 0, -t0, -t1, t0, 0];
  const R: Mat3 = [T[0], T[1], T[2], T[4], T[5], T[6], T[8], T[9], T[10]];
  return mul3(mul3(transpose3(iB), mul3(tx, R)), iA);
};

export const epipolarLine = (F: Mat3, xy: readonly [number, number]): Vec3 | null => {
  const l = mulVec3(F, [xy[0], xy[1], 1]);
  // Degenerate means "the epipole": scale the threshold by F's own magnitude
  // so a tiny-but-honest F is not mistaken for a vanishing line.
  const scale = Math.max(...F.map(Math.abs)) * Math.max(1, Math.hypot(xy[0], xy[1]));
  return Math.hypot(l[0], l[1]) > 1e-9 * scale ? l : null;
};

// The visible segment of a x + b y + c = 0 inside [0,w] x [0,h], or null.
export const clipLine = (l: Vec3, w: number, h: number): [[number, number], [number, number]] | null => {
  const [a, b, c] = l;
  const hits: [number, number][] = [];
  const add = (x: number, y: number) => {
    if (x < -1e-9 || x > w + 1e-9 || y < -1e-9 || y > h + 1e-9) return;
    const p: [number, number] = [Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))];
    if (hits.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9)) return;
    hits.push(p);
  };
  if (Math.abs(b) > EPS) for (const x of [0, w]) add(x, -(a * x + c) / b);
  if (Math.abs(a) > EPS) for (const y of [0, h]) add(-(b * y + c) / a, y);
  let best: [[number, number], [number, number]] | null = null;
  let far = 1e-9;
  for (let i = 0; i < hits.length; i++)
    for (let j = i + 1; j < hits.length; j++) {
      const d = Math.hypot(hits[i][0] - hits[j][0], hits[i][1] - hits[j][1]);
      if (d > far) { far = d; best = [hits[i], hits[j]]; }
    }
  return best;
};

// View-A optical frame -> Studio world: z-up, millimetres, the rig's units.
export const cvToStudio = (p: Vec3): [number, number, number] => [p[0] * 1000, p[2] * 1000, -p[1] * 1000];

// A joint counts when both coordinates are real and the view was confident;
// 0.5 is the bundle's own visibility floor (bf.multiview.bundle).
export const jointVisible = (
  j: { xy: [number, number]; visibility?: number } | undefined,
): j is { xy: [number, number]; visibility?: number } =>
  !!j && Number.isFinite(j.xy[0]) && Number.isFinite(j.xy[1]) && (j.visibility ?? 1) > 0.5;
