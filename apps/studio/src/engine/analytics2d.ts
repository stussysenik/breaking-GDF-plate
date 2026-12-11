// 2D analysis in the formulas of packages/bf/src/bf/analyze2d.py: pixels are
// divided by the torso diagonal, frames are gated on geometry (never on the
// detector's confidence), and every metric is read over the frames that pass.
// The shared golden fixture in packages/contracts/fixtures keeps the two
// implementations on the same numbers.
//
// Points are (T, J, 2) in COCO-17 order, the order BRACE stores.

export const COCO17 = [
  "nose",
  "l_eye",
  "r_eye",
  "l_ear",
  "r_ear",
  "l_shoulder",
  "r_shoulder",
  "l_elbow",
  "r_elbow",
  "l_wrist",
  "r_wrist",
  "l_hip",
  "r_hip",
  "l_knee",
  "r_knee",
  "l_ankle",
  "r_ankle",
] as const;

export const COCO: Record<string, number> = Object.fromEntries(COCO17.map((n, i) => [n, i]));

// Plausible bone length / torso scale bands, in torso-diagonal units. Standing
// ratios are ~0.6 (upper arm), ~0.5 (forearm), ~0.9 (thigh), ~0.85 (shin),
// ~0.8 (shoulder width), ~0.65 (hip width). Foreshortening can shrink a bone to
// nothing, so the floor is low; the ceiling is generous because a torso tilted
// toward the camera under-measures the diagonal and inflates every ratio.
export const BONE_BANDS: readonly [string, string, number, number][] = [
  ["l_shoulder", "l_elbow", 0.05, 1.1],
  ["r_shoulder", "r_elbow", 0.05, 1.1],
  ["l_elbow", "l_wrist", 0.04, 1.0],
  ["r_elbow", "r_wrist", 0.04, 1.0],
  ["l_hip", "l_knee", 0.08, 1.6],
  ["r_hip", "r_knee", 0.08, 1.6],
  ["l_knee", "l_ankle", 0.08, 1.5],
  ["r_knee", "r_ankle", 0.08, 1.5],
  ["l_shoulder", "r_shoulder", 0.3, 1.4],
  ["l_hip", "r_hip", 0.2, 1.2],
];

// Contact tolerance as a fraction of box height. The detector box is padded:
// on BRACE its bottom sits a median 18% of the box height below the lowest
// joint (p90 27%), so a tight tolerance finds almost nothing. 0.25 is the
// stated proxy, not a measured floor -- contact timing inherits that bias.
export const CONTACT_FRAC = 0.25;

// Below this the torso is a detection artefact, not a body: the diagonal is
// under a tenth of a typical limb span.
export const TORSO_FLOOR_PX = 8.0;

// Mirrored pairs for the symmetry metric.
export const PAIRS: readonly [string, string][] = [
  ["l_shoulder", "r_shoulder"],
  ["l_elbow", "r_elbow"],
  ["l_wrist", "r_wrist"],
  ["l_hip", "r_hip"],
  ["l_knee", "r_knee"],
  ["l_ankle", "r_ankle"],
];

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

// (T,) shoulder midpoint to hip midpoint distance, pixels.
export function torsoScale(points: number[][][]): number[] {
  return points.map((p) => {
    const shx = (p[COCO.l_shoulder][0] + p[COCO.r_shoulder][0]) / 2;
    const shy = (p[COCO.l_shoulder][1] + p[COCO.r_shoulder][1]) / 2;
    const hpx = (p[COCO.l_hip][0] + p[COCO.r_hip][0]) / 2;
    const hpy = (p[COCO.l_hip][1] + p[COCO.r_hip][1]) / 2;
    return Math.hypot(shx - hpx, shy - hpy);
  });
}

// Divide every frame by its torso scale; pixels become torso units.
export function normalize(points: number[][][], scale: number[]): number[][][] {
  return points.map((p, t) => {
    const d = Math.max(scale[t], 1e-9);
    return p.map(([x, y]) => [x / d, y / d]);
  });
}

export type Gate = { ok: boolean[]; reasons: Record<string, number> };

// (T,) plausibility flags and the count of frames each rule rejected. A frame
// passes when the torso is measurable and every named bone lies in its band;
// rules are counted independently so the sidecar can say why.
export function gate(points: number[][][], scale: number[]): Gate {
  const ok = scale.map((s) => s >= TORSO_FLOOR_PX);
  const reasons: Record<string, number> = { torso_floor: ok.filter((v) => !v).length };
  const norm = normalize(points, scale);
  for (const [a, b, lo, hi] of BONE_BANDS) {
    const key = `${a}-${b}`;
    let rejected = 0;
    ok.forEach((_, t) => {
      const d = Math.hypot(norm[t][COCO[a]][0] - norm[t][COCO[b]][0], norm[t][COCO[a]][1] - norm[t][COCO[b]][1]);
      const bad = d < lo || d > hi;
      if (bad && ok[t]) rejected++;
      if (bad) ok[t] = false;
    });
    reasons[key] = rejected;
  }
  return { ok, reasons };
}

// (T,) mirrored left/right mismatch about the hip midpoint, torso units.
export function symmetry(norm: number[][][]): number[] {
  return norm.map((p) => {
    const cx = (p[COCO.l_hip][0] + p[COCO.r_hip][0]) / 2;
    let sum = 0;
    for (const [a, b] of PAIRS) {
      const pa = p[COCO[a]];
      const pb = p[COCO[b]];
      sum += Math.hypot(pa[0] - (2 * cx - pb[0]), pa[1] - pb[1]);
    }
    return sum / PAIRS.length;
  });
}

// Runs of frames where a body part is on the box's floor line, (first, last)
// inclusive. The floor is the box bottom; ankles and head count because
// powermoves rest on both.
export function contactRuns(points: number[][][], box: number[][] | undefined, ok: boolean[]): [number, number][] {
  if (!box) return [];
  const near = points.map((p, t) => {
    const h = Math.max(box[t][3], 1e-9);
    const floor = box[t][1] + box[t][3];
    const tol = CONTACT_FRAC * h;
    return (["l_ankle", "r_ankle", "nose"] as const).some((n) => p[COCO[n]][1] >= floor - tol) && ok[t];
  });
  const runs: [number, number][] = [];
  let start: number | null = null;
  near.forEach((v, i) => {
    if (v && start === null) start = i;
    else if (!v && start !== null) {
      runs.push([start, i - 1]);
      start = null;
    }
  });
  if (start !== null) runs.push([start, near.length - 1]);
  return runs;
}
