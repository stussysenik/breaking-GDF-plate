// Three dancers, two takes, and no identity channel in a bundle: a dancer is a
// continuous tracked segment, labelled a/b/c in order of appearance. Appearance
// is described, never photographed - clothing and shoe colours, a silhouette
// shape, an outline style - so the repo carries no face, name or image of
// anyone. Colour, shape and outline are the three sync channels the stage
// draws; the palette is a descriptor a pixel matcher could use later.
//
// a/b/c are positions inside one take, not identities across takes: without a
// pixel channel there is nothing that matches a person between two takes.
import type { MvInstant } from "../../../../packages/contracts/src/index";
import { cvToStudio, jointVisible } from "./multiview.ts";
import { RIG25, type RigInstant } from "./mvrig.ts";

export type DancerId = "a" | "b" | "c";
export type P3 = [number, number, number];

export type DancerLook = {
  color: string;
  shape: "diamond" | "square" | "circle";
  outline: "solid" | "dashed" | "dotted";
  palette: { shirt: string; pants: string; shoes: string };
};

// Clothing and shoe colours as seen in the owner's stills; no facial feature
// and no name is kept. Order is appearance order.
export const DANCER_IDS: readonly DancerId[] = ["a", "b", "c"];
export const DANCER_LOOKS: Record<DancerId, DancerLook> = {
  a: { color: "#e0b13c", shape: "diamond", outline: "solid", palette: { shirt: "#141414", pants: "#141414", shoes: "#2f5fa8" } },
  b: { color: "#4a90d9", shape: "square", outline: "dashed", palette: { shirt: "#101010", pants: "#8a7f5f", shoes: "#eeeeee" } },
  c: { color: "#c65db5", shape: "circle", outline: "dotted", palette: { shirt: "#101010", pants: "#0e0e0e", shoes: "#9aa0a6" } },
};
export const lookOf = (id: DancerId): DancerLook => DANCER_LOOKS[id];

const median = (values: readonly number[]): number => {
  if (!values.length) return 0;
  const v = [...values].sort((a, b) => a - b);
  const mid = v.length >> 1;
  return v.length % 2 === 1 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};

// A joint is tracked when the view saw it. A segment continues while both views
// see at least this many joints; a shorter run is a dropout, not a dancer.
const MIN_TRACKED = 3;
const tracked = (i: MvInstant): boolean => {
  let a = 0;
  let b = 0;
  for (const j of i.joints_A) if (jointVisible(j)) a++;
  for (const j of i.joints_B) if (jointVisible(j)) b++;
  return a >= MIN_TRACKED && b >= MIN_TRACKED;
};

export type DancerSegment = {
  dancer: DancerId;
  start: number;
  end: number;
  instants: number;
  coverage: number;
  // Boundaries are tracking gaps, not ground truth: true until the owner
  // supplies exact boundaries.
  provisional: true;
};

// Continuous tracked runs, merged across short gaps, the three longest kept and
// labelled in order. Fewer than three runs stay fewer: the split never invents
// a dancer.
export const segmentTake = (instants: readonly MvInstant[], maxGap?: number): DancerSegment[] => {
  const runs: { from: number; to: number }[] = [];
  let from = -1;
  instants.forEach((i, k) => {
    const ok = tracked(i);
    if (ok && from < 0) from = k;
    if (!ok && from >= 0) {
      runs.push({ from, to: k - 1 });
      from = -1;
    }
  });
  if (from >= 0) runs.push({ from, to: instants.length - 1 });
  if (!runs.length) return [];
  const times = (r: { from: number; to: number }) => [instants[r.from].t, instants[r.to].t] as const;
  const dt = median(instants.slice(1).map((i, k) => i.t - instants[k].t).filter((v) => v > 0)) || 1;
  const gap =
    maxGap ?? Math.max(2 * dt, 0.1 * median(runs.map((r) => times(r)[1] - times(r)[0])));
  const merged: { from: number; to: number }[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && instants[r.from].t - instants[last.to].t <= gap) last.to = r.to;
    else merged.push({ ...r });
  }
  const kept =
    merged.length > 3
      ? merged
          .map((r, k) => ({ r, k, n: r.to - r.from + 1 }))
          .sort((x, y) => y.n - x.n || x.k - y.k)
          .slice(0, 3)
          .sort((x, y) => x.k - y.k)
          .map((x) => x.r)
      : merged;
  return kept.map((r, k) => {
    const [start, end] = times(r);
    const expected = Math.max(1, Math.round((end - start) / dt) + 1);
    const dancer: DancerId = k === 0 ? "a" : k === 1 ? "b" : "c";
    return {
      dancer,
      start,
      end,
      instants: r.to - r.from + 1,
      coverage: Math.min(1, (r.to - r.from + 1) / expected),
      provisional: true,
    };
  });
};

