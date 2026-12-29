import * as THREE from "three";
import { spaceOf, type Bundle, type RecordItem, type Rig, type Space } from "../../../../packages/contracts/src/index";
import { createHistory, type HistoryEntry } from "./history";
import { comOf } from "./balance";
import { emptySelection, isClick, isLocked, pick, selectAt, toggleLocks, type Selection } from "./selection";
import { smoothKeys } from "./smooth";
import { plantRuns } from "./plant";
import { cutFrame as cutFrameKeys, insertFrame as insertFrameKeys, loopFrame, moveKey as moveKeyFrame, referenceFrames, referenceIndex, regionOf, repeatSpan as repeatSpanKeys, retimeKeys, shiftRegion, trimCheck } from "./frames";
import { mirrorKeys, mirrorPose } from "./mirror";
import { cameraFor, VIEW_PRESETS, type ViewName } from "./views";
import { tileCentre } from "./deck";
import type { Activation } from "./activation";
import { tweenPose, type CurveName } from "./easing";
import { ikPlan, ikSolve } from "./ik";
import { createSmplx } from "./smplx";
import { createMixamo } from "./mixamo";
import { bodyOf, type BodyRigId } from "./body";
import type { Humanoid } from "./humanoid";
import { createRigify } from "./rigify";
import { sameJointRows } from "./reference";
import { mirrorDeltas } from "./symmetry";
import { canPose, chainDeltas, depthDelta } from "./drag";
import { camFrom, camPosition, orbit, pan, zoom, type Cam } from "./camera";
import { brushSpan } from "./brush";
import { pinDeltas } from "./pin";
import { nearestDot, trailFrames, trailSpan, type Dot } from "./trails";
import { jointContacts } from "./contacts";
import { neutralFootprint } from "./footprint";
import { loadFigurine, moldTo, saveFigurine, validate, type Figurine } from "./figurine";
import { comTrack, flowTracks, leadAt, leadRuns, limbOf, type AnalyticsLayers, type FlowTrack, type LeadRun } from "./analytics";
import { laserDensity, latticeLevels, type LaserDensityId } from "./levels";
import { DEFAULT_PALETTE, hexToNum, type StagePalette } from "./palette";
import { gate as gate2d, torsoScale as torsoScale2d } from "./analytics2d";
import type { StageKey } from "./mechanismKeys";

// Keys-only undo snapshot, the serializable form of the stage's EditState.
export type HistorySnapshot = { label: string; frame: number; keys: { frame: number; pose: number[][] }[]; curves?: [number, CurveName][] };

