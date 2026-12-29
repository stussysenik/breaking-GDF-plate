// Clips validator test for the modeler-motion-intake OpenSpec.
// Run with: npm --prefix apps/studio run test (which is: node --test test/...).ts

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { clipFromMotion1, clipToRecord, validateClip } from "../src/engine/clips.ts";
import { decodeBboyClip, findBboyClip, parseBboyManifest, parseBboyMovebook } from "../src/engine/bboy.ts";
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
  const manifest = parseBboyManifest(
    JSON.parse(readFileSync(new URL("../../web/bboy/manifest.json", import.meta.url), "utf8")),
  );

  it("extracts every moveset into the manifest with full-length clips", () => {
    assert.ok(manifest);
    assert.strictEqual(manifest.chars.length, 30);
    const clips = manifest.chars.flatMap((c) => c.clips);
    assert.ok(clips.length > 4000, `clips ${clips.length}`);
    assert.ok(clips.some((c) => c.id === "bboy-oppa-c0"));
    assert.ok(clips.some((c) => c.id === "bboy-bennyb-c399"));
    assert.ok(clips.some((c) => c.frames > 121), "clips keep their full duration");
  });

  it("names each clip's creator category from the pose, grounded with all 25 joints in every frame", () => {
    assert.ok(manifest);
    const clips = manifest.chars.flatMap((c) => c.clips);
    const counts = new Map<string, number>();
    for (const c of clips) {
      assert.ok(c.category, `${c.id} has a category`);
      counts.set(c.category!, (counts.get(c.category!) ?? 0) + 1);
    }
    for (const cat of ["PowerMove", "Freeze", "Footwork", "TopRock"]) assert.ok((counts.get(cat) ?? 0) > 0, `${cat} clips`);
    assert.strictEqual(counts.get("PowerMove"), clips.filter((c) => c.powermove).length);
    const hit = findBboyClip(manifest, "bboy-bennyb-c210");
    assert.ok(hit && hit.clip.category === "PowerMove" && hit.clip.powermove === true);
    const freeze = findBboyClip(manifest, "bboy-bennyb-c12");
    assert.ok(freeze && freeze.clip.category === "Freeze");
    const raw = readFileSync(new URL(`../../web/bboy/${hit.char.file}`, import.meta.url));
    const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
    const rec = decodeBboyClip(manifest, buf, hit.char, hit.clip);
    assert.ok(rec);
    const kp = rec.keypoints as number[][][];
    for (const frame of kp) {
      assert.strictEqual(frame.length, 25);
      for (const j of frame) assert.ok(j.some((v) => v !== 0), "every joint has a real position");
      assert.strictEqual(Math.min(...frame.map((p) => p[2])), 0, "lowest joint rests on the floor");
    }
  });

  it("decodes a clip from its binary into a playable 25-joint clip-1", () => {
    assert.ok(manifest);
    const hit = findBboyClip(manifest, "bboy-oppa-c0");
    assert.ok(hit);
    const raw = readFileSync(new URL(`../../web/bboy/${hit.char.file}`, import.meta.url));
    const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
    const rec = decodeBboyClip(manifest, buf, hit.char, hit.clip);
    assert.ok(rec);
    assert.strictEqual(rec.id, "bboy-oppa-c0");
    assert.strictEqual(rec.source, "bboy-ps2");
    const keypoints = rec.keypoints as number[][][];
    const joints = rec.joints as string[];
    assert.strictEqual(joints.length, 25);
    assert.strictEqual(keypoints.length, hit.clip.frames);
    assert.strictEqual(keypoints[0].length, 25);
    const clip = clipFromMotion1({
      id: rec.id, name: rec.name, fps: rec.fps, frames: rec.frames,
      source: rec.source, joints, keypoints, subject_height_mm: rec.height_mm,
    });
    assert.strictEqual(clip.ok, true);
    assert.strictEqual(validateClip(clip.clip1).valid, true);
    const playable = clipToRecord(clip.clip1, joints);
    assert.strictEqual(playable.ok, true);
    assert.strictEqual(playable.record?.keypoints.length, hit.clip.frames);
  });
});

describe("B-BOY creator movebook", () => {
  const book = parseBboyMovebook(
    JSON.parse(readFileSync(new URL("../../web/bboy/movebook.json", import.meta.url), "utf8")),
  );

  it("reads the game's category names, move ids, characters and input slots", () => {
    assert.ok(book);
    assert.strictEqual(book.moves.length, 111);
    const flare = book.moves.find((m) => m.id === "anim_PM_FLARE");
    assert.ok(flare);
    assert.strictEqual(flare.category, "PowerMove");
    assert.ok(flare.slots.includes("UU_C"));
    assert.ok(flare.chars.includes("BUDDY") && !flare.chars.includes("BRONX"));
    assert.ok(book.categories.PowerMove.includes("anim_BM_WIND"));
    assert.strictEqual(book.categories.Freeze.length, 17);
    for (const m of book.moves) assert.ok(m.category, `${m.id} has a category`);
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