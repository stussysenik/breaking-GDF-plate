// Instrument readings over one pose: how far the body leans, how level the
// hips and shoulders are, and where the COM sits over the support base.
// Pure numbers; the stage and the panel only draw them.
import { comOf, support, type Support } from "./balance";

export type Tilt = { lean: number; roll: number; pitch: number };
export type Bubble = { x: number; y: number; state: "level" | "near" | "out"; margin: number };
export type Reading = { tilt: Tilt | null; hipRoll: number | null; shoulderRoll: number | null; com: number[]; bubble: Bubble | null };

const DEG = 180 / Math.PI;

function idx(joints: string[], ...names: string[]): number {
  for (const n of names) {
    const i = joints.indexOf(n);
    if (i >= 0) return i;
  }
  return -1;
}

// Angle of a→b from vertical (+Z), split into lateral roll and sagittal pitch.
export function tiltOf(a: number[], b: number[]): Tilt | null {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-6) return null;
  const lean = Math.acos(Math.max(-1, Math.min(1, v[2] / len))) * DEG;
  return { lean, roll: Math.atan2(v[0], v[2]) * DEG, pitch: Math.atan2(v[1], v[2]) * DEG };
}

// How far a segment rises above horizontal: 0° is level, ±90° is vertical.
export function lineTilt(a: number[], b: number[]): number | null {
  const dz = b[2] - a[2];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], dz);
  return len < 1e-6 ? null : Math.asin(dz / len) * DEG;
}

// A spirit level over the support polygon: the bubble drifts with the COM,
// and its state is the honest margin, not a decorative colour.
export function bubbleOf(com: number[], sup: Support | null): Bubble | null {
  if (!sup) return null;
  const n = sup.hull.length || 1;
  const cx = sup.hull.reduce((s, p) => s + p[0], 0) / n;
  const cy = sup.hull.reduce((s, p) => s + p[1], 0) / n;
  const scale = Math.max(120, ...sup.hull.map((p) => Math.hypot(p[0] - cx, p[1] - cy)));
  return {
    x: Math.max(-1, Math.min(1, (com[0] - cx) / scale)),
    y: Math.max(-1, Math.min(1, (com[1] - cy) / scale)),
    state: sup.margin < 0 ? "out" : sup.margin < 80 ? "near" : "level",
    margin: sup.margin,
  };
}

export function readingOf(pose: number[][], joints: string[], jointR: Record<string, number>, massFraction?: number[]): Reading {
  const com = comOf(pose, massFraction);
  const p = idx(joints, "pelvis");
  const c = idx(joints, "chest", "spine", "neck");
  const hl = idx(joints, "l_hip"), hr = idx(joints, "r_hip");
  const sl = idx(joints, "l_shoulder", "l_clavicle"), sr = idx(joints, "r_shoulder", "r_clavicle");
  return {
    tilt: p >= 0 && c >= 0 && pose[p] && pose[c] ? tiltOf(pose[p], pose[c]) : null,
    hipRoll: hl >= 0 && hr >= 0 && pose[hl] && pose[hr] ? lineTilt(pose[hl], pose[hr]) : null,
    shoulderRoll: sl >= 0 && sr >= 0 && pose[sl] && pose[sr] ? lineTilt(pose[sl], pose[sr]) : null,
    com,
    bubble: bubbleOf(com, support(com, pose, joints, jointR)),
  };
}

// Laser lattice datum: a level every `step` up to the top of the figure.
export function latticeLevels(topMm: number, step = 500): number[] {
  const top = Math.max(step, Math.ceil((topMm + 300) / step) * step);
  const out: number[] = [];
  for (let z = step; z <= top; z += step) out.push(z);
  return out;
}

// Laser lattice density: floor-grid spacing paired with the level-ring step,
// so one choice keeps the two readouts in proportion.
export type LaserDensityId = "coarse" | "normal" | "fine";
export type LaserDensity = { id: LaserDensityId; label: string; floor: number; level: number };
export const LASER_DENSITIES: LaserDensity[] = [
  { id: "coarse", label: "Coarse", floor: 500, level: 1000 },
  { id: "normal", label: "Normal", floor: 200, level: 500 },
  { id: "fine", label: "Fine", floor: 100, level: 250 },
];
export function laserDensity(id: string): LaserDensity {
  return LASER_DENSITIES.find((d) => d.id === id) ?? LASER_DENSITIES[1];
}

const LASER_KEY = "bf.laserDensity";
const store = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);
export function loadLaserDensity(s: Storage | null = store()): LaserDensityId {
  const raw = s?.getItem(LASER_KEY);
  return LASER_DENSITIES.some((d) => d.id === raw) ? (raw as LaserDensityId) : "normal";
}
export function saveLaserDensity(id: LaserDensityId, s: Storage | null = store()): void {
  s?.setItem(LASER_KEY, id);
}
