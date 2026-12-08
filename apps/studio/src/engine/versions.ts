// Per-record version snapshots, legacy's `bf.versions:<id>`: a named copy of a
// record's motion (keypoints, keys, curves) that a restore puts back. Storage
// is injectable so this runs headless, like edits.ts and poses.ts.
import { type CurveEdit, type KeyEdit, parseCurves } from "./edits";

export const VERSIONS_KEEP = 8;
export const VERSION_PREFIX = "breakfloor.versions:";
export const versionKey = (id: string): string => `${VERSION_PREFIX}${id}`;

export type Version = {
  name: string;
  at: string;
  frames: number;
  keypoints: number[][][];
  keys: KeyEdit[];
  curves: CurveEdit[];
};

const defaultStore = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);

const isPose = (v: unknown): v is number[][] =>
  Array.isArray(v) && v.length > 0 &&
  v.every((q) => Array.isArray(q) && q.length === 3 && q.every((n) => typeof n === "number" && Number.isFinite(n)));

const isKey = (v: unknown): v is KeyEdit => {
  const k = v as KeyEdit;
  return !!k && typeof k === "object" && Number.isInteger(k.frame) && k.frame >= 0 && isPose(k.pose);
};

const isVersion = (v: unknown): v is Version => {
  const s = v as Version;
  return (
    !!s && typeof s === "object" &&
    typeof s.name === "string" &&
    Number.isInteger(s.frames) && s.frames > 0 &&
    Array.isArray(s.keypoints) && s.keypoints.every(isPose) &&
    Array.isArray(s.keys) && s.keys.every(isKey)
  );
};

// Malformed snapshots are dropped one by one, never trusted whole; an old
// snapshot without curves keeps parsing.
export function parseVersions(v: unknown): Version[] {
  if (!Array.isArray(v)) return [];
  return v.filter(isVersion).map((s) => ({ ...s, at: typeof s.at === "string" ? s.at : "", curves: parseCurves(s.curves) ?? [] }));
}

export function loadVersions(id: string, store: Storage | null = defaultStore()): Version[] {
  try {
    const raw = store?.getItem(versionKey(id));
    return raw ? parseVersions(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

// Newest win the byte budget: on a full store the oldest snapshot is the one
// a save can afford to lose (legacy's shift-and-retry loop).
export function saveVersions(id: string, arr: Version[], store: Storage | null = defaultStore()): boolean {
  if (!store) return false;
  const kept = arr.slice();
  for (;;) {
    try {
      store.setItem(versionKey(id), JSON.stringify(kept));
      return true;
    } catch {
      if (kept.length <= 1) return false;
      kept.shift();
    }
  }
}

// Push keeps the newest VERSIONS_KEEP; null means storage refused even the
// last snapshot, which the caller reports instead of pretending it saved.
export function pushVersion(id: string, v: Version, store: Storage | null = defaultStore()): Version[] | null {
  const arr = loadVersions(id, store);
  arr.push(v);
  while (arr.length > VERSIONS_KEEP) arr.shift();
  if (!saveVersions(id, arr, store)) return null;
  return loadVersions(id, store);
}

export function deleteVersion(id: string, i: number, store: Storage | null = defaultStore()): Version[] {
  const arr = loadVersions(id, store);
  arr.splice(i, 1);
  saveVersions(id, arr, store);
  return arr;
}

export function clearVersions(id: string, store: Storage | null = defaultStore()): boolean {
  if (!store) return false;
  try {
    store.removeItem(versionKey(id));
    return true;
  } catch {
    return false;
  }
}

// The default name counts what is kept, so two unnamed saves never collide.
export function versionName(explicit: string, count: number): string {
  return explicit.trim() || `v ${count + 1}`;
}
