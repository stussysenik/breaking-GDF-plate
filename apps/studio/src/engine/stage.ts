import * as THREE from "three";
import type { Bundle, RecordItem, Rig } from "../../../../packages/contracts/src/index";
import { createHistory, type HistoryEntry } from "./history";
import { comOf } from "./balance";
import { emptySelection, isClick, isLocked, pick, selectAt, toggleLocks, type Selection } from "./selection";
import { smoothKeys } from "./smooth";
import { plantRuns } from "./plant";
import { cutFrame as cutFrameKeys, insertFrame as insertFrameKeys, loopFrame, moveKey as moveKeyFrame, regionOf, repeatSpan as repeatSpanKeys, retimeKeys, shiftRegion, trimCheck } from "./frames";
import { mirrorKeys, mirrorPose } from "./mirror";
import { cameraFor, VIEW_PRESETS, type ViewName } from "./views";
import { tweenPose, type CurveName } from "./easing";
import { ikPlan, ikSolve } from "./ik";
import { mirrorDeltas } from "./symmetry";
import { canPose, chainDeltas, depthDelta } from "./drag";
import { camFrom, camPosition, orbit, pan, zoom, type Cam } from "./camera";
import { brushSpan } from "./brush";
import { pinDeltas } from "./pin";

// Keys-only undo snapshot, the serializable form of the stage's EditState.
export type HistorySnapshot = { label: string; frame: number; keys: { frame: number; pose: number[][] }[]; curves?: [number, CurveName][] };

export type Stage = {
  mount: (el: HTMLElement) => void;
  setRig: (rig: Rig) => void;
  load: (bundle: Bundle, id?: string) => void;
  setFrame: (i: number) => void;
  play: () => void;
  pause: () => void;
  resize: () => void;
  setView: (name: ViewName) => void;
  getFrame: () => number;
  getTotal: () => number;
  isPlaying: () => boolean;
  keyframes: () => number[];
  toggleKeyframe: () => void;
  deleteKey: (i: number) => boolean;
  moveKey: (from: number, to: number) => boolean;
  clearKeys: () => number;
  insertFrame: () => string;
  cutFrame: () => string;
  repeatSpan: () => string;
  setRegion: (a: number, b: number) => string;
  clearRegion: () => void;
  region: () => { a: number; b: number } | null;
  retime: (factor: number) => string;
  setLength: (n: number) => string;
  nudgeJoint: (joint: number, axis: 0 | 1 | 2, delta: number) => void;
  setJoint: (joint: number, axis: 0 | 1 | 2, value: number) => void;
  applyPose: (entries: [number, number[]][]) => number;
  pose: () => number[][] | null;
  setTween: (on: boolean) => void;
  isTween: () => boolean;
  setLoop: (on: boolean) => void;
  isLoop: () => boolean;
  resetPose: () => void;
  mirrorPose: () => void;
  mirrorAll: () => string;
  setSym: (on: boolean) => void;
  setBrush: (n: number) => void;
  isSym: () => boolean;
  copyKey: () => boolean;
  pasteKey: () => boolean;
  exportKeys: () => { frame: number; pose: number[][] }[];
  exportCurves: () => [number, CurveName][];
  importKeys: (items: { frame: number; pose: number[][] }[], curves?: [number, CurveName][]) => number;
  undo: () => string | null;
  redo: () => string | null;
  exportHistory: () => HistorySnapshot[];
  importHistory: (entries: HistorySnapshot[]) => number;
  selected: () => number;
  selectJoint: (j: number) => void;
  toggleJoint: (j: number) => void;
  toggleLocks: () => string;
  lockedJoints: () => number[];
  selectedJoints: () => number[];
  setCurve: (name: CurveName | null) => string;
  curveOf: (j: number) => CurveName | undefined;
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

function meshMat(color: number, opacity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.55, metalness: 0.05 });
}

