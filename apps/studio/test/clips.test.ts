// Clips validator test for the modeler-motion-intake OpenSpec.
// Run with: npm --prefix apps/studio run test (which is: node --test test/...).ts

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { clipFromMotion1, clipToRecord, validateClip } from "../src/engine/clips.ts";
import { buildNeutral } from "../src/engine/authored.ts";

describe("validateClip", () => {
  it("accepts a valid clip-1 object with skeleton + tracks + provenance", () => {
    const clip = {
      skeleton: { id: "test-rig", joints: ["Hips", "Spine", "Chest", "Neck", "Head"] },
      tracks: [
        {
          joint: "Hips",
          keys: [
            { frame: 0, pos: [0, 0, 0], rot: [0, 0, 0, 1] },
            { frame: 10, pos: [10, 0, 0], rot: [0, 0, 0, 1] },
          ],
        },
      ],
      provenance: { method: "decoded" },
    };
    const result: { valid: boolean; reason?: string } = validateClip(clip);
    assert.strictEqual(result.valid, true);
  });

  it("rejects missing skeleton", () => {
    const result = validateClip({ tracks: [] });
    assert.strictEqual(result.valid, false);
    assert.ok(result.reason?.includes("skeleton"));
  });

  it("rejects missing tracks", () => {
    const result = validateClip({ skeleton: { id: "r", joints: ["Hips"] } });
    assert.strictEqual(result.valid, false);
    assert.ok(result.reason?.includes("tracks"));
  });

  it("rejects missing provenance", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: ["Hips"] },
      tracks: [{ joint: "Hips", keys: [{ frame: 0, pos: [0, 0, 0], rot: [0, 0, 0, 1] }] }],
    });
    assert.strictEqual(result.valid, false);
    assert.ok(result.reason?.includes("provenance"));
  });

  it("rejects skeleton with empty joints", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: [] },
      tracks: [],
      provenance: { method: "decoded" },
    });
    assert.strictEqual(result.valid, false);
  });

  it("rejects non-string joint in skeleton", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: [123] },
      tracks: [],
      provenance: { method: "decoded" },
    });
    assert.strictEqual(result.valid, false);
  });

  it("rejects tracks with joint not in skeleton", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: ["Hips"] },
      tracks: [{ joint: "Spine", keys: [{ frame: 0, pos: [0, 0, 0], rot: [0, 0, 0, 1] }] }],
      provenance: { method: "decoded" },
    });
    assert.strictEqual(result.valid, false);
  });

  it("rejects key missing frame", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: ["Hips"] },
      tracks: [{ joint: "Hips", keys: [{ pos: [0, 0, 0], rot: [0, 0, 0, 1] }] }],
      provenance: { method: "decoded" },
    });
    assert.strictEqual(result.valid, false);
  });

  it("rejects key with wrong pos length", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: ["Hips"] },
      tracks: [{ joint: "Hips", keys: [{ frame: 0, pos: [1, 2], rot: [0, 0, 0, 1] }] }],
      provenance: { method: "decoded" },
    });
    assert.strictEqual(result.valid, false);
  });

  it("rejects key with wrong rot length", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: ["Hips"] },
      tracks: [{ joint: "Hips", keys: [{ frame: 0, pos: [0, 0, 0], rot: [0, 0, 0] }] }],
      provenance: { method: "decoded" },
    });
    assert.strictEqual(result.valid, false);
  });

  it("rejects events with invalid type", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: ["Hips"] },
      tracks: [],
      provenance: { method: "decoded" },
      events: [{ t: 0, type: "invalid" }],
    });
    assert.strictEqual(result.valid, false);
  });

  it("rejects transitions with unknown target when knownClipIds provided", () => {
    const result = validateClip(
      {
        skeleton: { id: "r", joints: ["Hips"] },
        tracks: [],
        provenance: { method: "decoded" },
        transitions: [{ to: "unknown-clip", window: { start: 0, end: 10 } }],
      },
      new Set()
    );
    assert.strictEqual(result.valid, false);
  });

  it("accepts transitions with known target when knownClipIds provided", () => {
    const result = validateClip(
      {
        skeleton: { id: "r", joints: ["Hips"] },
        tracks: [],
        provenance: { method: "decoded" },
        transitions: [{ to: "known-clip", window: { start: 0, end: 10 } }],
      },
      new Set(["known-clip"])
    );
    assert.strictEqual(result.valid, true);
  });

  it("rejects markers with invalid t", () => {
    const result = validateClip({
      skeleton: { id: "r", joints: ["Hips"] },
      tracks: [],
      provenance: { method: "decoded" },
      markers: [{ t: -1 }],
    });
    assert.strictEqual(result.valid, false);
  });

  it("accepts a valid clip roundtrip with all optional fields", () => {
    const clip = {
      skeleton: { id: "r", joints: ["Hips", "Spine"] },
      tracks: [
        { joint: "Hips", keys: [{ frame: 0, pos: [0, 0, 0], rot: [0, 0, 0, 1] }] },
      ],
      provenance: { method: "decoded" },
      events: [{ t: 0, type: "queued" }],
      transitions: [{ to: "other", window: { start: 0, end: 10 } }],
      markers: [{ t: 5 }],
    };
    const result = validateClip(clip);
    assert.strictEqual(result.valid, true);
  });

  it("rejects invalid input type", () => {
    const result = validateClip("not an object" as any);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.reason, "input is not an object");
  });
});

describe("B-BOY game clips", () => {
  const load = (name: string) =>
    JSON.parse(readFileSync(new URL(`../../web/bboy/${name}.json`, import.meta.url), "utf8"));

  it("exports 25-joint motion-1 clips whose manifest lists them", () => {
    const index = JSON.parse(readFileSync(new URL("../../web/bboy/index.json", import.meta.url), "utf8"));
    assert.ok(Array.isArray(index) && index.includes("oppa-c0.json"));
    const raw = load("oppa-c0");
    assert.strictEqual(raw.joints.length, 25);
    assert.strictEqual(raw.keypoints[0].length, 25);
    assert.ok(raw.frames >= 2 && raw.keypoints.length === raw.frames);
  });

  it("converts the bboy-ps2 motion sample to a valid playable 25-joint clip-1", () => {
    const raw = load("oppa-c0");
    assert.strictEqual(raw.source, "bboy-ps2");
    const clip = clipFromMotion1(raw);
    assert.strictEqual(clip.ok, true);
    assert.strictEqual(validateClip(clip.clip1).valid, true);
    const rigJoints = raw.joints as string[];
    const playable = clipToRecord(clip.clip1, rigJoints);
    assert.strictEqual(playable.ok, true);
    assert.strictEqual(playable.record?.keypoints.length, raw.frames);
  });
});

describe("buildNeutral", () => {
  it("keeps limb lengths when the base pose is shorter than the rig", () => {
    const joints = ["pelvis", "spine", "l_hip", "l_knee", "l_ankle"];
    const bones: [string, string][] = [
      ["pelvis", "spine"], ["pelvis", "l_hip"], ["l_hip", "l_knee"], ["l_knee", "l_ankle"],
    ];
    const pose = buildNeutral(joints, bones, [[0, 0, 0], [0, 0, 100]]);
    const dist = (i: number, j: number) =>
      Math.hypot(pose[i][0] - pose[j][0], pose[i][1] - pose[j][1], pose[i][2] - pose[j][2]);
    assert.ok(dist(1, 0) > 150, "spine length");
    assert.ok(dist(2, 0) > 100, "hip offset");
    assert.ok(dist(3, 2) > 300, "thigh length");
    assert.ok(dist(4, 3) > 300, "shin length");
  });
});