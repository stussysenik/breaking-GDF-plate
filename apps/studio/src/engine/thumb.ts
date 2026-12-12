// Library row preview: one clearly-visible frame of a record, fitted into the
// SVG box as bone segments. Pure geometry, so the template is only a renderer
// and the fit is checkable without a browser.
export type ThumbPoint = [number, number];
export type ThumbSeg = [ThumbPoint, ThumbPoint];
export type ThumbPose = { segs: ThumbSeg[]; dots: ThumbPoint[]; frame: number; joints: number };

export type ThumbOptions = {
  space?: "2d" | "3d";
  // Bone edges as joint indexes; 2D defaults to the COCO-17 skeleton.
  bones?: [number, number][] | null;
  // Force one source frame (playback) instead of the fullest sampled frame.
  frame?: number;
  width?: number;
  height?: number;
  pad?: number;
};

// COCO-17 bones, the order BRACE stores (mirrors the stage's 2D layer).
const COCO_BONES: [number, number][] = [
  [15, 13], [13, 11], [16, 14], [14, 12], [11, 12], [5, 11], [6, 12],
  [5, 6], [5, 7], [6, 8], [7, 9], [8, 10], [1, 2], [0, 1], [0, 2],
  [1, 3], [2, 4], [3, 5], [4, 6],
];

// A served joint is drawn only when it has a real position: missing rows are
// zero (or non-finite), and a zero row is never a place on the floor.
const visible = (q: number[] | undefined): q is number[] =>
  !!q && Number.isFinite(q[0]) && Number.isFinite(q[1]) && !(q[0] === 0 && q[1] === 0 && !q[2]);

// Playback samples at most this many frames of a clip: enough to read the
// motion, cheap enough to redraw one row at a time.
export const THUMB_PLAY_MAX = 48;
export function thumbFrameCount(keypoints: unknown[] | undefined, max = THUMB_PLAY_MAX): number {
  const n = ((keypoints as number[][][] | undefined) ?? []).length;
  return Math.min(n, max);
}
// Playback position i of `count` maps onto the clip's own frames, so the
// preview covers the whole take even when it is sampled down.
export function thumbSourceFrame(i: number, count: number, total: number): number {
  if (total <= 0) return 0;
  if (count <= 1) return 0;
  const k = Math.min(Math.max(0, Math.round(i)), count - 1);
  return Math.round((k * (total - 1)) / (count - 1));
}

export function thumbPose(keypoints: unknown[] | undefined, opts: ThumbOptions = {}): ThumbPose | null {
  const { space = "3d", bones, frame, width = 64, height = 48, pad = 0.08 } = opts;
  const frames = (keypoints as number[][][] | undefined) ?? [];
  if (!frames.length) return null;

  // The fullest frame reads best. Sampling keeps a long clip cheap, and a tie
  // keeps the earliest frame so the preview is deterministic. Playback passes
  // an explicit frame instead, clamped to the clip.
  let best = -1, bestCount = 0;
  if (frame !== undefined) {
    best = Math.min(frames.length - 1, Math.max(0, Math.round(frame)));
  } else {
    const step = Math.max(1, Math.ceil(frames.length / 60));
    for (let i = 0; i < frames.length; i += step) {
      const n = (frames[i] ?? []).filter(visible).length;
      if (n > bestCount) { bestCount = n; best = i; }
    }
  }
  if (best < 0) return null;

  const raw = frames[best] ?? [];
  // z is up in the 3D rig data, so the front elevation is (x, z). Flat legacy
  // data with no z spread falls back to y, and 2D pixels are y-down, flipped
  // below so a standing figure is drawn standing.
  let zMin = Infinity, zMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  for (const q of raw) {
    if (!visible(q)) continue;
    zMin = Math.min(zMin, q[2] ?? 0); zMax = Math.max(zMax, q[2] ?? 0);
    yMin = Math.min(yMin, q[1]); yMax = Math.max(yMax, q[1]);
  }
  const useY = space === "3d" && zMax - zMin < yMax - yMin;

  const pts: (ThumbPoint | null)[] = raw.map((q) => {
    if (!visible(q)) return null;
    return space === "2d" ? [q[0], -q[1]] : [q[0], useY ? q[1] : q[2] ?? 0];
  });

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (!p) continue;
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  if (!Number.isFinite(minX)) return null;

  // Uniform scale keeps the body's proportions; the short axis is centred.
  const innerW = width * (1 - 2 * pad), innerH = height * (1 - 2 * pad);
  const spanX = maxX - minX, spanY = maxY - minY;
  const s = Math.min(innerW / Math.max(1e-6, spanX), innerH / Math.max(1e-6, spanY));
  const ox = (width - spanX * s) / 2, oy = (height - spanY * s) / 2;
  const fit = (p: ThumbPoint): ThumbPoint => [ox + (p[0] - minX) * s, height - (oy + (p[1] - minY) * s)];

  const fitted = pts.map((p) => (p ? fit(p) : null));
  const dots = fitted.filter((p): p is ThumbPoint => p !== null);
  const edges = bones ?? (space === "2d" ? COCO_BONES : []);
  const segs: ThumbSeg[] = [];
  for (const [a, b] of edges) {
    const A = fitted[a], B = fitted[b];
    if (A && B) segs.push([A, B]);
  }
  return { segs, dots, frame: best, joints: dots.length };
}
