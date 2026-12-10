// Rotation instrument over one pose pair: every joint's velocity split into
// the three components the breaking physics model names - tangential (around
// the pivot), radial (toward or away from it) and axial (along the rotation
// axis) - plus the signed angular velocity about that axis and the hips'
// share of the angular momentum. The pivot is the support centroid, so the
// numbers describe the body's rotation over its own base, not a fixed origin.
import { jointContacts } from "./contacts";

export type RotFrame = {
  f: number;
  omega: number; // rad/s about the axis, signed by the right-hand rule
  tangential: number; // mm/s, mass-weighted mean speed in the rotation direction
  radial: number; // mm/s, signed mean, outward positive
  axial: number; // mm/s, mass-weighted mean speed along the axis
  hipShare: number; // 0..1, share of |L| around the axis carried by the hips
};
export type RotOptions = {
  axis?: number[];
  fps?: number;
  radius?: Record<string, number>;
  deckZ?: number;
  massFraction?: number[];
};

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]): number[] =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v: number[]) => Math.hypot(v[0], v[1], v[2]);
const unit = (v: number[]): number[] | null => {
  const n = norm(v);
  return n < 1e-9 ? null : [v[0] / n, v[1] / n, v[2] / n];
};

// The perpendicular split of one velocity: v_t = (v·t̂)t̂, v_r = (v·R̂)R̂,
// v_a = (v·â)â, with t̂ = â × R̂ the tangent to the circle of rotation.
export function decompose(v: number[], R: number[], axis: number[]): { tangential: number; radial: number; axial: number } {
  const a = unit(axis) ?? [0, 0, 1];
  const r = unit(R);
  const t = r ? unit(cross(a, r)) : null;
  return {
    tangential: t ? dot(v, t) : 0,
    radial: r ? dot(v, r) : 0,
    axial: dot(v, a),
  };
}

// One frame of the rotation instrument: velocity from f-1 to f, pivot at the
// support centroid (the COM when nothing touches), axis vertical by default.
export function rotationAt(kp: number[][][], joints: string[], frame: number, opts: RotOptions = {}): RotFrame | null {
  if (kp.length < 2 || !joints.length) return null;
  const f = Math.max(1, Math.min(kp.length - 1, Math.round(frame)));
  const fps = opts.fps && opts.fps > 0 ? opts.fps : 60;
  const axis = unit(opts.axis ?? [0, 0, 1]);
  if (!axis) return null;
  const p = kp[f];
  const q = kp[f - 1];
  if (!p?.length || !q?.length) return null;

  const touching = jointContacts([p], joints, { deckZ: opts.deckZ, radius: opts.radius ?? {} })[0];
  const pivot = [0, 0, 0];
  let n = 0;
  for (const i of touching) {
    const j = p[i];
    if (!j) continue;
    pivot[0] += j[0]; pivot[1] += j[1]; pivot[2] += j[2];
    n++;
  }
  if (n) { pivot[0] /= n; pivot[1] /= n; pivot[2] /= n; }
  else {
    // Airborne: the body rotates about its own mass, so the COM is the pivot.
    const m = opts.massFraction;
    let w = 0;
    for (let i = 0; i < p.length; i++) {
      const k = (m && m.length === p.length ? m[i] : 1 / p.length);
      pivot[0] += (p[i]?.[0] ?? 0) * k; pivot[1] += (p[i]?.[1] ?? 0) * k; pivot[2] += (p[i]?.[2] ?? 0) * k;
      w += k;
    }
    pivot[0] /= w || 1; pivot[1] /= w || 1; pivot[2] /= w || 1;
  }

  let tan = 0, rad = 0, ax = 0, wsum = 0;
  let omega = 0, wOmega = 0;
  let hipL = 0, allL = 0;
  for (let i = 0; i < p.length; i++) {
    const a = q[i], b = p[i];
    if (!a || !b) continue;
    const m = opts.massFraction && opts.massFraction.length === p.length ? opts.massFraction[i] : 1 / p.length;
    const v = [(b[0] - a[0]) * fps, (b[1] - a[1]) * fps, (b[2] - a[2]) * fps];
    const R = [b[0] - pivot[0], b[1] - pivot[1], b[2] - pivot[2]];
    const d = decompose(v, R, axis);
    tan += Math.abs(d.tangential) * m; rad += d.radial * m; ax += Math.abs(d.axial) * m; wsum += m;
    // ω = (R × v)·â / r⊥², only where the joint is off the axis.
    const rPerp2 = Math.max(1e-6, dot(R, R) - dot(R, axis) ** 2);
    if (rPerp2 > 2500) { omega += (cross(R, v)[0] * axis[0] + cross(R, v)[1] * axis[1] + cross(R, v)[2] * axis[2]) / rPerp2 * m; wOmega += m; }
    const L = Math.abs(dot(cross(R, v), axis)) * m;
    allL += L;
    if (/(pelvis|hip)/.test(joints[i].toLowerCase())) hipL += L;
  }
  const w = wsum || 1;
  return {
    f,
    omega: wOmega ? omega / wOmega : 0,
    tangential: tan / w,
    radial: rad / w,
    axial: ax / w,
    hipShare: allL > 1e-9 ? Math.min(1, hipL / allL) : 0,
  };
}
