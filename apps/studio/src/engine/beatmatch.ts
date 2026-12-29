// Beat match: grid points at subdivisions, snapping plans for keys, how well
// keys sit on the beat, and fitting a move to a whole number of beats.
// Pure and deterministic: the same frames and grid give the same result.
import { warpMotion, type WarpResult } from "./beatmap.ts";

export type Subdivision = 1 | 2 | 4 | 8;
export const SUBDIVISIONS: Subdivision[] = [1, 2, 4, 8];

// Whole beats plus evenly spaced points between consecutive beats.
export function gridPoints(beats: number[], subdivision: Subdivision = 1): number[] {
  const b = [...new Set(beats.filter((x) => Number.isFinite(x)))].sort((a, c) => a - c);
  if (!b.length) return [];
  const sub = SUBDIVISIONS.includes(subdivision) ? subdivision : 1;
  if (sub === 1) return b;
  const out: number[] = [];
  for (let i = 0; i < b.length; i++) {
    out.push(b[i]);
    const next = b[i + 1];
    if (next === undefined) break;
    for (let k = 1; k < sub; k++) out.push(Math.round(b[i] + ((next - b[i]) * k) / sub));
  }
  return [...new Set(out)].sort((a, c) => a - c);
}

// Snap tolerance: 80 ms in frames (2 frames at 30 fps, 5 at 60 fps).
export function snapToleranceFrames(fps: number): number {
  return Math.max(2, Math.round((fps > 0 ? fps : 30) * 0.08));
}

export function nearestPoint(frame: number, grid: number[]): { frame: number; dist: number } | null {
  if (!grid.length) return null;
  let best = grid[0];
  let bd = Math.abs(best - frame);
  for (const g of grid) {
    const d = Math.abs(g - frame);
    if (d < bd) {
      bd = d;
      best = g;
    }
  }
  return { frame: best, dist: bd };
}

export type SnapMove = { from: number; to: number; dist: number };
export type SnapPlan = {
  moves: SnapMove[];
  kept: { frame: number; dist: number }[];
  conflicts: { frame: number; to: number }[];
};

// Every key inside the tolerance moves to its nearest grid point. A grid point
// already held by a key that stays, or claimed by an earlier key, is a
// conflict: the later key keeps its frame and is reported.
export function planSnap(frames: number[], grid: number[], threshold: number): SnapPlan {
  const sorted = [...new Set(frames)].filter((f) => Number.isFinite(f)).sort((a, b) => a - b);
  const moves: SnapMove[] = [];
  const kept: { frame: number; dist: number }[] = [];
  const conflicts: { frame: number; to: number }[] = [];
  const desired = new Map<number, number>();
  const occupied = new Set<number>();
  for (const f of sorted) {
    const near = nearestPoint(f, grid);
    if (!near) {
      kept.push({ frame: f, dist: Infinity });
      continue;
    }
    if (near.dist > threshold) {
      kept.push({ frame: f, dist: near.dist });
      occupied.add(f);
      continue;
    }
    if (near.frame === f) {
      occupied.add(f);
      continue;
    }
    desired.set(f, near.frame);
  }
  for (const f of sorted) {
    const to = desired.get(f);
    if (to === undefined) continue;
    if (occupied.has(to)) {
      conflicts.push({ frame: f, to });
      continue;
    }
    occupied.add(to);
    moves.push({ from: f, to, dist: Math.abs(to - f) });
  }
  return { moves, kept, conflicts };
}

export type KeyBeatRow = { frame: number; nearest: number; offsetFrames: number; offsetMs: number; on: boolean };
export type BeatMatchReport = {
  keys: number;
  on: number;
  ratio: number;
  meanOffsetMs: number;
  meanAbsOffsetMs: number;
  maxOffsetFrames: number;
  toleranceFrames: number;
  rows: KeyBeatRow[];
};

// How well each key sits on the grid: `on` means inside the tolerance.
export function evaluateBeatMatch(frames: number[], grid: number[], fps: number, toleranceFrames: number): BeatMatchReport {
  const rate = fps > 0 ? fps : 30;
  const rows: KeyBeatRow[] = [];
  for (const f of [...new Set(frames)].sort((a, b) => a - b)) {
    const near = nearestPoint(f, grid);
    if (!near) continue;
    const offsetFrames = f - near.frame;
    rows.push({
      frame: f,
      nearest: near.frame,
      offsetFrames,
      offsetMs: Math.round((offsetFrames / rate) * 1000),
      on: Math.abs(offsetFrames) <= toleranceFrames,
    });
  }
  const n = rows.length;
  const on = rows.filter((r) => r.on).length;
  const sumAbs = rows.reduce((s, r) => s + Math.abs(r.offsetFrames), 0);
  return {
    keys: n,
    on,
    ratio: n ? on / n : 0,
    meanOffsetMs: n ? Math.round((rows.reduce((s, r) => s + r.offsetFrames, 0) / n / rate) * 1000) : 0,
    meanAbsOffsetMs: n ? Math.round((sumAbs / n / rate) * 1000) : 0,
    maxOffsetFrames: rows.reduce((m, r) => Math.max(m, Math.abs(r.offsetFrames)), 0),
    toleranceFrames,
    rows,
  };
}

// Fit the keys so the span from the first key to the last key covers `beats`
// beats, starting at the beat time nearest the first key. Poses never change.
export function fitKeysToBeats(
  keys: { frame: number; pose: number[][] }[],
  beatTimes: number[],
  bpm: number,
  fps: number,
  beats: number,
): WarpResult {
  if (!(fps > 0)) return { ok: false, reason: "fps must be > 0" };
  if (!(bpm > 0)) return { ok: false, reason: "no tempo for this track" };
  if (!Number.isFinite(beats) || beats < 1 || beats > 64) return { ok: false, reason: "beats must be 1..64" };
  const sorted = [...keys].sort((a, b) => a.frame - b.frame);
  if (sorted.length < 2) return { ok: false, reason: "need at least 2 keys to fit" };
  const times = beatTimes.filter((t) => Number.isFinite(t));
  if (!times.length) return { ok: false, reason: "no beat grid for this track" };
  const first = sorted[0].frame;
  const last = sorted[sorted.length - 1].frame;
  if (last <= first) return { ok: false, reason: "keys need two different frames" };
  const t0 = times.reduce((best, t) => (Math.abs(t - first / fps) < Math.abs(best - first / fps) ? t : best), times[0]);
  const anchors = [
    { motionFrame: first, beatTime: t0 },
    { motionFrame: last, beatTime: t0 + (beats * 60) / bpm },
  ];
  // warpMotion requires at least two anchors and strictly rising beat times.
  const anchorsOk = anchors[1].beatTime > anchors[0].beatTime;
  if (!anchorsOk) return { ok: false, reason: "beats must be positive" };
  return warpMotion(sorted, anchors, fps);
}
