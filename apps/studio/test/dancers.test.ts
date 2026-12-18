// The dancer split and its rig controls: continuous segments from tracking
// continuity, the shape gauge, the mirror read, the support plane and the
// checkpoint store. Every number here is a property of the functions, not a
// measurement of anyone: the rigs are synthetic.

import assert from "node:assert/strict";
import { test } from "node:test";

import type { MvInstant, MvJoint2D } from "../../../packages/contracts/src/index.ts";
import {
  addCheckpoint,
  gaugeOf,
  loadCheckpoints,
  lookOf,
  mirrorResidual,
  parseCheckpoints,
  readoutOf,
  removeCheckpoint,
  saveCheckpoints,
  segmentTake,
  serializeCheckpoints,
  statureOf,
  supportOf,
  symmetrize,
  type DancerCheckpoint,
} from "../src/engine/dancers.ts";
import { RIG25, type RigInstant } from "../src/engine/mvrig.ts";
import type { Vec3 } from "../src/engine/multiview.ts";

// --- Fixtures --------------------------------------------------------------
const joint = (seen: boolean): MvJoint2D => ({ xy: [100, 100], visibility: seen ? 0.9 : 0.1 });
const instant = (t: number, seen = true): MvInstant => ({
  t,
  d: 0,
  T_AB: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  K_A: [720, 0, 480, 0, 720, 270, 0, 0, 1],
  K_B: [720, 0, 480, 0, 720, 270, 0, 0, 1],
  room: [],
  joints_A: Array.from({ length: 33 }, () => joint(seen)),
  joints_B: Array.from({ length: 33 }, () => joint(seen)),
  residuals_px: Array.from({ length: 33 }, () => 1),
});

// A symmetric standing figure in camera coordinates (y down). Bones have
// round lengths on purpose: the gauge is a sum of distances, and the mirror
// read must be zero when the pairs really are mirrored.
const FIGURE: Record<string, Vec3> = {
  pelvis: [0, 0, 0],
  spine: [0, 0, 0.2],
  chest: [0, 0, 0.4],
  neck: [0, 0, 0.55],
  head: [0, 0, 0.7],
  l_clavicle: [-0.1, 0, 0.5],
  r_clavicle: [0.1, 0, 0.5],
  l_shoulder: [-0.2, 0, 0.5],
  r_shoulder: [0.2, 0, 0.5],
  l_elbow: [-0.2, 0, 0.3],
  r_elbow: [0.2, 0, 0.3],
  l_wrist: [-0.2, 0, 0.1],
  r_wrist: [0.2, 0, 0.1],
  l_hand: [-0.2, 0, 0],
  r_hand: [0.2, 0, 0],
  l_hip: [-0.1, 0, -0.1],
  r_hip: [0.1, 0, -0.1],
  l_knee: [-0.1, 0, -0.5],
  r_knee: [0.1, 0, -0.5],
  l_ankle: [-0.1, 0, -0.9],
  r_ankle: [0.1, 0, -0.9],
  l_heel: [-0.1, 0.1, -0.95],
  r_heel: [0.1, 0.1, -0.95],
  l_toe: [-0.1, 0.15, -0.95],
  r_toe: [0.1, 0.15, -0.95],
};

const rigOf = (at: Record<string, Vec3 | null>): RigInstant => ({
  points: RIG25.map((name) => {
    const point = at[name];
    return point ? { name, point, residual_px: 1 } : null;
  }),
  bones: [],
});

const figure = (): RigInstant => rigOf(FIGURE);

// --- Segments --------------------------------------------------------------
test("three tracked runs become dancers a, b, c in order", () => {
  const seen = [0, 1, 2, 3].map((k) => instant(k, k < 2)).concat([4, 5, 6, 7, 8, 9].map((k) => instant(k, k >= 4 && k < 7))).concat([12, 13, 14].map((k) => instant(k)));
  const segs = segmentTake(seen, 1);
  // The second run is 4-6, the third 12-14: a 5 s gap stays a gap at maxGap 1.
  assert.deepEqual(segs.map((s) => s.dancer), ["a", "b", "c"]);
  assert.deepEqual(segs.map((s) => [s.start, s.end]), [[0, 1], [4, 6], [12, 14]]);
  assert.ok(segs.every((s) => s.provisional));
});

