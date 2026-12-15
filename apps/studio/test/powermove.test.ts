// The powermove generator's contract, run with `node --test` (docs/modeler.md
// slice 1): a closed source revolution repeats with its seam exact, tempo and
// revolutions only resample it, mirror swaps the plant side, and anything the
// stage cannot hold is refused by name instead of truncated. Fixtures run at
// a legal tempo (0.4 s/rev at 10 fps = the source's 4 intervals).

import assert from "node:assert/strict";
import { test } from "node:test";

import { generatePowermove, POWERMOVE_MAX_TOTAL } from "../src/engine/powermove.ts";
import { mirrorPose } from "../src/engine/mirror.ts";

const names = ["pelvis", "l_hand", "r_hand"];
// One closed revolution: 4 intervals, last pose back at the first.
const closed = [
  [[0, 0, 300], [-200, 0, 0], [200, 0, 0]],
  [[100, 0, 300], [-200, 0, 0], [200, 50, 0]],
  [[0, 100, 300], [-150, 0, 0], [150, 50, 0]],
  [[-100, 0, 300], [-200, 0, 0], [200, 50, 0]],
  [[0, 0, 300], [-200, 0, 0], [200, 0, 0]],
];
// One open revolution: the end pose is not the start, so it repeats whole.
const open = [closed[0], closed[1], closed[2], closed[3]];

const FPS = 10;
const SEC = 0.4;
const deps = { mirror: (p: number[][]) => mirrorPose(p, names) };
const base = { revs: 1, secondsPerRev: SEC, plant: "captured" as const, step: 1 };

test("identity tempo keys the source revolution exactly, seam included", () => {
  const r = generatePowermove(closed, names, FPS, base, deps);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.total, 5);
  assert.equal(r.keys.size, 5);
  closed.forEach((pose, f) => assert.deepEqual(r.keys.get(f), pose));
});

test("revolutions repeat the cycle and close on the first pose", () => {
  const r = generatePowermove(closed, names, FPS, { ...base, revs: 3 }, deps);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.total, 13);
  assert.deepEqual(r.keys.get(4), closed[0]);
  assert.deepEqual(r.keys.get(8), closed[0]);
  assert.deepEqual(r.keys.get(12), closed[0]);
  assert.deepEqual(r.keys.get(5), closed[1]);
});

test("key step thins the keys but never drops the seam key", () => {
  const r = generatePowermove(closed, names, FPS, { ...base, revs: 2, step: 3 }, deps);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual([...r.keys.keys()], [0, 3, 6, 8]);
  assert.deepEqual(r.keys.get(8), closed[0]);
});

test("mirror plant swaps l/r rows and negates x", () => {
  const r = generatePowermove(closed, names, FPS, { ...base, plant: "mirror" }, deps);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  const first = r.keys.get(0)!;
  assert.deepEqual(first[1], [-200, 0, 0]); // was r_hand [200,0,0], swapped and flipped
  assert.deepEqual(first[2], [200, 0, 0]); // was l_hand [-200,0,0], swapped and flipped
  assert.equal(Math.abs(first[0][0]), 0); // pelvis x flips sign (0 stays 0 in magnitude)
});

test("an open source repeats whole at its own length", () => {
  const r = generatePowermove(open, names, FPS, { revs: 2, secondsPerRev: SEC, plant: "captured", step: 1 }, deps);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.total, 9);
  assert.deepEqual(r.keys.get(4), closed[0]); // second revolution starts whole
  assert.deepEqual(r.keys.get(8), closed[0]); // seam key is the first pose by construction
});

test("a phrase past the stage cap is refused by name, not truncated", () => {
  const r = generatePowermove(closed, names, 60, { revs: 16, secondsPerRev: 5, plant: "captured", step: 1 }, deps);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.ok(r.reason.includes(String(POWERMOVE_MAX_TOTAL)));
});

test("poses from a different rig are refused", () => {
  const wrong = generatePowermove([[[0, 0, 0]], [[1, 0, 0]]], names, FPS, base, deps);
  assert.equal(wrong.ok, false);
  const short = generatePowermove([closed[0]], names, FPS, base, deps);
  assert.equal(short.ok, false);
});
