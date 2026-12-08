// A dragged joint keeps its bone: the drag sets the direction, the authored
// bone length sets the distance from the parent. Degenerate drags (joint on
// top of its parent) keep the raw position rather than inventing a direction.
export function keepBoneLength(p: number[], q: number[], want: number): number[] {
  const d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  if (!(len > 1e-9) || !(want > 0)) return [p[0], p[1], p[2]];
  const s = want / len;
  return [q[0] + d[0] * s, q[1] + d[1] * s, q[2] + d[2] * s];
}
