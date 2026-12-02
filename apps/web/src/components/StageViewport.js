import * as THREE from 'three';
import { buildPoseAt } from '../ik/rig25.js';
import { createStage, applyTheme } from '../scene/stage.js';
import { createCameraRig } from '../scene/camera_rig.js';
import { createMannequin } from '../scene/mannequin.js';
import { markDirty } from '../state/doc.js';
import { makeGizmo } from '../scene/gizmos.js';
import { buildForceGroup, updateForceGroup } from '../scene/force_vectors.js';

export class StageViewport {
  constructor(store) {
    this.store = store;
    this.el = document.createElement('section');
    this.el.className = 'stage';
    this.canvas = document.createElement('canvas');
    this.hud = document.createElement('div'); this.hud.className = 'hud';
    this.el.append(this.canvas, this.hud);
    this.drag = null;
  }
  mount() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.stage = createStage(this.renderer, this.scene);
    this.rig = createCameraRig();
    this.camera = this.rig.camera;
    this.mannequin = createMannequin(this.scene);
    this.gizmo = makeGizmo(); this.scene.add(this.gizmo);
    this.forceGroup = buildForceGroup(); this.scene.add(this.forceGroup);
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.plane = new THREE.Plane(new THREE.Vector3(0,0,1), 0);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('pointerdown', this.onDown.bind(this));
    addEventListener('pointermove', this.onMove.bind(this));
    addEventListener('pointerup', this.onUp.bind(this));
    this.clock = performance.now();
    requestAnimationFrame(this.frame.bind(this));
  }
  resize() {
    const w = this.el.clientWidth || 800, h = this.el.clientHeight || 500;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  pickJoint(ev) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    this.ndc.y = -(((ev.clientY - r.top) / r.height) * 2 - 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const pts = this.mannequin.group.children.find(c => c.isPoints);
    if (!pts) return null;
    this.ray.params.Points.threshold = 25;
    const hits = this.ray.intersectObject(pts);
    if (!hits.length) return null;
    const idx = hits[0].index;
    const names = ['pelvis','spine','chest','neck','head','l_clavicle','l_shoulder','l_elbow','l_wrist','l_hand','r_clavicle','r_shoulder','r_elbow','r_wrist','r_hand','l_hip','l_knee','l_ankle','l_heel','l_toe','r_hip','r_knee','r_ankle','r_heel','r_toe'];
    return names[idx] || null;
  }
  onDown(ev) {
    const joint = this.pickJoint(ev);
    if (!joint) { this.drag = { type:'orbit', startX: ev.clientX, startY: ev.clientY, preset:this.store.get().ui.cameraPreset }; this.canvas.setPointerCapture(ev.pointerId); return; }
    const s = this.store.get();
    this.store.patch(st => ({...st, ui:{...st.ui, selected: joint}}));
    const pt = new THREE.Vector3();
    this.ray.ray.intersectPlane(this.plane, pt);
    this.drag = { type:'joint', joint, start: pt.clone(), mode: ev.shiftKey ? 'z' : 'xy', startY: ev.clientY, docBefore: structuredClone(s.doc) };
    this.canvas.setPointerCapture(ev.pointerId);
  }
  onMove(ev) {
    if (!this.drag) return;
    if (this.drag.type === 'orbit') {
      const dx = ev.clientX - this.drag.startX, dy = ev.clientY - this.drag.startY;
      this.drag.startX = ev.clientX; this.drag.startY = ev.clientY;
      const o = this.rig.orbit || {theta:-Math.PI*0.7,phi:1.05,radius:3200};
      o.theta -= dx*0.005; o.phi = Math.max(0.05, Math.min(1.5, o.phi - dy*0.005)); this.rig.orbit = o; this.rig.useOrbit=true; return;
    }
    const s = this.store.get();
    const doc = structuredClone(s.doc);
    const total = Math.max(1, Math.round(doc.duration_s * doc.fps));
    const u = (s.ui.frame % total) / Math.max(1, total - 1);
    let key = doc.tracks.body.find(k => Math.abs(k.u - u) < 1e-3);
    if (!key) { key = { u, pose: structuredClone(doc.tracks.body[doc.tracks.body.length-1].pose) }; doc.tracks.body.push(key); doc.tracks.body.sort((a,b)=>a.u-b.u); }
    const pose = key.pose;
    const r = this.canvas.getBoundingClientRect();
    this.ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    this.ndc.y = -(((ev.clientY - r.top) / r.height) * 2 - 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const pt = new THREE.Vector3(); this.ray.ray.intersectPlane(this.plane, pt);
    const delta = pt.clone().sub(this.drag.start);
    if (this.drag.joint === 'pelvis') {
      if (this.drag.mode === 'xy') { pose.pelvis[0] += delta.x; pose.pelvis[1] += delta.y; }
      else pose.pelvis[2] += (this.drag.startY - ev.clientY) * 2;
    } else if (['l_hand','r_hand','l_foot','r_foot'].includes(this.drag.joint)) {
      const map = { l_hand:'hand_l', r_hand:'hand_r', l_foot:'foot_l', r_foot:'foot_r' };
      const t = pose[map[this.drag.joint]];
      const isFoot = this.drag.joint.includes('foot');
      if (t[3] <= 0) { t[0]=0; t[1]=0; t[2]=isFoot?90:0; t[3]=1; }
      if (this.drag.mode === 'xy') { t[0] += delta.x; t[1] += delta.y; }
      else t[2] = Math.max(0, t[2] + (this.drag.startY - ev.clientY) * 2);
    } else if (this.drag.joint === 'chest') {
      pose.yaw += delta.x * 0.1;
      pose.tilt += -delta.y * 0.1;
    }
    this.drag.start.copy(pt); this.drag.startY = ev.clientY;
    if (doc.compiled) doc.compiled = { ...(typeof doc.compiled==='object'?doc.compiled:{}), dirty:true };
    doc.meta = { ...(doc.meta||{}), updated_at: new Date().toISOString() };
    this.store.set({ ...s, doc });
  }
  onUp() {
    if (this.drag?.type === 'joint') {
      const s = this.store.get();
      this.store.history.commit(markDirty(s.doc));
      this.store.patch(st => ({...st, doc: this.store.history.present}));
    }
    this.drag = null;
  }
  frame(now) {
    const dt = (now - this.clock) / 1000; this.clock = now;
    const s = this.store.get();
    if (s.ui.playing && !this.drag) {
      const total = Math.max(1, Math.round(s.doc.duration_s * s.doc.fps));
      const next = (s.ui.frame + dt * s.doc.fps) % total;
      this.store.patch(st => ({...st, ui:{...st.ui, frame: next}}));
    }
    this.draw(this.store.get());
    requestAnimationFrame(this.frame.bind(this));
  }
  render() {}
  draw(state) {
    const d = state.doc;
    const total = Math.max(1, Math.round(d.duration_s * d.fps));
    const frame = Math.floor(state.ui.frame) % total;
    const u = frame / Math.max(1, total - 1);
    const kp = buildPoseAt(d, u);
    applyTheme(this.scene, this.stage);
    this.mannequin.setMode(state.ui.bodyMode || 'Mannequin');
    this.mannequin.update(kp, d.pins, u);
    this.updateGizmo(kp, state.ui.selected);
    this.updateForceVectors(state, frame);
    this.rig.update(state, u);
    const gate = d.compiled?.summary?.gates?.gate1?.status;
    this.hud.textContent = `${d.name} · ${frame}/${total-1} · ${state.ui.cameraPreset}${gate ? ` · G1 ${gate}` : ''}`;
    this.renderer.render(this.scene, this.camera);
  }
  updateGizmo(kp, selected) {
    if (!this.gizmo) return;
    const names=['pelvis','spine','chest','neck','head','l_clavicle','l_shoulder','l_elbow','l_wrist','l_hand','r_clavicle','r_shoulder','r_elbow','r_wrist','r_hand','l_hip','l_knee','l_ankle','l_heel','l_toe','r_hip','r_knee','r_ankle','r_heel','r_toe'];
    const i = names.indexOf(selected);
    if (i < 0) { this.gizmo.visible = false; return; }
    this.gizmo.visible = true;
    this.gizmo.position.set(...kp[i]);
  }
  updateForceVectors(state, frame) {
    const rec = state.doc.compiled?.record || state.doc.compiled?.summary?.record;
    updateForceGroup(this.forceGroup, rec, frame);
  }
}
