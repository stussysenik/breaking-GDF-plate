// Read-only analytics over any motion record: where the mass travels, which
// limb leads each frame, and each limb's own flow. Dataset-agnostic: every
// dataset arrives as frames of joint positions, the one shape this reads.
import { comOf } from "./balance";

export type Limb = "arm.L" | "arm.R" | "leg.L" | "leg.R" | "torso" | "head";
export const LIMBS: readonly Limb[] = ["arm.L", "arm.R", "leg.L", "leg.R", "torso", "head"];

export type LeadRun = { limb: Limb; from: number; to: number };
export type FlowTrack = { limb: Limb; track: number[][] };
export type AnalyticsLayers = { com: boolean; lead: boolean; flow: boolean; grid: boolean; gimbal: boolean };

const ARM = /(clavicle|shoulder|elbow|wrist|hand|upper_arm|forearm)/;
const LEG = /(hip|knee|ankle|heel|toe|thigh|shin|foot)/;

// Side token either style: `l_shoulder` (solver) or `thigh.L.001` (Rigify).
function sideOf(j: string): "L" | "R" | "" {
  if (/(^|[._])l([._]|$)/.test(j)) return "L";
  if (/(^|[._])r([._]|$)/.test(j)) return "R";
  return "";
}

export function limbOf(joint: string): Limb {
  const j = joint.toLowerCase();
  const s = sideOf(j);
  if (ARM.test(j) && s) return `arm.${s}` as Limb;
  if (LEG.test(j) && s) return `leg.${s}` as Limb;
  if (/(head|neck)/.test(j)) return "head";
  return "torso";
}

// Per-joint speed in mm/s between two poses.
export function speedOf(a: number[][], b: number[][], fps: number): number[] {
  const dt = 1 / (fps > 0 ? fps : 60);
  return a.map((p, i) => {
    const q = b[i];
    return q ? Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / dt : 0;
  });
}

// The limb carrying the most speed at a frame: the one that leads the motion.
export function leadAt(kp: number[][][], joints: string[], frame: number, fps: number): Limb | null {
  if (kp.length < 2) return null;
  const f = Math.max(1, Math.min(kp.length - 1, Math.round(frame)));
  const sp = speedOf(kp[f - 1], kp[f], fps);
  const sums = new Map<Limb, number>();
  joints.forEach((j, i) => {
    const l = limbOf(j);
    sums.set(l, (sums.get(l) ?? 0) + (sp[i] ?? 0));
  });
  let best: Limb | null = null;
  let v = -1;
  for (const l of LIMBS) {
    const x = sums.get(l) ?? 0;
    if (x > v) { v = x; best = l; }
  }
  return best;
}

// Consecutive frames led by the same limb collapse into one run, so a whole
// capture reads as a short sequence instead of one label per frame.
export function leadRuns(kp: number[][][], joints: string[], fps: number): LeadRun[] {
  const out: LeadRun[] = [];
  for (let f = 1; f < kp.length; f++) {
    const l = leadAt(kp, joints, f, fps);
    if (!l) continue;
    const last = out[out.length - 1];
    if (last && last.limb === l) last.to = f;
    else out.push({ limb: l, from: f, to: f });
  }
  return out;
}

export function comTrack(kp: number[][][], massFraction?: number[]): number[][] {
  return kp.map((p) => comOf(p, massFraction));
}

// Each limb's centroid per frame: its mass flow through the capture.
export function flowTracks(kp: number[][][], joints: string[]): FlowTrack[] {
  const groups = new Map<Limb, number[]>();
  joints.forEach((j, i) => {
    const l = limbOf(j);
    if (l === "torso" || l === "head") return;
    const ids = groups.get(l);
    if (ids) ids.push(i);
    else groups.set(l, [i]);
  });
  return [...groups.entries()].map(([limb, ids]) => ({
    limb,
    track: kp.map((p) => {
      let x = 0, y = 0, z = 0;
      for (const i of ids) { x += p[i]?.[0] ?? 0; y += p[i]?.[1] ?? 0; z += p[i]?.[2] ?? 0; }
      const n = ids.length || 1;
      return [x / n, y / n, z / n];
    }),
  }));
}

export const DEFAULT_LAYERS: AnalyticsLayers = { com: true, lead: true, flow: false, grid: true, gimbal: true };

const STORE_KEY = "bf.analytics";
const store = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);

export function loadLayers(s: Storage | null = store()): AnalyticsLayers {
  try {
    const raw = s?.getItem(STORE_KEY);
    if (!raw) return { ...DEFAULT_LAYERS };
    const v = JSON.parse(raw) ?? {};
    // Merge per key: a value saved before a layer existed must not switch it off.
    const out = { ...DEFAULT_LAYERS };
    for (const k of Object.keys(out) as (keyof AnalyticsLayers)[]) if (typeof v[k] === "boolean") out[k] = v[k];
    return out;
  } catch {
    return { ...DEFAULT_LAYERS };
  }
}

export function saveLayers(v: AnalyticsLayers, s: Storage | null = store()): void {
  s?.setItem(STORE_KEY, JSON.stringify(v));
}
