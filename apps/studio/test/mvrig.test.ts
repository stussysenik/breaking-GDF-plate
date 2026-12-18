// The rig stage's math: MediaPipe-33 joints mapped onto the solver's 25-joint
// rig, and the two-view triangulation that turns the bundle's 2D pairs into 3D
// points. The rig tables are pinned against packages/bf/src/bf/rig.py itself,
// so the Studio mirror cannot drift from the solver silently.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type { MvInstant, MvJoint2D } from "../../../packages/contracts/src/index.ts";
import {
  MP33,
  MP33_BONES,
  MvRigError,
  PROJECT,
  RIG25,
  RIG_BONES,
  RIG_FROM_MP,
  RIG_TORSO,
  fitSquare,
  mpJointNames,
  rigFromInstant,
  triangulate,
} from "../src/engine/mvrig.ts";
import { asMat3, asMat4, type Mat3, type Mat4, type Vec3 } from "../src/engine/multiview.ts";

const K = asMat3([720, 0, 480, 0, 720, 270, 0, 0, 1]);
const c = Math.cos(0.5), s = Math.sin(0.5);
// A second camera turned 0.5 rad about Y and shifted, so no ray is parallel.
const T = asMat4([c, 0, s, 1, 0, 1, 0, 0.1, -s, 0, c, -0.2, 0, 0, 0, 1]);

const toB = (X: Vec3): Vec3 => [
  T[0] * X[0] + T[1] * X[1] + T[2] * X[2] + T[3],
  T[4] * X[0] + T[5] * X[1] + T[6] * X[2] + T[7],
  T[8] * X[0] + T[9] * X[1] + T[10] * X[2] + T[11],
];
const project = (K: Mat3, X: Vec3): [number, number] => [
  (K[0] * X[0] + K[2] * X[2]) / X[2],
  (K[4] * X[1] + K[5] * X[2]) / X[2],
];

// A body-like cloud in front of both cameras: 33 distinct points.
const CLOUD: Vec3[] = Array.from({ length: 33 }, (_, k) => [
  0.1 * (k % 5) - 0.2,
  0.05 * (k % 7) - 0.15,
  3 + 0.02 * (k % 11),
]);

const joint = (X: Vec3): MvJoint2D => ({ xy: project(K, X), visibility: 0.99 });

const instantOf = (points: Vec3[], residues: (number | null)[] = points.map(() => 1)): MvInstant => ({
  t: 0,
  d: -5,
  T_AB: [...T],
  K_A: [...K],
  K_B: [...K],
  room: [],
  joints_A: points.map((X) => joint(X)),
  joints_B: points.map((X) => joint(toB(X))),
  residuals_px: residues,
});

// --- the rig mirror -------------------------------------------------------