// One bone as a tapered, rounded volume: the lathe profile runs the proximal
// radius into the distal one and closes each end with an elliptical cap, so a
// limb reads as a muscle instead of a capped cylinder.
function limbGeometry(rA: number, rB: number, len: number): THREE.LatheGeometry {
  const cap = Math.max(4, Math.min(rA, rB) * 0.9);
  const pts: THREE.Vector2[] = [];
  const capSteps = 4, sideSteps = 5;
  for (let i = 0; i <= capSteps; i++) {
    const t = (i / capSteps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(rA * Math.sin(t), -cap * Math.cos(t)));
  }
  for (let i = 1; i <= sideSteps; i++) {
    const u = i / sideSteps;
    pts.push(new THREE.Vector2(rA + (rB - rA) * u, len * u));
  }
  for (let i = 1; i <= capSteps; i++) {
    const t = (i / capSteps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(rB * Math.cos(t), len + cap * Math.sin(t)));
  }
  return new THREE.LatheGeometry(pts, 14);
}

function limbMesh(a: number[], b: number[], rA: number, rB: number, color: number, opacity: number): THREE.Mesh | null {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = v.length();
  if (len < 0.001) return null;
  const mesh = new THREE.Mesh(limbGeometry(rA, rB, len), meshMat(color, opacity));
  mesh.position.copy(va);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  return mesh;
}

// The visible dancer over the physics rig: one tapered volume per bone, a
// shoulder-girdle yoke between the shoulders, and ribcage/pelvis masses sized
// from the real joint spans. Render-only; rig proportions stay in rig.py.
export function buildFigure(
  pose: number[][], skeleton: Bone[], jointNames: string[], bodyScale: number, color: number, opacity = 1,
): THREE.Group {
  const group = new THREE.Group();
  const radius = (i: number) => (JOINT_R[jointNames[i] ?? ""] ?? 16) * bodyScale;
  const at = (name: string) => {
    const i = jointNames.indexOf(name);
    return i >= 0 ? pose[i] ?? null : null;
  };
  const span = (a: number[] | null, b: number[] | null) =>
    a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 0;

  for (const { a, b } of skeleton) {
    if (!pose[a] || !pose[b]) continue;
    const m = limbMesh(pose[a], pose[b], radius(a), radius(b), color, opacity);
    if (m) { m.name = `bone:${jointNames[a]}-${jointNames[b]}`; group.add(m); }
  }

  const lS = at("l_shoulder"), rS = at("r_shoulder"), chest = at("chest"), neck = at("neck");
  const pelvis = at("pelvis"), lH = at("l_hip"), rH = at("r_hip");
  const shoulders = span(lS, rS) || 140 * bodyScale;
  const hips = span(lH, rH) || 90 * bodyScale;

  if (lS && rS) {
    const clav = (JOINT_R.l_clavicle ?? 12) * bodyScale;
    const yoke = limbMesh(lS, rS, clav, clav, color, opacity * 0.85);
    if (yoke) { yoke.name = "girdle"; group.add(yoke); }
  }

  const mass = (name: string, centre: number[] | null, toward: number[] | null, rx: number, ry: number, rz: number) => {
    if (!centre) return;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), meshMat(color, opacity));
    m.position.set(centre[0], centre[1], centre[2]);
    const axis = toward
      ? new THREE.Vector3(toward[0] - centre[0], toward[1] - centre[1], toward[2] - centre[2])
      : new THREE.Vector3(0, 1, 0);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.lengthSq() > 1e-6 ? axis.normalize() : new THREE.Vector3(0, 1, 0));
    m.scale.set(rx, ry, rz);
    m.name = name;
    group.add(m);
  };
  mass("ribcage", chest, neck, shoulders * 0.42, shoulders * 0.3, shoulders * 0.3);
  mass("pelvis", pelvis, chest, hips * 0.55, hips * 0.38, hips * 0.38);

  for (let i = 0; i < pose.length; i++) {
    const p = pose[i];
    if (!p) continue;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(radius(i), 12, 10), meshMat(color, opacity));
    joint.position.set(p[0], p[1], p[2]);
    joint.userData.j = i;
    group.add(joint);
  }
  return group;
}

// Neighbour keyframes for the ghost overlay: one behind, one ahead, never the
// frame itself. Sorted so the nearest on each side wins and a key on both
// sides draws once.
export function ghostKeys(keys: Iterable<number>, frame: number): number[] {
  let lo = -1, hi = -1;
  for (const k of keys) {
    if (k < frame && k > lo) lo = k;
    if (k > frame && (hi < 0 || k < hi)) hi = k;
  }
  if (lo < 0) return hi < 0 ? [] : [hi];
  return hi < 0 ? [lo] : [lo, hi];
}