test("a short dropout merges, a long one splits", () => {
  const instants = [0, 1, 2, 3, 4].map((k) => instant(k, k !== 2));
  assert.equal(segmentTake(instants, 2.5).length, 1, "the 2 s gap merges at maxGap 2.5");
  assert.equal(segmentTake(instants, 0.5).length, 2, "the same gap splits at maxGap 0.5");
});

test("fewer runs stay fewer: the split never invents a dancer", () => {
  assert.deepEqual(segmentTake([]), []);
  const one = segmentTake([0, 1, 2].map((k) => instant(k)));
  assert.deepEqual(one.map((s) => s.dancer), ["a"]);
  const blind = segmentTake([0, 1, 2].map((k) => instant(k, false)));
  assert.deepEqual(blind, []);
});

test("more than three runs keeps the three longest, still in time order", () => {
  // Runs of 1, 5, 2, 5, 1 instants separated by gaps: the 5s keep, in order.
  const instants: MvInstant[] = [];
  const run = (n: number) => {
    for (let k = 0; k < n; k++) instants.push(instant(instants.length));
    instants.push(instant(instants.length, false));
  };
  run(1);
  run(5);
  run(2);
  run(5);
  run(1);
  const segs = segmentTake(instants, 0);
  assert.deepEqual(segs.map((s) => s.instants), [5, 2, 5], "the two singletons are dropped, time order kept");
  assert.deepEqual(segs.map((s) => s.dancer), ["a", "b", "c"]);
});

// --- Gauge -----------------------------------------------------------------
test("stature is a shape sum: it scales with the figure, not with its pose", () => {
  const s = statureOf(figure());
  assert.ok(s !== null && s > 0);
  const doubled = rigOf(Object.fromEntries(Object.entries(FIGURE).map(([n, p]) => [n, [p[0] * 2, p[1] * 2, p[2] * 2] as Vec3])));
  assert.ok(Math.abs((statureOf(doubled) ?? 0) - 2 * s!) < 1e-9);
});

test("stature needs the trunk and one leg", () => {
  assert.equal(statureOf(rigOf({ ...FIGURE, l_knee: null, r_knee: null })), null);
  assert.equal(statureOf(rigOf({ head: FIGURE.head })), null);
  const oneLeg = statureOf(rigOf({ ...FIGURE, r_hip: null, r_knee: null, r_ankle: null, r_heel: null }));
  assert.ok(oneLeg !== null, "the remaining leg still measures");
});

test("the gauge is metric only when the baseline is given", () => {
  const rigs = [figure(), figure()];
  const bare = gaugeOf(rigs, null);
  assert.ok(bare.stature !== null);
  assert.equal(bare.cm, null);
  assert.equal(bare.kg, null);
  assert.equal(bare.instants, 2);

  const metric = gaugeOf(rigs, 2);
  assert.ok(Math.abs((metric.cm ?? 0) - bare.stature! * 200) < 1e-9);
  assert.ok(metric.kg !== null);
  const h = metric.cm! / 100;
  assert.ok(Math.abs(metric.kg![0] - 19 * h * h) < 1e-9);
  assert.ok(Math.abs(metric.kg![1] - 26 * h * h) < 1e-9);
});

// --- Symmetry --------------------------------------------------------------
test("a mirrored figure reads zero, a lopsided one does not", () => {
  const r = mirrorResidual(figure());
  assert.ok(r !== null && r < 1e-9);
  const lopsided = rigOf({ ...FIGURE, r_elbow: [0.5, 0, 0.3] });
  assert.ok((mirrorResidual(lopsided) ?? 0) > 0.02, "one moved pair lifts the mean");
});

