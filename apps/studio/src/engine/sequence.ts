// Pure clip-sequence model: ordered clip instances plus derived gaps.
// No DOM, no stage - so gap math and ripple edits are unit-testable.
import type { CurveName } from "./easing.ts";

export type GapEase = "auto" | "smooth" | "linear" | "hold";

export type SequenceClip = {
  uid: string;
  sourceId: string;
  name: string;
  category?: string;
  start: number;
  end: number;
};

export type SequenceGap = {
  id: string;
  index: number;
  from: number;
  to: number;
  frames: number;
  prevClipUid: string | null;
  nextClipUid: string | null;
  ease: GapEase;
};

export type GapEaseEntry = { gapId: string; ease: GapEase };

export type SequenceState = {
  total: number;
  clips: SequenceClip[];
  gapEases: GapEaseEntry[];
};

export const MAX_TOTAL = 3600;

const isInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

export function isGapEase(v: unknown): v is GapEase {
  return v === "auto" || v === "smooth" || v === "linear" || v === "hold";
}

export function normalizeClips(clips: SequenceClip[]): SequenceClip[] {
  return clips
    .filter((c) => c && typeof c.uid === "string" && c.uid && typeof c.name === "string" && isInt(c.start) && isInt(c.end) && c.end >= c.start)
    .map((c) => ({
      uid: c.uid,
      sourceId: typeof c.sourceId === "string" ? c.sourceId : c.uid,
      name: c.name.trim() || "clip",
      ...(typeof c.category === "string" && c.category.trim() ? { category: c.category.trim() } : {}),
      start: c.start,
      end: c.end,
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end || a.uid.localeCompare(b.uid));
}

export function gapId(prevUid: string | null, nextUid: string | null): string {
  return `gap:${prevUid ?? "start"}:${nextUid ?? "end"}`;
}

export function sequenceGaps(clips: SequenceClip[], total: number, gapEases: GapEaseEntry[] = []): SequenceGap[] {
  const ordered = normalizeClips(clips);
  const easeById = new Map(gapEases.filter((e) => e && typeof e.gapId === "string" && isGapEase(e.ease)).map((e) => [e.gapId, e.ease]));
  const out: SequenceGap[] = [];
  const push = (from: number, to: number, prevClipUid: string | null, nextClipUid: string | null) => {
    if (to < from) return;
    const id = gapId(prevClipUid, nextClipUid);
    out.push({ id, index: out.length + 1, from, to, frames: to - from + 1, prevClipUid, nextClipUid, ease: easeById.get(id) ?? "auto" });
  };
  if (!ordered.length) {
    if (total > 0) push(0, total - 1, null, null);
    return out;
  }
  if (ordered[0].start > 0) push(0, ordered[0].start - 1, null, ordered[0].uid);
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i];
    const b = ordered[i + 1];
    if (b.start > a.end + 1) push(a.end + 1, b.start - 1, a.uid, b.uid);
  }
  return out;
}

export function occupiedEnd(clips: SequenceClip[], total: number): number {
  const ordered = normalizeClips(clips);
  if (!ordered.length) return -1;
  return Math.max(total - 1, ordered[ordered.length - 1].end);
}

export function makeClipUid(sourceId: string, n: number): string {
  return `clip-${n}-${sourceId.replace(/[^a-z0-9_-]+/gi, "-").toLowerCase()}`;
}

export function nextClipUid(clips: SequenceClip[], sourceId: string): string {
  let n = clips.length + 1;
  let uid = makeClipUid(sourceId, n);
  const used = new Set(clips.map((c) => c.uid));
  while (used.has(uid)) { n++; uid = makeClipUid(sourceId, n); }
  return uid;
}

export function clipSourceLabel(name: string, category?: string): string {
  const n = name.trim() || "clip";
  const c = (category ?? "").trim();
  return c ? `${c} · ${n}` : n;
}

export function displayClipName(clip: SequenceClip, index: number): string {
  return `${index + 1} · ${clipSourceLabel(clip.name, clip.category)}`;
}

