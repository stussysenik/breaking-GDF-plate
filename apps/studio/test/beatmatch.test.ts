import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeBeatMap, beatMapFrames } from "../src/engine/beatmap.ts";
import { evaluateBeatMatch, fitKeysToBeats, gridPoints, planSnap, snapToleranceFrames } from "../src/engine/beatmatch.ts";
import { buildKeysFile, keySegments, parseKeysFile } from "../src/engine/keysfile.ts";

test("grid points subdivide beats at 1, 1/2, 1/4 and 1/8", () => {
  assert.deepEqual(gridPoints([0, 10, 20], 1), [0, 10, 20]);
  assert.deepEqual(gridPoints([0, 10, 20], 2), [0, 5, 10, 15, 20]);
  assert.deepEqual(gridPoints([0, 10, 20], 4), [0, 3, 5, 8, 10, 13, 15, 18, 20]);
  assert.equal(gridPoints([0, 10, 20], 8).length, 17);
  assert.deepEqual(gridPoints([], 2), []);
  assert.equal(snapToleranceFrames(30), 2);
  assert.equal(snapToleranceFrames(60), 5);
});

test("planSnap moves near keys, keeps far keys and reports conflicts", () => {
  const grid = [0, 10, 20];
  const a = planSnap([2, 4, 10], grid, 4);
  assert.deepEqual(a.moves, [{ from: 2, to: 0, dist: 2 }]);
  assert.deepEqual(a.conflicts, [{ frame: 4, to: 0 }]);
  assert.deepEqual(a.kept, []);

  const b = planSnap([6, 13, 20], grid, 2);
  assert.deepEqual(b.moves, [{ from: 13, to: 10, dist: 3 }].slice(0, 0));
  assert.deepEqual(b.kept.map((k) => k.frame), [6, 13]);
  assert.deepEqual(b.moves, []);

  const c = planSnap([8, 12], grid, 3);
  assert.deepEqual(c.moves, [{ from: 8, to: 10, dist: 2 }]);
  assert.deepEqual(c.conflicts, [{ frame: 12, to: 10 }]);
});

test("evaluateBeatMatch counts keys on the grid and their offsets", () => {
  const grid = [0, 10, 20];
  const r = evaluateBeatMatch([0, 2, 11, 20], grid, 30, 2);
  assert.equal(r.keys, 4);
  assert.equal(r.on, 4);
  assert.equal(r.ratio, 1);
  assert.equal(r.maxOffsetFrames, 2);
  assert.equal(r.meanOffsetMs, 25);
  assert.equal(r.meanAbsOffsetMs, 25);

  const off = evaluateBeatMatch([0, 15], grid, 30, 2);
  assert.equal(off.on, 1);
  assert.equal(off.ratio, 0.5);
  assert.equal(off.rows[1].offsetFrames, 5);
  assert.equal(off.rows[1].on, false);
});

test("fitKeysToBeats stretches keys onto a whole number of beats", () => {
  const keys = [
    { frame: 0, pose: [[1, 2, 3]] },
    { frame: 63, pose: [[4, 5, 6]] },
  ];
  const beatTimes = Array.from({ length: 16 }, (_, i) => (i * 60) / 90);
  const r = fitKeysToBeats(keys, beatTimes, 90, 30, 4);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.keys.map((k) => k.frame), [0, 80]);
  assert.deepEqual(r.keys.map((k) => k.pose), keys.map((k) => k.pose));
  assert.equal(fitKeysToBeats(keys.slice(0, 1), beatTimes, 90, 30, 4).ok, false);
  assert.equal(fitKeysToBeats(keys, [], 90, 30, 4).ok, false);
  assert.equal(fitKeysToBeats(keys, beatTimes, 90, 30, 0).ok, false);
});

