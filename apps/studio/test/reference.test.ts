// The reference-ghost contract, run with `node --test`: a ghost shares a pose
// only when both clips describe the same joint rows in the same order.

import assert from "node:assert/strict";
import { test } from "node:test";

import { sameJointRows } from "../src/engine/reference.ts";

const rig25 = Array.from({ length: 25 }, (_, i) => `j${i}`);
const coco17 = Array.from({ length: 17 }, (_, i) => `c${i}`);

test("identical joint lists share a pose", () => {
  assert.equal(sameJointRows({ joints: rig25, keypoints: [[[0, 0, 0]]] }, { joints: rig25, keypoints: [[[1, 1, 1]]] }), true);
});

test("a 2D COCO-17 reference never shares a 25-joint rig pose", () => {
  assert.equal(sameJointRows({ joints: rig25, keypoints: [[[0, 0, 0]]] }, { joints: coco17, keypoints: [[[1, 1]]] }), false);
});

test("same count but different order is refused", () => {
  const shuffled = [...coco17].reverse();
  assert.equal(sameJointRows({ joints: coco17, keypoints: [[[0, 0]]] }, { joints: shuffled, keypoints: [[[1, 1]]] }), false);
});

test("undeclared names fall back to the row count", () => {
  assert.equal(sameJointRows({ keypoints: [[[0, 0]]] }, { keypoints: [[[1, 1]]] }), true);
  assert.equal(sameJointRows({ keypoints: [[[0, 0]]] }, { keypoints: [[[1, 1], [2, 2]]] }), false);
});
