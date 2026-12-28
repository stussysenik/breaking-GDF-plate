// clip-1 runtime contract: validate, convert to playable keyframes/records,
// and measure reverse-replay fidelity. Pure functions; no DOM, no network.
// Shapes follow docs/re/bboy-ps2/modeler-mapping.md and the clip-1 type.

export type ValidateClipResult = { valid: boolean; path?: string; reason?: string };

export type ClipKey = { frame: number; pos: number[]; rot: number[] };
export type ClipTrack = { joint: string; keys: ClipKey[] };
export type Clip1 = {
  id?: string;
  name?: string;
  character?: string;
  category?: string;
  fps?: number;
  durationFrames?: number;
  frames?: number;
  source?: {
    game?: string;
    file?: string;
    byte_offset?: number;
    chunk_type?: string | number;
    hash?: string;
    ref?: string;
    note?: string;
  };
  skeleton: { id: string; joints: string[] };
  tracks: ClipTrack[];
  events?: { t: number; type: string }[];
  transitions?: { to: string; window: { start: number; end: number } }[];
  markers?: { t: number }[];
  provenance: { method: string; notes?: string; [k: string]: unknown };
  unknown?: unknown;
  [k: string]: unknown;
};

const KNOWN_KEYS = new Set([
  "id", "name", "character", "category", "fps", "durationFrames", "frames",
  "source", "skeleton", "tracks", "events", "transitions", "markers",
  "provenance", "unknown", "clips", "license", "space",
]);
const EVENT_TYPES = new Set(["queued", "entered", "completed", "looped", "executed", "marker"]);
const METHODS = new Set(["decoded", "retargeted", "authored", "import"]);

const isFiniteTriple = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number" && Number.isFinite(n));

const isQuat = (v: unknown): v is number[] => {
  if (!Array.isArray(v) || v.length !== 4) return false;
  if (!v.every((n) => typeof n === "number" && Number.isFinite(n))) return false;
  const norm = Math.hypot(v[0], v[1], v[2], v[3]);
  return Math.abs(norm - 1) <= 0.05;
};

