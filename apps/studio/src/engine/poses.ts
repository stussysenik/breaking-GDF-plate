export type SavedPose = { name: string; joints: string[]; pose: number[][] };

export const POSES_KEY = "breakfloor.poses";

// A shelf entry is only usable if it carries a name, the joint order it was
// saved under, and a pose whose rows are finite [x, y, z] numbers.
export function isSavedPose(v: unknown): v is SavedPose {
  const p = v as Partial<SavedPose> | null;
  if (!p || typeof p.name !== "string" || !Array.isArray(p.joints) || !Array.isArray(p.pose)) return false;
  if (p.pose.length === 0 || p.pose.length !== p.joints.length) return false;
  return p.pose.every((row) => Array.isArray(row) && row.length >= 3 && row.slice(0, 3).every((n) => typeof n === "number" && Number.isFinite(n)));
}

// Storage is injectable so the shelf runs headless (no localStorage) and in checks.
export function loadPoses(store: Storage | null = typeof localStorage === "undefined" ? null : localStorage): SavedPose[] {
  try {
    const raw = JSON.parse(store?.getItem(POSES_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter(isSavedPose) : [];
  } catch {
    return [];
  }
}

export function savePoses(items: SavedPose[], store: Storage | null = typeof localStorage === "undefined" ? null : localStorage): boolean {
  if (!store) return false;
  try {
    store.setItem(POSES_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

// A saved pose is inserted as per-joint deltas against the current pose, the
// same grouped edit the legacy shelf made. Joint order must match exactly: a
// pose from a different rig is refused with a reason, never remapped by index.
export function poseDeltas(
  base: number[][],
  saved: SavedPose,
  joints: string[],
): { ok: true; deltas: [number, number[]][] } | { ok: false; reason: string } {
  if (saved.joints.length !== joints.length || saved.joints.some((n, i) => n !== joints[i])) {
    return { ok: false, reason: "pose was saved on a different rig" };
  }
  if (base.length !== saved.pose.length) return { ok: false, reason: "pose does not match this rig" };
  const deltas: [number, number[]][] = [];
  saved.pose.forEach((row, j) => {
    const b = base[j];
    if (!b) return;
    const d = [0, 1, 2].map((a) => (row[a] || 0) - (b[a] || 0));
    if (d.some((v) => Math.abs(v) > 1e-9)) deltas.push([j, d]);
  });
  return { ok: true, deltas };
}
