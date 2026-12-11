import { buildPoseAt } from '../ik/rig25.js';

export const DEFAULT_LAYERS = Object.freeze({ body3d: true, floor2d: true, forces: true, pins: true });

export const TILE_CENTRES = [[-300,-300],[0,-300],[300,-300],[-300,0],[0,0],[300,0],[-300,300],[0,300],[300,300]];
const CONTACT_MM = 20;

export function totalFrames(doc) {
  return Math.max(1, Math.round(Number(doc?.duration_s || 0) * Number(doc?.fps || 60)));
}

export function frameIndex(state) {
  const total = totalFrames(state.doc);
  const raw = Math.floor(Number(state.ui?.frame) || 0) % total;
  return ((raw % total) + total) % total;
}

export function frameU(state) {
  const total = totalFrames(state.doc);
  return total <= 1 ? 0 : frameIndex(state) / (total - 1);
}

export function recordIndexAt(u, length) {
  if (!length) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(u * (length - 1))));
}

function compiledRecord(doc) {
  return doc?.compiled && !doc.compiled.dirty ? doc.compiled.record : null;
}

export function bodyKeypoints(doc, u) {
  const rec = compiledRecord(doc);
  const recKp = rec?.keypoints;
  if (doc?.meta?.body_from === 'record' && Array.isArray(recKp) && recKp.length) {
    return { kp: recKp[recordIndexAt(u, recKp.length)], source: 'record' };
  }
  return { kp: buildPoseAt(doc, u), source: 'tracks' };
}

export function forceRowAt(doc, u) {
  const force = compiledRecord(doc)?.force;
  if (!Array.isArray(force) || !force.length) return null;
  return force[recordIndexAt(u, force.length)];
}

export function cop2d(forceRow) {
  if (!Array.isArray(forceRow)) return null;
  let w = 0, x = 0, y = 0;
  for (let t = 0; t < 9; t++) {
    const quad = forceRow[t];
    if (!Array.isArray(quad)) continue;
    const load = quad.reduce((sum, v) => sum + Math.max(0, Number(v) || 0), 0);
    if (!(load > 0)) continue;
    w += load; x += load * TILE_CENTRES[t][0]; y += load * TILE_CENTRES[t][1];
  }
  return w > 0 ? [x / w, y / w] : null;
}

export function bounds2d(points) {
  const xs = points.map(p => Number(p[0]) || 0), ys = points.map(p => Number(p[1]) || 0);
  return { min: [Math.min(...xs), Math.min(...ys)], max: [Math.max(...xs), Math.max(...ys)] };
}

export function analytics3d(kp) {
  const zs = kp.map(p => p[2]);
  const b = bounds2d(kp);
  return {
    joints: kp.length,
    top: Math.round(Math.max(...zs)),
    pelvis: Math.round(kp[0]?.[2] || 0),
    head: Math.round(kp[4]?.[2] || 0),
    span: Math.round(Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1])),
    contacts: kp.filter(p => p[2] <= CONTACT_MM).length,
    under: kp.filter(p => p[2] < -5).length,
  };
}

export function analytics2d(kp, forceRow) {
  const b = bounds2d(kp);
  const contacts = kp.filter(p => p[2] <= CONTACT_MM);
  const support = contacts.length ? bounds2d(contacts) : null;
  const cx = kp.reduce((s, p) => s + p[0], 0) / Math.max(1, kp.length);
  const cy = kp.reduce((s, p) => s + p[1], 0) / Math.max(1, kp.length);
  const cop = cop2d(forceRow);
  return {
    width: Math.round(b.max[0] - b.min[0]),
    depth: Math.round(b.max[1] - b.min[1]),
    centre: [Math.round(cx), Math.round(cy)],
    support: support ? [Math.round(support.max[0] - support.min[0]), Math.round(support.max[1] - support.min[1])] : null,
    over: support ? cx >= support.min[0] && cx <= support.max[0] && cy >= support.min[1] && cy <= support.max[1] : null,
    contacts: contacts.length,
    cop: cop ? [Math.round(cop[0]), Math.round(cop[1])] : null,
  };
}