export function validateClip(input: unknown, knownClipIds?: ReadonlySet<string>): ValidateClipResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, reason: "input is not an object" };
  }
  const clip = input as Record<string, unknown>;

  for (const key of Object.keys(clip)) {
    if (!KNOWN_KEYS.has(key)) {
      return { valid: false, reason: `unknown top-level field: ${key}` };
    }
  }
  for (const key of ["skeleton", "tracks", "provenance"]) {
    if (!(key in clip)) return { valid: false, reason: `missing required top-level key: ${key}` };
  }

  const skel = clip.skeleton as { id?: unknown; joints?: unknown } | null;
  if (
    !skel || typeof skel !== "object" ||
    typeof skel.id !== "string" || skel.id.length === 0 ||
    !Array.isArray(skel.joints) || skel.joints.length === 0
  ) {
    return { valid: false, reason: "skeleton missing or malformed (needs id string + non-empty joints[])" };
  }
  const joints: string[] = [];
  for (let i = 0; i < skel.joints.length; i++) {
    const j = skel.joints[i];
    if (typeof j !== "string" || j.length === 0) {
      return { valid: false, reason: "skeleton.joints contains a non-string or empty entry" };
    }
    joints.push(j);
  }
  const jointSet = new Set(joints);

  const tracks = clip.tracks;
  if (!Array.isArray(tracks)) return { valid: false, reason: "tracks must be an array" };
  for (let i = 0; i < tracks.length; i++) {
    const tr = tracks[i] as { joint?: unknown; keys?: unknown } | null;
    if (!tr || typeof tr !== "object" || typeof tr.joint !== "string" || !jointSet.has(tr.joint)) {
      return { valid: false, reason: `tracks[${i}].joint must be a non-empty string present in skeleton.joints` };
    }
    if (!Array.isArray(tr.keys)) return { valid: false, reason: `tracks[${i}].keys must be an array` };
    let prev = -1;
    for (let j = 0; j < tr.keys.length; j++) {
      const k = tr.keys[j] as { frame?: unknown; pos?: unknown; rot?: unknown } | null;
      if (
        !k || typeof k !== "object" ||
        !Number.isInteger(k.frame) || (k.frame as number) < 0 ||
        !isFiniteTriple(k.pos) || !isQuat(k.rot)
      ) {
        return {
          valid: false,
          reason: `tracks[${i}].keys[${j}]: each key needs frame (int>=0), pos (3 finite nums), rot (unit quat, 4 nums)`,
        };
      }
      if ((k.frame as number) < prev) {
        return { valid: false, reason: `tracks[${i}].keys[${j}]: keys must be ordered by frame` };
      }
      prev = k.frame as number;
    }
  }

  const prov = clip.provenance as { method?: unknown } | null;
  if (!prov || typeof prov !== "object" || typeof prov.method !== "string" || !METHODS.has(prov.method)) {
    return { valid: false, reason: "provenance.method must be one of [decoded, retargeted, authored, import]" };
  }

  if ("events" in clip) {
    const evts = clip.events;
    if (!Array.isArray(evts)) return { valid: false, reason: "events must be an array if present" };
    for (let i = 0; i < evts.length; i++) {
      const e = evts[i] as { t?: unknown; type?: unknown } | null;
      if (!e || typeof e !== "object" || !Number.isInteger(e.t) || (e.t as number) < 0 || !EVENT_TYPES.has(String(e.type))) {
        return {
          valid: false,
          reason: `events[${i}]: each event needs t (int>=0), type in [queued,entered,completed,looped,executed,marker]`,
        };
      }
    }
  }

  if ("transitions" in clip) {
    const trans = clip.transitions;
    if (!Array.isArray(trans)) return { valid: false, reason: "transitions must be an array if present" };
    for (let i = 0; i < trans.length; i++) {
      const tr = trans[i] as { to?: unknown; window?: { start?: unknown; end?: unknown } } | null;
      const w = tr?.window;
      if (
        !tr || typeof tr !== "object" || typeof tr.to !== "string" || tr.to.length === 0 ||
        !w || typeof w !== "object" ||
        !Number.isInteger(w.start) || (w.start as number) < 0 ||
        !Number.isInteger(w.end) || (w.end as number) < 0 ||
        (w.end as number) < (w.start as number)
      ) {
        return {
          valid: false,
          reason: `transitions[${i}]: needs to (non-empty string), window { start (int>=0), end (int>=start) }`,
        };
      }
      if (knownClipIds && !knownClipIds.has(tr.to)) {
        return { valid: false, reason: `transitions[${i}]: transition targets unknown clip ID "${tr.to}"` };
      }
    }
  }

  if ("markers" in clip) {
    const markers = clip.markers;
    if (!Array.isArray(markers)) return { valid: false, reason: "markers must be an array if present" };
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i] as { t?: unknown } | null;
      if (!m || typeof m !== "object" || !Number.isInteger(m.t) || (m.t as number) < 0) {
        return { valid: false, reason: `markers[${i}]: needs t (int>=0)` };
      }
    }
  }

  return { valid: true, path: "clip-1 validated OK" };
}

export type Keyframe = { frame: number; pose: number[][] };

// clip tracks → sparse keyframes in skeleton joint order (pos only).
export function clipToKeyframes(
  clip: Clip1,
): { ok: boolean; reason?: string; joints?: string[]; keyframes?: Keyframe[]; frames?: number; fps?: number } {
  const v = validateClip(clip);
  if (!v.valid) return { ok: false, reason: v.reason };
  const joints = clip.skeleton.joints;
  const index = new Map(joints.map((j, i) => [j, i]));
  const frameMap = new Map<number, number[][]>();
  for (const tr of clip.tracks) {
    const ji = index.get(tr.joint);
    if (ji == null) continue;
    for (const k of tr.keys) {
      let pose = frameMap.get(k.frame);
      if (!pose) {
        pose = joints.map(() => [0, 0, 0]);
        frameMap.set(k.frame, pose);
      }
      pose[ji] = [k.pos[0], k.pos[1], k.pos[2]];
    }
  }
  const keyframes = [...frameMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([frame, pose]) => ({ frame, pose }));
  const maxFrame = keyframes.length ? keyframes[keyframes.length - 1].frame : -1;
  return {
    ok: true,
    joints,
    keyframes,
    frames: clip.durationFrames ?? clip.frames ?? maxFrame + 1,
    fps: clip.fps ?? 30,
  };
}

