// 3D motion trail between neighbouring keys: dots sampled along the real
// interpolation (curves included), and the snap that lands a drag on one.
export type Dot = { f: number; p: number[] };

// Interior frames of a key-to-key span; the keys themselves are endpoints.
export function trailFrames(lo: number, hi: number, step = 2): number[] {
  const out: number[] = [];
  for (let f = lo + step; f < hi; f += step) out.push(f);
  return out;
}

// The segment the playhead edits: the nearest key on each side. A frame
// sitting on a key spans its two neighbours, so the trail reads through it.
export function trailSpan(keys: readonly number[], frame: number): [number, number] | null {
  let lo = -1, hi = -1;
  for (const k of keys) {
    if (k < frame && k > lo) lo = k;
    if (k > frame && (hi < 0 || k < hi)) hi = k;
  }
  return lo >= 0 && hi >= 0 ? [lo, hi] : null;
}

// Nearest dot within maxDist: the drag snaps exactly onto it.
export function nearestDot(dots: readonly Dot[], p: readonly number[], maxDist: number): Dot | null {
  let best: Dot | null = null;
  let bestD = maxDist;
  for (const d of dots) {
    const dist = Math.hypot(d.p[0] - p[0], d.p[1] - p[1], d.p[2] - p[2]);
    if (dist <= bestD) { bestD = dist; best = d; }
  }
  return best;
}
