// Authored moves, the studio's answer to legacy's `bf.authored`: a blank stage
// built from the loaded skeleton, a duplicate that carries the source's numbers,
// and a local list that survives a reload. Storage is injectable so this runs
// headless, like edits.ts, poses.ts and workspace.ts.
import type { Bundle, RecordItem, Rig } from "../../../../packages/contracts/src/index";
import { mirrorPose } from "./mirror.ts";
import { browserStore } from "./storage.ts";

export const AUTHORED_KEY = "breakfloor.authored";

// Legacy REST_DIR: the rest direction of each bone's child, used to lay a
// neutral standing pose along the skeleton's own bone lengths.
const REST_DIR: Record<string, number[]> = {
  spine: [0, 0, 1], chest: [0, 0, 1], neck: [0, 0, 1], head: [0, 0, 1],
  l_clavicle: [1, 0, 0.15], l_shoulder: [1, 0, 0], l_elbow: [0, 0, -1],
  l_wrist: [0, 0, -1], l_hand: [0, 0, -1],
  r_clavicle: [-1, 0, 0.15], r_shoulder: [-1, 0, 0], r_elbow: [0, 0, -1],
  r_wrist: [0, 0, -1], r_hand: [0, 0, -1],
  l_hip: [0.45, 0, -0.25], l_knee: [0, 0, -1], l_ankle: [0, 0, -1],
  l_heel: [0, -0.35, -1], l_toe: [0, 1, -0.15],
  r_hip: [-0.45, 0, -0.25], r_knee: [0, 0, -1], r_ankle: [0, 0, -1],
  r_heel: [0, -0.35, -1], r_toe: [0, 1, -0.15],
};

// The served records carry a free-form `meta` object (schema, solver, source,
// authored flag, licence, moves); the contract keeps only the fields the studio
// reads, so meta is narrowed here instead of loosening RecordItem.
export type MetaInfo = { authored?: boolean; license?: string; [k: string]: unknown };
export type MetaRecord = RecordItem & { meta?: MetaInfo };

export const isAuthored = (r: RecordItem | null | undefined): boolean =>
  !!(r && (r as MetaRecord).meta?.authored);

const poseAt = (r: RecordItem, frame = 0): number[][] | null => {
  const k = r.keypoints as number[][][] | undefined;
  return k?.[frame] ?? k?.[0] ?? null;
};

// Fallback bone lengths as fractions of stature, used when the base pose has
// fewer rows than the rig (a 2D 17-joint source) so limbs never collapse to
// zero length.
const STATURE_MM = 1750;
const FALLBACK_FRAC: Record<string, number> = {
  spine: 0.144, chest: 0.046, neck: 0.150, head: 0.065,
  l_clavicle: 0.121, l_shoulder: 0.058, l_elbow: 0.186, l_wrist: 0.146, l_hand: 0.054,
  r_clavicle: 0.121, r_shoulder: 0.058, r_elbow: 0.186, r_wrist: 0.146, r_hand: 0.054,
  l_hip: 0.097, l_knee: 0.245, l_ankle: 0.246, l_heel: 0.054, l_toe: 0.120,
  r_hip: 0.097, r_knee: 0.245, r_ankle: 0.246, r_heel: 0.054, r_toe: 0.120,
};

// Legacy buildNeutral: the pelvis sits 900 mm up, every child follows its rest
// direction for the bone length the source pose gives, then the lowest point
// drops to the deck. z is up in the record space. A missing or mismatched base
// row (2D 17-joint source vs 25-joint rig) uses the fallback length instead.
export function buildNeutral(joints: string[], bones: [string, string][], source: number[][]): number[][] {
  const idx = new Map(joints.map((n, i) => [n, i]));
  const len = new Map<number, number>();
  const aligned = source.length === joints.length;
  for (const [a, c] of bones) {
    const ia = idx.get(a), ic = idx.get(c);
    if (ia == null || ic == null) continue;
    const pa = aligned ? source[ia] : undefined, pc = aligned ? source[ic] : undefined;
    const d = pa && pc ? Math.hypot(pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]) : 0;
    len.set(ic, d > 1 ? d : (FALLBACK_FRAC[c] ?? 0.1) * STATURE_MM);
  }
  const pose = joints.map((): number[] => [0, 0, 0]);
  if (!pose.length) return pose;
  pose[0] = [0, 0, 900];
  for (const [a, c] of bones) {
    const ia = idx.get(a), ic = idx.get(c);
    if (ia == null || ic == null) continue;
    const d = REST_DIR[c] ?? [0, 0, 1];
    const n = Math.hypot(d[0], d[1], d[2]) || 1;
    pose[ic] = pose[ia].map((v, i) => v + (d[i] / n) * (len.get(ic) ?? 0));
  }
  const low = Math.min(...pose.map((p) => p[2]));
  for (const p of pose) p[2] -= low;
  return pose;
}