// clip-1 → playable RecordItem. Joint names must map onto the rig (exact or
// case-insensitive); an unmapped skeleton is refused by name, never remapped
// by guesswork (PS2 st_r1_* names need a reviewed bone map first).
export function clipToRecord(
  raw: unknown,
  rigJoints?: string[],
  opts: { id?: string; fps?: number } = {},
): {
  ok: boolean;
  reason?: string;
  record?: {
    id: string; name: string; fps: number; frames: number; source: string;
    license?: string; space: "3d"; units: "mm"; joints: string[];
    keypoints: number[][][]; gates: { gate1: { status: string; reason: string; numbers: Record<string, number> } };
    clip?: Clip1;
  };
} {
  const clip = raw as Clip1;
  const v = validateClip(clip);
  if (!v.valid) return { ok: false, reason: v.reason };
  const kf = clipToKeyframes(clip);
  if (!kf.ok || !kf.keyframes?.length) return { ok: false, reason: "clip has no track keys to replay" };

  const clipJoints = clip.skeleton.joints;
  let joints = clipJoints;
  if (rigJoints?.length) {
    const lower = new Map(rigJoints.map((j) => [j.toLowerCase(), j]));
    const mapped = clipJoints.map((j) => lower.get(j.toLowerCase()));
    const missing = clipJoints.filter((_, i) => !mapped[i]);
    if (missing.length) {
      return { ok: false, reason: `unmapped joints in clip skeleton: ${missing.slice(0, 6).join(", ")}${missing.length > 6 ? " …" : ""}` };
    }
    joints = mapped as string[];
  }
  const nJ = clipJoints.length;
  const total = Math.max(2, Math.round(opts.fps && clip.fps ? (clip.frames ?? clip.durationFrames ?? 0) : (clip.durationFrames ?? clip.frames ?? kf.frames ?? 2)));
  const sample = (frame: number): number[][] => {
    const row: number[][] = Array.from({ length: nJ }, () => [0, 0, 0]);
    for (let j = 0; j < nJ; j++) {
      const poses = kf.keyframes!;
      // find bracketing keys for this joint from the original sparse map
      let lo = poses[0];
      let hi = poses[poses.length - 1];
      for (let i = 0; i < poses.length; i++) {
        if (poses[i].frame <= frame) lo = poses[i];
        if (poses[i].frame >= frame) { hi = poses[i]; break; }
      }
      const span = hi.frame - lo.frame;
      const t = span <= 0 ? 0 : (frame - lo.frame) / span;
      const a = lo.pose[j] ?? [0, 0, 0];
      const b = hi.pose[j] ?? [0, 0, 0];
      row[j] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    return row;
  };
  const keypoints = Array.from({ length: total }, (_, f) => sample(f));
  const stem = clip.source?.file?.split("/").pop()?.replace(/\.\w+$/, "") ?? clip.id ?? "clip";
  const rec = {
    id: opts.id ?? clip.id ?? `clip-${stem}`,
    name: clip.name ?? `${clip.source?.game ?? "clip"} ${stem}`,
    fps: opts.fps ?? clip.fps ?? 30,
    frames: total,
    source: clip.source?.file ?? clip.source?.game ?? "clip-1",
    license: (clip as { license?: string }).license,
    space: "3d" as const,
    units: "mm" as const,
    joints,
    keypoints,
    gates: { gate1: { status: "MOTION", reason: "clip-1 replay · keys only; physics not run", numbers: {} } },
    clip,
  };
  return { ok: true, record: rec };
}

// motion-1 (keypoints frame×joint×3) → clip-1. Positions only; rotations are
// identity because the source carries none (notes say so).
export function clipFromMotion1(raw: unknown): { ok: boolean; reason?: string; clip1?: Clip1 } {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not an object" };
  const r = raw as Record<string, unknown>;
  const kp = r.keypoints;
  if (!Array.isArray(kp) || !kp.length) return { ok: false, reason: "missing keypoints" };
  const joints = Array.isArray(r.joints) && r.joints.every((j) => typeof j === "string")
    ? (r.joints as string[])
    : ["pelvis", "spine", "chest", "neck", "head", "l_clavicle", "l_shoulder", "l_elbow", "l_wrist", "l_hand",
       "r_clavicle", "r_shoulder", "r_elbow", "r_wrist", "r_hand", "l_hip", "l_knee", "l_ankle", "l_heel", "l_toe",
       "r_hip", "r_knee", "r_ankle", "r_heel", "r_toe"];
  const frames = kp.length;
  const tracks: ClipTrack[] = joints.map((joint, j) => ({
    joint,
    keys: Array.from({ length: frames }, (_, f) => {
      const p = (kp[f] as number[][])?.[j];
      const pos = Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) ? p.slice() : [0, 0, 0];
      return { frame: f, pos, rot: [1, 0, 0, 0] };
    }),
  }));
  const src = r.source;
  const space = r.space === "2d" ? "2d" : "3d";
  return {
    ok: true,
    clip1: {
      id: typeof r.id === "string" ? r.id : "mocap",
      name: typeof r.name === "string" ? r.name : undefined,
      fps: typeof r.fps === "number" ? r.fps : 30,
      frames,
      durationFrames: frames,
      space,
      source: {
        game: space === "2d" ? "brace-2d" : typeof src === "string" ? src : "mocap",
        file: typeof r.name === "string" ? r.name : "motion-1",
        hash: typeof r.sha256 === "string" ? r.sha256 : undefined,
        note: space === "2d" ? "BRACE 2D: space kept as \"2d\", no 3D lift" : "positions only; rotation identity",
      },
      skeleton: { id: typeof r.id === "string" ? `${r.id}-rig` : "motion-rig", joints },
      tracks,
      provenance: { method: "retargeted", notes: "motion-1 keypoints → clip-1; pos only" },
      license: typeof r.license === "string" ? r.license : undefined,
    } as Clip1,
  };
}

