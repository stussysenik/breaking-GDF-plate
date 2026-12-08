// Legacy pinning: a locked joint plants. When its ancestors move, the lock
// stays exactly where it was and the two bones above it re-solve, so a foot
// never slides while the body dances. Pure: the input map is copied, never
// mutated, and locks are visited shallowest first so the deepest lock on one
// chain wins (it overwrites the shallower lock's solve of the shared parent).
import { depthOf, descendantsOf, parentOf, twoBoneIk } from "./ik";

export function pinDeltas(
  snap: readonly (readonly number[])[],
  deltas: ReadonlyMap<number, readonly number[]>,
  locks: readonly number[],
  dragged: number,
  bones: readonly (readonly [number, number])[],
): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const [j, d] of deltas) out.set(j, [...d]);
  const at = (k: number) => {
    const d = out.get(k);
    return d ? snap[k].map((v, i) => v + d[i]) : [...snap[k]];
  };
  for (const L of [...locks].sort((a, b) => depthOf(bones, a) - depthOf(bones, b))) {
    if (L === dragged || !out.has(L)) continue;
    const P = parentOf(bones, L), G = parentOf(bones, P);
    if (G < 0 || P < 0) continue;
    const Gf = at(G), Pf = at(P);
    const l1 = Math.hypot(snap[P][0] - snap[G][0], snap[P][1] - snap[G][1], snap[P][2] - snap[G][2]);
    const l2 = Math.hypot(snap[L][0] - snap[P][0], snap[L][1] - snap[P][1], snap[L][2] - snap[P][2]);
    const { mid } = twoBoneIk(Gf, snap[L], l1, l2, [Pf[0] - Gf[0], Pf[1] - Gf[1], Pf[2] - Gf[2]]);
    out.set(P, mid.map((v, i) => v - snap[P][i]));
    out.set(L, [0, 0, 0]);
    for (const d of descendantsOf(bones, L)) out.set(d, [0, 0, 0]);
  }
  return out;
}

