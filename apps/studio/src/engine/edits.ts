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
export function loadEdits(id: string, store: Storage | null = defaultStore()): StoredEdit | null {
  try {
    const raw = store?.getItem(editKey(id));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isEnvelope(parsed)) return null;
    const joints = parsed.joints;
    const keys = parsed.keys.filter((k): k is KeyEdit => isKeyEdit(k) && k.pose.length === joints.length);
    return keys.length ? { joints, keys } : null;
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
export function editsMatchJoints(e: StoredEdit, joints: string[]): boolean {
  return e.joints.length === joints.length && e.joints.every((j, i) => j === joints[i]);
}