// --- Gauging ---------------------------------------------------------------
// Copy into a fresh tuple: the rig holds readonly points, later math does not.
const pointAt = (rig: RigInstant, name: string): P3 | null => {
  const p = rig.points[RIG25.indexOf(name)]?.point;
  return p ? [p[0], p[1], p[2]] : null;
};

const between = (a: P3 | null, b: P3 | null): number =>
  a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 0;

const chain = (rig: RigInstant, names: readonly string[]): number | null => {
  const pts = names.map((n) => pointAt(rig, n));
  if (pts.some((p) => p === null)) return null;
  let sum = 0;
  for (let k = 1; k < pts.length; k++) sum += between(pts[k - 1], pts[k]);
  return sum;
};

// Stature as a bone-length sum: trunk plus the mean leg, so it is a shape fact
// that survives any pose. In baseline units - two views fix shape, not size.
export const statureOf = (rig: RigInstant): number | null => {
  const trunk = chain(rig, ["head", "neck", "chest", "spine", "pelvis"]);
  const left = chain(rig, ["pelvis", "l_hip", "l_knee", "l_ankle", "l_heel"]);
  const right = chain(rig, ["pelvis", "r_hip", "r_knee", "r_ankle", "r_heel"]);
  if (trunk === null || (left === null && right === null)) return null;
  const leg = left === null ? right : right === null ? left : (left + right) / 2;
  return trunk + leg!;
};

export type DancerGauge = {
  stature: number | null;
  cm: number | null;
  kg: [number, number] | null;
  instants: number;
};

// Metric height needs one reference length the bundle does not carry; until the
// owner supplies it every number stays in baseline units. Weight is a band from
// a named BMI prior on the metric height - a prior, never a measurement.
const BMI_BAND: readonly [number, number] = [19, 26];
export const gaugeOf = (rigs: readonly (RigInstant | null)[], metresPerUnit: number | null): DancerGauge => {
  const statures = rigs.flatMap((r) => (r ? [statureOf(r)] : [])).filter((v): v is number => v !== null);
  const stature = statures.length ? median(statures) : null;
  const cm = stature !== null && metresPerUnit !== null ? stature * metresPerUnit * 100 : null;
  const kg: [number, number] | null =
    cm === null ? null : [BMI_BAND[0] * (cm / 100) ** 2, BMI_BAND[1] * (cm / 100) ** 2];
  return { stature, cm, kg, instants: statures.length };
};

// --- Symmetry --------------------------------------------------------------
export const SYMMETRY_PAIRS: readonly (readonly [string, string])[] = [
  ["l_clavicle", "r_clavicle"],
  ["l_shoulder", "r_shoulder"],
  ["l_elbow", "r_elbow"],
  ["l_wrist", "r_wrist"],
  ["l_hand", "r_hand"],
  ["l_hip", "r_hip"],
  ["l_knee", "r_knee"],
  ["l_ankle", "r_ankle"],
  ["l_heel", "r_heel"],
  ["l_toe", "r_toe"],
];

type Plane = { p0: P3; n: P3 };
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mid = (a: P3, b: P3): P3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: P3): P3 | null => {
  const n = Math.hypot(a[0], a[1], a[2]);
  return n > 1e-9 ? [a[0] / n, a[1] / n, a[2] / n] : null;
};

// The sagittal plane: through the shoulder (or hip) midpoint, normal along the
// shoulder (or hip) line.
const sagittal = (rig: RigInstant): Plane | null => {
  const ls = pointAt(rig, "l_shoulder");
  const rs = pointAt(rig, "r_shoulder");
  const lh = pointAt(rig, "l_hip");
  const rh = pointAt(rig, "r_hip");
  const a = ls && rs ? ls : lh;
  const b = ls && rs ? rs : rh;
  if (!a || !b) return null;
  const n = unit(sub(b, a));
  return n ? { p0: mid(a, b), n } : null;
};

const reflect = (p: P3, plane: Plane): P3 => {
  const d = dot(plane.n, sub(p, plane.p0));
  return [p[0] - 2 * d * plane.n[0], p[1] - 2 * d * plane.n[1], p[2] - 2 * d * plane.n[2]];
};

// Mean distance between each measured pair's left point mirrored across the
// sagittal plane and its right point, in baseline units. Null when fewer than
// five pairs are measured.
export const mirrorResidual = (rig: RigInstant): number | null => {
  const plane = sagittal(rig);
  if (!plane) return null;
  const ds = SYMMETRY_PAIRS.flatMap(([l, r]) => {
    const a = pointAt(rig, l);
    const b = pointAt(rig, r);
    return a && b ? [between(reflect(a, plane), b)] : [];
  });
  return ds.length >= 5 ? ds.reduce((s, d) => s + d, 0) / ds.length : null;
};

