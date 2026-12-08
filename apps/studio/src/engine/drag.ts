// Legacy plain drag: a lone joint moves with its descendants as one rigid
// chain; a multi-joint selection moves sequentially, ancestors first, each
// joint clamped onto its parent's already-moved position so every bone keeps
// its length. Pure: `working` is read, never mutated, and `snap` supplies the
// authored bone lengths so repeated moves cannot drift.
import { descendantsOf, parentOf } from "./ik";
import { keepBoneLength } from "./pose";

export function chainDeltas(
  working: readonly (readonly number[])[],
  snap: readonly (readonly number[])[],
  bones: readonly (readonly [number, number])[],
  plan: { group: readonly number[] | null; chain: readonly number[] },
  j: number,
  t: readonly number[],
): Map<number, number[]> {
  const out = new Map<number, number[]>();
  if (plan.group) {
    const cur = working.map((p) => [...p]);
    for (const jj of plan.group) {
      const P = parentOf(bones, jj);
      let delta = [...t];
      if (P >= 0 && cur[jj] && cur[P] && snap[jj] && snap[P]) {
        const len0 = Math.hypot(snap[jj][0] - snap[P][0], snap[jj][1] - snap[P][1], snap[jj][2] - snap[P][2]);
        const dir = [cur[jj][0] + t[0] - cur[P][0], cur[jj][1] + t[1] - cur[P][1], cur[jj][2] + t[2] - cur[P][2]];
        const n = Math.hypot(dir[0], dir[1], dir[2]);
        if (n > 1e-9 && len0 > 1e-9) delta = dir.map((v, i) => cur[P][i] + (v / n) * len0 - cur[jj][i]);
      }
      for (const k of [jj, ...descendantsOf(bones, jj)]) {
        if (!cur[k]) continue;
        for (let i = 0; i < 3; i++) cur[k][i] += delta[i];
        const a = out.get(k) ?? [0, 0, 0];
        out.set(k, a.map((v, i) => v + delta[i]));
      }
    }
    return out;
  }
  const p = working[j];
  if (!p) return out;
  const P = parentOf(bones, j);
  let want = p.map((v, a) => (v || 0) + t[a]);
  if (P >= 0 && working[P] && snap[j] && snap[P]) {
    const len0 = Math.hypot(snap[j][0] - snap[P][0], snap[j][1] - snap[P][1], snap[j][2] - snap[P][2]);
    want = keepBoneLength(want, [...working[P]], len0);
  }
  const d = want.map((v, a) => v - p[a]);
  for (const k of plan.chain) out.set(k, [...d]);
  return out;
}

// Legacy pose-gesture guards: a joint is grabbed only with a record loaded,
// playback stopped, the left button, and no shift (shift belongs to the
// camera; a guarded press still orbits or pans).
export function canPose(state: { rec: boolean; playing: boolean; button: number; shift: boolean }): boolean {
  return state.rec && !state.playing && state.button === 0 && !state.shift;
}

// Legacy depth drag: the screen plane can never change what the camera looks
// along, so option maps vertical travel onto the view axis, scaled by the
// camera distance. Pure: the caller passes the unit view direction.
export function depthDelta(view: readonly number[], dist: number, dy: number): [number, number, number] {
  const s = dist * 0.0016 * -dy;
  return [view[0] * s, view[1] * s, view[2] * s];
}
