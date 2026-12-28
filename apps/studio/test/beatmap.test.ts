import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeBeatMap, applyWarp, quantizeFrame, resolveMarkers, makeMarker, markerPoseForJoints, type BeatMarker } from "../src/engine/beatmap.ts";

function clickTrack(bpm: number, durationSec: number, sr = 22050): Float32Array {
  const n = Math.floor(durationSec * sr);
  const out = new Float32Array(n);
  const period = Math.round((60 / bpm) * sr);
  const clickLen = Math.min(200, Math.floor(sr * 0.01));
  for (let p = 0; p < n; p += period) {
    for (let i = 0; i < clickLen && p + i < n; i++) {
      const t = i / clickLen;
      out[p + i] += (1 - t) * Math.sin((2 * Math.PI * 1000 * i) / sr);
    }
  }
  return out;
}

function rampClickTrack(bpm0: number, bpm1: number, durationSec: number, sr = 22050): Float32Array {
  const n = Math.floor(durationSec * sr);
  const out = new Float32Array(n);
  let t = 0;
  let beat = 0;
  const totalBeats = Math.floor(((bpm0 + bpm1) / 2 / 60) * durationSec);
  while (t < durationSec) {
    const bpm = bpm0 + (bpm1 - bpm0) * (t / durationSec);
    const p = Math.floor(t * sr);
    const clickLen = Math.min(200, Math.floor(sr * 0.01));
    for (let i = 0; i < clickLen && p + i < n; i++) {
      const tt = i / clickLen;
      out[p + i] += (1 - tt) * Math.sin((2 * Math.PI * 1000 * i) / sr);
    }
    t += 60 / Math.max(1, bpm);
    beat++;
    if (beat > totalBeats + 8) break;
  }
  return out;
}

function median(xs: number[]): number {
  const a = xs.slice().sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

test("constant-tempo click tracks detect bpm and phase", () => {
  for (const bpm of [90, 120, 174]) {
    const samples = clickTrack(bpm, 8);
    const map = analyzeBeatMap(samples, 22050, "h", { fps: 60 });
    assert.equal(map.status, "grid");
    const ibis = map.beats.slice(1).map((b, i) => b.t - map.beats[i].t);
    const medBpm = 60 / median(ibis);
    assert.ok(Math.abs(medBpm - bpm) <= 2, `${bpm} bpm got ${medBpm}`);
    // beats near expected click positions (±1/8 beat)
    const period = 60 / bpm;
    const tol = period / 8;
    for (let k = 0; k < 6; k++) {
      const expected = k * period;
      const hit = map.beats.some((b) => Math.abs(b.t - expected) <= tol);
      assert.ok(hit, `${bpm} missing beat near ${expected}`);
    }
  }
});

test("ramp 90->140 reports multiple tempo segments", () => {
  const samples = rampClickTrack(90, 140, 12);
  const map = analyzeBeatMap(samples, 22050, "r", { fps: 60 });
  assert.equal(map.status, "grid");
  assert.ok(map.tempoSegments.length >= 2, `segments ${map.tempoSegments.length}`);
  const bpms = map.tempoSegments.map((s) => s.bpm);
  assert.ok(Math.min(...bpms) < 110, `min ${bpms}`);
  assert.ok(Math.max(...bpms) > 120, `max ${bpms}`);
});

test("silence/steady tone/noise return no-regular-beat", () => {
  const sr = 22050;
  const silence = new Float32Array(sr * 4);
  const tone = Float32Array.from({ length: sr * 4 }, (_, i) => Math.sin((2 * Math.PI * 220 * i) / sr) * 0.2);
  // deterministic noise
  let x = 1;
  const noise = Float32Array.from({ length: sr * 4 }, () => { x = (1103515245 * x + 12345) & 0x7fffffff; return (x / 0x7fffffff) * 2 - 1; });
  for (const [name, samples] of [["silence", silence], ["tone", tone], ["noise", noise]] as const) {
    const map = analyzeBeatMap(samples, sr, name, { fps: 60 });
    assert.equal(map.status, "no-regular-beat", name);
    assert.deepEqual(map.beats, []);
    assert.deepEqual(map.bars, []);
    assert.deepEqual(map.downbeats, []);
  }
});

test("analysis is deterministic", () => {
  const samples = clickTrack(120, 6);
  const a = analyzeBeatMap(samples, 22050, "h", { fps: 60 });
  const b = analyzeBeatMap(samples, 22050, "h", { fps: 60 });
  assert.deepEqual(a, b);
});

test("quantize snaps within threshold and is identity otherwise", () => {
  const samples = clickTrack(120, 4);
  const map = analyzeBeatMap(samples, 22050, "h", { fps: 60 });
  const beat = map.beats.find((b) => b.frame === 24) ?? map.beats[0];
  const near = quantizeFrame(beat.frame + 2, map, { subdivision: 1, thresholdFrames: 4, fps: 60 });
  assert.equal(near.snapped, true);
  assert.equal(near.frame, beat.frame);
  assert.equal(near.originalFrame, beat.frame + 2);

  const far = quantizeFrame(beat.frame + 10, map, { subdivision: 1, thresholdFrames: 4, fps: 60 });
  assert.equal(far.snapped, false);
  assert.equal(far.frame, beat.frame + 10);

  const none = analyzeBeatMap(new Float32Array(22050 * 2), 22050, "x", { fps: 60 });
  const noop = quantizeFrame(30, none, { thresholdFrames: 4, fps: 60 });
  assert.deepEqual(noop, { frame: 30, snapped: false, distance: 0, originalFrame: 30, targetFrame: null });
});

test("warp compresses anchors, preserves poses, rejects crossing", () => {
  const keys = [
    { frame: 0, pose: [[0, 0, 0], [1, 0, 0]] },
    { frame: 60, pose: [[0, 1, 0], [1, 1, 0]] },
  ];
  const ok = applyWarp(keys, [{ motionFrame: 0, beatTime: 0.0 }, { motionFrame: 60, beatTime: 0.8 }], 60);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.keys.map((k) => k.frame), [0, 48]);
    assert.deepEqual(ok.keys[1].pose, [[0, 1, 0], [1, 1, 0]]);
    assert.deepEqual(ok.moved, [{ from: 60, to: 48 }]);
  }

  const bad = applyWarp(keys, [{ motionFrame: 30, beatTime: 1.0 }, { motionFrame: 40, beatTime: 0.8 }], 60);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.match(bad.reason, /crossing anchors/);
});

test("joint-pose marker edits only selected joints and stale on no-beat", () => {
  const joints = ["hip", "l_elbow", "r_elbow"];
  const base = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const marker = makeMarker({
    id: "m1", kind: "joint-pose", beatIndex: 0,
    joints: ["l_elbow", "r_elbow"], pose: [[1, 2, 3], [4, 5, 6]], resolvedFrame: 0,
  });
  const r = markerPoseForJoints(marker, joints, base);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.deltas, [[1, [1, 2, 3]], [2, [4, 5, 6]]]); // hip untouched

  const map = analyzeBeatMap(new Float32Array(22050 * 2), 22050, "x", { fps: 60 });
  const resolved = resolveMarkers([marker], map);
  assert.equal(resolved[0].stale, true);
  assert.equal(resolved[0].resolvedFrame, 0); // keeps last resolved frame
  assert.match(resolved[0].reason ?? "", /no-regular-beat/);
});
