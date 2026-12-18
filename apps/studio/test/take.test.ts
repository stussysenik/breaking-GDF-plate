import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { NpzError, readNpy, readNpz } from "../src/engine/npz.ts";
import { takeBundle } from "../src/engine/take.ts";

const TAKE = fileURLToPath(new URL("../../../data/multiview/t2-full.take.npz", import.meta.url));
const bytes = async () => new Uint8Array(await readFile(TAKE));

test("the shipped take unzips into its arrays", async () => {
  const zip = await readNpz(await bytes());
  assert.equal(zip.size, 16);
  for (const name of ["fps.npy", "t.npy", "R.npy", "tvec.npy", "xy_A.npy", "xy_B.npy", "vis_A.npy", "vis_B.npy", "room.npy"]) {
    assert.ok(zip.has(name), name);
  }
  const xyA = readNpy(zip.get("xy_A.npy")!);
  assert.deepEqual(xyA.shape, [8053, 33, 2]);
  assert.equal(xyA.descr, "<f8");
});

test("a take becomes a bundle: frame index to seconds, residual recomputed", async () => {
  const bundle = await takeBundle(await bytes());
  assert.equal(bundle.format, "mv-bundle-1");
  assert.equal(bundle.fps, 30);
  assert.equal(bundle.take_A, "T2A");
  assert.equal(bundle.instants.length, 8053);
  const first = bundle.instants[0];
  const second = bundle.instants[1];
  assert.equal(first.t, 0);
  assert.ok(Math.abs(second.t - first.t - 1 / 30) < 1e-9, "one frame is 1/30 s");
  assert.equal(first.d, -5);
  assert.equal(first.T_AB.length, 16);
  assert.ok(first.T_AB.every(Number.isFinite));
  assert.equal(first.joints_A.length, 33);
  assert.equal(first.joints_B.length, 33);
  assert.ok(first.room.length > 0 && first.room.length <= 24, "room points are kept only where measured");
  assert.ok(first.room.every((p) => p.every(Number.isFinite)));
  assert.equal(first.residuals_px.length, 33);
  const all = bundle.instants.flatMap((i) => i.residuals_px);
  assert.ok(all.some((r) => r === null), "a missed joint is null");
  assert.ok(all.some((r) => typeof r === "number" && r >= 0), "a paired joint has a Sampson distance");
});

test("a non-npy payload is refused by name", () => {
  assert.throws(
    () => readNpy(new Uint8Array([1, 2, 3])),
    (e: unknown) => e instanceof NpzError && e.field === "npy",
  );
});
