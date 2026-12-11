export const DANCE_DOC_SCHEMA = 'dance-doc-v1';

const NAN = 'nan';
const BLANK_POSE = {
  pelvis: [0, 0, 950], tilt: 0, yaw: 0, roll: 0, spine_pitch: 0, spine_twist: 0,
  hand_l: [NAN, NAN, 0, 0], hand_r: [NAN, NAN, 0, 0],
  foot_l: [NAN, NAN, 90, 1], foot_r: [NAN, NAN, 90, 1],
  head_look: [0, 0, 1700, 0],
};

function nowIso() { return new Date().toISOString(); }
function clone(v) { return JSON.parse(JSON.stringify(v)); }
function num(v, name) {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${name} must be finite`);
  return n;
}
function clamp01(u) { return Math.max(0, Math.min(1, u)); }

export function createBlankDoc({ id = 'blank', name = 'Blank', height_mm = 1750, mass_kg = 70, bpm = 120, fps = 60, duration_s = 2 } = {}) {
  return {
    schema: DANCE_DOC_SCHEMA,
    id, name, bpm, fps, duration_s,
    subject: { height_mm, mass_kg },
    tracks: { body: [{ u: 0, pose: clone(BLANK_POSE) }, { u: 1, pose: clone(BLANK_POSE) }], camera: [] },
    pins: [],
    compiled: null,
    meta: { created_at: nowIso(), updated_at: nowIso(), source: 'authored' },
  };
}

function normalizeTarget(t, fallback = [0,0,0,0]) {
  const a = Array.isArray(t) ? t : fallback;
  const out = [0,0,0,0];
  for (let i=0;i<3;i++) {
    const v = a[i];
    out[i] = (v === NAN || v === null || Number.isNaN(v)) ? NAN : Number(v);
  }
  out[3] = Number(a[3] ?? 0);
  return out;
}

export function normalizePose(pose = {}) {
  return {
    pelvis: Array.isArray(pose.pelvis) ? pose.pelvis.slice(0,3).map(Number) : [0,0,950],
    tilt: Number(pose.tilt ?? 0), yaw: Number(pose.yaw ?? 0), roll: Number(pose.roll ?? 0),
    spine_pitch: Number(pose.spine_pitch ?? 0), spine_twist: Number(pose.spine_twist ?? 0),
    hand_l: normalizeTarget(pose.hand_l, [NAN,NAN,0,0]),
    hand_r: normalizeTarget(pose.hand_r, [NAN,NAN,0,0]),
    foot_l: normalizeTarget(pose.foot_l, [NAN,NAN,90,1]),
    foot_r: normalizeTarget(pose.foot_r, [NAN,NAN,90,1]),
    head_look: normalizeTarget(pose.head_look, [0,0,1700,0]),
  };
}

export function validateDoc(doc) {
  const errs = [];
  if (!doc || typeof doc !== 'object') return ['document must be an object'];
  if (doc.schema !== DANCE_DOC_SCHEMA) errs.push(`schema must be "${DANCE_DOC_SCHEMA}"`);
  for (const f of ['id','name','bpm','fps','duration_s','subject','tracks','pins','meta']) if (!(f in doc)) errs.push(`missing field: ${f}`);
  if (!doc.subject || typeof doc.subject !== 'object') errs.push('subject must be an object');
  else {
    for (const k of ['height_mm','mass_kg']) {
      if (!(k in doc.subject)) errs.push(`missing field: subject.${k}`);
      else if (!(Number(doc.subject[k]) > 0)) errs.push(`subject.${k} must be > 0`);
    }
  }
  const body = doc?.tracks?.body;
  if (!Array.isArray(body) || body.length === 0) errs.push('tracks.body must be a non-empty array');
  else body.forEach((k, i) => {
    if (!k || typeof k !== 'object') errs.push(`tracks.body[${i}] must be an object`);
    else {
      if (!('u' in k)) errs.push(`missing field: tracks.body[${i}].u`);
      else { const u = Number(k.u); if (!(u>=0 && u<=1)) errs.push(`tracks.body[${i}].u must be in 0..1`); }
      if (!('pose' in k)) errs.push(`missing field: tracks.body[${i}].pose`);
    }
  });
  if (!Array.isArray(doc?.tracks?.camera)) errs.push('tracks.camera must be an array');
  if (!Array.isArray(doc?.pins)) errs.push('pins must be an array');
  if (!(Number(doc?.duration_s) > 0)) errs.push('duration_s must be > 0');
  if (!(Number(doc?.fps) > 0)) errs.push('fps must be > 0');
  return errs;
}

export function moveToDanceDoc(move, subject = { height_mm: 1750, mass_kg: 70 }) {
  const doc = {
    schema: DANCE_DOC_SCHEMA,
    id: String(move.name || 'move').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),
    name: move.name || 'Move',
    bpm: Number(move.bpm ?? 120), fps: 60, duration_s: Number(move.duration ?? 2),
    subject: { height_mm: Number(subject.height_mm ?? 1750), mass_kg: Number(subject.mass_kg ?? 70) },
    tracks: {
      body: (move.keys || []).map(([u, pose]) => ({ u: clamp01(Number(u)), pose: normalizePose(pose) })),
      camera: [],
    },
    pins: [], compiled: null,
    meta: { created_at: nowIso(), updated_at: nowIso(), source: 'authored', tags: move.tags || [] },
  };
  const errs = validateDoc(doc); if (errs.length) throw new Error(errs.join('; '));
  return doc;
}

export function danceDocToMove(doc) {
  const errs = validateDoc(doc); if (errs.length) throw new Error(errs.join('; '));
  return {
    name: doc.name,
    duration: Number(doc.duration_s),
    bpm: Number(doc.bpm ?? 120),
    tags: Array.isArray(doc.meta?.tags) ? doc.meta.tags : [],
    keys: doc.tracks.body.slice().sort((a,b)=>a.u-b.u).map(k => [Number(k.u), normalizePose(k.pose)]),
  };
}

export function coerceToDanceDoc(data) {
  if (data?.schema === DANCE_DOC_SCHEMA) {
    const doc = clone(data);
    doc.tracks.body = (doc.tracks.body || []).map(k => ({ u: clamp01(Number(k.u)), pose: normalizePose(k.pose) }));
    doc.tracks.camera = Array.isArray(doc.tracks.camera) ? doc.tracks.camera.map(k => ({ u: clamp01(Number(k.u)), pos: (k.pos||[2200,-2200,1700]).map(Number), target: (k.target||[0,0,500]).map(Number), fov: Number(k.fov ?? 40), easing: k.easing || 'linear', preset: k.preset || null })) : [];
    doc.pins = Array.isArray(doc.pins) ? doc.pins.map(p => ({ joint: String(p.joint), u0: clamp01(Number(p.u0 ?? 0)), u1: clamp01(Number(p.u1 ?? 1)), z_mode: p.z_mode || 'surface' })) : [];
    doc.compiled = doc.compiled ?? null;
    doc.meta = { created_at: nowIso(), updated_at: nowIso(), source: 'authored', ...(doc.meta || {}) };
    const errs = validateDoc(doc); if (errs.length) throw new Error(errs.join('; '));
    return doc;
  }
  if (data?.schema === 'web-2' && Array.isArray(data.records)) {
    const rec = data.records.find(r => r?.meta?.move) || data.records[0];
    return coerceToDanceDoc({ ...rec, __web2:true });
  }
  if (data?.records && Array.isArray(data.records)) {
    const rec = data.records.find(r => r?.meta?.move) || data.records[0];
    const move = rec?.meta?.move;
    if (move) {
      const doc = moveToDanceDoc(move, { height_mm: rec.height_mm ?? rec.subject_height_mm ?? 1750, mass_kg: rec.mass_kg ?? rec.subject_mass_kg ?? 70 });
      if (rec.gates) doc.compiled = { dirty: false, summary: { gates: rec.gates, meta: rec.meta, source: rec?.meta?.source || 'web-2' }, record: rec };
      return doc;
    }
  }
  if ((data?.keypoints && data?.force) || data?.__web2) {
    const move = data?.meta?.move;
    if (move) {
      const doc = moveToDanceDoc(move, { height_mm: data.height_mm ?? data.subject_height_mm ?? 1750, mass_kg: data.mass_kg ?? data.subject_mass_kg ?? 70 });
      if (data.gates) doc.compiled = { dirty: false, summary: { gates: data.gates, meta: data.meta, source: data?.meta?.source || 'web-2' }, record: { ...data } };
      return doc;
    }
  }
  if (data?.keys && data?.duration) return moveToDanceDoc(data);
  throw new Error('unsupported document format');
}

export function touchDoc(doc) {
  const next = clone(doc);
  next.meta = { ...(next.meta || {}), updated_at: nowIso() };
  return next;
}

export function markDirty(doc) {
  const next = touchDoc(doc);
  if (next.compiled) next.compiled = { ...(typeof next.compiled === 'object' ? next.compiled : {}), dirty: true };
  return next;
}
