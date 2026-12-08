// Rig topology helpers, mirroring the legacy workbench's parentOf /
// descendantsOf / depthOf / partnerJoint. Bones arrive as [parent, child]
// pairs, so every helper is a pure function of that list.
export type Vec3 = [number, number, number];

export function parentOf(bones: readonly (readonly [number, number])[], j: number): number {
  for (const [a, c] of bones) if (c === j) return a;
  return -1;
}

export function descendantsOf(bones: readonly (readonly [number, number])[], j: number): number[] {
  const kids = new Map<number, number[]>();
  for (const [a, c] of bones) {
    const list = kids.get(a);
    if (list) list.push(c);
    else kids.set(a, [c]);
  }
  const out: number[] = [];
  const stack = [j];
  while (stack.length) {
    const next = kids.get(stack.pop()!);
    if (!next) continue;
    for (const c of next) { out.push(c); stack.push(c); }
  }
  return out;
}

export function depthOf(bones: readonly (readonly [number, number])[], j: number): number {
  let d = 0, p = parentOf(bones, j);
  while (p >= 0) { d++; p = parentOf(bones, p); }
  return d;
}

// The opposite-side joint by the l_/r_ naming convention; -1 when the rig
// does not name one.
export function partnerJoint(joints: readonly string[], j: number): number {
  const n = joints[j];
  if (!n) return -1;
  const other = n.startsWith("l_") ? "r_" + n.slice(2) : n.startsWith("r_") ? "l_" + n.slice(2) : null;
  return other ? joints.indexOf(other) : -1;
}

// Reach joints: the foot and the hand are targets, the knee/elbow follows.
export const IK_JOINTS: ReadonlySet<string> = new Set(["l_ankle", "r_ankle", "l_wrist", "r_wrist"]);

// Two-bone IK, a faithful port of bf rig.two_bone_ik (the Python is the
// source of truth for kinematics): bone lengths stay exact, over-extension is
// reported as residual mm, and folding below |l1 - l2| keeps a 25 mm margin
// so the middle joint never lands past the end effector.
export function twoBoneIk(
  root: readonly number[],
  target: readonly number[],
  l1: number,
  l2: number,
  pole: readonly number[],
): { mid: Vec3; end: Vec3; residual: number } {
  const d: Vec3 = [target[0] - root[0], target[1] - root[1], target[2] - root[2]];
  const dist = Math.hypot(d[0], d[1], d[2]);
  const reach = l1 + l2;
  const dd = Math.max(Math.abs(l1 - l2) + 25, Math.min(dist, reach - 1e-6));
  const dir: Vec3 = dist > 1e-9 ? [d[0] / dist, d[1] / dist, d[2] / dist] : [0, 0, -1];
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const dot = pole[0] * dir[0] + pole[1] * dir[1] + pole[2] * dir[2];
  let perp: Vec3 = [pole[0] - dir[0] * dot, pole[1] - dir[1] * dot, pole[2] - dir[2] * dot];
  let n = Math.hypot(perp[0], perp[1], perp[2]);
  if (n < 1e-9) {
    // Python falls back to cross(direction, x); that cross is itself zero
    // when the bone points along x, so the legacy JS perpendicular and then
    // the x axis complete the chain and the result is never NaN.
    perp = [dir[1] * 0 - dir[2] * 0, dir[2] * 1 - dir[0] * 0, dir[0] * 0 - dir[1] * 1];
    n = Math.hypot(perp[0], perp[1], perp[2]);
  }
  if (n < 1e-9) {
    perp = [dir[1], -dir[0], 0];
    n = Math.hypot(perp[0], perp[1], perp[2]);
  }
  if (n < 1e-9) {
    perp = [1, 0, 0];
    n = 1;
  }
  const mid: Vec3 = [root[0] + dir[0] * a + (perp[0] / n) * h, root[1] + dir[1] * a + (perp[1] / n) * h, root[2] + dir[2] * a + (perp[2] / n) * h];
  const end: Vec3 = [root[0] + dir[0] * dd, root[1] + dir[1] * dd, root[2] + dir[2] * dd];
  return { mid, end, residual: Math.max(0, dist - reach) };
}

// Legacy drag plan: a lone reach joint (ankle/wrist) solves IK with its
// grandparent as root and its parent as the bending middle joint; a
// multi-joint selection instead moves the chain sequentially, ancestors
// first, so each step clamps onto its parent's already-moved position.
export function ikPlan(bones: readonly (readonly [number, number])[], joints: readonly string[], j: number, selected: readonly number[]) {
  const parent = parentOf(bones, j);
  const grand = parentOf(bones, parent);
  const desc = descendantsOf(bones, j);
  const group = selected.length > 1 && selected.includes(j)
    ? [...selected].sort((a, b) => depthOf(bones, a) - depthOf(bones, b))
    : null;
  const ik = !group && grand >= 0 && IK_JOINTS.has(joints[j] ?? "") ? { g: grand, p: parent } : null;
  const chain = group
    ? [...new Set(group.flatMap((jj) => [jj, ...descendantsOf(bones, jj)]))]
    : [j, ...desc, ...(ik ? [parent] : [])];
  return { parent, grand, desc, group, ik, chain: [...new Set(chain)] };
}

// Legacy IK drag step: plant the foot or hand at pointer target B + t and
// bend the knee or elbow so both bones keep their length; the end's
// descendants ride with it. Returns per-joint deltas, never mutating `snap`.
export function ikSolve(
  snap: readonly (readonly number[])[],
  j: number,
  ik: { g: number; p: number },
  t: readonly number[],
  desc: readonly number[],
): Map<number, Vec3> {
  const out = new Map<number, Vec3>();
  const G = snap[ik.g], P = snap[ik.p], B = snap[j];
  if (!G || !P || !B) return out;
  const l1 = Math.hypot(P[0] - G[0], P[1] - G[1], P[2] - G[2]);
  const l2 = Math.hypot(B[0] - P[0], B[1] - P[1], B[2] - P[2]);
  const { mid, end } = twoBoneIk(G, [B[0] + t[0], B[1] + t[1], B[2] + t[2]], l1, l2, [P[0] - G[0], P[1] - G[1], P[2] - G[2]]);
  out.set(ik.p, [mid[0] - P[0], mid[1] - P[1], mid[2] - P[2]]);
  const dA: Vec3 = [end[0] - B[0], end[1] - B[1], end[2] - B[2]];
  out.set(j, dA);
  for (const jj of desc) out.set(jj, dA);
  return out;
}
