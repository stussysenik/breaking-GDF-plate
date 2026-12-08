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
