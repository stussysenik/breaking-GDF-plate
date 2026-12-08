import * as THREE from "three";
import type { Bundle, RecordItem, Rig } from "../../../../packages/contracts/src/index";
import { createHistory, type HistoryEntry } from "./history";
import { keepBoneLength } from "./pose";
import { smoothKeys } from "./smooth";
import { plantRuns } from "./plant";

export type Stage = {
  mount: (el: HTMLElement) => void;
  setRig: (rig: Rig) => void;
  load: (bundle: Bundle, id?: string) => void;
  setFrame: (i: number) => void;
  play: () => void;
  pause: () => void;
  resize: () => void;
  getFrame: () => number;
  getTotal: () => number;
  isPlaying: () => boolean;
  keyframes: () => number[];
  toggleKeyframe: () => void;
  deleteKey: (i: number) => boolean;
  clearKeys: () => number;
  nudgeJoint: (joint: number, axis: 0 | 1 | 2, delta: number) => void;
  setJoint: (joint: number, axis: 0 | 1 | 2, value: number) => void;
  pose: () => number[][] | null;
  setTween: (on: boolean) => void;
  isTween: () => boolean;
  setLoop: (on: boolean) => void;
  isLoop: () => boolean;
  resetPose: () => void;
  mirrorPose: () => void;
  copyKey: () => boolean;
  pasteKey: () => boolean;
  exportKeys: () => { frame: number; pose: number[][] }[];
  importKeys: (items: { frame: number; pose: number[][] }[]) => number;
  undo: () => string | null;
  redo: () => string | null;
  selected: () => number;
  selectJoint: (j: number) => void;
  smoothSelected: () => string;
  plantSelected: () => string;
  destroy: () => void;
};

// Render radii in mm, keyed by the solver's joint names; the bone edges come from bf /rig.
export const JOINT_R: Record<string, number> = {
  pelvis: 34, spine: 26, chest: 32, neck: 14, head: 26,
  l_clavicle: 12, l_shoulder: 22, l_elbow: 18, l_wrist: 14, l_hand: 12,
  r_clavicle: 12, r_shoulder: 22, r_elbow: 18, r_wrist: 14, r_hand: 12,
  l_hip: 26, l_knee: 20, l_ankle: 14, l_heel: 10, l_toe: 10,
  r_hip: 26, r_knee: 20, r_ankle: 14, r_heel: 10, r_toe: 10,
};
type Bone = { a: number; b: number };

// Pure mapping from the solver rig contract to renderable bone edges.
export function buildSkeleton(rig: Rig): Bone[] {
  const idx = new Map(rig.joints.map((n, i) => [n, i]));
  return rig.bones
    .map(([a, b]) => ({ a: idx.get(a) ?? -1, b: idx.get(b) ?? -1 }))
    .filter((x) => x.a >= 0 && x.b >= 0);
}

