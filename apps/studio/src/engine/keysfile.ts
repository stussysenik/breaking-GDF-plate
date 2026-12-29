// breakfloor.keys: the authored move as one portable JSON file. It carries the
// keyframes, the per-joint curves, the key source labels and the segments those
// labels form. Music and beat data are never part of it.
import { parseCurves, parseKeyLabels, type CurveEdit, type KeyEdit, type KeyLabelEdit } from "./edits.ts";
import { parseClipsV2, parseGapEases, type SequenceClip, type GapEaseEntry } from "./sequence.ts";

export const KEYS_SCHEMA = "breakfloor.keys";

export type KeySegment = { index: number; from: number; to: number; keys: number; label: string };
export type KeysFile = {
  schema: typeof KEYS_SCHEMA;
  version: 1;
  id: string;
  name: string | null;
  fps: number | null;
  frames: number;
  units: "mm";
  space: "3d";
  joints: string[];
  keys: KeyEdit[];
  curves: CurveEdit[];
  labels: KeyLabelEdit[];
  segments: KeySegment[];
  clips?: SequenceClip[];
  gapEases?: GapEaseEntry[];
  total?: number;
};

// Consecutive keys with the same source label form one segment; keys with no
// label get label "" and still form a segment of their own.
export function keySegments(keys: KeyEdit[], labels: KeyLabelEdit[] = []): KeySegment[] {
  const map = new Map(labels);
  const frames = [...new Set(keys.map((k) => k.frame))].sort((a, b) => a - b);
  const out: KeySegment[] = [];
  let cur: KeySegment | null = null;
  let prevLabel = "";
  for (const f of frames) {
    const label = (map.get(f) ?? "").trim();
    if (cur && label === prevLabel) {
      cur.to = f;
      cur.keys++;
    } else {
      cur = { index: out.length + 1, from: f, to: f, keys: 1, label };
      out.push(cur);
      prevLabel = label;
    }
  }
  return out;
}

export function buildKeysFile(args: {
  id: string;
  name: string | null;
  fps: number | null;
  frames: number;
  joints: string[];
  keys: KeyEdit[];
  curves: CurveEdit[];
  labels: KeyLabelEdit[];
  clips?: SequenceClip[];
  gapEases?: GapEaseEntry[];
  total?: number;
}): KeysFile {
  const labels = parseKeyLabels(args.labels) ?? [];
  const clips = parseClipsV2(args.clips);
  const gapEases = parseGapEases(args.gapEases);
  const total = Number.isInteger(args.total) && (args.total as number) >= 2 ? (args.total as number) : undefined;
  return {
    schema: KEYS_SCHEMA,
    version: 1,
    id: args.id,
    name: args.name,
    fps: args.fps,
    frames: args.frames,
    units: "mm",
    space: "3d",
    joints: [...args.joints],
    keys: args.keys.map((k) => ({ frame: k.frame, pose: k.pose.map((q) => q.slice()) })),
    curves: args.curves.map(([j, c]) => [j, c] as CurveEdit),
    labels,
    segments: keySegments(args.keys, labels),
    ...(clips ? { clips } : {}),
    ...(gapEases ? { gapEases } : {}),
    ...(total ? { total } : {}),
  };
}

// Junk is refused by name, never silently half-loaded.
export function parseKeysFile(raw: unknown): { ok: true; file: KeysFile } | { ok: false; reason: string } {
  const v = raw as Partial<KeysFile> | null;
  if (!v || typeof v !== "object" || Array.isArray(v)) return { ok: false, reason: "not a JSON object" };
  if (v.schema !== KEYS_SCHEMA) return { ok: false, reason: "not a breakfloor.keys file" };
  if (!Array.isArray(v.keys) || !v.keys.length) return { ok: false, reason: "file has no keys" };
  const keys: KeyEdit[] = [];
  for (const k of v.keys) {
    const kk = k as KeyEdit;
    if (!kk || !Number.isInteger(kk.frame) || kk.frame < 0 || !Array.isArray(kk.pose) || !kk.pose.length) {
      return { ok: false, reason: "bad key frame or pose" };
    }
    for (const q of kk.pose) {
      if (!Array.isArray(q) || q.length !== 3 || q.some((n) => typeof n !== "number" || !Number.isFinite(n))) {
        return { ok: false, reason: "pose rows must be [x, y, z] numbers" };
      }
    }
    keys.push({ frame: kk.frame, pose: kk.pose.map((q) => q.slice()) });
  }
  const curves = parseCurves(v.curves) ?? [];
  const labels = parseKeyLabels(v.labels) ?? [];
  const clips = parseClipsV2((v as { clips?: unknown }).clips);
  const gapEases = parseGapEases((v as { gapEases?: unknown }).gapEases);
  const total = Number.isInteger((v as { total?: unknown }).total) && ((v as { total?: unknown }).total as number) >= 2 ? ((v as { total?: unknown }).total as number) : undefined;
  return {
    ok: true,
    file: {
      schema: KEYS_SCHEMA,
      version: 1,
      id: typeof v.id === "string" && v.id ? v.id : "record",
      name: typeof v.name === "string" ? v.name : null,
      fps: typeof v.fps === "number" && Number.isFinite(v.fps) ? v.fps : null,
      frames: typeof v.frames === "number" && Number.isFinite(v.frames) ? v.frames : 0,
      units: "mm",
      space: "3d",
      joints: Array.isArray(v.joints) ? v.joints.filter((j): j is string => typeof j === "string") : [],
      keys,
      curves,
      labels,
      segments: keySegments(keys, labels),
      ...(clips ? { clips } : {}),
      ...(gapEases ? { gapEases } : {}),
      ...(total ? { total } : {}),
    },
  };
}
