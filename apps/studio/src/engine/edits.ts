// Per-record edit persistence, the studio's answer to legacy's `bf.edits:<id>`:
// switching records must not discard the keys authored on the one you left.
// Storage is injectable so this runs headless, like sketch.ts and poses.ts.
import { type CurveName } from "./easing.ts";
import { browserStore } from "./storage.ts";

export type KeyEdit = { frame: number; pose: number[][] };

// The per-joint tween curve, legacy's `_curves`; absent means all smooth.
export type CurveEdit = [number, CurveName];

export const CURVE_NAMES: CurveName[] = ["smooth", "linear", "in", "out", "auto"];

const isCurveEdit = (v: unknown): v is CurveEdit =>
  Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && (v[0] as number) >= 0 && CURVE_NAMES.includes(v[1] as CurveName);

// Old envelopes have no curves and must keep parsing; junk curve entries are
// dropped one by one, never trusted.
export function parseCurves(v: unknown): CurveEdit[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const c = v.filter(isCurveEdit);
  return c.length ? c : undefined;
}

// Key source labels travel with the envelope: (frame, source clip or rig).
export type KeyLabelEdit = [number, string];

export function parseKeyLabels(v: unknown): KeyLabelEdit[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const l = v
    .filter((x): x is KeyLabelEdit => Array.isArray(x) && x.length === 2 && Number.isInteger(x[0]) && (x[0] as number) >= 0 && typeof x[1] === "string" && x[1].trim().length > 0)
    .map(([f, s]) => [f, s.trim()] as KeyLabelEdit);
  return l.length ? l : undefined;
}

export type StoredEdit = { joints: string[]; keys: KeyEdit[]; curves?: CurveEdit[]; clips?: Clip[]; labels?: KeyLabelEdit[] };

// A named clip span: starts at `start` and runs to the next clip or the end.
// Clips are annotations, not keys: they share the envelope so they reload with
// the record, and clearing keys must never erase them.
export type Clip = { start: number; name: string };

export function parseClips(v: unknown): Clip[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const c = v
    .filter((x): x is Clip => !!x && typeof x === "object" && Number.isInteger((x as Clip).start) && (x as Clip).start >= 0 && typeof (x as Clip).name === "string")
    .map((x) => ({ start: x.start, name: x.name }))
    .sort((a, b) => a.start - b.start);
  return c.length ? c : undefined;
}

export const EDIT_PREFIX = "breakfloor.edits:";
export const editKey = (id: string): string => `${EDIT_PREFIX}${id}`;

const isKeyEdit = (v: unknown): v is KeyEdit => {
  const k = v as KeyEdit;
  return (
    !!k && typeof k === "object" &&
    Number.isInteger(k.frame) && k.frame >= 0 &&
    Array.isArray(k.pose) && k.pose.length > 0 &&
    k.pose.every((q) => Array.isArray(q) && q.length === 3 && q.every((n) => typeof n === "number" && Number.isFinite(n)))
  );
};

const isEnvelope = (v: unknown): v is { joints: string[]; keys: unknown[] } => {
  const e = v as { joints: unknown; keys: unknown };
  return !!e && typeof e === "object" && Array.isArray(e.joints) && e.joints.every((j) => typeof j === "string") && Array.isArray(e.keys);
};


// Malformed entries are dropped rather than trusted; an unreadable record is
// null, which the caller treats as "nothing stored", never as an empty edit.
// A key whose pose does not have one triple per stored joint is malformed too:
// it was authored on another rig.
export function parseStoredEdit(v: unknown): StoredEdit | null {
  if (!isEnvelope(v)) return null;
  const joints = v.joints;
  const keys = v.keys.filter((k): k is KeyEdit => isKeyEdit(k) && k.pose.length === joints.length);
  const curves = parseCurves((v as { curves?: unknown }).curves);
  const clips = parseClips((v as { clips?: unknown }).clips);
  const labels = parseKeyLabels((v as { labels?: unknown }).labels);
  if (!keys.length && !clips) return null;
  return { joints, keys, ...(curves ? { curves } : {}), ...(clips ? { clips } : {}), ...(labels ? { labels } : {}) };
}

