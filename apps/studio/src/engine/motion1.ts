// The motion-1 reader the multiview widget animates: 3D rig joints in
// millimetres, validated before anything moves, with per-joint speed and
// acceleration in mm/s and mm/s². 2D records stay in the 2D viewer: pixels
// are not a metric space, so this stage refuses them by name.

export class Motion1Error extends Error {
  readonly field: string;

  constructor(field: string, detail: string) {
    super(`motion-1 refused: ${field} ${detail}`);
    this.name = "Motion1Error";
    this.field = field;
  }
}

export type Motion1 = {
  id: string;
  name: string;
  fps: number;
  joints: string[];
  bones: [number, number][];
  keypoints: number[][][]; // (T, J, 3) millimetres
};

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isVec3 = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every(isNum);

export const checkMotion1 = (raw: unknown): Motion1 => {
  if (typeof raw !== "object" || raw === null) throw new Motion1Error("record", "is not an object");
  const r = raw as Record<string, unknown>;

  // Legacy files carried no schema (bf.motion reads them too); a named
  // schema must be motion-1.
  if (r.schema !== undefined && r.schema !== "motion-1") {
    throw new Motion1Error("schema", `expected "motion-1", got ${JSON.stringify(r.schema)}`);
  }
  if (r.space !== undefined && r.space !== "3d") {
    throw new Motion1Error("space", `is ${JSON.stringify(r.space)}; this stage animates 3D joints`);
  }
  if (!isNum(r.fps) || r.fps <= 0) throw new Motion1Error("fps", "must be a positive number");

  const kp = r.keypoints ?? (Array.isArray(r.frames) ? r.frames : undefined);
  if (!Array.isArray(kp) || kp.length === 0) throw new Motion1Error("keypoints", "must be a non-empty (frames, joints, 3) array");
  if (!Array.isArray(kp[0]) || kp[0].length === 0) throw new Motion1Error("keypoints[0]", "has no joints");
  const count = kp[0].length;
  kp.forEach((frame, i) => {
    if (!Array.isArray(frame) || frame.length !== count) {
      throw new Motion1Error(`keypoints[${i}]`, `must have ${count} joints, got ${Array.isArray(frame) ? frame.length : typeof frame}`);
    }
    frame.forEach((p, j) => {
      if (!isVec3(p)) throw new Motion1Error(`keypoints[${i}][${j}]`, "must be [x, y, z] millimetres");
    });
  });

  const named = r.joints;
  if (named !== undefined && (!Array.isArray(named) || !named.every((n) => typeof n === "string"))) {
    throw new Motion1Error("joints", "must be an array of strings");
  }
  if (Array.isArray(named) && named.length !== count) {
    throw new Motion1Error("joints", `has ${named.length} names but keypoints have ${count} joints`);
  }
  const bones: [number, number][] = [];
  if (r.bones !== undefined) {
    if (!Array.isArray(r.bones)) throw new Motion1Error("bones", "must be an array of [i, j] pairs");
    r.bones.forEach((b, i) => {
      if (!Array.isArray(b) || b.length !== 2 || !b.every((v) => Number.isInteger(v) && v >= 0 && v < count)) {
        throw new Motion1Error(`bones[${i}]`, `must be two joint indices below ${count}`);
      }
      bones.push([b[0], b[1]]);
    });
  }

  return {
    id: typeof r.id === "string" && r.id ? r.id : "motion",
    name: typeof r.name === "string" && r.name ? r.name : typeof r.id === "string" ? r.id : "motion",
    fps: r.fps,
    joints: Array.isArray(named) ? (named as string[]) : Array.from({ length: count }, (_, j) => `j${j}`),
    bones,
    keypoints: kp as number[][][],
  };
};

const clampFrame = (m: Motion1, frame: number): number =>
  Math.max(0, Math.min(m.keypoints.length - 1, Math.round(frame)));

// Central difference in the interior, one-sided at the ends: mm/s.
export const speedAt = (m: Motion1, joint: number, frame: number): number => {
  const t = m.keypoints.length;
  const i = clampFrame(m, frame);
  if (t < 2) return 0;
  const a = Math.max(0, i - 1);
  const b = Math.min(t - 1, i + 1);
  const p = m.keypoints[a][joint];
  const q = m.keypoints[b][joint];
  return (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * m.fps) / (b - a);
};

// Second difference in the interior: mm/s². The ends have no second
// difference to measure, so they read zero instead of inventing one.
export const accelAt = (m: Motion1, joint: number, frame: number): number => {
  const i = clampFrame(m, frame);
  if (i === 0 || i === m.keypoints.length - 1) return 0;
  const a = m.keypoints[i - 1][joint];
  const b = m.keypoints[i][joint];
  const c = m.keypoints[i + 1][joint];
  const x = c[0] - 2 * b[0] + a[0];
  const y = c[1] - 2 * b[1] + a[1];
  const z = c[2] - 2 * b[2] + a[2];
  return Math.hypot(x, y, z) * m.fps * m.fps;
};

// The last `span` positions up to and including the frame: the trail.
export const traceAt = (m: Motion1, joint: number, frame: number, span = 24): [number, number, number][] => {
  const i = clampFrame(m, frame);
  const from = Math.max(0, i - span + 1);
  const out: [number, number, number][] = [];
  for (let k = from; k <= i; k++) out.push([...m.keypoints[k][joint]] as [number, number, number]);
  return out;
};