export function appendClipToSequence(
  state: SequenceState,
  clip: Omit<SequenceClip, "uid" | "start" | "end"> & { frames: number; appendGapFrames?: number },
  opts: { replaceBlankStarter?: boolean; startAt?: number } = {},
): { ok: true; state: SequenceState; clip: SequenceClip } | { ok: false; reason: string } {
  const frames = Math.round(clip.frames);
  if (!Number.isInteger(frames) || frames < 2) return { ok: false, reason: "append: no frames to add" };
  const gap = Math.max(0, Math.min(60, Math.round(clip.appendGapFrames ?? 0)));
  const ordered = normalizeClips(state.clips);
  const replaceBlank = !!opts.replaceBlankStarter && ordered.length === 0;
  const start = replaceBlank ? 0 : Math.max(0, Math.round(opts.startAt ?? (ordered.length ? ordered[ordered.length - 1].end + 1 + gap : state.total + gap)));
  const end = start + frames - 1;
  const total = replaceBlank ? frames : Math.max(state.total, end + 1);
  if (total > MAX_TOTAL) return { ok: false, reason: "append: stage limit is 3600 frames" };
  const uid = nextClipUid(ordered, clip.sourceId);
  const nextClip: SequenceClip = {
    uid,
    sourceId: clip.sourceId,
    name: clip.name.trim() || "clip",
    ...(clip.category?.trim() ? { category: clip.category.trim() } : {}),
    start,
    end,
  };
  return { ok: true, clip: nextClip, state: { total, clips: [...ordered, nextClip].sort((a, b) => a.start - b.start), gapEases: state.gapEases.slice() } };
}

function shiftClips(clips: SequenceClip[], fromStart: number, delta: number): SequenceClip[] | null {
  const next = clips.map((c) => (c.start >= fromStart ? { ...c, start: c.start + delta, end: c.end + delta } : c));
  if (next.some((c) => c.start < 0 || c.end < c.start)) return null;
  for (let i = 1; i < next.length; i++) if (next[i].start <= next[i - 1].end) return null;
  return next;
}

function shiftGapEases(gapEases: GapEaseEntry[], clipsBefore: SequenceClip[], clipsAfter: SequenceClip[]): GapEaseEntry[] {
  // Gap ids are derived from neighboring clip uids, so they survive ripples.
  const beforeIds = new Set(sequenceGaps(clipsBefore, 999999, gapEases).map((g) => g.id));
  const afterIds = new Set(sequenceGaps(clipsAfter, 999999, gapEases).map((g) => g.id));
  return gapEases.filter((e) => afterIds.has(e.gapId) || beforeIds.has(e.gapId));
}

export function resizeGapInSequence(
  state: SequenceState,
  gap: SequenceGap,
  newFrames: number,
): { ok: true; state: SequenceState } | { ok: false; reason: string } {
  const frames = Math.max(0, Math.min(120, Math.round(newFrames)));
  const delta = frames - gap.frames;
  if (delta === 0) return { ok: true, state };
  const ordered = normalizeClips(state.clips);
  const shifted = shiftClips(ordered, gap.to + 1, delta);
  if (!shifted) return { ok: false, reason: "gap resize: clips would overlap" };
  const total = Math.max(2, state.total + delta);
  if (total > MAX_TOTAL) return { ok: false, reason: "gap resize: stage limit is 3600 frames" };
  return { ok: true, state: { total, clips: shifted, gapEases: shiftGapEases(state.gapEases, ordered, shifted) } };
}

export function closeGapInSequence(state: SequenceState, gap: SequenceGap) {
  return resizeGapInSequence(state, gap, 0);
}

export function insertGapInSequence(
  state: SequenceState,
  afterClipUid: string,
  frames: number,
): { ok: true; state: SequenceState; gap: SequenceGap | null } | { ok: false; reason: string } {
  const n = Math.max(1, Math.min(120, Math.round(frames)));
  const ordered = normalizeClips(state.clips);
  const idx = ordered.findIndex((c) => c.uid === afterClipUid);
  if (idx < 0) return { ok: false, reason: "gap insert: clip not found" };
  const at = ordered[idx].end + 1;
  const shifted = shiftClips(ordered, at, n);
  if (!shifted) return { ok: false, reason: "gap insert: clips would overlap" };
  const total = state.total + n;
  if (total > MAX_TOTAL) return { ok: false, reason: "gap insert: stage limit is 3600 frames" };
  const next = { total, clips: shifted, gapEases: shiftGapEases(state.gapEases, ordered, shifted) };
  const gap = sequenceGaps(next.clips, next.total, next.gapEases).find((g) => g.prevClipUid === afterClipUid) ?? null;
  return { ok: true, state: next, gap };
}

