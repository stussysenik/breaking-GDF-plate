import { keepBoneLength } from "./pose";

// Savitzky–Golay (window 7, cubic): keeps peaks better than a moving average.
// The legacy page smooths raw frames; here the key poses are the authored
// samples, so the sequence is one pose per key, and each smoothed joint is
// re-placed on its bone at the authored length so smoothing never stretches
// anatomy. Descendants are re-placed in depth order, like the legacy pass.
const SG7 = [-2, 3, 6, 7, 6, 3, -2].map((v) => v / 21);
const MIN_KEYS = 7;

export type SmoothResult =
  | { ok: true; poses: number[][][]; moved: number }
  | { ok: false; reason: string };

const dist = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

export function smoothKeys(poses: number[][][], target: number, parents: number[]): SmoothResult {
  const n = poses.length;
  if (!n) return { ok: false, reason: "no keyframes" };
  if (n < MIN_KEYS) return { ok: false, reason: `smooth needs ${MIN_KEYS} keys · add keyframes` };
  if (target < 0 || target >= (poses[0]?.length ?? 0)) return { ok: false, reason: "select a joint first" };

  const children: number[][] = [];
  parents.forEach((p, j) => { if (p >= 0) (children[p] ??= []).push(j); });
  const order: number[] = [];
  const queue = [target];
  while (queue.length) {
    const j = queue.shift()!;
    order.push(j);
    for (const c of children[j] ?? []) queue.push(c);
  }

  const out = poses.map((p) => p.map((q) => q.slice()));
  const cl = (k: number) => Math.max(0, Math.min(n - 1, k));
  let moved = 0;
  for (let f = 0; f < n; f++) {
    const pos = new Map<number, number[]>(order.map((j) => [j, out[f][j].slice()]));
    const t = pos.get(target)!;
    for (let a = 0; a < 3; a++) {
      let v = 0;
      for (let k = 0; k < 7; k++) v += SG7[k] * (poses[cl(f + k - 3)][target]?.[a] ?? 0);
      t[a] = v;
    }
    for (const j of order) {
      const P = parents[j] ?? -1;
      if (P < 0) continue;
      const q = pos.get(P) ?? out[f][P];
      const fixed = keepBoneLength(pos.get(j)!, q, dist(poses[f][j], poses[f][P]));
      pos.set(j, fixed);
    }
    for (const j of order) {
      const p = pos.get(j)!;
      if (p.some((v, a) => Math.abs(v - out[f][j][a]) > 1e-9)) { out[f][j] = p; moved++; }
    }
  }
  return moved ? { ok: true, poses: out, moved } : { ok: false, reason: "nothing to smooth" };
}
