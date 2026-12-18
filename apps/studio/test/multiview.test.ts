// The multiview widget's drawing math and the motion-1 kinematics, run with
// `node --test`. These pin the conventions the three.js stage relies on:
// which frame T_AB maps, where a pixel's ray points, and what speed means.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  asMat3,
  asMat4,
  bToA,
  cameraCentre,
  checkMvBundle,
  clipLine,
  cvToStudio,
  epipolarLine,
  fundamental,
  imageSize,
  invert3,
  medianResidual,
  mul3,
  mulVec3,
  MV_GATE_PX,
  planePoint,
} from "../src/engine/multiview.ts";
import { accelAt, checkMotion1, Motion1Error, speedAt, traceAt } from "../src/engine/motion1.ts";

const K = asMat3([720, 0, 480, 0, 720, 270, 0, 0, 1]);
const T = asMat4([1, 0, 0, 0.5, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

test("K inverts and composes back to identity", () => {
  const inv = invert3(K);
  assert.ok(inv);
  const I = mul3(K, inv);
  assert.ok(near(I[0], 1) && near(I[4], 1) && near(I[8], 1));
  assert.ok(near(I[1], 0) && near(I[3], 0) && near(I[2], 0));
  assert.equal(invert3(asMat3([0, 0, 0, 0, 0, 0, 0, 0, 0])), null);
});

test("a pixel maps to its z=1 plane point and the centre is the optical axis", () => {
  const centre = planePoint(K, [480, 270]);
  assert.ok(centre && near(centre[0], 0) && near(centre[1], 0) && near(centre[2], 1));
  const p = planePoint(K, [960, 270]);
  assert.ok(p && near(p[0], 2 / 3) && near(p[1], 0) && near(p[2], 1));
});

test("image size comes back from the principal point", () => {
  assert.deepEqual(imageSize(K), [960, 540]);
});

test("camera centre is -R^T t, and bToA undoes the B-from-A map", () => {
  // R is +90 deg about z, t = [1, 0, 0]: B sits at -R^T t = [0, 1, 0] in A.
  const Rz = asMat4([0, -1, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const c = cameraCentre(Rz);
  assert.ok(near(c[0], 0) && near(c[1], 1) && near(c[2], 0));
  const p = [0.3, -0.2, 4];
  const rp = mulVec3([0, -1, 0, 1, 0, 0, 0, 0, 1], p as [number, number, number]);
  const back = bToA(Rz, [rp[0] + 1, rp[1], rp[2]]);
  assert.ok(near(back[0], p[0]) && near(back[1], p[1]) && near(back[2], p[2]));
});

test("F puts the true correspondence on its epipolar line", () => {
  const c = Math.cos(0.34), s = Math.sin(0.34);
  const R = [c, 0, s, 0, 1, 0, -s, 0, c];
  const t = [0.9, 0.05, -0.12];
  const pose = asMat4([...R.slice(0, 3), t[0], ...R.slice(3, 6), t[1], ...R.slice(6, 9), t[2], 0, 0, 0, 1]);
  const F = fundamental(K, K, pose);
  assert.ok(F);
  const X = [0.4, -0.6, 5];
  const XB = mulVec3(asMat3(R), X as [number, number, number]);
  const xA: [number, number] = [(K[0] * X[0]) / X[2] + K[2], (K[4] * X[1]) / X[2] + K[5]];
  const xB: [number, number] = [(K[0] * (XB[0] + t[0])) / (XB[2] + t[2]) + K[2], (K[4] * (XB[1] + t[1])) / (XB[2] + t[2]) + K[5]];
  const l = epipolarLine(F, xA);
  assert.ok(l);
  const dot = l[0] * xB[0] + l[1] * xB[1] + l[2];
  assert.ok(Math.abs(dot) / Math.hypot(l[0], l[1]) < 1e-9, `xB is ${dot} off its line`);
  // The epipole itself has no line: F e_A = 0.
  const e = planePoint(K, xA); // any point is fine for shape; use the real epipole below
  assert.ok(e);
  const epA = cameraCentre(pose);
  const ex = (K[0] * epA[0]) / epA[2] + K[2];
  const ey = (K[4] * epA[1]) / epA[2] + K[5];
  assert.equal(epipolarLine(F, [ex, ey]), null);
});

test("clipLine keeps the visible segment inside the frame", () => {
  const flat = clipLine([0, 1, -10], 100, 50);
  assert.ok(flat);
  assert.deepEqual(flat.map((p) => p.map(Math.round)).sort(), [[0, 10], [100, 10]].sort());
  assert.equal(clipLine([1, 0, 10], 100, 50), null, "x = -10 never enters [0,100]");
  const diag = clipLine([1, -1, 0], 100, 50);
  assert.ok(diag);
  assert.deepEqual(diag, [[0, 0], [50, 50]]);
});

test("cvToStudio is z-up millimetres", () => {
  assert.deepEqual(cvToStudio([1, 2, 3]), [1000, 3000, -2000]);
});

const motion = (over: Record<string, unknown> = {}) => ({
  schema: "motion-1",
  id: "wave",
  fps: 30,
  joints: ["left_hand", "right_hand"],
  bones: [[0, 1]],
  keypoints: [
    [[0, 0, 0], [10, 0, 0]],
    [[10, 0, 0], [10, 10, 0]],
    [[20, 0, 0], [10, 20, 0]],
  ],
  ...over,
});

test("a valid motion-1 record loads with names and bones", () => {
  const m = checkMotion1(motion());
  assert.equal(m.fps, 30);
  assert.equal(m.joints.length, 2);
  assert.deepEqual(m.bones, [[0, 1]]);
  assert.equal(m.keypoints.length, 3);
});

test("2D records are refused by name", () => {
  assert.throws(() => checkMotion1(motion({ space: "2d" })), (e: unknown) => e instanceof Motion1Error && e.field === "space" && /2d/.test(e.message));
});

test("missing keypoints and joint-count mismatch are named", () => {
  const noKp = motion();
  delete (noKp as Record<string, unknown>).keypoints;
  assert.throws(() => checkMotion1(noKp), (e: unknown) => e instanceof Motion1Error && e.field === "keypoints");
  assert.throws(() => checkMotion1(motion({ joints: ["only_one"] })), (e: unknown) => e instanceof Motion1Error && e.field === "joints");
});

test("speed is the central difference, acceleration its second", () => {
  const line = Array.from({ length: 6 }, (_, i) => [[i * 10, 0, 0]]);
  const m = checkMotion1({ fps: 30, keypoints: line });
  for (let i = 0; i < 6; i++) assert.equal(speedAt(m, 0, i), 300);
  for (let i = 1; i < 5; i++) assert.equal(accelAt(m, 0, i), 0);
  const curve = Array.from({ length: 6 }, (_, i) => [[i * i, 0, 0]]);
  const c = checkMotion1({ fps: 30, keypoints: curve });
  assert.equal(accelAt(c, 0, 3), 2 * 30 * 30);
  assert.equal(accelAt(c, 0, 0), 0, "the first frame has no second difference");
});

test("the trace ends at the frame and spans at most `span`", () => {
  const m = checkMotion1(motion());
  const tr = traceAt(m, 0, 2, 2);
  assert.deepEqual(tr, [[10, 0, 0], [20, 0, 0]]);
  assert.equal(traceAt(m, 0, 2, 99).length, 3);
});

test("every shipped bundle passes the loader; Take 1's pairing is honestly above the gate", () => {
  for (const f of ["t2-1fps.json", "t1-1fps.json"]) {
    const b = checkMvBundle(JSON.parse(readFileSync(`../../data/multiview/${f}`, "utf8")));
    assert.ok(b.instants.length > 0, `${f} has instants`);
    assert.equal(b.units.world, "m");
  }
  const t1 = checkMvBundle(JSON.parse(readFileSync("../../data/multiview/t1-1fps.json", "utf8")));
  assert.equal(t1.take_A, "T1A");
  assert.equal(t1.take_B, "T1B");
  assert.match(t1.source ?? "", /UNRESOLVED/);
  const meds = t1.instants.map(medianResidual).filter((v): v is number => v !== null);
  assert.ok(meds.length > 0, "Take 1 has paired joints");
  assert.ok(Math.min(...meds) > 0);
  const overall = [...t1.instants.flatMap((i) => i.residuals_px.filter((v): v is number => v !== null))].sort((a, b) => a - b);
  assert.ok(overall[overall.length >> 1] > MV_GATE_PX, `Take 1 overall median ${overall[overall.length >> 1]} must stay above the gate until sync is confirmed`);
});