export function removeClipFromSequence(
  state: SequenceState,
  clipUid: string,
  opts: { closeGap?: boolean } = {},
): { ok: true; state: SequenceState } | { ok: false; reason: string } {
  const ordered = normalizeClips(state.clips);
  const idx = ordered.findIndex((c) => c.uid === clipUid);
  if (idx < 0) return { ok: false, reason: "clip not found" };
  const clip = ordered[idx];
  const removedSpan = clip.end - clip.start + 1;
  const remaining = ordered.filter((c) => c.uid !== clipUid);
  if (!remaining.length) {
    return { ok: true, state: { total: Math.max(2, state.total), clips: [], gapEases: [] } };
  }
  let next = remaining;
  let total = state.total;
  if (opts.closeGap) {
    const shifted = shiftClips(next, clip.end + 1, -removedSpan);
    if (!shifted) return { ok: false, reason: "clip remove: clips would overlap" };
    next = shifted;
    total = Math.max(2, total - removedSpan);
  }
  return { ok: true, state: { total, clips: next, gapEases: shiftGapEases(state.gapEases, ordered, next) } };
}

export function setGapEase(state: SequenceState, gapIdValue: string, ease: GapEase): SequenceState {
  const rest = state.gapEases.filter((e) => e.gapId !== gapIdValue);
  return { ...state, gapEases: [...rest, { gapId: gapIdValue, ease }] };
}

export function gapById(state: SequenceState, id: string): SequenceGap | null {
  return sequenceGaps(state.clips, state.total, state.gapEases).find((g) => g.id === id) ?? null;
}

export function alignPoseXY(pose: number[][], dx: number, dy: number): number[][] {
  if (dx === 0 && dy === 0) return pose.map((q) => q.slice());
  return pose.map((q) => [q[0] + dx, q[1] + dy, q[2]]);
}

export function pelvisOf(pose: number[][] | null, pelvisIndex = 0): [number, number, number] | null {
  const p = pose?.[pelvisIndex];
  if (!p || p.length < 3) return null;
  return [p[0], p[1], p[2]];
}

export function parseClipsV2(v: unknown): SequenceClip[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const clips: SequenceClip[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const c = x as Partial<SequenceClip>;
    if (typeof c.uid !== "string" || !c.uid.trim()) continue;
    if (typeof c.name !== "string" || !c.name.trim()) continue;
    if (!isInt(c.start) || !isInt(c.end) || c.end < c.start) continue;
    clips.push({
      uid: c.uid,
      sourceId: typeof c.sourceId === "string" && c.sourceId ? c.sourceId : c.uid,
      name: c.name.trim(),
      ...(typeof c.category === "string" && c.category.trim() ? { category: c.category.trim() } : {}),
      start: c.start,
      end: c.end,
    });
  }
  const norm = normalizeClips(clips);
  return norm.length ? norm : undefined;
}

export function parseGapEases(v: unknown): GapEaseEntry[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v
    .filter((x): x is GapEaseEntry => !!x && typeof x === "object" && typeof (x as GapEaseEntry).gapId === "string" && isGapEase((x as GapEaseEntry).ease))
    .map((x) => ({ gapId: x.gapId, ease: x.ease }));
  return out.length ? out : undefined;
}

// Rebuild legacy single-frame-span clips from key labels when no v2 clips exist.
export function clipsFromLabels(labels: { frame: number; label: string }[], total: number): SequenceClip[] {
  const ordered = [...labels].filter((l) => l.label.trim()).sort((a, b) => a.frame - b.frame);
  const out: SequenceClip[] = [];
  let cur: { label: string; start: number; end: number } | null = null;
  for (const l of ordered) {
    const label = l.label.trim();
    if (cur && cur.label === label && l.frame <= cur.end + 60) { cur.end = l.frame; continue; }
    if (cur) out.push(curToClip(cur, out.length));
    cur = { label, start: l.frame, end: l.frame };
  }
  if (cur) out.push(curToClip(cur, out.length));
  // Extend last clip to total-1 only when it is the sole clip and starts at 0 (legacy append shape).
  if (out.length === 1 && out[0].start === 0 && total > out[0].end + 1) out[0] = { ...out[0], end: total - 1 };
  return out;
}

function curToClip(cur: { label: string; start: number; end: number }, i: number): SequenceClip {
  const name = cur.label;
  return { uid: `legacy-${i + 1}-${name.replace(/[^a-z0-9_-]+/gi, "-").toLowerCase()}`, sourceId: name, name, start: cur.start, end: cur.end };
}

export function keyLabelMapFromClips(clips: SequenceClip[]): [number, string][] {
  return normalizeClips(clips).map((c, i) => [c.start, displayClipName(c, i)]);
}