export type Stage = {
  mount: (el: HTMLElement) => void;
  setRig: (rig: Rig) => void;
  load: (bundle: Bundle, id?: string) => void;
  setFrame: (i: number) => void;
  play: () => void;
  pause: () => void;
  // One pass from lo to hi, resolving when playback stops; the recorder's clock.
  playOnce: (lo: number, hi: number) => Promise<void>;
  // Playback rate multiplier on the record's own fps; 1 is real time.
  setSpeed: (s: number) => void;
  speed: () => number;
  // Playback frame shape: null fills the host, a ratio letterboxes the canvas
  // to that aspect inside it (16/9, 9/16) so the recorded stream exports it.
  setAspect: (ratio: number | null) => void;
  aspect: () => number | null;
  canvas: () => HTMLCanvasElement;
  resize: () => void;
  setView: (name: ViewName) => void;
  fit: () => void;
  // Fit the camera to every frame of the open motion, not only this pose, so
  // a floor move with the legs overhead stays in frame.
  fitMotion: () => void;
  // Append sampled keyframes after the open motion and extend the stage.
  appendMotion: (items: { frame: number; pose: number[][] }[], frames: number) => string;
  // CCTV: the same scene through four projections at once, each pane its own
  // camera (zoomable, pannable, reassignable) and focusable full-stage.
  setGrid: (on: boolean) => void;
  gridViews: () => ViewName[];
  setGridPane: (i: number, view: ViewName) => void;
  resetGridPane: (i: number) => void;
  setGridFocus: (i: number | null) => void;
  // Every drawn colour, per element; a partial update keeps the rest.
  setColors: (p: Partial<StagePalette>) => void;
  colors: () => StagePalette;
  // Dancer surface: joint points, the anatomical skeleton, the basic rigify
  // rig, or one of the SMPL-X templates.
  setBodyRig: (id: BodyRigId) => void;
  setSkeleton: (on: boolean) => void;
  // null follows the palette's body colour; a number overrides the skeleton.
  setSkeletonColor: (hex: number | null) => void;
  bodyRig: () => BodyRigId;
  // Muscle volumes from the plate's attributed limb shares; null is rest.
  setActivation: (a: Activation | null) => void;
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
  setGhostMove: (id: string | null) => void;
  setPeels: (n: number) => void;
  setGhosts: (prev: boolean, next: boolean) => void;
  setShowOrig: (on: boolean) => void;
  setTrail: (on: boolean) => void;
  isTrail: () => boolean;
  ghostPose: () => number[][] | null;
  setTween: (on: boolean) => void;
  isTween: () => boolean;
  setLoop: (on: boolean) => void;
  isLoop: () => boolean;
  resetPose: () => void;
  mirrorPose: () => void;
  mirrorAll: () => string;
  setSym: (on: boolean) => void;
  setBrush: (n: number) => void;
  setPoseMode: (on: boolean) => void;
  setSnapMm: (mm: number) => void;
  setSnapAxes: (axes: { x: boolean; y: boolean; z: boolean }) => void;
  isSym: () => boolean;
  copyKey: () => boolean;
  pasteKey: () => boolean;
  // 3D reference: another capture ghosted in amber, keyed at the playhead or
  // sampled into keys. "record" samples this record's own capture instead.
  keyReferencePose: () => string;
  keyMotion: (step: number, source: "record" | "reference") => string;
  // Replace the stage keys with server-generated mechanism keys (one undo step).
  replaceGenerated: (items: StageKey[], total: number) => string;
  exportKeys: () => { frame: number; pose: number[][] }[];
  // The full displayed trajectory with authored keys interpolated between
  // (what-you-see-is-solved); null when there are no keys or no 3D pose.
  bakedKeypoints: () => number[][][] | null;
  exportCurves: () => [number, CurveName][];
  importKeys: (items: { frame: number; pose: number[][] }[], curves?: [number, CurveName][]) => number;
  undo: () => string | null;
  redo: () => string | null;
  // [undo steps, redo steps] left in the stage history.
  historyDepth: () => [number, number];
  exportHistory: () => HistorySnapshot[];
  importHistory: (entries: HistorySnapshot[]) => number;
  clearHistory: () => void;
  selected: () => number;
  selectJoint: (j: number) => void;
  toggleJoint: (j: number) => void;
  toggleLocks: () => string;
  lockJoints: (js: number[]) => void;
  clearLocks: () => void;
  lockedJoints: () => number[];
  selectedJoints: () => number[];
  setCurve: (name: CurveName | null) => string;
  curveOf: (j: number) => CurveName | undefined;
  smoothSelected: () => string;
  plantSelected: () => string;
  // Figurine overlay: the molded point tree drawn on the stage, edited by drag.
  showFigurine: (on: boolean) => void;
  isFigurineShown: () => boolean;
  figurine: () => Figurine | null;
  refreshFigurine: () => void;
  // Analytics overlays: read-only layers over the record's own motion.
  setAnalytics: (v: Partial<AnalyticsLayers>) => void;
  analytics: () => AnalyticsLayers;
  // Laser lattice spacing: one density choice drives floor grid and level rings.
  setLaserDensity: (id: LaserDensityId) => void;
  laserDensity: () => LaserDensityId;
  // Floor plates: the 3x3 deck under the figure, toggled like any stage layer.
  setDeckVisible: (on: boolean) => void;
  deckVisible: () => boolean;
  setShadowVisible: (on: boolean) => void;
  shadowVisible: () => boolean;
  setTileVisible: (t: number, on: boolean) => void;
  tileVisible: (t: number) => boolean;
  // View compass: the camera's yaw/pitch so a corner rose can follow the view.
  cameraAngles: () => { yaw: number; pitch: number };
  // The selected record's space and the viewport projection switch: "2d" is
  // the flat orthographic view, "3d" the orbit. A 2D record never gains depth.
  space: () => Space;
  flat: () => boolean;
  setFlat: (on: boolean) => void;
  // The 2D drawing layer (keypoints, COCO bones, box, floor line) on its own
  // switch: the flat camera stays even when the drawing is hidden.
  setOverlay2d: (on: boolean) => void;
  // 2D gate verdict per frame and its coverage; null for a 3D record.
  gate2d: () => { ok: boolean[]; coverage: number } | null;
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

// The figure tree is rebuilt on every frame change, so materials and unit
// primitives are cached for the stage's lifetime: disposing a material evicts
// its compiled shader program, and recompiling every shader every frame was
// the playback cost. Cached resources are never disposed (see clearGroup).
const shared = new Set<THREE.BufferGeometry | THREE.Material>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function meshMat(color: number, opacity: number): THREE.MeshStandardMaterial {
  const k = `${color}:${opacity}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.55, metalness: 0.05 });
    matCache.set(k, m);
    shared.add(m);
  }
  return m;
}
// Bone material is the drawing's skeleton layer: unlit, so the chosen hex is
// the colour that paints, and depth-free, so the whole skeleton reads over the
// body volume — the same overlay rule the rigify layer follows.
const boneCache = new Map<string, THREE.MeshBasicMaterial>();
function boneMat(color: number, opacity: number): THREE.MeshBasicMaterial {
  const k = `${color}:${opacity}`;
  let m = boneCache.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, depthWrite: false });
    boneCache.set(k, m);
    shared.add(m);
  }
  return m;
}
// Joint knobs need one material per joint (selection recolours a single knob),
// so they are cached by joint index and reset to the body colour on every
// rebuild - a material left amber by the last selection must not stick.
const jointMats: THREE.MeshBasicMaterial[] = [];
function jointMat(i: number, color: number, opacity: number): THREE.MeshBasicMaterial {
  let m = jointMats[i];
  if (!m) {
    // Drawn through the SMPL-X body: the knobs are the editing affordances,
    // so a joint inside the torso must stay visible and grabbable. Unlit, so
    // the skeleton colour is the colour that paints.
    m = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false });
    jointMats[i] = m;
    shared.add(m);
  }
  m.color.setHex(color);
  m.transparent = opacity < 1;
  m.opacity = opacity;
  return m;
}
const sphereCache = new Map<string, THREE.SphereGeometry>();
function sphereGeo(r: number, ws: number, hs: number): THREE.SphereGeometry {
  const k = `${r}:${ws}:${hs}`;
  let g = sphereCache.get(k);
  if (!g) {
    g = new THREE.SphereGeometry(r, ws, hs);
    sphereCache.set(k, g);
    shared.add(g);
  }
  return g;
}
const lineMatCache = new Map<string, THREE.LineBasicMaterial>();
function lineMat(color: number, opacity = 1, over = false): THREE.LineBasicMaterial {
  const k = `${color}:${opacity}:${over}`;
  let m = lineMatCache.get(k);
  if (!m) {
    m = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: !over });
    lineMatCache.set(k, m);
    shared.add(m);
  }
  return m;
}
const basicMatCache = new Map<string, THREE.MeshBasicMaterial>();
function basicMat(color: number, depthTest = true, opacity = 1): THREE.MeshBasicMaterial {
  const k = `${color}:${depthTest}:${opacity}`;
  let m = basicMatCache.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest, depthWrite: opacity > 0 });
    basicMatCache.set(k, m);
    shared.add(m);
  }
  return m;
}

const UP3 = new THREE.Vector3(0, 1, 0);

// Figure proportions as fractions of stature. Render-only: the solver rig is
// rig.py's, and these give the drawn body the masses a person has (a skull, a
// ribcage, iliac wings) instead of reading every joint as one sphere.
const FIG = {
  skull: 0.055, vertebra: 0.0115, rib: 0.003, sternum: 0.0075,
  iliac: 0.022, sacrum: 0.024, palm: 0.011, finger: 0.0032,
} as const;
// The skull's face: eye sockets and the nasal cavity are drawn as near-black
// voids so the cranium reads as a head instead of a ball, in any bone colour.
const socketMat = new THREE.MeshBasicMaterial({ color: 0x101012, depthTest: false, depthWrite: false });
// Shaft radii (proximal, distal) per bone pair, base names without the side.
const BONE_R: Record<string, [number, number]> = {
  "chest-clavicle": [0.012, 0.008],
  "clavicle-shoulder": [0.008, 0.016],
  "shoulder-elbow": [0.019, 0.013],
  "elbow-wrist": [0.013, 0.008],
  "wrist-hand": [0.008, 0.007],
  "hip-knee": [0.025, 0.017],
  "knee-ankle": [0.017, 0.010],
  "ankle-heel": [0.010, 0.006],
  "ankle-toe": [0.010, 0.006],
};
const TRUNK = new Set(["pelvis", "spine", "chest", "neck"]);
const baseName = (n: string) => n.replace(/^[lr]_/, "");

// A bone as a knobby shaft: flared epiphyses at both ends, slim diaphysis, so a
// limb reads as bone rather than a capped cylinder.
// Bone shapes repeat frame to frame (a rigid segment barely changes length),
// so the lathe is cached like the unit spheres: disposing it every playback
// frame was the remaining per-frame allocation. The cache is bounded FIFO; an
// evicted lathe is retired, not disposed mid-build, because a mesh built last
// frame may still reference it - show() releases the retired ones once every
// group has been rebuilt.
const boneGeoCache = new Map<string, THREE.LatheGeometry>();
const boneGeoRetired: THREE.LatheGeometry[] = [];
const BONE_GEO_MAX = 2048;
function releaseRetiredBones() {
  for (const g of boneGeoRetired) g.dispose();
  boneGeoRetired.length = 0;
}
function boneGeometry(rA: number, rB: number, len: number): THREE.LatheGeometry {
  const k = `${rA.toFixed(2)}:${rB.toFixed(2)}:${len.toFixed(1)}`;
  const hit = boneGeoCache.get(k);
  if (hit) return hit;
  const cap = Math.max(3, Math.min(rA, rB) * 1.15);
  const pts: THREE.Vector2[] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(rA * Math.sin(t), -cap * Math.cos(t)));
  }
  pts.push(new THREE.Vector2(rA * 0.86, len * 0.18));
  pts.push(new THREE.Vector2(Math.min(rA, rB) * 0.5, len * 0.5));
  pts.push(new THREE.Vector2(rB * 0.86, len * 0.82));
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(rB * Math.cos(t), len + cap * Math.sin(t)));
  }
  const g = new THREE.LatheGeometry(pts, 12);
  shared.add(g);
  if (boneGeoCache.size >= BONE_GEO_MAX) {
    const oldest = boneGeoCache.keys().next().value!;
    const dead = boneGeoCache.get(oldest)!;
    shared.delete(dead);
    boneGeoCache.delete(oldest);
    boneGeoRetired.push(dead);
  }
  boneGeoCache.set(k, g);
  return g;
}

// Scratch vectors: boneMesh runs once per bone per figure per frame, and the
// two Vector3s it only used to compute a direction were pure GC churn.
const _boneA = new THREE.Vector3();
const _boneV = new THREE.Vector3();
function boneMesh(a: number[], b: number[], rA: number, rB: number, mat: THREE.Material): THREE.Mesh | null {
  const va = _boneA.set(a[0], a[1], a[2]);
  const v = _boneV.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = v.length();
  if (len < 0.001) return null;
  const mesh = new THREE.Mesh(boneGeometry(rA, rB, len), mat);
  mesh.position.copy(va);
  mesh.quaternion.setFromUnitVectors(UP3, v.normalize());
  return mesh;
}

// The visible dancer over the physics rig: a skull with a jaw as the facing
// cue, a vertebral column, a ribcage with a sternum, iliac wings around the
// sacrum, muscle masses over the limb bones (radius+ulna and tibia+fibula
// doubled), fingers and toes. Render-only; rig proportions stay in rig.py.
export function buildFigure(
  pose: number[][], skeleton: Bone[], jointNames: string[], bodyScale: number, color: number, opacity = 1, perJoint = false,
  boneColor = color, fleshOpacity = opacity,
): THREE.Group {
  const group = new THREE.Group();
  const H = 1750 * bodyScale;   // stature the fractions are of
  const f = (x: number) => x * H;
  const mat = meshMat(color, fleshOpacity);   // muscle and torso volumes
  const bone = boneMat(boneColor, opacity);   // the skeleton itself
  const at = (name: string) => {
    const i = jointNames.indexOf(name);
    return i >= 0 ? pose[i] ?? null : null;
  };
  const vec = (p: number[] | null) => (p ? new THREE.Vector3(p[0], p[1], p[2]) : null);
  const span = (a: number[] | null, b: number[] | null) =>
    a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 0;
  const unit = (v: THREE.Vector3, fallback: THREE.Vector3) =>
    v.lengthSq() > 1e-9 ? v.clone().normalize() : fallback.clone();
  const add = (g: THREE.Group, m: THREE.Mesh | null, name?: string) => {
    if (!m) return;
    if (name) m.name = name;
    g.add(m);
  };

  // Torso frame: up the spine, side across the hips, front from the feet. The
  // hip labels are viewer-relative in the solver data (l_hip sits on the
  // figure's right), so a cross product off them can point backwards; the
  // heel-to-toe line is the facing cue the data states directly.
  const chestV = vec(at("chest")), pelvisV = vec(at("pelvis")), neck = at("neck"), head = at("head");
  const up = chestV && pelvisV ? unit(chestV.clone().sub(pelvisV), new THREE.Vector3(0, 0, 1)) : new THREE.Vector3(0, 0, 1);
  const hipLv = vec(at("l_hip")), hipRv = vec(at("r_hip"));
  const sideRaw = hipLv && hipRv ? hipLv.clone().sub(hipRv) : new THREE.Vector3(1, 0, 0);
  sideRaw.addScaledVector(up, -sideRaw.dot(up));
  const side = unit(sideRaw, new THREE.Vector3(1, 0, 0));
  const toeLine = new THREE.Vector3();
  for (const [toe, heel] of [[at("l_toe"), at("l_heel")], [at("r_toe"), at("r_heel")]] as const) {
    const t = vec(toe), h = vec(heel);
    if (t && h) toeLine.add(t.sub(h));
  }
  toeLine.addScaledVector(up, -toeLine.dot(up));
  const front = unit(toeLine, unit(new THREE.Vector3().crossVectors(side, up), new THREE.Vector3(0, 1, 0)));
  const back = front.clone().negate();

  // Spine: a column of disc-shaped vertebrae, tapering from lumbar to cervical.
  const spineG = new THREE.Group(); spineG.name = "spine"; group.add(spineG);
  function vertebra(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, n: number) {
    const dir = b.clone().sub(a);
    if (dir.length() < 1) return;
    dir.normalize();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const r = r0 + (r1 - r0) * t;
      const m = new THREE.Mesh(sphereGeo(1, 10, 8), bone);
      m.position.copy(a).lerp(b, t);
      m.quaternion.setFromUnitVectors(UP3, dir);
      m.scale.set(r * 1.3, r * 0.62, r * 1.05);
      spineG.add(m);
    }
  }
  const spinePts = [pelvisV, vec(at("spine")), chestV, vec(neck)].filter((v): v is THREE.Vector3 => !!v);
  for (let s = 0; s + 1 < spinePts.length; s++) {
    const a = spinePts[s], b = spinePts[s + 1];
    const r = f(FIG.vertebra) * (1.2 - 0.5 * s / Math.max(1, spinePts.length - 2));
    vertebra(a, b, r, r * 0.92, Math.max(2, Math.round(a.distanceTo(b) / f(0.024))));
  }
  if (neck && head) vertebra(new THREE.Vector3(...neck), new THREE.Vector3(...head), f(FIG.vertebra) * 0.62, f(FIG.vertebra) * 0.5, 3);

  // Ribcage: elliptic rib pairs between the spine and a sternum, in the torso's
  // own frame so the cage follows the body into any freeze.
  const ribG = new THREE.Group(); ribG.name = "ribcage"; group.add(ribG);
  if (chestV && neck) {
    const c = chestV.clone().lerp(new THREE.Vector3(...neck), 0.38);
    const halfH = span(at("chest"), neck) * 0.62;
    const shoulders = span(at("l_shoulder"), at("r_shoulder")) || f(0.259);
    const halfW = shoulders * 0.42;
    const halfD = halfW * 0.62;
    for (let i = 0; i < 8; i++) {
      const u = -1 + (i / 7) * 2;                       // -1 bottom, +1 top
      const h = u * halfH * 0.94;
      const w = halfW * (1 - 0.2 * u * u) * (1 - 0.12 * Math.max(0, u));
      const d = halfD * (1 - 0.16 * u * u);
      for (const s of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 8; k++) {
          const th = (k / 8) * Math.PI;                 // back -> side -> front
          // Real ribs slope down toward the sternum; the drop is 0 at the
          // spine and deepest at the front, so the cage reads anatomical.
          const drop = halfH * 0.2 * (1 - Math.cos(th)) * 0.5;
          pts.push(c.clone()
            .addScaledVector(up, h - drop)
            .addScaledVector(side, s * w * Math.sin(th))
            .addScaledVector(back, d * Math.cos(th)));
        }
        ribG.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, f(FIG.rib), 5, false), bone));
      }
    }
    const lo = c.clone().addScaledVector(front, halfD * 0.9).addScaledVector(up, -halfH * 0.7);
    const hi = c.clone().addScaledVector(front, halfD * 0.82).addScaledVector(up, halfH * 0.5);
    add(ribG, boneMesh([lo.x, lo.y, lo.z], [hi.x, hi.y, hi.z], f(FIG.sternum), f(FIG.sternum) * 0.75, bone), "sternum");
  }

  // Pelvis: two iliac wings from the sacrum out to the hip joints, plus sacrum.
  const pelvisG = new THREE.Group(); pelvisG.name = "pelvis"; group.add(pelvisG);
  if (pelvisV && hipLv && hipRv) {
    for (const hip of [hipLv, hipRv]) {
      const axis = hip.clone().sub(pelvisV);
      const len = axis.length();
      if (len < 1) continue;
      const wing = new THREE.Mesh(sphereGeo(1, 14, 10), bone);
      wing.position.copy(pelvisV).lerp(hip, 0.45).addScaledVector(up, f(0.018));
      wing.quaternion.setFromUnitVectors(UP3, axis.normalize());
      wing.scale.set(f(FIG.iliac), len * 0.5, f(FIG.iliac) * 0.62);
      pelvisG.add(wing);
    }
    const sacrum = new THREE.Mesh(sphereGeo(1, 12, 8), bone);
    sacrum.position.copy(pelvisV);
    sacrum.quaternion.setFromUnitVectors(UP3, up);
    sacrum.scale.set(f(FIG.sacrum) * 0.9, f(FIG.sacrum), f(FIG.sacrum) * 0.7);
    pelvisG.add(sacrum);
    // The ring: both hip sockets close into a pubic arch below and in front of
    // the sacrum, so the pelvis reads as a bowl instead of two loose wings.
    const pubic = pelvisV.clone().addScaledVector(up, -f(0.072)).addScaledVector(front, f(0.05));
    for (const hip of [hipLv, hipRv]) {
      add(pelvisG, boneMesh([hip.x, hip.y, hip.z], [pubic.x, pubic.y, pubic.z], f(0.009), f(0.007), bone));
    }
  }

  // Skull: cranium up the neck axis, jaw as the front cue.
  const skullG = new THREE.Group(); skullG.name = "skull"; group.add(skullG);
  if (head) {
    const hv = new THREE.Vector3(...head);
    const hUp = neck ? hv.clone().sub(new THREE.Vector3(...neck)) : up.clone();
    const hq = new THREE.Quaternion().setFromUnitVectors(UP3, unit(hUp, up));
    const r = f(FIG.skull);
    const cranium = new THREE.Mesh(sphereGeo(1, 18, 14), bone);
    cranium.position.copy(hv).addScaledVector(unit(hUp, up), r * 0.3);
    cranium.quaternion.copy(hq);
    cranium.scale.set(r * 0.94, r * 1.08, r);
    skullG.add(cranium);
    const jaw = new THREE.Mesh(sphereGeo(1, 12, 8), bone);
    jaw.name = "jaw";
    jaw.position.copy(hv).addScaledVector(unit(hUp, up), -r * 0.55).addScaledVector(front, r * 0.42);
    jaw.quaternion.copy(hq);
    jaw.scale.set(r * 0.66, r * 0.4, r * 0.56);
    skullG.add(jaw);
    // Eye sockets and the nasal cavity mark the face: near-black voids painted
    // last, so the skull reads as a head in front of the bone colour.
    for (const s of [-1, 1]) {
      const socket = new THREE.Mesh(sphereGeo(1, 10, 8), socketMat);
      socket.position.copy(hv)
        .addScaledVector(unit(hUp, up), r * 0.16)
        .addScaledVector(front, r * 0.9)
        .addScaledVector(side, s * r * 0.32);
      socket.quaternion.copy(hq);
      socket.scale.set(r * 0.2, r * 0.22, r * 0.14);
      socket.renderOrder = 5;
      skullG.add(socket);
    }
    const nasal = new THREE.Mesh(sphereGeo(1, 8, 6), socketMat);
    nasal.position.copy(hv).addScaledVector(unit(hUp, up), -r * 0.12).addScaledVector(front, r * 0.95);
    nasal.quaternion.copy(hq);
    nasal.scale.set(r * 0.1, r * 0.16, r * 0.1);
    nasal.renderOrder = 5;
    skullG.add(nasal);
  }

  // Limbs: one bone per edge, doubled where the real limb is two bones.
  const limbsG = new THREE.Group(); limbsG.name = "limbs"; group.add(limbsG);
  for (const { a, b } of skeleton) {
    const na = jointNames[a] ?? "", nb = jointNames[b] ?? "";
    const pa = pose[a], pb = pose[b];
    if (!pa || !pb) continue;
    if (TRUNK.has(na) && TRUNK.has(nb)) continue;              // the spine above
    if (na === "neck" && nb === "head") continue;              // the skull above
    if (baseName(na) === "pelvis" && baseName(nb).includes("hip")) continue; // a socket, not a bone
    const [rA, rB] = BONE_R[`${baseName(na)}-${baseName(nb)}`] ?? [0.012, 0.010];
    const paired = (baseName(na) === "elbow" && baseName(nb) === "wrist")
      || (baseName(na) === "knee" && baseName(nb) === "ankle");
    if (!paired) {
      add(limbsG, boneMesh(pa, pb, f(rA), f(rB), bone), `bone:${na}-${nb}`);
      continue;
    }
    const v = new THREE.Vector3(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]);
    // The pair straddles the joint's hinge, not world up: the hinge axis is the
    // cross of the segment into the joint and the paired segment, so radius and
    // ulna (or tibia and fibula) stay in the limb's own plane on both sides.
    const parent = at(baseName(na) === "knee" ? na.replace(/knee/, "hip") : na.replace(/elbow/, "shoulder"));
    const hinge = new THREE.Vector3();
    if (parent) {
      hinge.crossVectors(
        new THREE.Vector3(pa[0] - parent[0], pa[1] - parent[1], pa[2] - parent[2]),
        v,
      );
    }
    if (hinge.lengthSq() < 1e-6) hinge.copy(side);
    const across = unit(hinge, side).multiplyScalar(Math.min(rA, rB) * 0.7 * H);
    for (const s of [-1, 1]) {
      const o = across.clone().multiplyScalar(s);
      // The pair converges at the far joint, so the ankle or wrist stays one
      // knob instead of a forked stump.
      const tip = o.clone().multiplyScalar(0.25);
      add(limbsG, boneMesh(
        [pa[0] + o.x, pa[1] + o.y, pa[2] + o.z],
        [pb[0] + tip.x, pb[1] + tip.y, pb[2] + tip.z],
        f(rA) * 0.55, f(rB) * 0.55, bone), `bone:${na}-${nb}:${s}`);
    }
  }

  // Muscle masses: a tapered volume over each limb bone and the neck, so the
  // figure reads as a body with a skeleton inside it instead of loose sticks.
  // Radii are stature fractions of a person's limb girths; the joint knobs and
  // epiphyses stay proud of them.
  const MUSCLE: Record<string, [number, number]> = {
    "shoulder-elbow": [0.023, 0.016],
    "elbow-wrist": [0.017, 0.010],
    "hip-knee": [0.032, 0.018],
    "knee-ankle": [0.021, 0.009],
  };
  const musclesG = new THREE.Group(); musclesG.name = "muscles"; group.add(musclesG);
  for (const { a, b } of skeleton) {
    const na = jointNames[a] ?? "", nb = jointNames[b] ?? "";
    const pa = pose[a], pb = pose[b];
    const m = MUSCLE[`${baseName(na)}-${baseName(nb)}`];
    if (!m || !pa || !pb) continue;
    add(musclesG, boneMesh(pa, pb, f(m[0]), f(m[1]), mat), `muscle:${na}-${nb}`);
  }
  if (neck && head) add(musclesG, boneMesh(neck, head, f(0.017), f(0.013), mat), "muscle:neck");
  // Torso: one shell under the ribs from pelvis to neck, so the ribcage reads
  // as surface detail on a body and the waist has width.
  if (pelvisV && neck) {
    const shoulders = span(at("l_shoulder"), at("r_shoulder")) || f(0.23);
    const torso = new THREE.Mesh(sphereGeo(1, 20, 14), mat);
    torso.position.copy(pelvisV).lerp(new THREE.Vector3(...neck), 0.5);
    torso.quaternion.setFromUnitVectors(UP3, up);
    torso.scale.set(shoulders * 0.36, span(at("pelvis"), neck) * 0.55, shoulders * 0.21);
    torso.name = "torso";
    musclesG.add(torso);
  }
  for (const sh of [at("l_shoulder"), at("r_shoulder")]) {
    if (!sh) continue;
    const deltoid = new THREE.Mesh(sphereGeo(f(0.028), 12, 10), mat);
    deltoid.position.set(sh[0], sh[1], sh[2]);
    musclesG.add(deltoid);
  }

  // Hands: a palm plus four digits, fanned around the wrist-hand axis.
  for (const [wr, hnd] of [["l_wrist", "l_hand"], ["r_wrist", "r_hand"]] as const) {
    const w = at(wr), h = at(hnd);
    if (!w || !h) continue;
    const d = new THREE.Vector3(h[0] - w[0], h[1] - w[1], h[2] - w[2]);
    if (d.lengthSq() < 1e-9) continue;
    d.normalize();
    const fan = unit(new THREE.Vector3(0, 0, 1).cross(d), new THREE.Vector3(1, 0, 0));
    const palm = new THREE.Mesh(sphereGeo(1, 10, 8), mat);
    palm.position.set(h[0], h[1], h[2]);
    palm.quaternion.setFromUnitVectors(UP3, d);
    palm.scale.set(f(FIG.palm), f(FIG.palm) * 1.3, f(FIG.palm) * 0.55);
    limbsG.add(palm);
    for (let i = 0; i < 4; i++) {
      const dir = d.clone().addScaledVector(fan, (i - 1.5) * 0.4).normalize();
      const tip = new THREE.Vector3(h[0], h[1], h[2]).addScaledVector(dir, f(0.03));
      add(limbsG, boneMesh(h, [tip.x, tip.y, tip.z], f(FIG.finger), f(FIG.finger) * 0.6, bone));
    }
  }

  // Feet: the ankle bones above are the rig's own, but on the floor three
  // hairline digits vanish at stage distance. One skeletal foot per side: a
  // sole line, the calcaneus mass behind the ankle, a metatarsal fan from the
  // midfoot to the toe bases and phalanges past the toe joint.
  for (const [hel, toe] of [["l_heel", "l_toe"], ["r_heel", "r_toe"]] as const) {
    const hl = at(hel), t = at(toe);
    if (!hl || !t) continue;
    add(musclesG, boneMesh(hl, t, f(0.013), f(0.008), mat));
    const heelV = new THREE.Vector3(hl[0], hl[1], hl[2]);
    const toeV = new THREE.Vector3(t[0], t[1], t[2]);
    const axis = toeV.clone().sub(heelV);
    if (axis.lengthSq() < 1e-9) continue;
    axis.normalize();
    const across = unit(new THREE.Vector3(0, 0, 1).cross(axis), side);
    add(limbsG, boneMesh(hl, t, f(0.008), f(0.0045), bone), `sole:${hel}`);
    const calc = new THREE.Mesh(sphereGeo(1, 10, 8), bone);
    calc.position.copy(heelV).addScaledVector(axis, f(0.012));
    calc.quaternion.setFromUnitVectors(UP3, axis);
    calc.scale.set(f(0.014), f(0.026), f(0.012));
    calc.name = `calcaneus:${hel}`;
    limbsG.add(calc);
    const mid = heelV.clone().lerp(toeV, 0.4);
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) / 2;              // -1..1 across the foot
      const spread = across.clone().multiplyScalar(u * f(0.013));
      const base = toeV.clone().addScaledVector(axis, -f(0.014)).add(spread);
      add(limbsG, boneMesh(
        [mid.x + spread.x * 0.35, mid.y + spread.y * 0.35, mid.z + spread.z * 0.35],
        [base.x, base.y, base.z], f(0.0052), f(0.0038), bone), `meta:${hel}:${i}`);
      const tip = base.clone().addScaledVector(axis, f(0.018) - Math.abs(u) * f(0.003));
      add(limbsG, boneMesh([base.x, base.y, base.z], [tip.x, tip.y, tip.z], f(0.004), f(0.0028), bone), `phal:${hel}:${i}`);
    }
  }

  // Joint knobs: the pick targets, so every joint keeps one mesh of its own
  // (a shared material would highlight the whole body on a single selection).
  const jointsG = new THREE.Group(); jointsG.name = "joints"; group.add(jointsG);
  for (let i = 0; i < pose.length; i++) {
    const p = pose[i];
    if (!p) continue;
    const joint = new THREE.Mesh(
      sphereGeo((JOINT_R[jointNames[i] ?? ""] ?? 16) * bodyScale, 12, 10),
      perJoint ? jointMat(i, boneColor, opacity) : boneMat(boneColor, opacity),
    );
    joint.position.set(p[0], p[1], p[2]);
    joint.userData.j = i;
    jointsG.add(joint);
  }
  // Bones paint last in the opaque pass, so a body volume can never bury them;
  // the joint knobs sit above the bones for the same reason.
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.material === bone) m.renderOrder = 3;
    else if (typeof m.userData?.j === "number") m.renderOrder = 4;
  });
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
export { tileCentre } from "./deck";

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
  // The palette as strings (the UI's truth) and as numbers (the renderer's).
  let palette: StagePalette = { ...DEFAULT_PALETTE };
  const C = Object.fromEntries(
    (Object.keys(DEFAULT_PALETTE) as (keyof StagePalette)[]).map((k) => [k, hexToNum(DEFAULT_PALETTE[k])]),
  ) as Record<keyof StagePalette, number>;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 30000);
  camera.position.set(0, 2200, 1400);
  camera.up.set(0, 0, 1);
  camera.lookAt(0, 0, 850);
  // 2D records are pixels, not millimetres: they get their own orthographic
  // camera aimed straight at the z=0 plane, and a flat drawing one world unit
  // per pixel (y flipped, image y is down). The 3D pose math never sees them.
  const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10000);
  flatCam.position.set(0, 0, 5000);
  flatCam.up.set(0, 1, 0);
  flatCam.lookAt(0, 0, 0);
  let flatFrame = { cx: 0, cy: 0, halfH: 1 };
  // Flat-view controls: an orthographic drawing pans and zooms like a 2D
  // canvas, so a drag never orbits a camera that is not the one on screen.
  let flatZoom = 1;
  const flatPan = { x: 0, y: 0 };
  // Legacy orbit state: yaw/pitch/dist around a target, z-up. Presets and
  // manual orbit share it, so a drag after a preset continues from what
  // you see instead of snapping somewhere else.
  let cam: Cam = camFrom([0, 0, 850], [0, 2200, 1400]);
  let grid = false;
  // Four CCTV panes, each an independent camera over the shared scene: a view
  // name plus orbit state, so a pane can be zoomed, panned or reassigned
  // without touching the others. Focus renders one pane full-stage.
  const GRID_VIEWS: ViewName[] = ["track", "front", "side", "plan"];
  type GridPane = { view: ViewName; cam: Cam };
  function presetCam(v: ViewName): Cam {
    const p = cameraFor(VIEW_PRESETS[v]);
    return camFrom([p.target[0], p.target[1], p.target[2]], p.position);
  }
  const gridPanes: GridPane[] = GRID_VIEWS.map((view) => ({ view, cam: presetCam(view) }));
  const gridCams = GRID_VIEWS.map(() => new THREE.PerspectiveCamera(40, 1, 10, 30000));
  let gridFocus: number | null = null;
  function aimGrid(w: number, h: number) {
    gridPanes.forEach((pane, i) => {
      const c = gridCams[i];
      c.position.set(...camPosition(pane.cam));
      c.up.set(0, 0, 1);
      c.lookAt(...pane.cam.target);
      c.aspect = w / h;
      c.updateProjectionMatrix();
    });
  }
  let orb: { x: number; y: number; pan: boolean } | null = null;
  // A press inside a CCTV pane orbits or pans exactly that pane.
  let gridDrag: { i: number; x: number; y: number; pan: boolean } | null = null;
  // Touch: two pointers mean pinch-zoom, not a drag. The map is by pointer id
  // because a second finger must reinterpret the gesture mid-drag, never orbit.
  const touches = new Map<number, { x: number; y: number }>();
  let pinchSpan: number | null = null;
  // Which pane a pointer is over; focus turns every event into that pane.
  function paneAt(ev: { clientX: number; clientY: number }): number {
    if (gridFocus !== null) return gridFocus;
    const r = renderer.domElement.getBoundingClientRect();
    const x = (ev.clientX - r.left) / Math.max(1, r.width);
    const y = (ev.clientY - r.top) / Math.max(1, r.height);
    return (y < 0.5 ? 0 : 2) + (x < 0.5 ? 0 : 1);
  }
  // Pointer-down position: legacy's 5 px slop decides click vs drag on up.
  let downX = 0;
  let downY = 0;
  function applyCam() {
    camera.position.set(...camPosition(cam));
    camera.up.set(0, 0, 1);
    camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
    announceCam();
  }
  // The compass is a UI rose, so the stage publishes the view angles instead of
  // drawing text in WebGL; every camera change goes through here or setView.
  function announceCam() {
    window.dispatchEvent(new CustomEvent("bf:camera", { detail: { yaw: cam.yaw, pitch: cam.pitch } }));
  }
  scene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const dir = new THREE.DirectionalLight(0xffffff, 0.75);
  dir.position.set(600, -800, 1600);
  scene.add(dir);

  const deck = new THREE.Group();
  const figure = new THREE.Group();
  const ghost = new THREE.Group();
  const marks = new THREE.Group();
  // The figurine point tree is its own overlay: it is authored independently of
  // the solved 25-joint body and must never be swept up by figure rebuilds.
  const figurineG = new THREE.Group();
  // Analytics splits in two: trails change only with the record or a toggle,
  // markers move every frame, so playback never rebuilds a 4000-point buffer.
  const anaG = new THREE.Group();
  const anaM = new THREE.Group();
  // Laser lattice is measured light: static per record, so it lives apart
  // from the per-frame marks and the trails.
  const laserG = new THREE.Group();
  const gimbalG = new THREE.Group();
  const shadowG = new THREE.Group();
  // SMPL-X body: the human surface over the solver joints. It is posed, never
  // rebuilt, so it lives outside the per-frame figure tree; the primitive
  // figure stays underneath as the pick rig with only its joint knobs drawn.
  const bodyG = new THREE.Group();
  // SMPL-X is Y-up; the stage is Z-up-mm. toSmplx maps stage (x,y,z) to
  // (x, z, -y), so its inverse is +90deg about X: (x, y, z) -> (x, -z, y).
  bodyG.rotation.x = Math.PI / 2;
  let bodyRig: BodyRigId = "skeleton";
  // The skeleton overlay is independent of the rig choice: it can be read over
  // any body surface, and toggled off when the surface alone is the question.
  let skeletonOn = true;
  // The mounted body is keyed "<kind>:<model>"; the default is the neutral
  // SMPL-X template, hidden until its rig id is chosen.
  let bodyKey = "smplx:neutral";
  let body: Humanoid = createSmplx(C.skin, 1);
  bodyG.add(body.mesh);
  // Basic rig: the same pose as a plain bone-and-point skeleton.
  const rigify = createRigify(C.body, C.skin);
  rigify.group.visible = false;
  scene.add(deck, shadowG, marks, ghost, figure, figurineG, anaG, anaM, laserG, gimbalG, bodyG, rigify.group);
  // 2D drawing layer: keypoints, COCO bones, detector box and floor line.
  const flatG = new THREE.Group();
  scene.add(flatG);

  let bundle: Bundle | null = null;
  let rec: RecordItem | null = null;
  // The record's own space, and which projection the viewport shows. The
  // switch changes the projection, never the data: a 2D record stays 2D.
  let space: Space = "3d";
  let flatView = false;
  // Gate verdict per frame, computed once per record from geometry only.
  let gateOk: boolean[] | null = null;
  // The user's floor-plate preference; 2D hides it whatever the preference.
  let deckOn = true;
  let shadowOn = true;
  let tileOn = Array(9).fill(true) as boolean[];
  const tileMeshes: THREE.Mesh[] = [];
  let massFrac: number[] | undefined;
  let frame = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  let stepAcc = 0;
  // Playback rate on the record's own clock; 1 is real time.
  let speed = 1;
  // Playback frame shape: null fills the host, a ratio letterboxes it.
  let aspectRatio: number | null = null;
  // A one-shot stop frame for recording; null means the normal loop.
  let stopAt: number | null = null;
  let stopResolve: (() => void) | null = null;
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
  // Figurine overlay state: off by default, loaded from its store when shown.
  let figOn = false;
  let fig: Figurine | null = null;
  let dragFig: string | null = null;
  let loopRange: [number, number] | null = null;
  // The user-set region (legacy `S.region`): Repeat prefers it over the loop
  // range, so a phrase can be repeated without re-keying its ends.
  let region: { a: number; b: number } | null = null;
  // Timeline edits change the length even though the record is read-only.
  let totalOverride: number | null = null;
  // Reference overlays (legacy's ghost controls): another move wired at this
  // frame, the frames around the playhead, and the record before edits.
  let ghostId: string | null = null;
  let peels = 0;
  // Blue ghost layer split by direction: the previous key pose and the next
  // one toggle independently, and the onion peels follow their side. Both off
  // by default; the amber reference ghost and grey orig pose have own controls.
  let ghostPrev = false;
  let ghostNext = false;
  // Motion trail: dots along the interpolation between the neighbouring keys,
  // for the selected (or dragged) joints, so the next key is trackable in 3D.
  let trail = true;
  let showOrig = false;
  // Analytics: record-level tracks computed once per record, then drawn.
  let ana: AnalyticsLayers = { com: false, lead: false, flow: false, grid: false, gimbal: false };
  let laserId: LaserDensityId = "normal";
  let anaData: { key: RecordItem | null; com: number[][]; flow: FlowTrack[]; runs: LeadRun[] } = { key: null, com: [], flow: [], runs: [] };
  function ghostRecord(): RecordItem | null {
    if (!ghostId || !bundle) return null;
    const g = bundle.records.find((r) => r.id === ghostId);
    return g && g !== rec ? g : null;
  }
  function ghostPose(): number[][] | null {
    const g = ghostRecord();
    const k = g?.keypoints as number[][][] | undefined;
    if (!g || !k?.length) return null;
    // The ghost is drawn by the figure code of the selected record's space:
    // a 2D reference never becomes a 3D pose, and rows are matched by index.
    if (spaceOf(g) !== space || !sameJointRows(rec, g)) return null;
    // The ghost is a reference clip with its own fps: it plays at the stage's
    // clock by time, so the amber pose is the one the reference would show.
    return k[referenceIndex(frame, rec?.fps ?? g?.fps ?? 60, k.length, g?.fps ?? rec?.fps ?? 60)] ?? null;
  }
  // A reference is usable only when both sides are 3D and describe the same
  // joints in the same order: a pose is keyed by row index, never remapped.
  function referenceRows(): { rows: number[][][]; fps: number } | null {
    const g = ghostRecord();
    const k = g?.keypoints as number[][][] | undefined;
    if (!g || !k?.length || space !== "3d" || spaceOf(g) === "2d" || !sameJointRows(rec, g)) return null;
    return { rows: k, fps: g.fps ?? rec?.fps ?? 60 };
  }
  function refreshLoop() {
    if (loopRange) loopRange = keys.size >= 2 ? [Math.min(...keys.keys()), Math.max(...keys.keys())] : null;
  }

  // A palette change is a redraw, not a rebuild: materials are cached by
  // colour, so the new hex lands in fresh cached materials and every layer
  // that reads C at draw time picks it up. The old ones stay cached (bounded
  // by how many colours a session tries) rather than risk disposing a
  // material still referenced by the scene.
  // The skeleton's own colour is independent of the palette once overridden:
  // the control offers the drawing's colours (null) or one custom hex. The
  // default is a bright cyan, so the bones read over any body in either theme.
  const DEFAULT_BONE = 0x18a0fb;
  let skeletonOverride: number | null = null;
  const skeletonTint = () => skeletonOverride ?? DEFAULT_BONE;
  function applySkeletonColor() {
    rigify.setColor(skeletonTint());
  }
  function setSkeletonColor(hex: number | null) {
    skeletonOverride = hex;
    applySkeletonColor();
    show();
  }

  function setPalette(p: Partial<StagePalette>) {
    palette = { ...palette, ...p };
    for (const k of Object.keys(C) as (keyof StagePalette)[]) C[k] = hexToNum(palette[k]);
    (body.mesh.material as THREE.MeshStandardMaterial).color.setHex(C.skin);
    applySkeletonColor();
    rigify.setSkin(C.skin);
    drawDeck();
    drawFigurine();
    refreshAnalytics();
    show();
  }

  // The SMPL-X model is a template swap, not a rebuild: same bones, same skin
  // indices, so only the geometry and the rest shape change.
  let activation: Activation | null = null;
  function setActivation(a: Activation | null) {
    activation = a;
    rigify.setActivation(a);
  }
  // A translucent body turns a mesh rig into an X-ray mannequin: the skeleton
  // overlay reads through the volume instead of fighting it for depth.
  const XRAY = 0.42;
  function setBodyOpacity(opacity: number) {
    const mat = body.mesh.material as THREE.MeshStandardMaterial;
    mat.transparent = opacity < 1;
    mat.opacity = opacity;
    mat.depthWrite = opacity >= 1;
  }
  function setBodyRig(id: BodyRigId) {
    bodyRig = id;
    const src = bodyOf(id);
    bodyG.visible = src !== null;
    // The skeleton layer overlays every rig except the Skeleton surface, where
    // the anatomical figure is already the skeleton; the mannequin is rigify only.
    rigify.group.visible = (skeletonOn || id === "rigify") && id !== "skeleton";
    rigify.setMuscles(id === "rigify");
    rigify.setSkeleton(skeletonOn && id !== "skeleton");
    rigify.setActivation(activation);
    const key = src ? `${src.kind}:${src.model}` : "";
    if (src && key !== bodyKey) {
      bodyKey = key;
      bodyG.remove(body.mesh);
      body.mesh.geometry.dispose();
      (body.mesh.material as THREE.Material).dispose();
      body = src.kind === "mixamo" ? createMixamo(C.skin, 1, src.model) : createSmplx(C.skin, 1, src.model);
      bodyG.add(body.mesh);
    }
    setBodyOpacity(id === "skeleton" ? 1 : skeletonOn && src !== null ? XRAY : 1);
    show();
  }

  function setSkeleton(on: boolean) {
    skeletonOn = on;
    rigify.setSkeleton(on && bodyRig !== "skeleton");
    rigify.group.visible = (on || bodyRig === "rigify") && bodyRig !== "skeleton";
    setBodyOpacity(bodyRig === "skeleton" ? 1 : on && bodyG.visible ? XRAY : 1);
    show();
  }

  function drawDeck() {
    deck.clear();
    tileMeshes.length = 0;
    const hardware = bundle?.deck_mm ?? 904;
    const pitch = bundle?.tile_pitch_mm ?? 300;
    // The plate is the neutral stance's orthogonal projection, never a motion
    // extreme; it is redrawn only on load, so motion cannot resize it. The 3x3
    // grid stays the hardware tile layout the force overlay maps onto.
    const fp = space === "3d" ? neutralFootprint(rec?.keypoints as number[][][] | undefined) : null;
    const side = fp?.sideMm ?? hardware;
    const [cx, cy] = fp?.centerMm ?? [0, 0];
    const half = side / 2;
    const grid = new THREE.GridHelper(hardware, 3, C.deckGrid, C.deckCell);
    grid.rotation.x = Math.PI / 2;
    deck.add(grid);
    const borderGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(cx - half, cy - half, 0), new THREE.Vector3(cx + half, cy - half, 0),
      new THREE.Vector3(cx + half, cy + half, 0), new THREE.Vector3(cx - half, cy + half, 0),
      new THREE.Vector3(cx - half, cy - half, 0),
    ]);
    deck.add(new THREE.Line(borderGeo, new THREE.LineBasicMaterial({ color: C.deckBorder })));
    for (let t = 0; t < 9; t++) {
      const [tx, ty] = tileCentre(t, pitch);
      const tile = new THREE.Mesh(
        new THREE.PlaneGeometry(pitch - 4, pitch - 4),
        new THREE.MeshBasicMaterial({ color: C.deckPlate, transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
      );
      tile.position.set(tx, ty, -1);
      tile.visible = tileOn[t] !== false;
      tile.userData.tile = t;
      tileMeshes.push(tile);
      deck.add(tile);
    }
    // Keep the full footprint plate as a faint base.
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(side, side),
      new THREE.MeshBasicMaterial({ color: C.deckPlate, transparent: true, opacity: 0.06, side: THREE.DoubleSide }),
    );
    plate.position.set(cx, cy, -2);
    deck.add(plate);
  }

  function recordPose(frameIndex: number): number[][] | null {
    const k = rec?.keypoints as number[][][] | undefined;
    if (!k || !k.length) return null;
    const i = Math.max(0, Math.min(k.length - 1, frameIndex));
    return k[i] ?? null;
  }
  function clonePose(p: number[][]): number[][] { return p.map((q) => q.slice()); }
  function poseAt(i: number, forceTween = false): number[][] | null {
    const exact = keys.get(i);
    if (exact) return clonePose(exact);
    if ((!tween && !forceTween) || keys.size < 2) return recordPose(i);
    // One pass, no per-frame sort or spread: playback calls this every frame.
    // lo/hi bracket i; prev/next are the second neighbours the tangent needs.
    let lo = -1, hi = -1, prev = -1, next = -1;
    for (const k of keys.keys()) {
      if (k <= i) {
        if (k > lo) { prev = lo; lo = k; }
        else if (k > prev) prev = k;
      } else if (hi < 0 || k < hi) {
        next = hi; hi = k;
      } else if (next < 0 || k < next) next = k;
    }
    if (lo < 0 || hi < 0) return recordPose(i);
    const a = keys.get(lo)!, b = keys.get(hi)!;
    const p = prev >= 0 ? keys.get(prev) ?? null : null;
    const n = next >= 0 ? keys.get(next) ?? null : null;
    return tweenPose(a, b, p, n, lo, hi, prev >= 0 ? prev : lo, next >= 0 ? next : hi, i, curves);
  }
  // A 2D record has no 25-joint rig pose to edit: its keypoints are COCO-17
  // pixels, so the working pose stays empty and every joint edit is disabled.
  function refreshWorking() { working = space === "2d" ? null : poseAt(frame); }
  // Dots along the span between the neighbouring keys, sampled from the same
  // interpolation playback uses, so a curve bends the trail too.
  function trailDots(joints: number[]): Dot[] {
    if (!trail || !joints.length || keys.size < 2) return [];
    const span = trailSpan([...keys.keys()], Math.round(frame));
    if (!span) return [];
    const out: Dot[] = [];
    for (const f of trailFrames(span[0], span[1])) {
      const p = poseAt(f);
      if (!p) continue;
      for (const j of joints) if (p[j]) out.push({ f, p: p[j] });
    }
    return out;
  }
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
    // The Skeleton surface is the anatomical skeleton over the neutral human
    // mesh: the mesh is the body, so the drawn flesh volumes stay hidden.
    const anatomical = target === figure && bodyRig === "skeleton";
    const g = anatomical
      ? buildFigure(pose, skeleton, jointNames, bodyScale, C.body, 1, true, skeletonTint())
      : buildFigure(pose, skeleton, jointNames, bodyScale, color, opacity, target === figure, color, opacity);
    // The main figure is the pick rig under every other surface: keep only the
    // joint knobs, which carry userData.j, so the chosen rig is the visible
    // body while every joint stays grabbable.
    if (target === figure && !anatomical) g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && typeof m.userData?.j !== "number") m.visible = false;
    });
    // Limb bones off: the anatomical figure keeps only the grabbable joint
    // knobs, so the body reads as a clean surface with no limb lines.
    if (target === figure && anatomical && !skeletonOn) g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && typeof m.userData?.j !== "number") m.visible = false;
    });
    // A ghost is a bone drawing, not a body: translucent flesh volumes stack
    // into the grey cloud that hides the pose once several peels share a stage.
    if (target === ghost || anatomical) {
      const flesh = g.getObjectByName("muscles");
      if (flesh) flesh.visible = false;
    }
    target.add(g);
  }

  let dragJ = -1;
  // IK drag state: the reach joint's solve ({g, p}) and the joints riding
  // with its end, planned once at pointer-down like legacy's jdrag.
  let dragIk: { g: number; p: number } | null = null;
  let dragDesc: number[] = [];
  let dragGroup: number[] | null = null;
  let dragChain: number[] = [];
  let dragSnap: number[][] = [];
  // Trail dots captured at pointer-down: the drag snaps to where the path was,
  // not to a path that keeps shrinking as the key under the playhead is edited.
  let dragDots: Dot[] = [];
  // Legacy option-drag: vertical travel maps onto the view axis.
  let dragDepth = false;
  // Legacy brush: radius in frames, and the neighbour keys captured at
  // pointer-down with their starting poses so each frame solves from itself.
  let brush = 0;
  let dragKeys: { f: number; w: number; snap: number[][] }[] = [];
  // Legacy S.sym: a drag also solves the mirrored joint in the same gesture.
  let symmetric = false;
  // Pose mode: empty drag never orbits, so joints stay movable (precision authoring).
  let poseMode = false;
  // Snap joint positions to this mm grid (0 = off). Axes pick which lattice lines hold.
  let snapMm = 0;
  let snapAxes = { x: true, y: true, z: true };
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
    ray.setFromCamera(ndc, flatView ? flatCam : camera);
    for (const hit of ray.intersectObjects(figure.children, true)) {
      const j = hit.object.userData?.j;
      if (typeof j === "number") return j;
    }
    return -1;
  }
  // Pixels-to-world for the camera actually on screen: the flat view is
  // orthographic, so its scale is the frustum height, not a perspective cone.
  function screenScale(at: THREE.Vector3) {
    const h = Math.max(1, renderer.domElement.clientHeight);
    const view = flatView ? flatCam : camera;
    const dist = flatView ? (flatCam.top - flatCam.bottom) / 2 : camera.position.distanceTo(at);
    const wpp = flatView ? (flatCam.top - flatCam.bottom) / h : (2 * Math.tan((camera.fov * Math.PI) / 360) * dist) / h;
    return {
      dist,
      wpp,
      right: new THREE.Vector3().setFromMatrixColumn(view.matrixWorld, 0),
      up: new THREE.Vector3().setFromMatrixColumn(view.matrixWorld, 1),
      dir: view.getWorldDirection(new THREE.Vector3()),
    };
  }
  // Figurine knobs win over the body joints: they are small and deliberately
  // placed on top of the body, so a hit there is always meant for them.
  function pickFigurine(ev: PointerEvent): string | null {
    if (!figOn) return null;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -((ev.clientY - r.top) / Math.max(1, r.height)) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObjects(figurineG.children, true)) {
      const n = hit.object.userData?.fig;
      if (typeof n === "string") return n;
    }
    return null;
  }
  function onPointerDown(ev: PointerEvent) {
    touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (touches.size === 2) {
      // A second finger cancels the one-finger gesture: no orbit, no joint drag.
      orb = null;
      gridDrag = null;
      dragJ = -1;
      dragFig = null;
      const [a, b] = [...touches.values()];
      pinchSpan = Math.hypot(a.x - b.x, a.y - b.y);
      return;
    }
    if (grid) {
      // CCTV is read-only for posing, never for looking: each pane owns its
      // camera, so a drag orbits (shift or right button pans) that pane alone.
      gridDrag = { i: paneAt(ev), x: ev.clientX, y: ev.clientY, pan: ev.shiftKey || ev.button === 2 };
      try { renderer.domElement.setPointerCapture(ev.pointerId); } catch { /* synthetic pointer: capture unavailable, drag still works */ }
      return;
    }
    const fname = pickFigurine(ev);
    if (fname) {
      dragFig = fname;
      lastX = ev.clientX;
      lastY = ev.clientY;
      drawFigurine();
      try { renderer.domElement.setPointerCapture(ev.pointerId); } catch { /* synthetic pointer: capture unavailable, drag still works */ }
      return;
    }
    const j = pickJoint(ev);
    downX = ev.clientX;
    downY = ev.clientY;
    if (j < 0 || !canPose({ rec: !!rec, playing, button: ev.button, shift: ev.shiftKey })) {
      // Pose mode keeps joints as the only left-drag target; right/middle still orbits.
      if (poseMode && ev.button === 0 && !ev.shiftKey) return;
      // Legacy camera drag: empty space orbits, shift or the right button pans,
      // and a guarded press (playing, no record, non-left) still orbits; a
      // short pointer-up turns it into a click selection instead.
      orb = { x: ev.clientX, y: ev.clientY, pan: ev.shiftKey || ev.button === 2 };
      try { renderer.domElement.setPointerCapture(ev.pointerId); } catch { /* synthetic pointer: capture unavailable, orbit still works */ }
      return;
    }
    // A grab keeps a multi-selection; a joint outside it becomes the selection.
    // A locked joint can be picked but not dragged.
    if (!selection.targets.includes(j)) selection = pick(selection, j);
    show();
    if (isLocked(selection, j)) return;
    dragJ = j;
    dragDots = trailDots([j]);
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
    if (touches.has(ev.pointerId)) touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (touches.size >= 2) {
      const [a, b] = [...touches.values()];
      const span = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchSpan !== null) {
        const step = span - pinchSpan;
        // zoom() reads only the sign, so pinch is stepped: a spread of a few
        // pixels is one 8% zoom, the same feel as one wheel notch.
        if (Math.abs(step) >= 4) {
          pinchSpan = span;
          const deltaY = -step;
          if (grid) {
            const i = paneAt({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
            gridPanes[i].cam = zoom(gridPanes[i].cam, deltaY);
            render();
          } else if (flatView) {
            flatZoom = Math.max(0.1, Math.min(8, flatZoom * (1 - Math.sign(deltaY) * 0.08)));
            applyFlatCam();
            render();
          } else {
            cam = zoom(cam, deltaY);
            applyCam();
            render();
          }
        }
      }
      return;
    }
    if (gridDrag) {
      const dx = ev.clientX - gridDrag.x, dy = ev.clientY - gridDrag.y;
      gridDrag.x = ev.clientX;
      gridDrag.y = ev.clientY;
      const pane = gridPanes[gridDrag.i];
      pane.cam = gridDrag.pan ? pan(pane.cam, dx, dy) : orbit(pane.cam, dx, dy);
      render();
      return;
    }
    if (dragFig) {
      const p = fig?.points.find((q) => q.name === dragFig);
      if (!p) return;
      const at = new THREE.Vector3(p.pos[0] * 1000, p.pos[1] * 1000, p.pos[2] * 1000);
      const { wpp, right, up } = screenScale(at);
      const dx = (ev.clientX - lastX) * wpp;
      const dy = -(ev.clientY - lastY) * wpp;
      lastX = ev.clientX;
      lastY = ev.clientY;
      // Stage is mm, the figurine stores meters: convert only at this seam.
      const pos: [number, number, number] = [
        p.pos[0] + (right.x * dx + up.x * dy) / 1000,
        p.pos[1] + (right.y * dx + up.y * dy) / 1000,
        p.pos[2] + (right.z * dx + up.z * dy) / 1000,
      ];
      const next = moldTo(fig!, dragFig, pos, true);
      if (next && validate(next).ok) {
        fig = next;
        drawFigurine();
        render();
      }
      return;
    }
    if (orb && dragJ < 0) {
      const dx = ev.clientX - orb.x, dy = ev.clientY - orb.y;
      orb.x = ev.clientX;
      orb.y = ev.clientY;
      if (flatView) {
        const h = Math.max(1, renderer.domElement.clientHeight);
        const wpp = (flatCam.top - flatCam.bottom) / h;
        flatPan.x -= dx * wpp;
        flatPan.y += dy * wpp;
        applyFlatCam();
      } else {
        cam = orb.pan ? pan(cam, dx, dy) : orbit(cam, dx, dy);
        applyCam();
      }
      render();
      return;
    }
    if (dragJ < 0 || !working || !working[dragJ]) return;
    const p = working[dragJ];
    const { dist, wpp, right, up, dir } = screenScale(new THREE.Vector3(p[0], p[1], p[2]));
    const dx = (ev.clientX - lastX) * wpp;
    const dy = -(ev.clientY - lastY) * wpp;
    const rawDy = ev.clientY - lastY;
    lastX = ev.clientX;
    lastY = ev.clientY;
    let t = dragDepth
      ? depthDelta([dir.x, dir.y, dir.z], dist, rawDy)
      : [0, 1, 2].map((a) => right.getComponent(a) * dx + up.getComponent(a) * dy);
    // Snap the dragged joint onto the trail: the delta is reaimed at the dot
    // and the chain/IK solve below still owns every bone length.
    const cur = working[dragJ];
    if (dragDots.length && cur) {
      const hit = nearestDot(dragDots, [cur[0] + t[0], cur[1] + t[1], cur[2] + t[2]], 12);
      if (hit) t = [hit.p[0] - cur[0], hit.p[1] - cur[1], hit.p[2] - cur[2]];
    }
    // Grid snap keeps joint positions on a clean mm lattice for precise mocap.
    if (snapMm > 0 && !dragDepth && cur) {
      const g = snapMm;
      const target = [
        snapAxes.x ? Math.round((cur[0] + t[0]) / g) * g : cur[0] + t[0],
        snapAxes.y ? Math.round((cur[1] + t[1]) / g) * g : cur[1] + t[1],
        snapAxes.z ? Math.round((cur[2] + t[2]) / g) * g : cur[2] + t[2],
      ];
      t = [target[0] - cur[0], target[1] - cur[1], target[2] - cur[2]];
    }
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
    if (grid) {
      const i = paneAt(ev);
      gridPanes[i].cam = zoom(gridPanes[i].cam, ev.deltaY);
      render();
      return;
    }
    if (flatView) {
      flatZoom = Math.max(0.1, Math.min(8, flatZoom * (1 + Math.sign(ev.deltaY) * 0.08)));
      applyFlatCam();
      render();
      return;
    }
    cam = zoom(cam, ev.deltaY);
    applyCam();
    render();
  }
  // Double-click resets just that pane's camera, the way the 2D canvases reset.
  function onDblClick(ev: MouseEvent) {
    if (!grid) {
      if (flatView) {
        flatZoom = 1;
        flatPan.x = 0;
        flatPan.y = 0;
        applyFlatCam();
        render();
      }
      return;
    }
    const pane = gridPanes[paneAt(ev)];
    pane.cam = presetCam(pane.view);
    render();
  }
  function onPointerUp(ev: PointerEvent) {
    touches.delete(ev.pointerId);
    if (touches.size < 2) pinchSpan = null;
    if (gridDrag) {
      gridDrag = null;
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) renderer.domElement.releasePointerCapture(ev.pointerId);
      return;
    }
    if (dragFig) {
      // Commit once per gesture: the store write is the save, the moves were
      // only previews that passed validation.
      if (fig) saveFigurine(fig);
      dragFig = null;
      drawFigurine();
      render();
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) renderer.domElement.releasePointerCapture(ev.pointerId);
      return;
    }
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
      dragDots = [];
      dragDepth = false;
      dragKeys = [];
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) renderer.domElement.releasePointerCapture(ev.pointerId);
    }
  }

  function render() {
    // The CCTV grid is 3D framing; a 2D record renders once through the
    // flat/orbit camera so its pixels are never fitted to a millimetre grid.
    if (!grid || space === "2d") {
      renderer.render(scene, flatView ? flatCam : camera);
      return;
    }
    const w = renderer.domElement.clientWidth;
    const h = renderer.domElement.clientHeight;
    if (!w || !h) return;
    aimGrid(w, h);
    renderer.setScissorTest(true);
    // Focus is the same pane, drawn once at full size: the camera keeps the
    // state the 2x2 drag left it in, so zooming in never loses the framing.
    if (gridFocus !== null) {
      renderer.setViewport(0, 0, w, h);
      renderer.setScissor(0, 0, w, h);
      renderer.render(scene, gridCams[gridFocus]);
    } else {
      const hw = Math.floor(w / 2);
      const hh = Math.floor(h / 2);
      gridCams.forEach((c, i) => {
        const x = (i % 2) * hw;
        const y = (1 - Math.floor(i / 2)) * hh;
        renderer.setViewport(x, y, hw, hh);
        renderer.setScissor(x, y, hw, hh);
        renderer.render(scene, c);
      });
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  }

  // One fixed scale for every arrow, so length and tilt are the record's real
  // numbers and frames compare; warm marks the current reaction.
  const ARROW_MM_PER_N = 0.15;
  // Legacy deck colours: the static CoP cross is the run green, the dynamic
  // CoP diamond the accent rust, so the two never read as one marker. Every
  // colour is read from the palette at draw time.
  function lines(segs: [number, number, number][][], mat: THREE.LineBasicMaterial) {
    for (const s of segs) {
      const geo = new THREE.BufferGeometry().setFromPoints(s.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      marks.add(new THREE.Line(geo, mat));
    }
  }
  function drawOverlay() {
    clearGroup(marks);
    const series = rec as unknown as { force?: number[][][]; shear?: number[][][][] } | null;
    const force = series?.force?.[frame];
    // The plate is a reaction, so it turns on only at contact: with nothing
    // touching the deck there is no load to draw, and the previous frame's
    // arrows or CoP must not linger.
    const pose = working ?? recordPose(frame);
    if (rec && pose && jointNames.length) {
      const touching = jointContacts([pose], jointNames, { radius: JOINT_R })[0];
      if (!touching.size) return;
    }
    const pitch = bundle?.tile_pitch_mm ?? 300;
    const off = bundle?.cell_offset_mm ?? 85;
    for (const v of deckVectors({ force, shear: series?.shear?.[frame] })) {
      const [x, y] = tileCentre(v.t, pitch);
      const tip = new THREE.Vector3(x + v.fx * ARROW_MM_PER_N, y + v.fy * ARROW_MM_PER_N, v.fz * ARROW_MM_PER_N);
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, 0), tip]);
      marks.add(new THREE.Line(geo, lineMat(C.force)));
      const dot = new THREE.Mesh(sphereGeo(7, 8, 8), basicMat(C.force));
      dot.position.copy(tip);
      marks.add(dot);
    }
    // Static CoP: a cross on the deck, from the frame's own contact forces.
    const cop = force ? copPoint(force, pitch, off) : null;
    if (cop) {
      const [x, y] = cop;
      lines([[[x - 55, y, 6], [x + 55, y, 6]], [[x, y - 55, 6], [x, y + 55, 6]], [[x, y, 0], [x, y, 70]]], lineMat(C.cop));
    }
    // Dynamic CoP is a record field (the net reaction once inertia and spin
    // are accounted for), drawn as a diamond tied to the COM shadow.
    const d = rec?.dcop?.[frame];
    const com = working && massFrac ? comOf(working, massFrac) : null;
    if (d && d[0] != null) {
      const [x, y] = d;
      const tie: [number, number, number][][] = com ? [[[com[0], com[1], 2], [x, y, 2]]] : [];
      lines([[[x - 45, y, 6], [x, y + 45, 6]], [[x, y + 45, 6], [x + 45, y, 6]], [[x + 45, y, 6], [x, y - 45, 6]], [[x, y - 45, 6], [x - 45, y, 6]], [[x, y, 0], [x, y, 70]], ...tie], lineMat(C.dcop));
    }
  }
  // Limb identity is carried by colour everywhere it appears: flow tracks,
  // their dots and tails all read this one map.
  const flowColor = (limb: string) =>
    limb === "arm.L" ? C.flowArmL
      : limb === "arm.R" ? C.flowArmR
        : limb === "leg.L" ? C.flowLegL
          : limb === "leg.R" ? C.flowLegR
            : C.flowOther;
  function anaLine(g: THREE.Group, pts: number[][], color: number, opacity: number, over = false) {
    if (pts.length < 2) return;
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const line = new THREE.Line(geo, lineMat(color, opacity, over));
    if (over) line.renderOrder = 999;
    g.add(line);
  }
  function anaDot(g: THREE.Group, p: number[], color: number, r: number, over = false) {
    const d = new THREE.Mesh(sphereGeo(r, 8, 6), basicMat(color, !over));
    d.position.set(p[0], p[1], p[2]);
    if (over) d.renderOrder = 999;
    g.add(d);
  }
  // Tracks describe the record as captured: editing keys must not rewrite the
  // dataset's own story, so they are read from `rec`, never from `working`.
  function refreshAnalytics() {
    // 2D records have no millimetre pose: the 2D panel reads analytics2d.
    if (space === "2d") {
      anaData = { key: rec, com: [], flow: [], runs: [] };
      drawAnaStatic();
      return;
    }
    const k = rec?.keypoints as number[][][] | undefined;
    if (!rec || !k?.length || !jointNames.length) {
      anaData = { key: rec, com: [], flow: [], runs: [] };
      drawAnaStatic();
      return;
    }
    const fps = rec.fps ?? 60;
    anaData = { key: rec, com: comTrack(k, massFrac), flow: flowTracks(k, jointNames), runs: leadRuns(k, jointNames, fps) };
    drawAnaStatic();
    drawLattice();
  }
  function drawAnaStatic() {
    clearGroup(anaG);
    // Whole record stays as a faint path; the bright part is a moving tail
    // drawn per frame, so time reads as light instead of one frozen line.
    if (ana.com) anaLine(anaG, anaData.com, C.com, 0.12);
    if (ana.flow) for (const ft of anaData.flow) anaLine(anaG, ft.track, flowColor(ft.limb), 0.1);
  }
  const TAIL = 48; // frames: one second at 60 fps
  function tailLine(g: THREE.Group, pts: number[][], f: number, color: number, base: number) {
    const to = Math.min(pts.length - 1, f);
    const from = Math.max(0, to - TAIL);
    if (to - from < 2) return;
    // Five opacity buckets approximate a fade with plain line materials;
    // each slice overlaps its neighbour by one point so the tail stays joined.
    const buckets = 5;
    for (let b = 0; b < buckets; b++) {
      const a = from + Math.floor(((to - from) * b) / buckets);
      const z = from + Math.ceil(((to - from) * (b + 1)) / buckets);
      const seg = pts.slice(Math.max(0, a - 1), z + 1);
      if (seg.length >= 2) anaLine(g, seg, color, base * ((b + 1) / buckets));
    }
  }
  function drawAnaMarks() {
    clearGroup(anaM);
    const k = rec?.keypoints as number[][][] | undefined;
    if (!rec || !k?.length || (!ana.com && !ana.lead && !ana.flow)) return;
    const f = Math.max(0, Math.min(k.length - 1, Math.round(frame)));
    const pose = working ?? recordPose(f) ?? k[f];
    if (ana.com && anaData.com.length) {
      const c = anaData.com[f] ?? anaData.com[0];
      anaDot(anaM, c, C.com, 15);
      anaLine(anaM, [[c[0], c[1], 0], c], C.com, 0.25);
      tailLine(anaM, anaData.com, f, C.com, 0.5);
    }
    if (ana.lead && pose && jointNames.length) {
      const run = anaData.runs.find((r) => f >= r.from && f <= r.to);
      const limb = run?.limb ?? leadAt(k, jointNames, f, rec.fps ?? 60);
      jointNames.forEach((j, i) => {
        if (limbOf(j) !== limb || !pose[i]) return;
        anaDot(anaM, pose[i], C.lead, 15, true);
      });
      for (const bone of skeleton) {
        if (!pose[bone.a] || !pose[bone.b]) continue;
        if (limbOf(jointNames[bone.a] ?? "") !== limb || limbOf(jointNames[bone.b] ?? "") !== limb) continue;
        anaLine(anaM, [pose[bone.a], pose[bone.b]], C.lead, 1, true);
      }
    }
    if (ana.flow) for (const ft of anaData.flow) {
      const p = ft.track[f];
      if (p) anaDot(anaM, p, flowColor(ft.limb), 8);
      tailLine(anaM, ft.track, f, flowColor(ft.limb), 0.55);
    }
  }
  // Laser lattice: a measured box of light. The deck is the datum; every
  // level-ring step a brighter ring marks a level, with a tick cross on the
  // centre axis so height and alignment read straight off the stage. Densities
  // pair floor spacing with ring step so the two readouts stay in proportion.
  const laserLine = (g: THREE.Group, a: number[], b: number[], opacity: number) => {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    g.add(new THREE.Line(geo, lineMat(C.laser, opacity)));
  };
  function drawLattice() {
    clearGroup(laserG);
    if (!ana.grid) return;
    const { floor: minor, level } = laserDensity(laserId);
    const ext = 1600;
    const k0 = (rec?.keypoints as number[][][] | undefined)?.[0];
    const top = k0?.length ? Math.max(...k0.map((p) => p[2] ?? 0)) : 2000;
    for (let i = -ext; i <= ext; i += minor) {
      const o = i % 1000 === 0 ? 0.3 : 0.1;
      laserLine(laserG, [i, -ext, 0], [i, ext, 0], o);
      laserLine(laserG, [-ext, i, 0], [ext, i, 0], o);
    }
    const levels = latticeLevels(top, level);
    const corners: [number, number][] = [[-ext, -ext], [ext, -ext], [ext, ext], [-ext, ext]];
    for (const z of levels) {
      const o = z % 1000 === 0 ? 0.28 : 0.14;
      corners.forEach(([x, y], i) => {
        const [nx, ny] = corners[(i + 1) % corners.length];
        laserLine(laserG, [x, y, z], [nx, ny, z], o);
      });
      laserLine(laserG, [-60, 0, z], [60, 0, z], 0.6);
      laserLine(laserG, [0, -60, z], [0, 60, z], 0.6);
    }
    const topZ = levels.at(-1) ?? 2000;
    for (const [x, y] of corners) laserLine(laserG, [x, y, 0], [x, y, topZ], 0.16);
    laserLine(laserG, [0, 0, 0], [0, 0, topZ], 0.35);
  }
  // XYZ gimbal at the COM: world axes in their own colours plus a plumb line,
  // so the pose's orientation is readable while airborne.
  function drawGimbal() {
    clearGroup(gimbalG);
    if (!ana.gimbal) return;
    const pose = working ?? recordPose(frame);
    if (!pose?.length) return;
    const c = comOf(pose, massFrac);
    const L = 320;
    const axes: [number[], number][] = [[[c[0] + L, c[1], c[2]], C.axisX], [[c[0], c[1] + L, c[2]], C.axisY], [[c[0], c[1], c[2] + L], C.axisZ]];
    for (const [tip, color] of axes) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c[0], c[1], c[2]), new THREE.Vector3(tip[0], tip[1], tip[2])]);
      gimbalG.add(new THREE.Line(geo, lineMat(color, 1, true)));
      anaDot(gimbalG, tip, color, 12, true);
    }
    anaLine(gimbalG, [[c[0], c[1], 0], c], C.laser, 0.35);
    const p = jointNames.indexOf("pelvis"), ch = jointNames.indexOf("chest");
    if (pose[p] && pose[ch]) anaLine(gimbalG, [pose[p], pose[ch]], 0xffffff, 0.9);
  }
  // The figure is rebuilt on every frame change, so the old tree's GPU buffers
  // are released before it is dropped; otherwise every past pose stays resident.
  // Cached materials and primitives outlive every rebuild and are never freed.
  function clearGroup(g: THREE.Group) {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose();
      if (m.material) {
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          if (!shared.has(mat)) mat.dispose();
        }
      }
    });
    g.clear();
  }
  // Small knobs plus the parent links: the tree reads as a skeleton, and each
  // knob carries its name for the pick pass.
  function drawFigurine() {
    clearGroup(figurineG);
    if (!figOn || !fig) return;
    const mat = new THREE.MeshStandardMaterial({ color: C.figurine, roughness: 0.5 });
    // A 9mm knob is a few pixels at track distance, unhittable with a mouse:
    // an invisible wider sphere carries the pick, the visible dot stays small.
    const hitMat = basicMat(0xffffff, true, 0);
    const at = new Map(fig.points.map((p) => [p.name, p]));
    const segs: THREE.Vector3[] = [];
    for (const p of fig.points) {
      const par = p.parent ? at.get(p.parent) : null;
      if (par) segs.push(new THREE.Vector3(par.pos[0] * 1000, par.pos[1] * 1000, par.pos[2] * 1000), new THREE.Vector3(p.pos[0] * 1000, p.pos[1] * 1000, p.pos[2] * 1000));
      const dot = new THREE.Mesh(sphereGeo(9, 8, 6), mat);
      dot.position.set(p.pos[0] * 1000, p.pos[1] * 1000, p.pos[2] * 1000);
      if (p.name === dragFig) dot.scale.setScalar(1.8);
      figurineG.add(dot);
      const hit = new THREE.Mesh(sphereGeo(26, 6, 4), hitMat);
      hit.position.copy(dot.position);
      hit.userData.fig = p.name;
      figurineG.add(hit);
    }
    figurineG.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(segs),
      new THREE.LineBasicMaterial({ color: C.figurine, transparent: true, opacity: 0.35 }),
    ));
  }
  // The sidebar editor writes the same store; a save there is a redraw here.
  function onFigurineStore(ev: Event) {
    if (!figOn) return;
    const detail = (ev as CustomEvent).detail;
    fig = detail && typeof detail === "object" ? (detail as Figurine) : loadFigurine();
    drawFigurine();
    render();
  }
  // COCO-17 bones, the order BRACE stores: head, shoulders, elbows, wrists,
  // hips, knees, ankles. Lines are skipped where an endpoint is missing.
  const COCO_BONES: [number, number][] = [
    [15, 13], [13, 11], [16, 14], [14, 12], [11, 12], [5, 11], [6, 12],
    [5, 6], [5, 7], [6, 8], [7, 9], [8, 10], [1, 2], [0, 1], [0, 2],
    [1, 3], [2, 4], [3, 5], [4, 6],
  ];
  function toFlat(q: number[]): [number, number] {
    return [q[0] - flatFrame.cx, -(q[1] - flatFrame.cy)];
  }
  function applyFlatCam() {
    const el = renderer.domElement;
    const aspect = Math.max(0.2, (el.clientWidth || 1) / (el.clientHeight || 1));
    const halfH = flatFrame.halfH * flatZoom;
    flatCam.left = -halfH * aspect;
    flatCam.right = halfH * aspect;
    flatCam.top = halfH;
    flatCam.bottom = -halfH;
    flatCam.position.set(flatPan.x, flatPan.y, 5000);
    flatCam.updateProjectionMatrix();
  }
  // The flat view is fitted to the whole record (never the current frame), so
  // playback does not zoom and the same framing is checkable across frames.
  function frameFlat() {
    const k = (rec?.keypoints as number[][][] | undefined) ?? [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const f of k) for (const q of f) {
      const x = q?.[0], y = q?.[1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (!Number.isFinite(minX)) {
      const b = (rec?.box as number[][] | undefined)?.[0];
      if (!b?.length) return;
      minX = b[0]; minY = b[1]; maxX = b[0] + b[2]; maxY = b[1] + b[3];
    }
    flatFrame = { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, halfH: Math.max(1, (maxY - minY) / 2) * 1.15 };
    flatZoom = 1;
    flatPan.x = 0;
    flatPan.y = 0;
    applyFlatCam();
  }
  function refreshGate2d() {
    gateOk = null;
    if (space !== "2d") return;
    const k = rec?.keypoints as number[][][] | undefined;
    if (!k?.length) return;
    const declared = rec?.torso_scale as number[] | undefined;
    const scale = declared?.length === k.length ? declared : torsoScale2d(k);
    gateOk = gate2d(k, scale).ok;
  }
  function draw2d() {
    clearGroup(flatG);
    const k = rec?.keypoints as number[][][] | undefined;
    if (!k?.length) return;
    const f = Math.max(0, Math.min(k.length - 1, Math.round(frame)));
    const p = k[f];
    if (!p?.length) return;
    const ok = gateOk?.[f] ?? true;
    const col = ok ? C.overlay : C.ghost;
    const pts = p.map((q) => (q && Number.isFinite(q[0]) && Number.isFinite(q[1]) ? toFlat(q) : null));
    const segs: THREE.Vector3[] = [];
    for (const [a, b] of COCO_BONES) {
      const A = pts[a], B = pts[b];
      if (!A || !B) continue;
      segs.push(new THREE.Vector3(A[0], A[1], 0), new THREE.Vector3(B[0], B[1], 0));
    }
    if (segs.length) flatG.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), lineMat(col)));
    for (const q of pts) {
      if (!q) continue;
      const dot = new THREE.Mesh(sphereGeo(7, 8, 6), basicMat(col));
      dot.position.set(q[0], q[1], 1);
      flatG.add(dot);
    }
    // Detector box and the floor line at its bottom edge: the contact
    // reference the 2D metrics measure against.
    const b = (rec?.box as number[][] | undefined)?.[f];
    if (b && b.length >= 4) {
      const [ax, ay] = toFlat([b[0], b[1]]);
      const [bx, by] = toFlat([b[0] + b[2], b[1] + b[3]]);
      const corners = [
        new THREE.Vector3(ax, ay, 0), new THREE.Vector3(bx, ay, 0),
        new THREE.Vector3(bx, by, 0), new THREE.Vector3(ax, by, 0),
        new THREE.Vector3(ax, ay, 0),
      ];
      flatG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(corners), lineMat(C.deckBorder)));
      flatG.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ax, by, 0), new THREE.Vector3(bx, by, 0)]),
        lineMat(C.force),
      ));
    }
  }

  function show() {
    // 2D records draw flat and stop here: no 3D pose math, no deck, no solver.
    if (space === "2d") {
      clearGroup(shadowG);
      draw2d();
      render();
      return;
    }
    clearGroup(flatG);
    clearGroup(figure);
    clearGroup(shadowG);
    const pose = working ?? recordPose(frame);
    drawFigure(figure, pose, C.body, 1);
    if (shadowOn && pose) {
      const flat = pose.map((p) => [p[0], p[1], 2]);
      drawFigure(shadowG, flat, 0x000000, 0.16);
    }
    if (pose && jointNames.length) {
      body.setPose(pose, jointNames);
      // The skeleton overlays every rig, so it is posed whatever the surface.
      rigify.setPose(pose, jointNames);
    }
    // The knobs are the Points rig itself, and the pick targets under every
    // other surface: they stay in the scene (the raycaster ignores visibility)
    // but draw only where they are the rig, or as the selected cue.
    figure.traverse((o) => {
      const m = o as THREE.Mesh;
      if (typeof m.userData?.j !== "number") return;
      const selected = selection.targets.includes(m.userData.j);
      m.visible = bodyRig === "points" || selected;
      if (selected && m.material instanceof THREE.MeshBasicMaterial) m.material.color.setHex(C.select);
    });
    // Ghosts are the neighbouring keyframes, not a motion trail: two faint
    // copies show where the pose comes from and goes to, and nothing when no
    // key is set (the moving figure is the motion).
    clearGroup(ghost);
    if (ghostPrev || ghostNext) {
      for (const k of ghostKeys(keys.keys(), frame)) {
        if ((k < frame && !ghostPrev) || (k > frame && !ghostNext)) continue;
        const p = keys.get(k);
        if (p) drawFigure(ghost, p, C.ghost, 0.12);
      }
      // Onion peels: the frames around the playhead, faded by distance.
      for (let k = 1; k <= peels; k++) {
        const o = 0.12 * (1 - k / (peels + 1));
        for (const d of [-k, k]) {
          if ((d < 0 && !ghostPrev) || (d > 0 && !ghostNext)) continue;
          const n = Math.round(frame) + d;
          if (n < 0 || n >= getTotal()) continue;
          const p = poseAt(n);
          if (p) drawFigure(ghost, p, C.ghost, o);
        }
      }
    }
    // Reference ghost move: another record's pose at this frame, in amber so
    // it never reads as a neighbour of this record.
    const gp = ghostPose();
    if (gp) drawFigure(ghost, gp, C.refGhost, 0.14);
    // Orig: this record's own pose before edits, grey beside the live body.
    if (showOrig) {
      const op = recordPose(Math.round(frame));
      if (op) drawFigure(ghost, op, C.orig, 0.18);
    }
    // Trail dots: where the selected joints travel between the neighbouring
    // keys. Constant screen size, so they stay readable at any zoom.
    const dots = trailDots(selection.targets.length ? selection.targets : dragJ >= 0 ? [dragJ] : []);
    if (dots.length) {
      const geo = new THREE.BufferGeometry().setFromPoints(dots.map((d) => new THREE.Vector3(d.p[0], d.p[1], d.p[2])));
      const mat = new THREE.PointsMaterial({ color: C.trail, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.9 });
      ghost.add(new THREE.Points(geo, mat));
    }
    drawOverlay();
    drawAnaMarks();
    drawGimbal();
    releaseRetiredBones();
    render();
  }
  function getTotal() { return totalOverride ?? (rec?.keypoints as unknown[] | undefined)?.length ?? rec?.frames ?? 0; }
  function stopPlaying() {
    playing = false;
    stepAcc = 0;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    stopAt = null;
    const done = stopResolve;
    stopResolve = null;
    done?.();
  }
  function tick(ts: number) {
    if (!playing) return;
    const fps = rec?.fps ?? 30;
    if (!last) last = ts;
    // A record faster than the display advances several frames per tick; the
    // accumulator keeps playback at the record's real rate instead of halving
    // a 120 fps clip on a 60 Hz screen. A backgrounded tab must not jump.
    const dt = Math.min(250, ts - last);
    last = ts;
    if (dragJ < 0) {
      stepAcc += (dt * fps * speed) / 1000;
      const step = Math.floor(stepAcc);
      if (step > 0) {
        stepAcc -= step;
        if (stopAt !== null) {
          frame = Math.min(frame + step, stopAt);
          refreshWorking();
          show();
          // One extra tick so the final frame is captured before the stop.
          if (frame >= stopAt) { raf = requestAnimationFrame(stopPlaying); return; }
        } else {
          const total = getTotal();
          // loopFrame advances one frame per call and owns the wrap/clamp
          // rules, so a multi-frame step replays it rather than duplicating them.
          for (let s = 0; s < step; s++) frame = loopFrame(frame, total, region ? [region.a, region.b] : loopRange);
          refreshWorking();
          show();
        }
      }
    }
    raf = requestAnimationFrame(tick);
  }
  function resize() {
    if (!host) return;
    let w = Math.max(100, host.clientWidth);
    let h = Math.max(280, host.clientHeight);
    // A chosen playback shape fits inside the host box; the host centres the
    // canvas, so the letterbox is layout, and the drawing buffer (what the
    // recorder captures) is exactly the export aspect.
    if (aspectRatio) {
      if (w / h > aspectRatio) w = Math.round(h * aspectRatio);
      else h = Math.round(w / aspectRatio);
    }
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyFlatCam();
    render();
  }

  // Dev handle: the live scene, camera and rig, scriptable from the console
  // for visual QA (zoom to a joint, hide one primitive, measure a pixel).
  if (import.meta.env.DEV) {
    (window as unknown as { bfStage: unknown }).bfStage = { scene, camera, cam, applyCam, render, rigify, bodyG, figure };
  }

  return {
    mount(el) {
      host = el;
      el.innerHTML = "";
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
      renderer.domElement.addEventListener("dblclick", onDblClick);
      // Legacy: right-drag pans, so the context menu must not interrupt it.
      renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());
      window.addEventListener("resize", resize);
      window.addEventListener("bf:figurine", onFigurineStore);
    },
    setRig(r) {
      jointNames = r.joints;
      massFrac = r.mass_fraction;
      skeleton = buildSkeleton(r);
      rigBaseMm = r.base_height_mm ?? 0;
      refreshScale();
      refreshAnalytics();
      show();
    },
    load(b, id) {
      bundle = b;
      rec = b.records.find((r) => r.id === id) ?? b.records[0] ?? null;
      space = spaceOf(rec ?? {});
      // A 2D record opens flat; a 3D record opens in the orbit view.
      flatView = space === "2d";
      frame = 0; last = 0; stepAcc = 0; totalOverride = null;
      keys.clear(); curves.clear();
      refreshScale();
      drawDeck();
      deck.visible = deckOn && space !== "2d";
      refreshWorking();
      if (working) keys.set(0, clonePose(working));
      refreshAnalytics();
      refreshGate2d();
      frameFlat();
      if (space === "2d") {
        // The flat drawing is centred on the origin in its own units, so the
        // orbit view starts aimed at it instead of at the empty deck.
        cam = { yaw: 0, pitch: 18, dist: Math.max(2500, flatFrame.halfH * 5), target: [0, 0, 0] };
        applyCam();
      }
      show();
    },
    setFrame(i) { frame = Math.max(0, Math.min(Math.max(0, getTotal() - 1), i)); refreshWorking(); show(); },
    play() { if (playing || getTotal() < 2) return; stopAt = null; playing = true; last = 0; stepAcc = 0; raf = requestAnimationFrame(tick); },
    pause: stopPlaying,
    playOnce: (lo, hi) => {
      stopPlaying();
      const total = getTotal();
      const a = Math.max(0, Math.min(lo, total - 1));
      const b = Math.max(a, Math.min(hi, total - 1));
      frame = a;
      refreshWorking();
      show();
      stopAt = b;
      playing = true;
      last = 0;
      stepAcc = 0;
      raf = requestAnimationFrame(tick);
      return new Promise<void>((res) => { stopResolve = res; });
    },
    canvas: () => renderer.domElement,
    resize,
    setSpeed: (s) => { speed = s > 0 ? s : 1; },
    speed: () => speed,
    setAspect: (ratio) => { aspectRatio = ratio && ratio > 0 ? ratio : null; resize(); },
    aspect: () => aspectRatio,
    setView: (name) => {
      const pose = working ?? recordPose(frame);
      const preset = VIEW_PRESETS[name];
      let target: [number, number, number] = [...preset.target] as [number, number, number];
      let dist = preset.dist;
      if (pose?.length) {
        let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (const pt of pose) {
          if (!pt) continue;
          if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0];
          if (pt[1] < minY) minY = pt[1]; if (pt[1] > maxY) maxY = pt[1];
          if (pt[2] < minZ) minZ = pt[2]; if (pt[2] > maxZ) maxZ = pt[2];
        }
        if (Number.isFinite(minX)) {
          target = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2];
          const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 400);
          dist = Math.max(900, span * 2.2);
        }
      }
      const p = cameraFor({ ...preset, target, dist });
      camera.position.set(...p.position);
      camera.up.set(...p.up);
      camera.lookAt(...p.target);
      cam = camFrom([p.target[0], p.target[1], p.target[2]], p.position);
      flatView = false;
      announceCam();
      show();
    },
    fit: () => {
      const pose = working ?? recordPose(frame);
      if (!pose?.length) return;
      let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (const p of pose) {
        if (!p) continue;
        if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
        if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      }
      if (!Number.isFinite(minX)) return;
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
      const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 400);
      cam = { ...cam, dist: Math.max(900, span * 2.2), target: [cx, cy, cz] };
      flatView = false;
      applyCam();
      announceCam();
      show();
    },
    fitMotion: () => {
      if (space === "2d") return;
      // Keyed moves (game clips as keys, generated rigs, appended clips) frame
      // from their keys; a motion without keys frames from the record.
      const keyed = [...keys.values()];
      const rows = keyed.length ? keyed : ((rec?.keypoints as number[][][] | undefined) ?? []);
      const step = Math.max(1, Math.floor(rows.length / 120));
      let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      const add = (p: number[]) => {
        if (!p) return;
        if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
        if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      };
      for (let i = 0; i < rows.length; i += step) for (const p of rows[i]) add(p);
      if (working) for (const p of working) add(p);
      if (!Number.isFinite(minX)) return;
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
      const pad = 160;
      const half = Math.tan(((camera.fov * Math.PI) / 180) / 2);
      const aspect = Math.max(0.25, camera.aspect || 1);
      const dist = Math.max(
        900,
        ((maxZ - minZ) / 2 + pad) / half,
        (Math.max(maxX - minX, maxY - minY) / 2 + pad) / (half * aspect),
      ) * 1.12;
      cam = { ...cam, dist, target: [cx, cy, cz] };
      flatView = false;
      applyCam();
      announceCam();
      show();
    },
    setGrid: (on) => {
      grid = on;
      if (!on) gridFocus = null;
      show();
    },
    gridViews: () => gridPanes.map((p) => p.view),
    setGridPane: (i, view) => {
      const pane = gridPanes[i];
      if (!pane) return;
      pane.view = view;
      pane.cam = presetCam(view);
      render();
    },
    resetGridPane: (i) => {
      const pane = gridPanes[i];
      if (!pane) return;
      pane.cam = presetCam(pane.view);
      render();
    },
    setGridFocus: (i) => {
      gridFocus = i !== null && gridPanes[i] ? i : null;
      render();
    },
    setColors: setPalette,
    colors: () => ({ ...palette }),
    setBodyRig,
    setSkeleton,
    setSkeletonColor,
    bodyRig: () => bodyRig,
    setActivation,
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
    appendMotion: (items, frames) => {
      if (space !== "3d") return "append needs a 3D stage";
      if (!items.length || frames < 2) return "append: no frames to add";
      const offset = getTotal();
      const next = offset + Math.round(frames);
      if (next > 3600) return "append: stage limit is 3600 frames";
      checkpoint("append clip");
      for (const k of items) keys.set(offset + k.frame, k.pose.map((q) => q.slice()));
      tween = true;
      totalOverride = next;
      frame = Math.min(offset, next - 1);
      refreshLoop();
      refreshWorking();
      show();
      return `appended ${items.length} keys · ${next} frames`;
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
      const next = (working[joint][axis] || 0) + delta;
      working[joint][axis] = snapMm > 0 ? Math.round(next / snapMm) * snapMm : next;
      if (keys.has(frame)) keys.set(frame, clonePose(working));
      show();
    },
    setJoint: (joint: number, axis: 0|1|2, value: number) => {
      if (!working || !working[joint] || !Number.isFinite(value) || isLocked(selection, joint)) return;
      checkpoint(`set ${jointNames[joint] ?? joint}`, true);
      working[joint][axis] = snapMm > 0 ? Math.round(value / snapMm) * snapMm : value;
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
    setGhostMove: (id) => { ghostId = id; show(); },
    setPeels: (n) => { peels = Math.max(0, Math.min(8, Math.round(n))); show(); },
    setGhosts: (prev, next) => { ghostPrev = prev; ghostNext = next; show(); },
    setShowOrig: (on) => { showOrig = on; show(); },
    setTrail: (on) => { trail = on; show(); },
    isTrail: () => trail,
    ghostPose: () => ghostPose(),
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
    setPoseMode: (on) => { poseMode = !!on; },
    setSnapMm: (mm) => { snapMm = Math.max(0, Math.floor(mm) || 0); },
    setSnapAxes: (axes) => { snapAxes = { x: !!axes.x, y: !!axes.y, z: !!axes.z }; },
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
    keyReferencePose: () => {
      const ref = referenceRows();
      if (!ref) return "reference: pick a 3D move with the same joints";
      checkpoint("key reference pose");
      const i = referenceIndex(frame, rec?.fps ?? ref.fps, ref.rows.length, ref.fps);
      keys.set(frame, ref.rows[i].map((q) => q.slice()));
      refreshLoop();
      refreshWorking();
      show();
      return `keyed reference frame ${i} at ${frame}`;
    },
    keyMotion: (step, source) => {
      if (space !== "3d") return "keying needs a 3D pose";
      const ref = source === "reference" ? referenceRows() : null;
      if (source === "reference" && !ref) return "reference: pick a 3D move with the same joints";
      const rows = ref ? ref.rows : ((rec?.keypoints as number[][][] | undefined) ?? []);
      const fps = ref ? ref.fps : rec?.fps ?? 60;
      if (!rows.length) return "nothing to key";
      const sfps = rec?.fps ?? 60;
      const fs = referenceFrames(getTotal(), sfps, rows.length, fps, step);
      if (!fs.length) return "no frames to key";
      checkpoint(source === "reference" ? "bake reference" : "key motion");
      for (const f of fs) keys.set(f, rows[referenceIndex(f, sfps, rows.length, fps)].map((q) => q.slice()));
      refreshLoop();
      refreshWorking();
      show();
      // When the stage is shorter than the capture, name the tail that was
      // dropped: the replica is honest about what it could not hold.
      const used = fs[fs.length - 1] / sfps;
      const span = (rows.length - 1) / fps;
      return `${source === "reference" ? "baked" : "keyed"} ${fs.length} frames · ${used.toFixed(2)} s${used + 1e-6 < span ? ` of ${span.toFixed(2)} s` : ""}`;
    },
    replaceGenerated: (items, total) => {
      if (space !== "3d") return "generator needs a 3D stage";
      if (!items.length) return "generator: no keys to load";
      checkpoint("generate powermove");
      replaceKeys(new Map(items.map((k) => [k.frame, k.pose.map((q) => q.slice())])));
      // Generated keys are the whole motion, keyed every few frames: playback
      // must interpolate them, not fall back to the record between keys.
      tween = true;
      totalOverride = total;
      region = null;
      frame = 0;
      refreshLoop();
      refreshWorking();
      show();
      return `loaded ${items.length} keys · ${total} frames`;
    },
    exportKeys: () => [...keys.entries()].sort((a, b) => a[0] - b[0]).map(([f, p]) => ({ frame: f, pose: clonePose(p) })),
    bakedKeypoints: () => {
      if (space !== "3d" || !keys.size) return null;
      const out: number[][][] = [];
      for (let i = 0; i < getTotal(); i++) {
        const p = poseAt(i, true);
        if (!p) return null;
        out.push(p.map((q) => q.slice()));
      }
      return out;
    },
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
    historyDepth: () => {
      const [u, r] = history.depth();
      return [u, r];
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
    clearHistory: () => history.clear(),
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
    lockJoints: (js) => { selection = { ...selection, locks: [...new Set([...selection.locks, ...js.filter((j) => j >= 0)])] }; show(); },
    clearLocks: () => { selection = { ...selection, locks: [] }; show(); },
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
    showFigurine: (on) => {
      figOn = on;
      if (on) fig = loadFigurine();
      drawFigurine();
      render();
    },
    isFigurineShown: () => figOn,
    figurine: () => fig,
    refreshFigurine: () => {
      if (!figOn) return;
      fig = loadFigurine();
      drawFigurine();
      render();
    },
    setAnalytics: (v) => {
      ana = { ...ana, ...v };
      drawAnaStatic();
      drawLattice();
      show();
    },
    analytics: () => ({ ...ana }),
    setLaserDensity: (id) => {
      laserId = id;
      drawLattice();
      show();
    },
    laserDensity: () => laserId,
    setDeckVisible: (on) => {
      deckOn = on;
      deck.visible = on && space !== "2d";
      render();
    },
    deckVisible: () => deck.visible,
    setShadowVisible: (on) => {
      shadowOn = on;
      shadowG.visible = on;
      show();
    },
    shadowVisible: () => shadowG.visible,
    setTileVisible: (t, on) => {
      if (t < 0 || t > 8) return;
      tileOn[t] = on;
      const m = tileMeshes[t];
      if (m) m.visible = on;
      render();
    },
    tileVisible: (t) => tileOn[t] !== false,
    cameraAngles: () => ({ yaw: cam.yaw, pitch: cam.pitch }),
    space: () => space,
    flat: () => flatView,
    setFlat(on) {
      flatView = on;
      show();
    },
    setOverlay2d(on) {
      flatG.visible = on;
    },
    gate2d: () => (gateOk?.length ? { ok: gateOk, coverage: gateOk.filter(Boolean).length / gateOk.length } : null),
    destroy() {
      this.pause();
      window.removeEventListener("resize", resize);
      window.removeEventListener("bf:figurine", onFigurineStore);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.dispose();
      host = null;
    },
  };
}
