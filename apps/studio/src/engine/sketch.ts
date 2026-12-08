export type SketchKey = { frame: number; pose: number[][] };
export type Sketch = {
  kind: "breakfloor.sketch";
  version: number;
  record: string | null;
  name: string | null;
  fps: number | null;
  joints?: string[];
  keys: SketchKey[];
  note?: string;
};

// Validates the exported sketch envelope before any keyframe is applied.
// A sketch is applied into the live rig, so it must be authored on it: the
// joint names (when the file carries them) and every key's row count are
// checked. With no rig loaded there is nothing to check against.
export function sketchRigError(sketch: Sketch, joints: string[] | undefined): string | null {
  if (!joints || !joints.length) return null;
  if (sketch.joints) {
    if (sketch.joints.length !== joints.length) return `sketch was authored on ${sketch.joints.length} joints, this rig has ${joints.length}`;
    if (sketch.joints.some((n, i) => n !== joints[i])) return "sketch joint order differs from this rig";
  }
  for (const k of sketch.keys) {
    if (k.pose.length !== joints.length) return `key ${k.frame} has ${k.pose.length} joints, this rig has ${joints.length}`;
  }
  return null;
}

export function parseSketch(text: string): { ok: true; sketch: Sketch } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "not valid JSON" };
  }
  const s = raw as Partial<Sketch> | null;
  if (!s || s.kind !== "breakfloor.sketch") return { ok: false, error: "not a breakfloor sketch" };
  if (!Array.isArray(s.keys) || s.keys.length === 0) return { ok: false, error: "sketch has no keys" };
  for (const k of s.keys) {
    if (!k || !Number.isInteger(k.frame) || k.frame < 0) return { ok: false, error: "bad key frame" };
    if (!Array.isArray(k.pose) || k.pose.length === 0) return { ok: false, error: "bad key pose" };
    for (const row of k.pose) {
      if (!Array.isArray(row) || row.length < 3 || row.slice(0, 3).some((v) => typeof v !== "number" || !Number.isFinite(v))) {
        return { ok: false, error: "pose rows must be [x, y, z] numbers" };
      }
    }
  }
  return { ok: true, sketch: s as Sketch };
}

export const AUTOSAVE_KEY = "breakfloor.sketch.autosave";

// Storage is injectable so the same code runs headless (no localStorage) and in tests.
export function autosaveSketch(s: Sketch, store: Storage | null = typeof localStorage === "undefined" ? null : localStorage): boolean {
  if (!store) return false;
  try {
    store.setItem(AUTOSAVE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function restoreSketch(store: Storage | null = typeof localStorage === "undefined" ? null : localStorage): Sketch | null {
  const text = store?.getItem(AUTOSAVE_KEY);
  if (!text) return null;
  const parsed = parseSketch(text);
  return parsed.ok ? parsed.sketch : null;
}

export function clearAutosave(store: Storage | null = typeof localStorage === "undefined" ? null : localStorage): void {
  store?.removeItem(AUTOSAVE_KEY);
}
