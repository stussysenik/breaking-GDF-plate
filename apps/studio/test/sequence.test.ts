import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appendClipToSequence,
  closeGapInSequence,
  insertGapInSequence,
  resizeGapInSequence,
  sequenceGaps,
  clipsFromLabels,
  keyLabelMapFromClips,
  type SequenceClip,
} from "../src/engine/sequence.ts";
import { parseStoredEdit } from "../src/engine/edits.ts";
import { buildKeysFile, parseKeysFile } from "../src/engine/keysfile.ts";

describe("sequence", () => {
  it("appends same clip twice as distinct instances", () => {
    const a = appendClipToSequence({ total: 0, clips: [], gapEases: [] }, { sourceId: "bboy-bennya-c0", name: "B-BOY BENNYA clip 0", frames: 61, appendGapFrames: 0 }, { replaceBlankStarter: true, startAt: 0 });
    assert.equal(a.ok, true);
    if (!a.ok) return;
    const b = appendClipToSequence(a.state, { sourceId: "bboy-bennya-c0", name: "B-BOY BENNYA clip 0", frames: 61, appendGapFrames: 0 }, { startAt: a.state.clips[0].end + 1 });
    assert.equal(b.ok, true);
    if (!b.ok) return;
    assert.equal(b.state.clips.length, 2);
    assert.notEqual(b.state.clips[0].uid, b.state.clips[1].uid);
    assert.deepEqual(b.state.clips.map((c) => [c.start, c.end]), [[0, 60], [61, 121]]);
  });

  it("blank starter append starts at frame 0", () => {
    const r = appendClipToSequence({ total: 120, clips: [], gapEases: [] }, { sourceId: "c1", name: "clip 1", frames: 61 }, { replaceBlankStarter: true, startAt: 0 });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.state.total, 61);
    assert.deepEqual([r.state.clips[0].start, r.state.clips[0].end], [0, 60]);
  });

  it("derives gaps between clips", () => {
    const clips: SequenceClip[] = [
      { uid: "a", sourceId: "a", name: "A", start: 0, end: 60 },
      { uid: "b", sourceId: "b", name: "B", start: 73, end: 133 },
    ];
    const gaps = sequenceGaps(clips, 134, []);
    assert.equal(gaps.length, 1);
    assert.deepEqual([gaps[0].from, gaps[0].to, gaps[0].frames, gaps[0].prevClipUid, gaps[0].nextClipUid], [61, 72, 12, "a", "b"]);
  });

  it("resize and close gap ripple downstream clips", () => {
    const state = {
      total: 142,
      clips: [
        { uid: "a", sourceId: "a", name: "A", start: 0, end: 60 },
        { uid: "b", sourceId: "b", name: "B", start: 81, end: 141 },
      ] as SequenceClip[],
      gapEases: [],
    };
    const gap = sequenceGaps(state.clips, state.total, [])[0];
    const resized = resizeGapInSequence(state, gap, 24);
    assert.equal(resized.ok, true);
    if (!resized.ok) return;
    assert.deepEqual([resized.state.clips[1].start, resized.state.clips[1].end], [85, 145]);
    assert.equal(resized.state.total, 146);

    const closed = closeGapInSequence(state, gap);
    assert.equal(closed.ok, true);
    if (!closed.ok) return;
    assert.deepEqual([closed.state.clips[1].start, closed.state.clips[1].end], [61, 121]);
    assert.equal(closed.state.total, 122);
    assert.equal(sequenceGaps(closed.state.clips, closed.state.total, []).length, 0);
  });

  it("insert gap shifts downstream clips", () => {
    const state = {
      total: 122,
      clips: [
        { uid: "a", sourceId: "a", name: "A", start: 0, end: 60 },
        { uid: "b", sourceId: "b", name: "B", start: 61, end: 121 },
      ] as SequenceClip[],
      gapEases: [],
    };
    const r = insertGapInSequence(state, "a", 10);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.deepEqual([r.state.clips[1].start, r.state.clips[1].end], [71, 131]);
    assert.equal(r.state.total, 132);
    const gap = sequenceGaps(r.state.clips, r.state.total, [])[0];
    assert.deepEqual([gap.from, gap.to, gap.frames], [61, 70, 10]);
  });

  it("persists clips and gap eases in edits and keysfile", () => {
    const clips: SequenceClip[] = [{ uid: "a", sourceId: "a", name: "A", start: 0, end: 60 }];
    const gapEases = [{ gapId: "gap:a:b", ease: "linear" as const }];
    const edit = parseStoredEdit({
      joints: ["pelvis"], keys: [{ frame: 0, pose: [[0, 0, 0]] }], clips, gapEases, total: 61,
    });
    assert.ok(edit);
    assert.equal(edit?.clips?.[0].uid, "a");
    assert.equal(edit?.gapEases?.[0].ease, "linear");
    assert.equal(edit?.total, 61);

    const file = buildKeysFile({ id: "r1", name: "r1", fps: 30, frames: 61, joints: ["pelvis"], keys: [{ frame: 0, pose: [[0, 0, 0]] }], curves: [], labels: [], clips, gapEases, total: 61 });
    const parsed = parseKeysFile(file);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.file.clips?.[0].uid, "a");
    assert.equal(parsed.file.gapEases?.[0].ease, "linear");
    assert.equal(parsed.file.total, 61);
  });

  it("legacy label spans become clip instances", () => {
    const clips = clipsFromLabels([{ frame: 0, label: "A" }, { frame: 10, label: "A" }, { frame: 20, label: "B" }], 30);
    assert.deepEqual(clips.map((c) => [c.name, c.start, c.end]), [["A", 0, 10], ["B", 20, 20]]);
    const labels = keyLabelMapFromClips(clips);
    assert.equal(labels.length, 2);
  });
});