export function nextId(records: RecordItem[], base: string): string {
  let n = 1;
  while (records.some((r) => r.id === `${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export const zeroForce = (base: RecordItem): number[][] => {
  const f = base.force as number[][] | undefined;
  return f?.[0] ? f[0].map((tile) => (Array.isArray(tile) ? tile.map(() => 0) : [])) : [];
};

// A blank stage: 120 frames of the neutral pose, zero load, and a MOTION gate
// that says no physics was run. It never claims numbers it does not have.
export function authoredRecord(records: RecordItem[], rig: Rig, base: RecordItem): RecordItem {
  const id = nextId(records, "Authored");
  const src = poseAt(base) ?? rig.joints.map(() => [0, 0, 0]);
  const pose = buildNeutral(rig.joints, rig.bones, src);
  const frames = 120;
  const force = zeroForce(base);
  const rec: MetaRecord = {
    id,
    name: id,
    tags: ["authored"],
    fps: base.fps ?? 30,
    frames,
    height_mm: base.height_mm,
    mass_kg: base.mass_kg,
    keypoints: Array.from({ length: frames }, () => pose.map((p) => p.slice())),
    force: Array.from({ length: frames }, () => force.map((f) => f.slice())),
    mu_req: Array.from({ length: frames }, () => 0),
    gates: { gate1: { status: "MOTION", reason: "authored · no physics for this move", numbers: {} } },
    meta: { source: "studio", authored: true, created: new Date().toISOString(), moves: [id] },
  };
  return rec;
}

// A variation branches from what you have: the copy keeps the source's motion
// numbers and licence, but its gate says the physics was not re-run for it.
export function duplicateRecord(records: RecordItem[], r: RecordItem): RecordItem {
  const base = (r.name || r.id).replace(/ copy \d+$/, "");
  let n = 1;
  while (records.some((x) => x.id === `${base} copy ${n}`)) n++;
  const id = `${base} copy ${n}`;
  const rec = JSON.parse(JSON.stringify(r)) as MetaRecord;
  rec.id = id;
  rec.name = id;
  rec.tags = [...(r.tags ?? []), "authored"];
  const license = rec.meta?.license;
  rec.meta = {
    source: "studio",
    authored: true,
    created: new Date().toISOString(),
    moves: [id],
    ...(typeof license === "string" ? { license } : {}),
  };
  rec.gates = { gate1: { status: "MOTION", reason: "duplicate · no physics for this move", numbers: {} } };
  return rec;
}

// The other side of the dance: every frame mirrored left/right into a new
// record. The source is untouched, the licence travels (a mirror is still
// derived), and the load is honestly zeroed because no physics ran on it.
export function mirrorRecord(records: RecordItem[], r: RecordItem, joints: string[]): RecordItem {
  const base = (r.name || r.id).replace(/ mirrored( \d+)?$/, "");
  let id = `${base} mirrored`, n = 1;
  while (records.some((x) => x.id === id)) id = `${base} mirrored ${++n}`;
  const rec = JSON.parse(JSON.stringify(r)) as MetaRecord & { grip?: unknown; dcop?: unknown };
  rec.id = id;
  rec.name = id;
  rec.tags = [...(r.tags ?? []), "authored"];
  const license = rec.meta?.license;
  rec.meta = {
    source: "studio",
    authored: true,
    created: new Date().toISOString(),
    moves: [id],
    ...(typeof license === "string" ? { license } : {}),
  };
  const kp = (r.keypoints as number[][][] | undefined) ?? [];
  rec.keypoints = kp.map((frame) => mirrorPose(frame, joints));
  const zf = zeroForce(r);
  rec.force = kp.map(() => zf.map((f) => f.slice()));
  rec.mu_req = kp.map(() => 0);
  delete rec.grip;
  delete rec.dcop;
  rec.gates = { gate1: { status: "MOTION", reason: "mirror · no physics for this move", numbers: {} } };
  return rec;
}

// Stored moves are only trusted as far as they parse: an id and at least one
// frame of finite [x, y, z] joint rows. Anything else is dropped, never merged.
export function isAuthoredRecord(v: unknown): v is RecordItem {
  const r = v as RecordItem | null;
  return (
    !!r && typeof r === "object" && typeof r.id === "string" && r.id.length > 0 &&
    Array.isArray(r.keypoints) && r.keypoints.length > 0 &&
    (r.keypoints as unknown[]).every(
      (row) =>
        Array.isArray(row) && row.length > 0 &&
        row.every((p) => Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every((n) => typeof n === "number" && Number.isFinite(n))),
    )
  );
}

export function parseAuthored(v: unknown): RecordItem[] {
  if (!Array.isArray(v)) return [];
  return v.filter(isAuthoredRecord);
}


export function loadAuthored(store: Storage | null = browserStore()): RecordItem[] {
  try {
    const raw = store?.getItem(AUTHORED_KEY);
    return raw ? parseAuthored(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function saveAuthored(records: RecordItem[], store: Storage | null = browserStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(AUTHORED_KEY, JSON.stringify(records.filter(isAuthored)));
    return true;
  } catch {
    return false;
  }
}

// A fresh bundle keeps the moves authored on this machine: they are not in the
// served file, and dropping them on import would erase work the user did.
export function mergeAuthored(bundle: Bundle, stored: RecordItem[]): Bundle {
  const have = new Set(bundle.records.map((r) => r.id));
  const add = stored.filter((r) => !have.has(r.id));
  return add.length ? { ...bundle, records: [...bundle.records, ...add] } : bundle;
}
