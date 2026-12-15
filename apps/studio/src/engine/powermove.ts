// Powermove generator: remix one measured 3D revolution into a keyed
// phrase. The source capture supplies the geometry (plant pivot, pelvis
// orbit, tuck/extended phase); the parameters supply only what a remix
// can honestly change — revolutions, tempo, plant side, key density.
// Depth is never invented here: an open (non-looping) source repeats at
// its own length, and a closed source closes again at every seam because
// the final key is the first pose by construction. Vision: docs/modeler.md.
import type { Frames } from "./mirror";

// The stage supplies its rig mirror (mirror.ts); injecting it keeps this
// module importable by the headless `node --test` runner, which cannot
// resolve the bundler's extensionless engine imports.
export type PowermoveDeps = { mirror: (pose: number[][]) => number[][] };

export type PowermoveParams = {
  revs: number;
  secondsPerRev: number;
  plant: "captured" | "mirror";
  step: number;
};

export type PowermoveResult =
  | { ok: true; keys: Frames; total: number }
  | { ok: false; reason: string };

// Same ceiling the stage enforces on resize/retime (stage.ts setLength).
export const POWERMOVE_MAX_TOTAL = 600;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function isPose(row: unknown, joints: number): row is number[] {
  return Array.isArray(row) && row.length >= 3 && row.slice(0, 3).every((n) => typeof n === "number" && Number.isFinite(n));
}

function widestGap(a: number[][], b: number[][]): number {
  let worst = 0;
  for (let j = 0; j < a.length; j++) {
    const d = Math.hypot((a[j][0] || 0) - (b[j][0] || 0), (a[j][1] || 0) - (b[j][1] || 0), (a[j][2] || 0) - (b[j][2] || 0));
    if (d > worst) worst = d;
  }
  return worst;
}

export function generatePowermove(
  rows: number[][][],
  jointNames: readonly string[],
  stageFps: number,
  params: PowermoveParams,
  deps: PowermoveDeps,
): PowermoveResult {
  const joints = jointNames.length;
  if (joints < 1 || rows.length < 2) return { ok: false, reason: "generator: source needs at least 2 poses" };
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== joints || !row.every((q) => isPose(q, joints))) {
      return { ok: false, reason: "generator: source poses do not match this rig" };
    }
  }
  const fps = stageFps > 0 ? stageFps : 60;
  const revs = clamp(Math.round(params.revs) || 1, 1, 16);
  const sec = clamp(Number(params.secondsPerRev) || 0.84, 0.3, 5);
  const step = clamp(Math.floor(params.step) || 1, 1, 30);
  // A closed source (last pose = first, the authored loops) owns its seam
  // frame once; an open source repeats whole, seam jump included and named
  // by the repeat itself rather than smoothed away.
  const closed = widestGap(rows[0], rows[rows.length - 1]) <= 1;
  const period = closed ? rows.length - 1 : rows.length;
  if (period < 1) return { ok: false, reason: "generator: source revolution is empty" };
  const total = Math.round(revs * sec * fps) + 1;
  if (total > POWERMOVE_MAX_TOTAL) {
    return { ok: false, reason: `generator: ${total} frames exceeds the ${POWERMOVE_MAX_TOTAL}-frame stage cap — fewer revolutions or a faster tempo` };
  }
  const poseAt = (f: number): number[][] => {
    const u = (f / fps / sec) % 1;
    const src = rows[Math.round(u * period) % rows.length].map((q) => q.slice());
    return params.plant === "mirror" ? deps.mirror(src) : src;
  };
  const keys: Frames = new Map();
  for (let f = 0; f < total; f += step) keys.set(f, poseAt(f));
  // The seam key is the first pose exactly, never a rounded neighbour: a
  // loop must re-enter at its own starting pose or the solver invents
  // force at the wrap.
  const first = rows[0].map((q) => q.slice());
  keys.set(total - 1, params.plant === "mirror" ? deps.mirror(first) : first);
  return { ok: true, keys, total };
}
