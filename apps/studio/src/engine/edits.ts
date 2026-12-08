// Per-record edit persistence, the studio's answer to legacy's `bf.edits:<id>`:
// switching records must not discard the keys authored on the one you left.
// Storage is injectable so this runs headless, like sketch.ts and poses.ts.
export type KeyEdit = { frame: number; pose: number[][] };

export type StoredEdit = { joints: string[]; keys: KeyEdit[] };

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

const defaultStore = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);

// Malformed entries are dropped rather than trusted; an unreadable record is
// null, which the caller treats as "nothing stored", never as an empty edit.
// A key whose pose does not have one triple per stored joint is malformed too:
// it was authored on another rig.
export function parseStoredEdit(v: unknown): StoredEdit | null {
  if (!isEnvelope(v)) return null;
  const joints = v.joints;
  const keys = v.keys.filter((k): k is KeyEdit => isKeyEdit(k) && k.pose.length === joints.length);
  return keys.length ? { joints, keys } : null;
}

export function loadEdits(id: string, store: Storage | null = defaultStore()): StoredEdit | null {
  try {
    const raw = store?.getItem(editKey(id));
    return raw ? parseStoredEdit(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// Empty keys remove the entry: a record the user cleared must not resurrect.
export function saveEdits(id: string, joints: string[], keys: KeyEdit[], store: Storage | null = defaultStore()): boolean {
  if (!store) return false;
  try {
    if (!keys.length) store.removeItem(editKey(id));
    else store.setItem(editKey(id), JSON.stringify({ joints, keys }));
    return true;
  } catch {
    return false;
  }
}

// A stored pose is joint-ordered: restoring it onto another rig would silently
// relabel limbs, so a mismatch is refused by name, never remapped by index.
export function editsMatchJoints(e: { joints: string[] }, joints: string[]): boolean {
  return e.joints.length === joints.length && e.joints.every((j, i) => j === joints[i]);
}

// Undo history persistence: a reload should not erase the ability to undo the
// edit made just before it. Entries are keys-only snapshots (the working pose
// is re-derived on hydrate), capped by count and by bytes so one record cannot
// fill the localStorage quota.
export type StoredHistoryEntry = { label: string; frame: number; keys: KeyEdit[] };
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
    .slice(-MAX_HISTORY_ENTRIES);
  return entries.length ? { joints, entries } : null;
}

export function loadHistory(id: string, store: Storage | null = defaultStore()): StoredHistory | null {
  try {
    const raw = store?.getItem(historyKey(id));
    return raw ? parseStoredHistory(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// Newest entries win the byte budget; the oldest undo steps are the ones a
// reload can afford to lose.
export function saveHistory(id: string, joints: string[], entries: StoredHistoryEntry[], store: Storage | null = defaultStore()): boolean {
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