// RecordItem → clip-1 (keys from keypoints if present, plus any authored clip field).
export function clipFromRecord(raw: unknown): { ok: boolean; reason?: string; clip1?: Clip1 } {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not an object" };
  const r = raw as Record<string, unknown>;
  if (r.clip && typeof r.clip === "object") {
    return { ok: true, clip1: r.clip as Clip1 };
  }
  const kp = r.keypoints;
  const joints = Array.isArray(r.joints) ? (r.joints as string[]) : [];
  if (!Array.isArray(kp) || !kp.length || !joints.length) {
    return { ok: false, reason: "record has no keypoints/joints to export as a clip" };
  }
  const frames = kp.length;
  const tracks: ClipTrack[] = joints.map((joint, j) => ({
    joint,
    keys: Array.from({ length: frames }, (_, f) => {
      const p = (kp[f] as number[][])?.[j];
      return { frame: f, pos: Array.isArray(p) ? p.slice() : [0, 0, 0], rot: [1, 0, 0, 0] };
    }),
  }));
  return {
    ok: true,
    clip1: {
      id: typeof r.id === "string" ? r.id : "record",
      name: typeof r.name === "string" ? r.name : undefined,
      fps: typeof r.fps === "number" ? r.fps : 30,
      frames,
      durationFrames: frames,
      source: { game: typeof r.source === "string" ? r.source : "record", file: typeof r.source === "string" ? r.source : "record" },
      skeleton: { id: `${typeof r.id === "string" ? r.id : "record"}-rig`, joints },
      tracks,
      provenance: { method: "import", notes: "record keypoints copied to clip-1 tracks" },
      license: typeof r.license === "string" ? r.license : undefined,
    } as Clip1,
  };
}

export type FidelityReport = {
  mode: "roundtrip" | "retarget";
  status: "PASS" | "FAIL" | "UNVERIFIED";
  framesCompared: number;
  maxJointErrorMm: number | null;
  meanJointErrorMm: number | null;
  maxBoneDeviationMm: number | null;
  loopSeamMm?: number | null;
  thresholds: { jointErrorMm: number; boneDeviationMm: number };
  failures: { frame: number; joint: string; errorMm: number }[];
  reason?: string;
};