export function createStage(): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 30000);
  camera.position.set(0, -2200, 1400);
  camera.up.set(0, 0, 1);
  camera.lookAt(0, 0, 850);
  scene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const dir = new THREE.DirectionalLight(0xffffff, 0.75);
  dir.position.set(600, -800, 1600);
  scene.add(dir);

  const deck = new THREE.Group();
  const figure = new THREE.Group();
  const ghost = new THREE.Group();
  scene.add(deck, ghost, figure);

  let bundle: Bundle | null = null;
  let rec: RecordItem | null = null;
  let frame = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  let host: HTMLElement | null = null;
  const keys = new Map<number, number[][]>();
  let skeleton: Bone[] = [];
  let jointNames: string[] = [];
  let rigBaseMm = 0;
  // Mesh radii follow the subject's solved height, never a fixed 1.75 m body.
  let bodyScale = 1;
  const jointRadius = (i: number) => (JOINT_R[jointNames[i] ?? ""] ?? 16) * bodyScale;
  function refreshScale() {
    bodyScale = rec?.height_mm && rigBaseMm ? rec.height_mm / rigBaseMm : 1;
  }
  let tween = false;
  let working: number[][] | null = null;
  let clip: number[][] | null = null;
  let loopRange: [number, number] | null = null;
  function refreshLoop() {
    if (loopRange) loopRange = keys.size >= 2 ? [Math.min(...keys.keys()), Math.max(...keys.keys())] : null;
  }

  function drawDeck() {
    deck.clear();
    const size = bundle?.deck_mm ?? 904;
    const half = size / 2;
    const grid = new THREE.GridHelper(size, 3, 0x9a9a9a, 0xc8c8c8);
    grid.rotation.x = Math.PI / 2;
    deck.add(grid);
    const borderGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-half, -half, 0), new THREE.Vector3(half, -half, 0),
      new THREE.Vector3(half, half, 0), new THREE.Vector3(-half, half, 0),
      new THREE.Vector3(-half, -half, 0),
    ]);
    deck.add(new THREE.Line(borderGeo, new THREE.LineBasicMaterial({ color: 0x777777 })));
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ color: 0xdedede, transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
    );
    plate.position.z = -1;
    deck.add(plate);
  }

  function recordPose(frameIndex: number): number[][] | null {
    const k = rec?.keypoints as number[][][] | undefined;
    if (!k || !k.length) return null;
    const i = Math.max(0, Math.min(k.length - 1, frameIndex));
    return k[i] ?? null;
  }
  function clonePose(p: number[][]): number[][] { return p.map((q) => q.slice()); }
  function poseAt(i: number): number[][] | null {
    const exact = keys.get(i);
    if (exact) return clonePose(exact);
    if (!tween || keys.size < 2) return recordPose(i);
    const sorted = [...keys.keys()].sort((a, b) => a - b);
    let lo = -1, hi = -1;
    for (const k of sorted) { if (k <= i) lo = k; if (k >= i && hi < 0) hi = k; }
    if (lo < 0 || hi < 0 || lo === hi) return recordPose(i);
    const a = keys.get(lo)!, b = keys.get(hi)!;
    const t = (i - lo) / (hi - lo);
    return a.map((p, j) => p.map((v, ax) => v + ((b[j]?.[ax] ?? v) - v) * t));
  }
  function refreshWorking() { working = poseAt(frame); }

  // Undo is snapshot-based: keys and the working pose are small (25 joints), so a
  // full copy per edit is cheaper than tracking deltas. One checkpoint per drag
  // gesture; rapid same-label edits coalesce so a slider drag is one step.
  type EditState = { keys: Map<number, number[][]>; working: number[][] | null; frame: number };
  const history = createHistory<EditState>({ now: () => performance.now() });
  function editState(): EditState {
    const k = new Map<number, number[][]>();
    keys.forEach((p, f) => k.set(f, p.map((q) => q.slice())));
    return { keys: k, working: working ? clonePose(working) : null, frame };
  }
  function checkpoint(label: string, coalesce = false) {
    history.checkpoint(editState(), label, coalesce);
  }
  function restoreHistory(e: HistoryEntry<EditState>) {
    keys.clear();
    e.state.keys.forEach((p, f) => keys.set(f, p.map((q) => q.slice())));
    frame = e.state.frame;
    refreshLoop();
    working = e.state.working ? clonePose(e.state.working) : null;
    if (!working) refreshWorking();
    show();
  }

  function limb(a: number[], b: number[], rA: number, rB: number, color: number, opacity: number) {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const v = new THREE.Vector3().subVectors(vb, va);
    const len = v.length();
    if (len < 0.001) return null;
    // +Y maps to a->b, so the top cap is the b end: taper proximal thick to distal thin.
    const geo = new THREE.CylinderGeometry(rB, rA, len, 10, 1);
    const mat = new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.55, metalness: 0.05 });
    const mesh = new THREE.Mesh(geo, mat);
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    return mesh;
  }

  function drawFigure(target: THREE.Group, pose: number[][] | null, color: number, opacity = 1) {
    target.clear();
    const pts = pose;
    if (!pts) return;
    for (const { a, b } of skeleton) {
      const pa = pts[a], pb = pts[b];
      if (!pa || !pb) continue;
      const m = limb(pa, pb, jointRadius(a), jointRadius(b), color, opacity);
      if (m) target.add(m);
    }
    // torso/hip volume
    const pi = jointNames.indexOf("pelvis"), ci = jointNames.indexOf("chest");
    const hip = pts[pi >= 0 ? pi : 0], chest = pts[ci >= 0 ? ci : 1];
    if (hip && chest) {
      const mid = [(hip[0]+chest[0])/2,(hip[1]+chest[1])/2,(hip[2]+chest[2])/2];
      const torso = new THREE.Mesh(
        new THREE.SphereGeometry(70 * bodyScale, 12, 10),
        new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.6, metalness: 0.03 }),
      );
      torso.scale.set(0.85, 0.55, 1.15);
      torso.position.set(mid[0], mid[1], mid[2]);
      target.add(torso);
    }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!p) continue;
      const jr = jointRadius(i);
      const joint = new THREE.Mesh(
        new THREE.SphereGeometry(jr, 10, 10),
        new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.45, metalness: 0.04 }),
      );
      joint.position.set(p[0], p[1], p[2]);
      joint.userData.j = i;
      target.add(joint);
    }
  }

  let dragJ = -1;
  let sel = -1;
  let dragWant = 0;
  const parentOf = (j: number) => skeleton.find((x) => x.b === j)?.a ?? -1;
  let lastX = 0;
  let lastY = 0;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickJoint(ev: PointerEvent): number {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -((ev.clientY - r.top) / Math.max(1, r.height)) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObjects(figure.children, true)) {
      const j = hit.object.userData?.j;
      if (typeof j === "number") return j;
    }
    return -1;
  }
  function onPointerDown(ev: PointerEvent) {
    const j = pickJoint(ev);
    if (j < 0) return;
    sel = j;
    dragJ = j;
    // Capture the authored bone length once; the drag may change direction only.
    const parent = parentOf(j);
    dragWant = parent >= 0 && working?.[parent] && working?.[j]
      ? Math.hypot(working[j][0] - working[parent][0], working[j][1] - working[parent][1], working[j][2] - working[parent][2])
      : 0;
    checkpoint(`drag ${jointNames[j] ?? j}`);
    lastX = ev.clientX;
    lastY = ev.clientY;
    renderer.domElement.setPointerCapture(ev.pointerId);
  }
  function onPointerMove(ev: PointerEvent) {
    if (dragJ < 0 || !working || !working[dragJ]) return;
    const p = working[dragJ];
    const h = Math.max(1, renderer.domElement.clientHeight);
    const dist = camera.position.distanceTo(new THREE.Vector3(p[0], p[1], p[2]));
    const wpp = (2 * Math.tan((camera.fov * Math.PI) / 360) * dist) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const dx = (ev.clientX - lastX) * wpp;
    const dy = -(ev.clientY - lastY) * wpp;
    lastX = ev.clientX;
    lastY = ev.clientY;
    for (let a = 0; a < 3; a++) p[a] = (p[a] || 0) + right.getComponent(a) * dx + up.getComponent(a) * dy;
    const parent = parentOf(dragJ);
    if (parent >= 0 && working[parent]) working[dragJ] = keepBoneLength(p, working[parent], dragWant);
    if (keys.has(frame)) keys.set(frame, clonePose(working));
    show();
  }
  function onPointerUp(ev: PointerEvent) {
    if (dragJ >= 0) {
      dragJ = -1;
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) renderer.domElement.releasePointerCapture(ev.pointerId);
    }
  }

  function render() { renderer.render(scene, camera); }
  function show() {
    drawFigure(figure, working ?? recordPose(frame), 0x1b1c1e, 1);
    if (sel >= 0) figure.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.userData?.j === sel && m.material instanceof THREE.MeshStandardMaterial) m.material.color.setHex(0xf1c21b);
    });
    const ghostFrame = Math.max(0, frame - Math.max(1, Math.floor((rec?.fps ?? 30) / 5)));
    drawFigure(ghost, recordPose(ghostFrame), 0x0f62fe, 0.16);
    render();
  }
  function getTotal() { return (rec?.keypoints as unknown[] | undefined)?.length ?? rec?.frames ?? 0; }
  function tick(ts: number) {
    if (!playing) return;
    const fps = rec?.fps ?? 30;
    if (!last) last = ts;
    const dt = ts - last;
    if (dt >= 1000 / fps && dragJ < 0) {
      last = ts;
      const total = getTotal();
      if (loopRange && frame >= loopRange[1]) frame = loopRange[0];
      else frame = total > 1 ? (frame + 1) % total : 0;
      refreshWorking();
      show();
    }
    raf = requestAnimationFrame(tick);
  }
  function resize() {
    if (!host) return;
    const w = Math.max(100, host.clientWidth);
    const h = Math.max(280, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  }

  return {
    mount(el) {
      host = el;
      el.innerHTML = "";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      el.appendChild(renderer.domElement);
      drawDeck();
      resize();
      show();
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointermove", onPointerMove);
      renderer.domElement.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("pointercancel", onPointerUp);
      window.addEventListener("resize", resize);
    },
    setRig(r) {
      jointNames = r.joints;
      skeleton = buildSkeleton(r);
      rigBaseMm = r.base_height_mm ?? 0;
      refreshScale();
      show();
    },
    load(b, id) { bundle = b; rec = b.records.find((r) => r.id === id) ?? b.records[0] ?? null; frame = 0; last = 0; keys.clear(); refreshScale(); drawDeck(); refreshWorking(); if (working) keys.set(0, clonePose(working)); show(); },
    setFrame(i) { frame = Math.max(0, Math.min(Math.max(0, getTotal() - 1), i)); refreshWorking(); show(); },
    play() { if (playing || getTotal() < 2) return; playing = true; last = 0; raf = requestAnimationFrame(tick); },
    pause() { playing = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resize,
    getFrame: () => frame,
    getTotal,
    isPlaying: () => playing,
    keyframes: () => [...keys.keys()].sort((a,b)=>a-b),
    toggleKeyframe: () => {
      checkpoint(keys.has(frame) ? "delete key" : "add key");
      if (keys.has(frame)) keys.delete(frame);
      else if (working) keys.set(frame, clonePose(working));
      refreshLoop();
      refreshWorking();
      show();
    },
    deleteKey: (i) => {
      if (!keys.has(i)) return false;
      checkpoint("delete key");
      keys.delete(i);
      refreshLoop();
      refreshWorking();
      show();
      return true;
    },
    clearKeys: () => {
      const n = keys.size;
      if (!n) return 0;
      checkpoint("clear keys");
      keys.clear();
      refreshLoop();
      refreshWorking();
      show();
      return n;
    },
    nudgeJoint: (joint: number, axis: 0|1|2, delta: number) => {
      if (!working || !working[joint]) return;
      checkpoint(`nudge ${jointNames[joint] ?? joint}`, true);
      working[joint][axis] = (working[joint][axis] || 0) + delta;
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
    },
    setJoint: (joint: number, axis: 0|1|2, value: number) => {
      if (!working || !working[joint] || !Number.isFinite(value)) return;
      checkpoint(`set ${jointNames[joint] ?? joint}`, true);
      working[joint][axis] = value;
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
    },
    pose: () => working,
    setTween: (on: boolean) => { tween = on; refreshWorking(); show(); },
    isTween: () => tween,
    setLoop: (on: boolean) => {
      loopRange = on && keys.size >= 2 ? [Math.min(...keys.keys()), Math.max(...keys.keys())] : null;
    },
    isLoop: () => !!loopRange,
    resetPose: () => { refreshWorking(); show(); },
    mirrorPose: () => {
      if (!working) return;
      checkpoint("mirror pose");
      const out = working.map((q) => q.slice());
      // Swap by name, not by index, so the mirror survives rig contract changes.
      const idx = new Map(jointNames.map((n, i) => [n, i]));
      const pair = (n: string) => (n.startsWith("l_") ? "r_" + n.slice(2) : n.startsWith("r_") ? "l_" + n.slice(2) : n);
      for (let i = 0; i < out.length; i++) {
        const j = idx.get(pair(jointNames[i] ?? ""));
        if (j != null && j > i) { const t = out[i]; out[i] = out[j]; out[j] = t; }
      }
      for (const q of out) q[0] = -(q[0] || 0);
      working = out;
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
    },
    copyKey: () => {
      if (!working) return false;
      clip = clonePose(working);
      return true;
    },
    pasteKey: () => {
      if (!clip) return false;
      checkpoint("paste key");
      working = clonePose(clip);
      keys.set(frame, clonePose(working));
      refreshLoop();
      show();
      return true;
    },
    exportKeys: () => [...keys.entries()].sort((a, b) => a[0] - b[0]).map(([f, p]) => ({ frame: f, pose: clonePose(p) })),
    importKeys: (items) => {
      if (!items.length) return 0;
      checkpoint("import keys");
      keys.clear();
      for (const k of items) keys.set(k.frame, k.pose.map((q) => q.slice()));
      refreshLoop();
      frame = Math.min(...keys.keys());
      refreshWorking();
      show();
      return keys.size;
    },
    undo: () => {
      const e = history.undo(editState());
      if (!e) return null;
      restoreHistory(e);
      return e.label;
    },
    redo: () => {
      const e = history.redo(editState());
      if (!e) return null;
      restoreHistory(e);
      return e.label;
    },
    selected: () => sel,
    selectJoint: (j) => { sel = j; show(); },
    smoothSelected: () => {
      if (sel < 0) return "select a joint first";
      if (keys.size < 7) return "smooth needs 7 keys · add keyframes";
      const sorted = [...keys.keys()].sort((a, b) => a - b);
      const parents = jointNames.map((_, j) => skeleton.find((x) => x.b === j)?.a ?? -1);
      const r = smoothKeys(sorted.map((f) => keys.get(f)!), sel, parents);
      if (!r.ok) return r.reason;
      checkpoint("smooth");
      sorted.forEach((f, i) => keys.set(f, r.poses[i]));
      refreshWorking();
      show();
      return `smoothed ${jointNames[sel] ?? sel} · ${r.moved} points`;
    },
    plantSelected: () => {
      if (sel < 0) return "select a joint first";
      const lo = loopRange ? loopRange[0] : 0;
      const hi = loopRange ? loopRange[1] : getTotal() - 1;
      if (hi <= lo) return "no frame range to plant";
      // Contact is physical (z <= 12mm) and read from the current evaluated motion;
      // only key poses are editable, so each key inside a sliding run takes its delta.
      const r = plantRuns({
        range: [lo, hi],
        z: (f) => poseAt(f)?.[sel]?.[2] ?? Infinity,
        pos: (f) => poseAt(f)?.[sel] ?? [0, 0, 0],
        keys: [...keys.keys()],
      });
      if (!r.runs) return "no sliding contact to plant";
      if (!r.keyDeltas.length) return `${r.runs} contact run${r.runs === 1 ? "" : "s"} · no keys inside`;
      checkpoint("plant");
      for (const { frame: f, delta } of r.keyDeltas) {
        const p = keys.get(f);
        if (!p?.[sel]) continue;
        for (let a = 0; a < 3; a++) p[sel][a] += delta[a];
      }
      refreshWorking();
      show();
      return `planted ${r.runs} contact run${r.runs === 1 ? "" : "s"} · ${r.keyDeltas.length} keys`;
    },
    destroy() {
      this.pause();
      window.removeEventListener("resize", resize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.dispose();
      host = null;
    },
  };
}
