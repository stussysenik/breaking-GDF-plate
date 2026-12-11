// Timeline editing on the sparse key map, legacy parity with insertFrame /
// cutFrame / repeatSpan / retime. The record itself is read-only in the studio,
// so these transform the authored keys and the stage's length override.
export type Frames = Map<number, number[][]>;

const copyPose = (p: number[][]): number[][] => p.map((q) => q.slice());

// A Map is insertion-ordered; rebuilding sorted keeps every downstream
// assumption (first/last key, export order) true by construction.
function build(entries: [number, number[][]][]): Frames {
  return new Map(entries.sort((a, b) => a[0] - b[0]).map(([f, p]) => [f, copyPose(p)]));
}

export function insertFrame(keys: Frames, f: number): Frames {
  return build([...keys].map(([k, p]) => [k >= f ? k + 1 : k, p] as [number, number[][]]));
}

export function cutFrame(keys: Frames, f: number): Frames {
  return build([...keys].filter(([k]) => k !== f).map(([k, p]) => [k > f ? k - 1 : k, p] as [number, number[][]]));
}

// The span is copied right after itself and everything later shifts: the
// phrase plays twice, keys included.
export function repeatSpan(keys: Frames, a: number, b: number): Frames {
  if (b < a) return build([...keys]);
  const len = b - a + 1;
  const out: [number, number[][]][] = [];
  for (const [k, p] of keys) out.push([k > b ? k + len : k, p]);
  for (const [k, p] of keys) if (k >= a && k <= b) out.push([k + len, p]);
  return build(out);
}

// Legacy resamples by linear ratio so the last frame stays last; keys ride the
// same mapping and a collision keeps the later key, exactly like the Map.set
// loop it replaces.
export function retimeKeys(keys: Frames, factor: number, total: number): { keys: Frames; total: number } {
  const s = Math.max(0.1, Math.min(10, factor));
  const n = Math.max(2, Math.min(600, Math.round((total - 1) / s) + 1));
  if (n === total) return { keys: build([...keys]), total };
  const ratio = total > 1 ? (total - 1) / (n - 1) : 1;
  const mapped = new Map<number, number[][]>();
  for (const [f, p] of [...keys].sort((x, y) => x[0] - y[0])) {
    mapped.set(Math.min(n - 1, Math.max(0, Math.round(f / ratio))), p);
  }
  return { keys: build([...mapped]), total: n };
}

// Legacy key drag: one key moves to a free frame. A taken frame, a frame
// outside [0, last] or a missing source refuses the whole move (null), so a
// drag can never overwrite another key or mutate the map on a no-op.
export function moveKey(keys: Frames, from: number, to: number, last: number): Frames | null {
  if (to === from || !Number.isInteger(to) || to < 0 || to > last) return null;
  if (!keys.has(from) || keys.has(to)) return null;
  return build([...keys].map(([k, p]) => [k === from ? to : k, p] as [number, number[][]]));
}

// Legacy stepKey: the neighbouring key in one direction, strictly past the
// current frame, or null at the end of the keys.
export function stepKey(keys: number[], f: number, dir: 1 | -1): number | null {
  const sorted = [...keys].sort((a, b) => a - b);
  return dir > 0 ? sorted.find((k) => k > f) ?? null : [...sorted].reverse().find((k) => k < f) ?? null;
}

// Legacy regionOf: a two-handle selection normalized to a sorted, in-range
// span. Either handle unset (negative) or a non-integer clears it.
export function regionOf(a: number, b: number, last: number): { a: number; b: number } | null {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return null;
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return { a: Math.min(lo, last), b: Math.min(hi, last) };
}

// Legacy playback bounds: with a range (the region, else the loop range) the
// playhead is clamped into it and wraps at its end; without one the whole
// stage cycles. Pure so the wrap rules run headless.
export function loopFrame(frame: number, total: number, range: [number, number] | null): number {
  if (!range) return total > 1 ? (frame + 1) % total : 0;
  const [lo, hi] = range;
  if (frame < lo) return lo;
  if (frame >= hi) return lo;
  return frame + 1;
}

// Legacy region shift on a timeline edit at f: an insert moves handles at or
// after f, a cut moves handles strictly after it, so the region keeps
// covering the same authored frames.
export function shiftRegion(region: { a: number; b: number }, f: number, d: number): { a: number; b: number } {
  const move = (k: number) => (d > 0 ? (k >= f ? k + d : k) : k > f ? k + d : k);
  return { a: move(region.a), b: move(region.b) };
}

// Trimming is refused when a key would fall outside the new length; the
// caller reports the blocking frame instead of silently dropping authoring.
export function trimCheck(keys: Frames, n: number): { ok: true } | { ok: false; last: number } {
  const last = keys.size ? Math.max(...keys.keys()) : -1;
  return last < n ? { ok: true } : { ok: false, last };
}

// A reference capture has its own fps, so it is matched to the stage by time,
// never by frame index: a 120 fps capture keyed into a 60 fps stage keeps its
// real tempo instead of playing twice as fast. Missing fps falls back to the
// other side's rate, which makes the mapping the identity.
export function referenceIndex(stageFrame: number, stageFps: number, refFrames: number, refFps: number): number {
  const sf = stageFps > 0 ? stageFps : 60;
  const rf = refFps > 0 ? refFps : sf;
  return Math.max(0, Math.min(refFrames - 1, Math.round((stageFrame / sf) * rf)));
}

// The stage frames to key from a reference, every `step`: frames past the
// capture's end are dropped (never frozen), and the capture's last frame is
// always keyed so the replica ends where the reference ends.
export function referenceFrames(stageFrames: number, stageFps: number, refFrames: number, refFps: number, step: number): number[] {
  const s = Math.max(1, Math.floor(step) || 1);
  if (stageFrames < 1 || refFrames < 1) return [];
  const sf = stageFps > 0 ? stageFps : 60;
  const rf = refFps > 0 ? refFps : sf;
  const lastStage = Math.min(stageFrames - 1, Math.floor(((refFrames - 1) / rf) * sf));
  const out: number[] = [];
  for (let f = 0; f <= lastStage; f += s) out.push(f);
  if (lastStage >= 0 && out[out.length - 1] !== lastStage) out.push(lastStage);
  return out;
}
