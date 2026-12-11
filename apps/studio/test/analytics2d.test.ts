// The TypeScript half of the shared 2D golden vectors, run with `node --test`.
// It reads the same fixture as packages/bf/tests/test_analyze2d.py, so the two
// implementations of the gate and symmetry cannot drift apart silently.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { contactRuns, gate, median, normalize, symmetry, torsoScale } from "../src/engine/analytics2d.ts";

const here = dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(
  readFileSync(resolve(here, "../../../packages/contracts/fixtures/analyze2d_golden.json"), "utf8"),
);
const points: number[][][] = fx.points;
const box: number[][] = fx.box;
const exp = fx.expected;

test("golden vectors: torso scale, gate, symmetry, contact", () => {
  const scale = torsoScale(points);
  const { ok, reasons } = gate(points, scale);
  const norm = normalize(points, scale);
  assert.equal(Math.round(median(scale) * 1e6) / 1e6, exp.torso_median);
  assert.equal(ok.filter(Boolean).length, exp.gate_passed);
  const fired = Object.fromEntries(Object.entries(reasons).filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b)));
  assert.deepEqual(fired, exp.gate_reasons);
  assert.equal(Math.round(median(symmetry(norm).filter((_, t) => ok[t])) * 1e6) / 1e6, exp.symmetry_median);
  assert.deepEqual(contactRuns(points, box, ok), exp.contact_runs);
});

test("camera zoom does not change the metric", () => {
  const zoom = points.map((p) => p.map(([x, y]) => [x * 2.5, y * 2.5]));
  const a = normalize(points, torsoScale(points));
  const b = normalize(zoom, torsoScale(zoom));
  a.forEach((frame, t) => frame.forEach((p, j) => assert.ok(Math.abs(p[0] - b[t][j][0]) < 1e-9 && Math.abs(p[1] - b[t][j][1]) < 1e-9)));
});

test("a collapsed torso fails the gate whatever the confidence", () => {
  // The 2D record keeps the detector's score field, but nothing here reads it:
  // BRACE scores are a constant 1.0, so only geometry can reject a frame.
  const collapsed = points.map((p) => {
    const q = p.map((xy) => [...xy]);
    q[11] = [...p[5]]; // left hip onto left shoulder
    q[12] = [...p[6]]; // right hip onto right shoulder
    return q;
  });
  const { ok, reasons } = gate(collapsed, torsoScale(collapsed));
  assert.ok(ok.every((v) => !v));
  assert.equal(reasons.torso_floor, collapsed.length);
});
