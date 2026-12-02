import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankDoc, coerceToDanceDoc, danceDocToMove, moveToDanceDoc, validateDoc, markDirty } from '../src/state/doc.js';

test('dance-doc round trip', () => {
  const move = { name:'Toprock', duration:2, bpm:120, tags:['upright'], keys:[[0,{pelvis:[0,0,950],tilt:0,yaw:0,roll:0,hand_l:['nan','nan',0,0],hand_r:['nan','nan',0,0],foot_l:['nan','nan',90,1],foot_r:['nan','nan',90,1]}],[1,{pelvis:[0,0,950],tilt:0,yaw:0,roll:0,hand_l:['nan','nan',0,0],hand_r:['nan','nan',0,0],foot_l:['nan','nan',90,1],foot_r:['nan','nan',90,1]}]] };
  const doc = moveToDanceDoc(move, { height_mm:1750, mass_kg:70 });
  assert.equal(validateDoc(doc).length, 0);
  const move2 = danceDocToMove(doc);
  assert.equal(move2.name, 'Toprock');
  assert.equal(move2.keys.length, 2);
});

test('coerce web2 bundle', () => {
  const move = { name:'Chair', duration:4, bpm:120, keys:[[0,{pelvis:[0,0,620],tilt:30,yaw:0,roll:0,hand_l:['nan','nan',0,0],hand_r:['nan','nan',0,0],foot_l:['nan','nan',90,1],foot_r:['nan','nan',90,1]}],[1,{pelvis:[0,0,620],tilt:30,yaw:0,roll:0,hand_l:['nan','nan',0,0],hand_r:['nan','nan',0,0],foot_l:['nan','nan',90,1],foot_r:['nan','nan',90,1]}]] };
  const doc = coerceToDanceDoc({ records:[{ meta:{ move }, height_mm:1750, mass_kg:70 }] });
  assert.equal(doc.schema, 'dance-doc-v1');
  assert.equal(doc.name, 'Chair');
});

test('markDirty clears compiled', () => {
  const doc = createBlankDoc();
  doc.compiled = { dirty:false, summary:{ ok:true } };
  const dirty = markDirty(doc);
  assert.equal(dirty.compiled.dirty, true);
});