// Tile t is row-major on the 3x3 deck, the same order the force grid is read
// in: T00 is (-pitch, -pitch), T04 the centre, T08 (+pitch, +pitch).
export const tileCentre = (t: number, pitch = 300): [number, number] => [((t % 3) - 1) * pitch, (Math.floor(t / 3) - 1) * pitch];

// Cell c of a tile is offset by one quadrant, in bf's own order
// (record.QUADRANTS): c0 (+x,+y), c1 (-x,+y), c2 (-x,-y), c3 (+x,-y).
const QUADRANTS: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export function cellCentre(t: number, c: number, pitch = 300, offset = 85): [number, number] {
  const [x, y] = tileCentre(t, pitch);
  const [qx, qy] = QUADRANTS[c] ?? [0, 0];
  return [x + qx * offset, y + qy * offset];
}

// Contact-weighted CoP of one frame. It is a convex mean of the loaded cells,
// so it is inside their hull whether or not the body can balance: a
// discretisation diagnostic only (bf gates.py says the same). Null when the
// frame carries no load, mirroring the legacy deck's `ft > 1` cutoff.
export function copPoint(force: number[][], pitch = 300, offset = 85): [number, number] | null {
  let fx = 0, fy = 0, ft = 0;
  force.forEach((tile, t) => {
    if (t >= 9) return;
    for (let c = 0; c < 4; c++) {
      const f = +(tile?.[c] ?? 0) || 0;
      const [x, y] = cellCentre(t, c, pitch, offset);
      fx += x * f; fy += y * f; ft += f;
    }
  });
  return ft > 1 ? [fx / ft, fy / ft] : null;
}

export type DeckVector = { t: number; fx: number; fy: number; fz: number };

// Per-tile reaction from the record's own fields, in the deck frame: Fz is the
// tile's normal load (sum of its 4 cells), (Fx, Fy) its horizontal shear when
// the solve stored one. No world mapping is invented here, and the caller
// scales with one fixed mm/N so arrows compare across frames and moves.
export function deckVectors(opts: { force?: number[][]; shear?: number[][][] }): DeckVector[] {
  const out: DeckVector[] = [];
  (opts.force || []).forEach((tile, t) => {
    if (t >= 9) return;
    let fx = 0, fy = 0, fz = 0;
    for (let c = 0; c < 4; c++) {
      const s = opts.shear?.[t]?.[c];
      if (s) { fx += +s[0] || 0; fy += +s[1] || 0; }
      fz += +(tile?.[c] ?? 0) || 0;
    }
    if (!(Math.hypot(fx, fy, fz) > 5)) return;
    out.push({ t, fx, fy, fz });
  });
  return out;
}