test("symmetrize lowers the residual and leaves the record alone", () => {
  const lopsided = rigOf({ ...FIGURE, r_elbow: [0.5, 0, 0.3] });
  const before = mirrorResidual(lopsided)!;
  const fixed = symmetrize(lopsided);
  assert.ok((mirrorResidual(fixed) ?? 1) < 1e-9);
  assert.equal(mirrorResidual(lopsided), before, "the input rig is not edited");
});

test("the readout pairs the gauge with the median mirror residual", () => {
  const good = figure();
  const bad = rigOf({ ...FIGURE, r_elbow: [0.5, 0, 0.3] });
  const out = readoutOf([good, good, bad], null);
  assert.ok(out.gauge.stature !== null);
  assert.ok(out.symmetry !== null && out.symmetry < 0.1, "the median takes the two symmetric rigs");
});

// --- Support ---------------------------------------------------------------
test("support is the lowest joint, its contacts and a plumb line", () => {
  const sup = supportOf(figure());
  assert.ok(sup !== null);
  // Studio z = -camera y: the toes (y 0.15) are the floor, the head is above.
  assert.ok(Math.abs(sup.floor - -150) < 1e-6);
  const toes = [RIG25.indexOf("l_toe"), RIG25.indexOf("r_toe")];
  const heels = [RIG25.indexOf("l_heel"), RIG25.indexOf("r_heel")];
  assert.ok(toes.every((k) => sup.contacts.includes(k)));
  assert.ok(heels.every((k) => sup.contacts.includes(k)), "heels are within 120 mm of the toes");
  assert.ok(!sup.contacts.includes(RIG25.indexOf("head")));
  assert.deepEqual(sup.plumb[1], [sup.centroid[0], sup.centroid[1], sup.floor]);
});

test("a tighter tolerance narrows the contacts", () => {
  const wide = supportOf(figure(), 120)!;
  const tight = supportOf(figure(), 10)!;
  assert.ok(tight.contacts.length < wide.contacts.length);
});

// --- Checkpoints -----------------------------------------------------------
const storage = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
};

const cp = (name: string, t: number): DancerCheckpoint => ({
  name,
  t,
  metresPerUnit: null,
  colors: { rig: "#ffffff" },
  segments: [],
});

test("checkpoints round-trip through storage", () => {
  const store = storage();
  assert.deepEqual(loadCheckpoints(store, "take"), []);
  saveCheckpoints(store, "take", [cp("one", 1.5), cp("two", 2.5)]);
  assert.deepEqual(loadCheckpoints(store, "take"), [cp("one", 1.5), cp("two", 2.5)]);
});

test("one checkpoint per name: saving over a name replaces it", () => {
  const list = addCheckpoint(addCheckpoint([], cp("mid", 1)), cp("mid", 9));
  assert.equal(list.length, 1);
  assert.equal(list[0].t, 9);
  assert.deepEqual(removeCheckpoint(list, "mid"), []);
});

test("a checkpoint file is validated, not trusted", () => {
  assert.throws(() => parseCheckpoints("{}"), /expected an array/);
  assert.throws(() => parseCheckpoints('[{"name":1}]'), /needs a name and a time/);
  const parsed = parseCheckpoints('[{"name":"x","t":3,"metresPerUnit":"no","colors":{"rig":1,"fail":"#ff0000"}}]');
  assert.equal(parsed[0].metresPerUnit, null);
  assert.deepEqual(parsed[0].colors, { fail: "#ff0000" });
  assert.deepEqual(parseCheckpoints(serializeCheckpoints(parsed)), parsed);
});

test("the three dancers are told apart by colour, shape and outline together", () => {
  const looks = (["a", "b", "c"] as const).map(lookOf);
  assert.equal(new Set(looks.map((l) => l.color)).size, 3);
  assert.equal(new Set(looks.map((l) => l.shape)).size, 3);
  assert.equal(new Set(looks.map((l) => l.outline)).size, 3);
});