// Reverse-fidelity: measure a replayed clip against its source samples.
export function clipFidelity(
  sourceSamples: number[][][] | null | undefined,
  clip: Clip1 | null | undefined,
  replay: number[][][] | null | undefined,
  mode: "roundtrip" | "retarget",
): FidelityReport {
  const jointLimit = mode === "roundtrip" ? 0.1 : 2.0;
  const boneLimit = 2.0;
  const base: FidelityReport = {
    mode, status: "UNVERIFIED", framesCompared: 0, maxJointErrorMm: null, meanJointErrorMm: null,
    maxBoneDeviationMm: null, loopSeamMm: null, thresholds: { jointErrorMm: jointLimit, boneDeviationMm: boneLimit }, failures: [],
  };
  if (!sourceSamples?.length) return { ...base, reason: "missing source samples" };
  if (!clip) return { ...base, reason: "missing clip" };
  if (!replay?.length) return { ...base, reason: "missing replay samples" };
  const joints = clip.skeleton.joints;
  const n = Math.min(sourceSamples.length, replay.length);
  let maxE = 0;
  let sumE = 0;
  let count = 0;
  const failures: { frame: number; joint: string; errorMm: number }[] = [];
  for (let f = 0; f < n; f++) {
    const a = sourceSamples[f];
    const b = replay[f];
    const m = Math.min(joints.length, a?.length ?? 0, b?.length ?? 0);
    for (let j = 0; j < m; j++) {
      const d = Math.hypot(a[j][0] - b[j][0], a[j][1] - b[j][1], a[j][2] - b[j][2]);
      sumE += d;
      count++;
      if (d > maxE) maxE = d;
      if (d > jointLimit && failures.length < 50) failures.push({ frame: f, joint: joints[j], errorMm: d });
    }
  }
  if (!count) return { ...base, reason: "no comparable joints between source and replay" };
  // Bone lengths are checked only when the clip declares its bone pairs;
  // otherwise adjacent-index distances would measure non-bones.
  const boneDev = clipBoneDeviation(replay, clip);
  const loopSeam = n > 1 ? jointDistance(sourceSamples[0], sourceSamples[n - 1]) : 0;
  const pass = maxE <= jointLimit && (boneDev == null || boneDev <= boneLimit);
  return {
    ...base,
    status: pass ? "PASS" : "FAIL",
    framesCompared: n,
    maxJointErrorMm: maxE,
    meanJointErrorMm: sumE / count,
    maxBoneDeviationMm: boneDev,
    loopSeamMm: loopSeam,
    failures,
  };
}

function jointDistance(a: number[][], b: number[][]): number {
  let m = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1], a[i][2] - b[i][2]);
    if (d > m) m = d;
  }
  return m;
}

// Frame-0 bone lengths vs every other frame; null when no bone pairs are declared.
function clipBoneDeviation(samples: number[][][], clip: Clip1): number | null {
  if (!samples.length) return null;
  const first = samples[0];
  if (!first || first.length < 2) return null;
  const bones = (clip.skeleton as { bones?: unknown }).bones;
  if (!Array.isArray(bones) || !bones.length) return null;
  const index = new Map(clip.skeleton.joints.map((j, i) => [j, i]));
  const pairs: [number, number][] = [];
  for (const b of bones) {
    if (!Array.isArray(b) || b.length < 2) continue;
    const a = index.get(String(b[0])), c = index.get(String(b[1]));
    if (a != null && c != null) pairs.push([a, c]);
  }
  if (!pairs.length) return null;
  let worst = 0;
  const dist = (row: number[][], a: number, c: number) =>
    Math.hypot(row[a][0] - row[c][0], row[a][1] - row[c][1], row[a][2] - row[c][2]);
  for (let f = 1; f < samples.length; f++) {
    const row = samples[f];
    for (const [a, c] of pairs) {
      const dev = Math.abs(dist(row, a, c) - dist(first, a, c));
      if (dev > worst) worst = dev;
    }
  }
  return worst;
}
