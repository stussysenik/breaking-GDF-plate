import test from 'node:test';
import assert from 'node:assert/strict';
import { analytics2d, bodyKeypoints, cop2d, frameIndex, frameU, recordIndexAt, totalFrames } from '../src/state/view.js';
import { createBlankDoc } from '../src/state/doc.js';

test('record index follows the timeline ratio', () => {
  assert.equal(recordIndexAt(0, 120), 0);
  assert.equal(recordIndexAt(0.5, 120), 60);
  assert.equal(recordIndexAt(1, 120), 119);
  assert.equal(recordIndexAt(-1, 120), 0);
  assert.equal(recordIndexAt(2, 120), 119);
  assert.equal(recordIndexAt(0.5, 0), 0);
});

test('frame helpers clamp and wrap the frame', () => {
  const doc = createBlankDoc({ fps: 60, duration_s: 2 });
  assert.equal(totalFrames(doc), 120);
  assert.equal(frameIndex({ doc, ui: { frame: 120 } }), 0);
  assert.equal(frameIndex({ doc, ui: { frame: -1 } }), 119);
  assert.equal(frameU({ doc, ui: { frame: 119 } }), 1);
});

test('body source is explicit, never guessed', () => {
  const doc = createBlankDoc({ fps: 60, duration_s: 2 });
  const kp = Array.from({ length: 25 }, () => [1, 2, 3]);
  doc.compiled = { dirty: false, record: { keypoints: Array.from({ length: 120 }, () => kp) } };
  doc.meta.body_from = 'record';
  assert.equal(bodyKeypoints(doc, 0.5).source, 'record');
  assert.deepEqual(bodyKeypoints(doc, 0.5).kp, kp);
  doc.meta.body_from = 'tracks';
  assert.equal(bodyKeypoints(doc, 0.5).source, 'tracks');
});

test('2D CoP is the load-weighted tile centre', () => {
  const row = (loads) => loads.map(v => [v, 0, 0, 0]);
  assert.deepEqual(cop2d(row([0,0,0,0,5,0,0,0,0])), [0, 0]);
  assert.deepEqual(cop2d(row([0,0,0,0,0,5,0,0,0])), [300, 0]);
  assert.deepEqual(cop2d(row([0,0,0,5,0,5,0,0,0])), [0, 0]);
  assert.equal(cop2d(row([0,0,0,0,0,0,0,0,0])), null);
});

test('2D analytics separate footprint, support and centroid', () => {
  const kp = [[-100, 0, 0], [100, 0, 0], [0, 0, 900]];
  const a = analytics2d(kp, null);
  assert.equal(a.width, 200);
  assert.deepEqual(a.support, [200, 0]);
  assert.deepEqual(a.centre, [0, 0]);
  assert.equal(a.over, true);
  assert.equal(a.contacts, 2);

  const off = analytics2d([[-100, 0, 0], [100, 0, 0], [500, 0, 900]], null);
  assert.equal(off.over, false);
});
