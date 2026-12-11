import test from 'node:test';
import assert from 'node:assert/strict';
import { attachRecord } from '../src/components/LibraryDialog.js';
import { createBlankDoc } from '../src/state/doc.js';
import { forceRowAt, recordIndexAt } from '../src/state/view.js';

test('a solved record is kept even when its frame count differs from the doc', () => {
  const doc = createBlankDoc({ fps: 60, duration_s: 4.5 });
  const rec = { frames: 264, force: Array.from({ length: 264 }, (_, i) => i), gates: { gate1: { status: 'PASS' } } };
  attachRecord(doc, rec);
  assert.equal(doc.compiled.record, rec);
  assert.equal(doc.compiled.dirty, false);
  assert.equal(doc.compiled.summary.frame_match, 'ratio');
  assert.equal(doc.meta.body_from, 'tracks');
});

test('an aligned record is marked exact', () => {
  const doc = createBlankDoc({ fps: 60, duration_s: 2 });
  attachRecord(doc, { frames: 120 });
  assert.equal(doc.compiled.summary.frame_match, 'exact');
});

test('force rows follow the timeline ratio, not the raw frame', () => {
  const doc = createBlankDoc({ fps: 60, duration_s: 4 });
  const force = Array.from({ length: 120 }, (_, i) => i);
  doc.compiled = { dirty: false, record: { force } };
  assert.equal(forceRowAt(doc, 0), 0);
  assert.equal(forceRowAt(doc, 0.5), force[recordIndexAt(0.5, 120)]);
  assert.equal(forceRowAt(doc, 1), 119);
  doc.compiled.dirty = true;
  assert.equal(forceRowAt(doc, 0.5), null);
});
