// Legacy symmetry: the moved side solves the other side in the same gesture.
// Every mirrored joint aims at the reflection of its partner's final position
// (x mirrored about the pelvis), then clamps onto its own parent so both limbs
// keep their bone lengths. Pure: `snap` is the frame's starting pose and the
// result is a new Map, so callers keep the undo group and rollback intact.
import { depthOf, parentOf, partnerJoint } from "./ik";

export function mirrorDeltas(
  snap: readonly (readonly number[])[],
  deltas: ReadonlyMap<number, readonly number[]>,
  bones: readonly (readonly [number, number])[],
  joints: readonly string[],
): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const [j, d] of deltas) out.set(j, [...d]);
  const pelvis = joints.indexOf("pelvis");
  // No pelvis means no mirror plane; refuse rather than mirror around zero.
  if (pelvis < 0 || !snap[pelvis]) return out;
  const c = snap[pelvis][0];
  const targets = new Map<number, number[]>();
  for (const [jj, d] of deltas) {
    const k = partnerJoint(joints, jj);
    if (k < 0 || k === jj || deltas.has(k) || targets.has(k)) continue;
    targets.set(k, [2 * c - (snap[jj][0] + d[0]), snap[jj][1] + d[1], snap[jj][2] + d[2]]);
  }
  if (!targets.size) return out;
  const at = (k: number) => {
    const d = out.get(k);
    return d ? snap[k].map((v, i) => v + d[i]) : [...snap[k]];
  };
  for (const k of [...targets.keys()].sort((a, b) => depthOf(bones, a) - depthOf(bones, b))) {
    let want = targets.get(k)!;
    const P = parentOf(bones, k);
    if (P >= 0) {
      const Pp = at(P);
      const len0 = Math.hypot(snap[k][0] - snap[P][0], snap[k][1] - snap[P][1], snap[k][2] - snap[P][2]);
      const dir = want.map((v, i) => v - Pp[i]);
      const n = Math.hypot(dir[0], dir[1], dir[2]);
      if (n > 1e-9 && len0 > 1e-9) want = dir.map((v, i) => Pp[i] + (v / n) * len0);
    }
    out.set(k, want.map((v, i) => v - snap[k][i]));
  }
  return out;
}