// A segment's numbers in one call: the gauge plus the median mirror residual.
export type DancerReadout = { gauge: DancerGauge; symmetry: number | null };
export const readoutOf = (rigs: readonly (RigInstant | null)[], metresPerUnit: number | null): DancerReadout => {
  const syms = rigs.flatMap((r) => (r ? [mirrorResidual(r)] : [])).filter((v): v is number => v !== null);
  return { gauge: gaugeOf(rigs, metresPerUnit), symmetry: syms.length ? median(syms) : null };
};

// Average each pair with its mirror and return a new rig: the symmetrized read
// of a noisy skeleton, never an edit of the record.
export const symmetrize = (rig: RigInstant): RigInstant => {
  const plane = sagittal(rig);
  if (!plane) return rig;
  const byName = new Map<string, P3>();
  SYMMETRY_PAIRS.forEach(([l, r]) => {
    const a = pointAt(rig, l);
    const b = pointAt(rig, r);
    if (!a || !b) return;
    const avg = mid(reflect(a, plane), b);
    byName.set(r, avg);
    byName.set(l, reflect(avg, plane));
  });
  return {
    ...rig,
    points: rig.points.map((p) => {
      if (!p) return null;
      const moved = byName.get(p.name);
      return moved ? { ...p, point: moved } : p;
    }),
  };
};

// --- Physical support ------------------------------------------------------
export type Support = {
  floor: number;
  contacts: number[];
  centroid: P3;
  plumb: [P3, P3];
};

// Studio frame (z up, mm). The support plane is the lowest joint of the
// instant - a hand or the head in a freeze, a foot in a stance - so it is the
// body's own floor, not a measured one. Contacts are joints within tol of it;
// the centroid is the unweighted joint mean, a balance marker, not a centre of
// mass.
export const supportOf = (rig: RigInstant, tolMm = 120): Support | null => {
  const placed = rig.points.flatMap((p, k) => (p ? [{ k, s: cvToStudio(p.point) }] : []));
  if (!placed.length) return null;
  const floor = Math.min(...placed.map((p) => p.s[2]));
  const contacts = placed.filter((p) => p.s[2] - floor <= tolMm).map((p) => p.k);
  const n = placed.length;
  const centroid: P3 = [
    placed.reduce((s, p) => s + p.s[0], 0) / n,
    placed.reduce((s, p) => s + p.s[1], 0) / n,
    placed.reduce((s, p) => s + p.s[2], 0) / n,
  ];
  return { floor, contacts, centroid, plumb: [centroid, [centroid[0], centroid[1], floor]] };
};

// --- Checkpoints -----------------------------------------------------------
// A checkpoint is the controls at one moment, not the record: the split is
// derived on load, so it is stored for the summary and never restored.
export type DancerCheckpoint = {
  name: string;
  t: number;
  metresPerUnit: number | null;
  colors: Record<string, string>;
  segments: DancerSegment[];
};

type Readable = { getItem(key: string): string | null };
type Writable = { setItem(key: string, value: string): void };

const keyOf = (take: string): string => `mv-checkpoints:${take}`;

export const parseCheckpoints = (text: string): DancerCheckpoint[] => {
  const raw: unknown = JSON.parse(text);
  if (!Array.isArray(raw)) throw new Error("checkpoints: expected an array");
  return raw.map((c, k) => {
    const o = c as Partial<DancerCheckpoint> | null;
    if (!o || typeof o.name !== "string" || typeof o.t !== "number")
      throw new Error(`checkpoints[${k}]: needs a name and a time`);
    return {
      name: o.name,
      t: o.t,
      metresPerUnit: typeof o.metresPerUnit === "number" ? o.metresPerUnit : null,
      colors: Object.fromEntries(
        Object.entries(o.colors && typeof o.colors === "object" ? o.colors : {}).filter(
          (e): e is [string, string] => typeof e[1] === "string",
        ),
      ),
      segments: Array.isArray(o.segments) ? o.segments : [],
    };
  });
};

export const serializeCheckpoints = (list: readonly DancerCheckpoint[]): string =>
  JSON.stringify(list, null, 2);

export const loadCheckpoints = (storage: Readable, take: string): DancerCheckpoint[] => {
  const text = storage.getItem(keyOf(take));
  return text ? parseCheckpoints(text) : [];
};

export const saveCheckpoints = (storage: Writable, take: string, list: readonly DancerCheckpoint[]): void => {
  storage.setItem(keyOf(take), serializeCheckpoints(list));
};

// One checkpoint per name: saving over a name replaces it.
export const addCheckpoint = (
  list: readonly DancerCheckpoint[],
  cp: DancerCheckpoint,
): DancerCheckpoint[] => [...list.filter((c) => c.name !== cp.name), cp];

export const removeCheckpoint = (list: readonly DancerCheckpoint[], name: string): DancerCheckpoint[] =>
  list.filter((c) => c.name !== name);