export function createStage(): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 30000);
  camera.position.set(0, -2200, 1400);
  camera.up.set(0, 0, 1);
  camera.lookAt(0, 0, 850);
  // Legacy orbit state: yaw/pitch/dist around a target, z-up. Presets and
  // manual orbit share it, so a drag after a preset continues from what
  // you see instead of snapping somewhere else.
  let cam: Cam = camFrom([0, 0, 850], [0, -2200, 1400]);
  let orb: { x: number; y: number; pan: boolean } | null = null;
  // Pointer-down position: legacy's 5 px slop decides click vs drag on up.
  let downX = 0;
  let downY = 0;
  function applyCam() {
    camera.position.set(...camPosition(cam));
    camera.up.set(0, 0, 1);
    camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
  }
  scene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const dir = new THREE.DirectionalLight(0xffffff, 0.75);
  dir.position.set(600, -800, 1600);
  scene.add(dir);

  const deck = new THREE.Group();
  const figure = new THREE.Group();
  const ghost = new THREE.Group();
  const marks = new THREE.Group();
  scene.add(deck, marks, ghost, figure);

  let bundle: Bundle | null = null;
  let rec: RecordItem | null = null;
  let massFrac: number[] | undefined;
  let frame = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  let host: HTMLElement | null = null;
  const keys = new Map<number, number[][]>();
  // Per-joint tween curve, legacy's `_curves`: absent means smooth.
  const curves = new Map<number, CurveName>();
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
  // The user-set region (legacy `S.region`): Repeat prefers it over the loop
  // range, so a phrase can be repeated without re-keying its ends.
  let region: { a: number; b: number } | null = null;
  // Timeline edits change the length even though the record is read-only.
  let totalOverride: number | null = null;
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
    const at = sorted.indexOf(lo);
    const prev = at > 0 ? keys.get(sorted[at - 1]) ?? null : null;
    const next = at + 2 < sorted.length ? keys.get(sorted[at + 2]) ?? null : null;
    return tweenPose(a, b, prev, next, lo, hi, sorted[at - 1] ?? lo, sorted[at + 2] ?? hi, i, curves);
  }
  function refreshWorking() { working = poseAt(frame); }
  function replaceKeys(next: Map<number, number[][]>) {
    keys.clear();
    next.forEach((p, f) => keys.set(f, p));
  }

  // Undo is snapshot-based: keys and the working pose are small (25 joints), so a
  // full copy per edit is cheaper than tracking deltas. One checkpoint per drag
  // gesture; rapid same-label edits coalesce so a slider drag is one step.
  type EditState = { keys: Map<number, number[][]>; curves: Map<number, CurveName>; working: number[][] | null; frame: number };
  const history = createHistory<EditState>({ now: () => performance.now() });
  function editState(): EditState {
    const k = new Map<number, number[][]>();
    keys.forEach((p, f) => k.set(f, p.map((q) => q.slice())));
    return { keys: k, curves: new Map(curves), working: working ? clonePose(working) : null, frame };
  }
  function checkpoint(label: string, coalesce = false) {
    history.checkpoint(editState(), label, coalesce);
  }
  function restoreHistory(e: HistoryEntry<EditState>) {
    keys.clear();
    e.state.keys.forEach((p, f) => keys.set(f, p.map((q) => q.slice())));
    curves.clear();
    e.state.curves.forEach((c, j) => curves.set(j, c));
    frame = e.state.frame;
    refreshLoop();
    working = e.state.working ? clonePose(e.state.working) : null;
    if (!working) refreshWorking();
    show();
  }

  function drawFigure(target: THREE.Group, pose: number[][] | null, color: number, opacity = 1) {
    if (!pose) return;
    target.add(buildFigure(pose, skeleton, jointNames, bodyScale, color, opacity));
  }

  let dragJ = -1;
  // IK drag state: the reach joint's solve ({g, p}) and the joints riding
  // with its end, planned once at pointer-down like legacy's jdrag.
  let dragIk: { g: number; p: number } | null = null;
  let dragDesc: number[] = [];
  let dragGroup: number[] | null = null;
  let dragChain: number[] = [];
  let dragSnap: number[][] = [];
  // Legacy option-drag: vertical travel maps onto the view axis.
  let dragDepth = false;
  // Legacy brush: radius in frames, and the neighbour keys captured at
  // pointer-down with their starting poses so each frame solves from itself.
  let brush = 0;
  let dragKeys: { f: number; w: number; snap: number[][] }[] = [];
  // Legacy S.sym: a drag also solves the mirrored joint in the same gesture.
  let symmetric = false;
  // Legacy parity: a set of targets plus locked joints, not one index.
  let selection: Selection = emptySelection;
  const selNow = () => selection.targets[selection.targets.length - 1] ?? -1;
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
    downX = ev.clientX;
    downY = ev.clientY;
    if (j < 0 || !canPose({ rec: !!rec, playing, button: ev.button, shift: ev.shiftKey })) {
      // Legacy camera drag: empty space orbits, shift or the right button pans,
      // and a guarded press (playing, no record, non-left) still orbits; a
      // short pointer-up turns it into a click selection instead.
      orb = { x: ev.clientX, y: ev.clientY, pan: ev.shiftKey || ev.button === 2 };
      renderer.domElement.setPointerCapture(ev.pointerId);
      return;
    }
    // A grab keeps a multi-selection; a joint outside it becomes the selection.
    // A locked joint can be picked but not dragged.
    if (!selection.targets.includes(j)) selection = pick(selection, j);
    show();
    if (isLocked(selection, j)) return;
    dragJ = j;
    // Capture the authored pose once; per-move clamps read lengths from it.
    dragSnap = working ? clonePose(working) : [];
    dragDepth = ev.altKey;
    const plan = ikPlan(skeleton.map((b) => [b.a, b.b] as [number, number]), jointNames, j, selection.targets);
    dragIk = plan.ik;
    dragDesc = plan.desc;
    dragGroup = plan.group;
    dragChain = plan.chain;
    // Brush only spreads onto authored keys: the studio pose is sparse.
    dragKeys = brushSpan(frame, getTotal() - 1, brush)
      .filter(({ f }) => f !== frame && keys.has(f))
      .map(({ f, w }) => ({ f, w, snap: clonePose(keys.get(f)!) }));
    checkpoint(`drag ${jointNames[j] ?? j}`);
    lastX = ev.clientX;
    lastY = ev.clientY;
    renderer.domElement.setPointerCapture(ev.pointerId);
  }
  function onPointerMove(ev: PointerEvent) {
    if (orb && dragJ < 0) {
      const dx = ev.clientX - orb.x, dy = ev.clientY - orb.y;
      orb.x = ev.clientX;
      orb.y = ev.clientY;
      cam = orb.pan ? pan(cam, dx, dy) : orbit(cam, dx, dy);
      applyCam();
      render();
      return;
    }
    if (dragJ < 0 || !working || !working[dragJ]) return;
    const p = working[dragJ];
    const h = Math.max(1, renderer.domElement.clientHeight);
    const dist = camera.position.distanceTo(new THREE.Vector3(p[0], p[1], p[2]));
    const wpp = (2 * Math.tan((camera.fov * Math.PI) / 360) * dist) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const dx = (ev.clientX - lastX) * wpp;
    const dy = -(ev.clientY - lastY) * wpp;
    const rawDy = ev.clientY - lastY;
    lastX = ev.clientX;
    lastY = ev.clientY;
    const view = new THREE.Vector3();
    camera.getWorldDirection(view);
    const t = dragDepth
      ? depthDelta([view.x, view.y, view.z], dist, rawDy)
      : [0, 1, 2].map((a) => right.getComponent(a) * dx + up.getComponent(a) * dy);
    const bones = skeleton.map((b) => [b.a, b.b] as [number, number]);
    // One pipeline per pose: IK or chain, then mirror, then pin. The main drag
    // and every brushed neighbour frame run exactly this.
    const solve = (pose: number[][], snap: number[][], tt: number[]) => {
      let d = dragIk
        // Legacy IK drag: the foot or hand follows the pointer and the knee or
        // elbow bends to keep both bone lengths; the end's descendants ride.
        ? ikSolve(pose, dragJ, dragIk, tt, dragDesc)
        // Legacy chain drag: the chain moves rigidly, or a group sequentially.
        : chainDeltas(pose, snap, bones, { group: dragGroup, chain: dragChain }, dragJ, tt);
      if (symmetric) d = mirrorDeltas(pose, d, bones, jointNames);
      // Legacy pinning: a locked joint that moved with the chain plants.
      if (selection.locks.length) d = pinDeltas(pose, d, selection.locks, dragJ, bones);
      return d;
    };
    const apply = (pose: number[][], d: Map<number, number[]>) => {
      for (const [jj, dd] of d) {
        const q = pose[jj];
        if (q) for (let a = 0; a < 3; a++) q[a] = (q[a] || 0) + dd[a];
      }
    };
    apply(working, solve(working, dragSnap, t));
    if (keys.has(frame)) keys.set(frame, clonePose(working));
    // Legacy brush: neighbouring authored keys ease toward the same drag.
    for (const bk of dragKeys) {
      const pose = keys.get(bk.f);
      if (!pose) continue;
      apply(pose, solve(pose, bk.snap, t.map((v) => v * bk.w)));
    }
    show();
  }
  function onWheel(ev: WheelEvent) {
    ev.preventDefault();
    cam = zoom(cam, ev.deltaY);
    applyCam();
    render();
  }
  function onPointerUp(ev: PointerEvent) {
    if (orb) {
      orb = null;
      // Legacy click: with the pointer barely moved, select what is under it;
      // empty space clears a plain selection, shift/meta/ctrl toggle instead.
      if (isClick(downX, downY, ev.clientX, ev.clientY)) {
        selection = selectAt(selection, pickJoint(ev), ev.shiftKey || ev.metaKey || ev.ctrlKey);
        show();
      }
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) renderer.domElement.releasePointerCapture(ev.pointerId);
    }
    if (dragJ >= 0) {
      dragJ = -1;
      dragIk = null;
      dragDesc = [];
      dragDepth = false;
      dragKeys = [];
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) renderer.domElement.releasePointerCapture(ev.pointerId);
    }
  }

  function render() { renderer.render(scene, camera); }

  // One fixed scale for every arrow, so length and tilt are the record's real
  // numbers and frames compare; warm marks the current reaction.
  const ARROW_MM_PER_N = 0.15;
  const arrowMat = new THREE.LineBasicMaterial({ color: 0xda1e28 });
  const tipMat = new THREE.MeshBasicMaterial({ color: 0xda1e28 });
  // Legacy deck colours: the static CoP cross is the run green, the dynamic
  // CoP diamond the accent rust, so the two never read as one marker.
  const copMat = new THREE.LineBasicMaterial({ color: 0x0a7f5a });
  const dcopMat = new THREE.LineBasicMaterial({ color: 0xa6402c });
  function lines(segs: [number, number, number][][], mat: THREE.LineBasicMaterial) {
    for (const s of segs) {
      const geo = new THREE.BufferGeometry().setFromPoints(s.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      marks.add(new THREE.Line(geo, mat));
    }
  }
  function drawOverlay() {
    marks.clear();
    const series = rec as unknown as { force?: number[][][]; shear?: number[][][][] } | null;
    const force = series?.force?.[frame];
    const pitch = bundle?.tile_pitch_mm ?? 300;
    const off = bundle?.cell_offset_mm ?? 85;
    for (const v of deckVectors({ force, shear: series?.shear?.[frame] })) {
      const [x, y] = tileCentre(v.t, pitch);
      const tip = new THREE.Vector3(x + v.fx * ARROW_MM_PER_N, y + v.fy * ARROW_MM_PER_N, v.fz * ARROW_MM_PER_N);
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, 0), tip]);
      marks.add(new THREE.Line(geo, arrowMat));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(7, 8, 8), tipMat);
      dot.position.copy(tip);
      marks.add(dot);
    }
    // Static CoP: a cross on the deck, from the frame's own contact forces.
    const cop = force ? copPoint(force, pitch, off) : null;
    if (cop) {
      const [x, y] = cop;
      lines([[[x - 55, y, 6], [x + 55, y, 6]], [[x, y - 55, 6], [x, y + 55, 6]], [[x, y, 0], [x, y, 70]]], copMat);
    }
    // Dynamic CoP is a record field (the net reaction once inertia and spin
    // are accounted for), drawn as a diamond tied to the COM shadow.
    const d = rec?.dcop?.[frame];
    const com = working && massFrac ? comOf(working, massFrac) : null;
    if (d && d[0] != null) {
      const [x, y] = d;
      const tie: [number, number, number][][] = com ? [[[com[0], com[1], 2], [x, y, 2]]] : [];
      lines([[[x - 45, y, 6], [x, y + 45, 6]], [[x, y + 45, 6], [x + 45, y, 6]], [[x + 45, y, 6], [x, y - 45, 6]], [[x, y - 45, 6], [x - 45, y, 6]], [[x, y, 0], [x, y, 70]], ...tie], dcopMat);
    }
  }
  function show() {
    figure.clear();
    drawFigure(figure, working ?? recordPose(frame), 0x1b1c1e, 1);
    if (selection.targets.length) figure.traverse((o) => {
      const m = o as THREE.Mesh;
      if (typeof m.userData?.j === "number" && selection.targets.includes(m.userData.j) && m.material instanceof THREE.MeshStandardMaterial) m.material.color.setHex(0xf1c21b);
    });
    // Ghosts are the neighbouring keyframes, not a motion trail: two faint
    // copies show where the pose comes from and goes to, and nothing when no
    // key is set (the moving figure is the motion).
    ghost.clear();
    for (const k of ghostKeys(keys.keys(), frame)) {
      const p = keys.get(k);
      if (p) drawFigure(ghost, p, 0x0f62fe, 0.12);
    }
    drawOverlay();
    render();
  }
  function getTotal() { return totalOverride ?? (rec?.keypoints as unknown[] | undefined)?.length ?? rec?.frames ?? 0; }
  function tick(ts: number) {
    if (!playing) return;
    const fps = rec?.fps ?? 30;
    if (!last) last = ts;
    const dt = ts - last;
    if (dt >= 1000 / fps && dragJ < 0) {
      last = ts;
      const total = getTotal();
      frame = loopFrame(frame, total, region ? [region.a, region.b] : loopRange);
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
      renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
      // Legacy: right-drag pans, so the context menu must not interrupt it.
      renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());
      window.addEventListener("resize", resize);
    },
    setRig(r) {
      jointNames = r.joints;
      massFrac = r.mass_fraction;
      skeleton = buildSkeleton(r);
      rigBaseMm = r.base_height_mm ?? 0;
      refreshScale();
      show();
    },
    load(b, id) { bundle = b; rec = b.records.find((r) => r.id === id) ?? b.records[0] ?? null; frame = 0; last = 0; totalOverride = null; keys.clear(); curves.clear(); refreshScale(); drawDeck(); refreshWorking(); if (working) keys.set(0, clonePose(working)); show(); },
    setFrame(i) { frame = Math.max(0, Math.min(Math.max(0, getTotal() - 1), i)); refreshWorking(); show(); },
    play() { if (playing || getTotal() < 2) return; playing = true; last = 0; raf = requestAnimationFrame(tick); },
    pause() { playing = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resize,
    setView: (name) => {
      const p = cameraFor(VIEW_PRESETS[name]);
      camera.position.set(...p.position);
      camera.up.set(...p.up);
      camera.lookAt(...p.target);
      // Hand the manual orbit the state the preset just showed.
      cam = camFrom([p.target[0], p.target[1], p.target[2]], p.position);
      show();
    },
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
    moveKey: (from, to) => {
      const moved = moveKeyFrame(keys, from, to, getTotal() - 1);
      if (!moved) return false;
      checkpoint("move key");
      keys.clear();
      for (const [f, p] of moved) keys.set(f, p);
      frame = to;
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
    insertFrame: () => {
      checkpoint("insert frame");
      replaceKeys(insertFrameKeys(keys, frame));
      if (region) region = shiftRegion(region, frame, 1);
      totalOverride = getTotal() + 1;
      refreshLoop(); refreshWorking(); show();
      return `inserted at ${frame} · ${getTotal()} frames`;
    },
    cutFrame: () => {
      const f = frame;
      if (getTotal() <= 2) return "the stage needs at least 2 frames";
      checkpoint("cut frame");
      replaceKeys(cutFrameKeys(keys, f));
      if (region) region = shiftRegion(region, f, -1);
      totalOverride = getTotal() - 1;
      frame = Math.min(frame, getTotal() - 1);
      refreshLoop(); refreshWorking(); show();
      return `cut ${f} · ${getTotal()} frames`;
    },
    repeatSpan: () => {
      if (!keys.size) return "no keys to repeat";
      const [a, b] = region ? [region.a, region.b] : loopRange ?? [Math.min(...keys.keys()), Math.max(...keys.keys())];
      checkpoint("repeat span");
      replaceKeys(repeatSpanKeys(keys, a, b));
      totalOverride = getTotal() + (b - a + 1);
      refreshLoop(); refreshWorking(); show();
      return `repeated ${a}–${b}`;
    },
    setRegion: (a, b) => {
      const r = regionOf(a, b, getTotal() - 1);
      region = r;
      return r ? `region ${r.a}–${r.b}` : "region cleared · handles need whole frames";
    },
    clearRegion: () => { region = null; },
    region: () => (region ? { ...region } : null),
    retime: (factor) => {
      const t = getTotal();
      const r = retimeKeys(keys, factor, t);
      if (r.total === t) return "retime is a no-op at this factor";
      checkpoint("retime");
      replaceKeys(r.keys);
      totalOverride = r.total;
      frame = Math.min(frame, r.total - 1);
      refreshLoop(); refreshWorking(); show();
      return `retimed · ${r.total} frames`;
    },
    setLength: (n) => {
      const t = Math.max(2, Math.min(600, Math.round(n) || getTotal()));
      if (t === getTotal()) return "length unchanged";
      const check = trimCheck(keys, t);
      if (!check.ok) return `cannot trim: a key sits at frame ${check.last}`;
      checkpoint("resize stage");
      totalOverride = t;
      frame = Math.min(frame, t - 1);
      refreshLoop(); refreshWorking(); show();
      return `${t} frames`;
    },
    nudgeJoint: (joint: number, axis: 0|1|2, delta: number) => {
      if (!working || !working[joint] || isLocked(selection, joint)) return;
      checkpoint(`nudge ${jointNames[joint] ?? joint}`, true);
      working[joint][axis] = (working[joint][axis] || 0) + delta;
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
    },
    setJoint: (joint: number, axis: 0|1|2, value: number) => {
      if (!working || !working[joint] || !Number.isFinite(value) || isLocked(selection, joint)) return;
      checkpoint(`set ${jointNames[joint] ?? joint}`, true);
      working[joint][axis] = value;
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
    },
    // One checkpoint for the whole pose, so undo returns the previous pose in
    // one step instead of unwinding joint by joint.
    applyPose: (entries) => {
      if (!working || !entries.length) return 0;
      checkpoint("apply pose");
      let n = 0;
      for (const [j, d] of entries) {
        const q = working[j];
        if (!q) continue;
        for (let a = 0; a < 3; a++) q[a] = (q[a] || 0) + (d[a] || 0);
        n++;
      }
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
      return n;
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
      working = mirrorPose(working, jointNames);
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
    },
    mirrorAll: () => {
      if (!keys.size) return "no keys to mirror";
      checkpoint("mirror all keys");
      replaceKeys(mirrorKeys(keys, jointNames));
      refreshWorking(); show();
      return `mirrored ${keys.size} keys`;
    },
    setSym: (on) => { symmetric = on; },
    setBrush: (n) => { brush = Math.max(0, Math.min(30, Math.floor(n) || 0)); },
    isSym: () => symmetric,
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
    exportCurves: () => [...curves.entries()],
    importKeys: (items, curveItems) => {
      if (!items.length) return 0;
      checkpoint("import keys");
      keys.clear();
      for (const k of items) keys.set(k.frame, k.pose.map((q) => q.slice()));
      // Restoring a record's edits restores its curves in the same checkpoint,
      // so one undo puts both back.
      if (curveItems) {
        curves.clear();
        for (const [j, c] of curveItems) curves.set(j, c);
      }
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
    // A reload keeps the undo steps, keys-only: the working pose is derived
    // from the frame on the first restore, so it is not stored twice.
    exportHistory: () => history.snapshot().map((e) => ({
      label: e.label,
      frame: e.state.frame,
      keys: [...e.state.keys.entries()].sort((a, b) => a[0] - b[0]).map(([f, p]) => ({ frame: f, pose: clonePose(p) })),
      ...(e.state.curves.size ? { curves: [...e.state.curves.entries()] as [number, CurveName][] } : {}),
    })),
    importHistory: (entries) => {
      if (!entries.length) return 0;
      history.hydrate(entries.map((e) => ({
        label: e.label,
        state: { keys: new Map(e.keys.map((k) => [k.frame, k.pose.map((q) => q.slice())])), curves: new Map(e.curves ?? []), working: null, frame: e.frame },
      })));
      return entries.length;
    },
    selected: () => selNow(),
    selectJoint: (j) => { selection = pick(selection, j); show(); },
    toggleJoint: (j) => { selection = pick(selection, j, true); show(); },
    // Legacy toggleLock: every target locked unlocks them, otherwise all lock.
    toggleLocks: () => {
      if (!selection.targets.length) return "select a joint first";
      const on = !selection.targets.every((j) => isLocked(selection, j));
      selection = toggleLocks(selection);
      const n = selection.targets.length;
      return `${on ? "locked" : "unlocked"} ${n} joint${n === 1 ? "" : "s"}`;
    },
    lockedJoints: () => selection.locks.slice(),
    selectedJoints: () => [...selection.targets],
    // Legacy curveFor: smooth is the default and clears the entry.
    setCurve: (name) => {
      if (!selection.targets.length) return "select a joint first";
      checkpoint("ease");
      for (const j of selection.targets) {
        if (name === null || name === "smooth") curves.delete(j);
        else curves.set(j, name);
      }
      refreshWorking();
      show();
      const n = selection.targets.length;
      return `ease ${name ?? "smooth"} · ${n} joint${n === 1 ? "" : "s"}`;
    },
    curveOf: (j) => curves.get(j),
    smoothSelected: () => {
      const sel = selNow();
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
      const sel = selNow();
      if (sel < 0) return "select a joint first";
      const lo = region ? region.a : loopRange ? loopRange[0] : 0;
      const hi = region ? region.b : loopRange ? loopRange[1] : getTotal() - 1;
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