test("the 25 rig joints and bones are the solver's own", () => {
  const py = readFileSync(new URL("../../../packages/bf/src/bf/rig.py", import.meta.url), "utf8");
  const block = py.match(/^JOINTS = \(([\s\S]*?)^\)/m);
  assert.ok(block, "rig.py has a JOINTS tuple");
  const names = [...block[1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...RIG25], names);

  const bones = py.match(/^BONES = \(([\s\S]*?)^\)/m);
  assert.ok(bones, "rig.py has a BONES tuple");
  const pairs = [...bones[1].matchAll(/\(\s*"([a-z_]+)",\s*"([a-z_]+)"\s*\)/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(RIG_BONES.map((b) => [...b]), pairs);
});

test("every rig joint is a weighted mean of MediaPipe joints", () => {
  assert.equal(MP33.length, 33);
  assert.equal(new Set(MP33).size, 33);
  assert.deepEqual(Object.keys(RIG_FROM_MP).sort(), [...RIG25].sort());
  for (const name of RIG25) {
    const row = RIG_FROM_MP[name];
    assert.ok(row && row.length > 0, `${name} has sources`);
    const total = row.reduce((sum, [, w]) => sum + w, 0);
    assert.ok(Math.abs(total - 1) < 1e-12, `${name} weights sum to 1, got ${total}`);
    for (const [k] of row) assert.ok(Number.isInteger(k) && k >= 0 && k < 33, `${name} source ${k} is a landmark`);
  }
});

// --- naming ---------------------------------------------------------------

test("a 33-joint bundle with no declared names is MediaPipe-33", () => {
  const names = mpJointNames(instantOf(CLOUD));
  assert.deepEqual(names, [...MP33]);
});

test("other joint counts stay unnamed", () => {
  assert.equal(mpJointNames(instantOf(CLOUD.slice(0, 7))), null);
});

test("declared names that disagree with MediaPipe-33 are refused", () => {
  const inst = instantOf(CLOUD);
  const wrong = MP33.map((n) => `x_${n}`);
  assert.equal(mpJointNames(inst, wrong), null);
  assert.deepEqual(mpJointNames(inst, [...MP33]), [...MP33]);
});

// --- triangulation --------------------------------------------------------

test("triangulating exact projections returns the point", () => {
  for (const X of CLOUD.slice(0, 6)) {
    const got = triangulate(K, K, T, project(K, X), project(K, toB(X)));
    assert.ok(got, "point in front of both cameras");
    for (let a = 0; a < 3; a++) assert.ok(Math.abs(got[a] - X[a]) < 1e-9, `axis ${a}: ${got[a]} vs ${X[a]}`);
  }
});

test("a point behind a camera refuses", () => {
  const X: Vec3 = [0.3, 0.2, -2];
  // B is 6 m behind A on the z axis, so the same point is in front of B.
  const shift: Mat4 = asMat4([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 6, 0, 0, 0, 1]);
  const got = triangulate(K, K, shift, project(K, X), project(K, [X[0], X[1], X[2] + 6]));
  assert.equal(got, null);
});

test("parallel rays refuse instead of inventing a point", () => {
  const identity: Mat4 = asMat4([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  assert.equal(triangulate(K, K, identity, [480, 270], [480, 270]), null);
});

// --- the rig from an instant ----------------------------------------------

test("an instant becomes the 25 rig joints at their anatomical positions", () => {
  const rig = rigFromInstant(instantOf(CLOUD));
  const at = (name: string) => rig.points[RIG25.indexOf(name)];
  assert.ok(at("pelvis") && at("chest") && at("head"));
  const mid = (a: Vec3, b: Vec3): Vec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const close = (got: Vec3, want: Vec3, what: string) => {
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(got[i] - want[i]) < 1e-9, `${what} axis ${i}: ${got[i]} vs ${want[i]}`);
  };
  close(at("pelvis")!.point, mid(CLOUD[23], CLOUD[24]), "pelvis");
  close(at("chest")!.point, mid(CLOUD[11], CLOUD[12]), "chest");
  close(at("head")!.point, mid(CLOUD[7], CLOUD[8]), "head");
  close(at("l_hand")!.point, [
    (CLOUD[17][0] + CLOUD[19][0] + CLOUD[21][0]) / 3,
    (CLOUD[17][1] + CLOUD[19][1] + CLOUD[21][1]) / 3,
    (CLOUD[17][2] + CLOUD[19][2] + CLOUD[21][2]) / 3,
  ], "l_hand");
  assert.equal(rig.points.length, 25);
});

test("a joint's rig residual is the worst of its sources", () => {
  const residues = CLOUD.map((_, k) => k);
  const rig = rigFromInstant(instantOf(CLOUD, residues));
  const res = (name: string) => rig.points[RIG25.indexOf(name)]?.residual_px;
  assert.equal(res("pelvis"), 24);
  assert.equal(res("l_clavicle"), 12);
  assert.equal(res("l_shoulder"), 11);
});

test("an invisible source removes the rig joints that need it", () => {
  const inst = instantOf(CLOUD);
  inst.joints_A[23] = { ...inst.joints_A[23], visibility: 0.1 };
  const rig = rigFromInstant(inst);
  const at = (name: string) => rig.points[RIG25.indexOf(name)];
  assert.equal(at("pelvis"), null);
  assert.equal(at("l_hip"), null);
  assert.ok(at("r_hip"));
  assert.ok(at("chest"));
});

test("a bundle that is not MediaPipe-33 is refused by name", () => {
  assert.throws(
    () => rigFromInstant(instantOf(CLOUD.slice(0, 7))),
    (e: unknown) => e instanceof MvRigError && e.field === "joints_A",
  );
});

// --- the 2D phase views ---------------------------------------------------

test("the MediaPipe skeleton topology is symmetric and in range", () => {
  assert.ok(MP33_BONES.length > 0);
  const mirror = (k: number): number => {
    const n = MP33[k];
    if (n.startsWith("left_")) return MP33.indexOf("right_" + n.slice(5));
    if (n.startsWith("right_")) return MP33.indexOf("left_" + n.slice(6));
    return k;
  };
  const key = ([a, b]: readonly [number, number]) => `${Math.min(a, b)}-${Math.max(a, b)}`;
  const seen = new Set(MP33_BONES.map(key));
  for (const [a, b] of MP33_BONES) {
    assert.ok(a >= 0 && a < 33 && b >= 0 && b < 33, `bone ${a}-${b} is in range`);
    assert.notEqual(a, b);
    assert.ok(seen.has(key([mirror(a), mirror(b)])), `bone ${a}-${b} has its mirror`);
  }
});

test("the torso is built from the shoulder and hip lines", () => {
  const names = new Set(RIG_TORSO.flat().map((k) => RIG25[k]));
  assert.deepEqual([...names].sort(), ["l_hip", "l_shoulder", "r_hip", "r_shoulder"]);
  for (const tri of RIG_TORSO) {
    assert.equal(new Set(tri).size, 3, "a triangle has three distinct joints");
    for (const k of tri) assert.ok(k >= 0 && k < RIG25.length);
  }
});

test("the projections put height on one axis and keep the body upright", () => {
  const p: Vec3 = [1, 2, 3];
  assert.deepEqual(PROJECT.front(p), [1, -3]);
  assert.deepEqual(PROJECT.side(p), [2, -3]);
  assert.deepEqual(PROJECT.iso([0, 0, 0]), [0, 0]);
  // A higher point draws higher (smaller y) in every projection.
  for (const key of Object.keys(PROJECT) as (keyof typeof PROJECT)[]) {
    assert.ok(PROJECT[key]([0, 0, 2])[1] < PROJECT[key]([0, 0, 0])[1], key);
  }
});

test("fitSquare keeps proportions, centres, and stays inside the margin", () => {
  const f = fitSquare([[0, 0], [4, 0], [0, 2]], 240, 20);
  assert.equal(f[1][0] - f[0][0], 200, "the long axis fills the box");
  assert.equal(f[2][1] - f[0][1], 100, "the short axis keeps its ratio");
  const xs = f.map((p) => p[0]);
  const ys = f.map((p) => p[1]);
  assert.equal((Math.min(...xs) + Math.max(...xs)) / 2, 120, "centred in x");
  assert.equal((Math.min(...ys) + Math.max(...ys)) / 2, 120, "centred in y");
  for (const [x, y] of f) {
    assert.ok(x >= 20 && x <= 220 && y >= 20 && y <= 220, `${x},${y} inside the margin`);
  }
  // Degenerate input collapses to the centre instead of dividing by zero.
  assert.deepEqual(fitSquare([[3, 3], [3, 3]]), [[120, 120], [120, 120]]);
  assert.deepEqual(fitSquare([]), []);
});