// Boom-bap style loop: kick on 1 and 3, snare on 2 and 4, closed hat on every
// 8th note. Rendered deterministically so the test has no audio asset.
function hipHopLoop(bpm: number, durationSec: number, sr = 22050): Float32Array {
  const n = Math.floor(durationSec * sr);
  const out = new Float32Array(n);
  const add = (t: number, len: number, fn: (i: number) => number) => {
    const p = Math.floor(t * sr);
    const m = Math.floor(len * sr);
    for (let i = 0; i < m && p + i < n; i++) out[p + i] += fn(i);
  };
  const beat = 60 / bpm;
  const beats = Math.floor(durationSec / beat);
  for (let b = 0; b < beats; b++) {
    const t = b * beat;
    if (b % 2 === 0) add(t, 0.14, (i) => Math.sin((2 * Math.PI * 55 * i) / sr) * Math.exp(-i / (sr * 0.035)));
    else add(t, 0.1, (i) => Math.sin((2 * Math.PI * 190 * i) / sr) * Math.exp(-i / (sr * 0.02)));
    add(t, 0.05, (i) => (Math.sin((2 * Math.PI * 8000 * i) / sr) > 0 ? 1 : -1) * 0.25 * Math.exp(-i / (sr * 0.012)));
    add(t + beat / 2, 0.05, (i) => (Math.sin((2 * Math.PI * 8000 * i) / sr) > 0 ? 1 : -1) * 0.25 * Math.exp(-i / (sr * 0.012)));
  }
  return out;
}

test("a basic hip-hop boom-bap loop yields a usable beat grid", () => {
  const bpm = 92;
  const map = analyzeBeatMap(hipHopLoop(bpm, 12), 22050, "hiphop", { fps: 30 });
  assert.equal(map.status, "grid", "boom-bap loop must produce a regular beat grid");
  const frames = [...new Set(beatMapFrames(map))];
  assert.ok(frames.length >= 12, `expected many beats, got ${frames.length}`);
  const ibis = map.beats.slice(1).map((b, i) => b.t - map.beats[i].t);
  const sorted = ibis.slice().sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  const detected = 60 / med;
  assert.ok(Math.abs(detected - bpm) <= 2, `detected ${detected.toFixed(1)} bpm, want ${bpm} ± 2`);
  // Keys placed on the detected beats score fully on-grid; half-beat keys then snap onto 1/2.
  const on = evaluateBeatMatch(frames, frames, 30, snapToleranceFrames(30));
  assert.equal(on.ratio, 1);
  const halves = gridPoints(frames, 2);
  assert.equal(halves.length, frames.length * 2 - 1);
  const mid = gridPoints([0, 20], 2);
  assert.deepEqual(mid, [0, 10, 20]);
});

test("keys file round-trips keys, curves, labels and segments without music data", () => {
  const pose = [[0, 0, 0]];
  const keys = [
    { frame: 0, pose },
    { frame: 6, pose },
    { frame: 36, pose },
    { frame: 42, pose },
  ];
  const labels: [number, string][] = [
    [0, "PowerMove · clip"],
    [6, "PowerMove · clip"],
    [36, "pasted · Freeze · clip"],
    [42, "pasted · Freeze · clip"],
  ];
  const file = buildKeysFile({ id: "r1", name: "Move", fps: 30, frames: 60, joints: ["pelvis"], keys, curves: [[0, "linear"]], labels });
  assert.deepEqual(file.segments.map((s) => [s.index, s.from, s.to, s.keys, s.label]), [
    [1, 0, 6, 2, "PowerMove · clip"],
    [2, 36, 42, 2, "pasted · Freeze · clip"],
  ]);
  assert.equal(keySegments(keys, []).length, 1);
  const text = JSON.stringify(file);
  for (const banned of ["audioHash", "beatMap", "tempoSegments", "waveform", "markers"]) {
    assert.equal(text.includes(banned), false, `keys export must not carry ${banned}`);
  }
  const parsed = parseKeysFile(JSON.parse(text));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(parsed.file.labels, labels);
  assert.deepEqual(parsed.file.segments, file.segments);
  assert.deepEqual(parsed.file.keys, keys);
  assert.deepEqual(parsed.file.curves, [[0, "linear"]]);

  assert.equal(parseKeysFile({ schema: "nope", keys }).ok, false);
  assert.equal(parseKeysFile({ schema: "breakfloor.keys", keys: [] }).ok, false);
  const bad = parseKeysFile({ schema: "breakfloor.keys", keys: [{ frame: 0, pose: [[1, 2]] }] });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, "pose rows must be [x, y, z] numbers");
});