export function loadEdits(id: string, store: Storage | null = browserStore()): StoredEdit | null {
  try {
    const raw = store?.getItem(editKey(id));
    return raw ? parseStoredEdit(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// Empty keys remove the entry: a record the user cleared must not resurrect.
// Clips survive a key clear: they are annotations, not edits.
export function saveEdits(id: string, joints: string[], keys: KeyEdit[], curves: CurveEdit[] = [], store: Storage | null = browserStore()): boolean {
  if (!store) return false;
  try {
    const prev = readEnvelope(id, store);
    const clips = prev ? parseClips(prev.clips) : undefined;
    const labels = prev ? parseKeyLabels(prev.labels) : undefined;
    if (!keys.length && !clips) store.removeItem(editKey(id));
    else store.setItem(editKey(id), JSON.stringify({ joints, keys, ...(curves.length ? { curves } : {}), ...(clips ? { clips } : {}), ...(labels ? { labels } : {}) }));
    return true;
  } catch {
    return false;
  }
}

function readEnvelope(id: string, store: Storage): { joints?: unknown; keys?: unknown; curves?: unknown; clips?: unknown; labels?: unknown } | null {
  const raw = store.getItem(editKey(id));
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" ? (v as { joints?: unknown; keys?: unknown; curves?: unknown; clips?: unknown; labels?: unknown }) : null;
  } catch {
    return null;
  }
}

// Labels rewrite in place: keys, curves and clips stay as stored. No keys and
// no clips is still the only state that drops the envelope.
export function saveKeyLabels(id: string, joints: string[], labels: KeyLabelEdit[], store: Storage | null = browserStore()): boolean {
  if (!store) return false;
  try {
    const prev = readEnvelope(id, store);
    const parsed = prev ? parseStoredEdit(prev) : null;
    const keys = parsed?.keys ?? [];
    const curves = parsed?.curves ?? [];
    const clips = parsed?.clips ?? [];
    const clean = parseKeyLabels(labels);
    if (!keys.length && !clips.length) store.removeItem(editKey(id));
    else store.setItem(editKey(id), JSON.stringify({ joints: parsed?.joints ?? joints, keys, ...(curves.length ? { curves } : {}), ...(clips.length ? { clips } : {}), ...(clean ? { labels: clean } : {}) }));
    return true;
  } catch {
    return false;
  }
}

// Clips merge into the envelope without touching keys or curves. No keys and
// no clips is the only state that drops the entry.
export function saveClips(id: string, joints: string[], clips: Clip[], store: Storage | null = browserStore()): boolean {
  if (!store) return false;
  try {
    const prev = readEnvelope(id, store);
    const parsed = prev ? parseStoredEdit(prev) : null;
    const kept = parsed ? parsed : null;
    const keys = kept?.keys ?? [];
    const curves = kept?.curves ?? [];
    const labels = kept?.labels;
    if (!keys.length && !clips.length) store.removeItem(editKey(id));
    else store.setItem(editKey(id), JSON.stringify({ joints: kept?.joints ?? joints, keys, ...(curves.length ? { curves } : {}), ...(clips.length ? { clips } : {}), ...(labels ? { labels } : {}) }));
    return true;
  } catch {
    return false;
  }
}

export function loadClips(id: string, store: Storage | null = browserStore()): Clip[] {
  const e = loadEdits(id, store);
  return e?.clips ?? [];
}

// A stored pose is joint-ordered: restoring it onto another rig would silently
// relabel limbs, so a mismatch is refused by name, never remapped by index.
export function editsMatchJoints(e: { joints: string[] }, joints: string[]): boolean {
  return e.joints.length === joints.length && e.joints.every((j, i) => j === joints[i]);
}

// Undo history persistence: a reload should not erase the ability to undo the
// edit made just before it. Entries are keys-and-curves snapshots (the working
// pose is re-derived on hydrate), capped by count and by bytes so one record
// cannot fill the localStorage quota.
export type StoredHistoryEntry = { label: string; frame: number; keys: KeyEdit[]; total?: number; curves?: CurveEdit[]; labels?: KeyLabelEdit[] };
export type StoredHistory = { joints: string[]; entries: StoredHistoryEntry[] };

export const HISTORY_PREFIX = "breakfloor.history:";
export const historyKey = (id: string): string => `${HISTORY_PREFIX}${id}`;
export const MAX_HISTORY_ENTRIES = 10;
export const MAX_HISTORY_BYTES = 100_000;

const isHistoryEntry = (v: unknown, jointCount: number): v is StoredHistoryEntry => {
  const e = v as StoredHistoryEntry;
  return (
    !!e && typeof e === "object" && typeof e.label === "string" &&
    Number.isInteger(e.frame) && e.frame >= 0 &&
    (e.total === undefined || (Number.isInteger(e.total) && e.total >= 2)) &&
    Array.isArray(e.keys) && e.keys.every((k) => isKeyEdit(k) && k.pose.length === jointCount)
  );
};

const isHistoryEnvelope = (v: unknown): v is { joints: string[]; entries: unknown[] } => {
  const e = v as { joints: unknown; entries: unknown };
  return !!e && typeof e === "object" && Array.isArray(e.joints) && e.joints.every((j) => typeof j === "string") && Array.isArray(e.entries);
};

export function parseStoredHistory(v: unknown): StoredHistory | null {
  if (!isHistoryEnvelope(v)) return null;
  const joints = v.joints;
  const entries = v.entries
    .filter((e): e is StoredHistoryEntry => isHistoryEntry(e, joints.length))
    .map((e) => {
      const curves = parseCurves(e.curves);
      const labels = parseKeyLabels((e as { labels?: unknown }).labels);
      const total = Number.isInteger(e.total) && (e.total as number) >= 2 ? { total: e.total as number } : {};
      return { label: e.label, frame: e.frame, keys: e.keys, ...total, ...(curves ? { curves } : {}), ...(labels ? { labels } : {}) };
    })
    .slice(-MAX_HISTORY_ENTRIES);
  return entries.length ? { joints, entries } : null;
}

export function loadHistory(id: string, store: Storage | null = browserStore()): StoredHistory | null {
  try {
    const raw = store?.getItem(historyKey(id));
    return raw ? parseStoredHistory(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// Newest entries win the byte budget; the oldest undo steps are the ones a
// reload can afford to lose.
export function saveHistory(id: string, joints: string[], entries: StoredHistoryEntry[], store: Storage | null = browserStore()): boolean {
  if (!store) return false;
  try {
    const kept: StoredHistoryEntry[] = [];
    let bytes = 0;
    for (const e of entries.slice(-MAX_HISTORY_ENTRIES).reverse()) {
      const n = JSON.stringify(e).length;
      if (kept.length && bytes + n > MAX_HISTORY_BYTES) break;
      kept.unshift(e);
      bytes += n;
    }
    if (!kept.length) store.removeItem(historyKey(id));
    else store.setItem(historyKey(id), JSON.stringify({ joints, entries: kept }));
    return true;
  } catch {
    return false;
  }
}

// Deleting a move drops everything stored under its id: the edit envelope and
// the undo history. A record the user deleted must not resurrect on reload.
export function clearRecordData(id: string, store: Storage | null = browserStore()): boolean {
  if (!store) return false;
  try {
    store.removeItem(editKey(id));
    store.removeItem(historyKey(id));
    return true;
  } catch {
    return false;
  }
}
