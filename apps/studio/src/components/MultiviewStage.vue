<script setup lang="ts">
// The multiview widget: one stage, two sources. An mv-bundle-1 draws the two
// cameras, the room, the 2D joints, their rays and epipolar lines; a motion-1
// record draws animated 3D joints with trails and speed/acceleration. The
// loader decides which source it is, and a bundle never yields 3D dancer
// joints - the cross-view gate is shown, not crossed.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import * as THREE from "three";
import type { MvBundle, MvInstant } from "../../../../packages/contracts/src/index";
import { camPosition, orbit, pan, zoom, type Cam } from "../engine/camera";
import {
  asMat3,
  asMat4,
  bToA,
  cameraCentre,
  checkMvBundle,
  clipLine,
  cvToStudio,
  epipolarLine,
  failingJoints,
  fundamental,
  imageSize,
  medianResidual,
  MV_GATE_PX,
  planePoint,
  type Mat3,
  type Mat4,
  type Vec3,
} from "../engine/multiview";
import { accelAt, checkMotion1, speedAt, traceAt, type Motion1 } from "../engine/motion1";
import { mpJointNames, rigFromInstant, type RigInstant, type RigPoint } from "../engine/mvrig";
import todayUrl from "../../../../data/multiview/t2-1fps.json?url";

type Source =
  | { kind: "bundle"; label: string; bundle: MvBundle }
  | { kind: "motion"; label: string; motion: Motion1 };

const source = shallowRef<Source | null>(null);
const error = ref("");
const index = ref(0);
const playing = ref(false);
const showA = ref(true);
const showB = ref(true);
const joint = ref(0);
const tracesOn = ref<Record<number, boolean>>({});
const canvasEl = ref<HTMLElement | null>(null);

const count = computed(() => {
  const s = source.value;
  return !s ? 0 : s.kind === "bundle" ? s.bundle.instants.length : s.motion.keypoints.length;
});
const fps = computed(() => {
  const s = source.value;
  return s ? (s.kind === "bundle" ? s.bundle.fps : s.motion.fps) : 30;
});
const instant = computed<MvInstant | null>(() =>
  source.value?.kind === "bundle" ? source.value.bundle.instants[index.value] ?? null : null,
);
const motion = computed<Motion1 | null>(() => (source.value?.kind === "motion" ? source.value.motion : null));
const jointNames = computed<string[]>(() => {
  const s = source.value;
  if (!s) return [];
  if (s.kind === "bundle") return s.bundle.joint_names ?? s.bundle.instants[0].joints_A.map((_, k) => `j${k}`);
  return s.motion.joints;
});
const instantMedian = computed(() => (instant.value ? medianResidual(instant.value) : null));
// The bundle-wide median is the number the gate is quoted on.
const overallMedian = computed(() => {
  if (source.value?.kind !== "bundle") return null;
  const values = source.value.bundle.instants.flatMap((i) => i.residuals_px.filter((v): v is number => v !== null));
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  const mid = values.length >> 1;
  return values.length % 2 === 1 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
});
const gateState = computed(() => {
  const m = overallMedian.value;
  return m === null ? "none" : m <= MV_GATE_PX ? "pass" : "fail";
});
// The 3D rig only exists when the instant's joints really are MediaPipe-33;
// the same pure check names the mapping, so the stage never guesses.
const rigAvailable = computed(() => {
  const s = source.value;
  const i = instant.value;
  return !!s && s.kind === "bundle" && !!i && mpJointNames(i, s.bundle.joint_names) !== null;
});
const showRig = ref(true);
const rig = computed<RigInstant | null>(() => {
  const i = instant.value;
  if (!i || !showRig.value || !rigAvailable.value) return null;
  return rigFromInstant(i);
});
const rigSummary = computed(() => {
  const r = rig.value;
  if (!r) return null;
  const placed = r.points.filter((p): p is RigPoint => p !== null);
  const worst = placed.reduce((m, p) => Math.max(m, p.residual_px ?? 0), 0);
  return { placed: placed.length, total: r.points.length, worst };
});
const timeLabel = computed(() => {
  const i = instant.value;
  if (i) return `${i.t.toFixed(2)} s`;
  return `${(index.value / fps.value).toFixed(2)} s`;
});
const jointState = (k: number): "pass" | "fail" | "none" => {
  const r = instant.value?.residuals_px[k];
  if (r === null || r === undefined) return "none";
  return r > MV_GATE_PX ? "fail" : "pass";
};

// --- Loading --------------------------------------------------------------
const loadText = (text: string, label: string) => {
  try {
    const raw: unknown = JSON.parse(text);
    const isBundle = typeof raw === "object" && raw !== null && (raw as { format?: unknown }).format === "mv-bundle-1";
    if (isBundle) {
      const bundle = checkMvBundle(raw);
      // Open on the first instant that has a pair to judge; an empty tail
      // instant would show a blank stage and a table of dashes.
      const first = bundle.instants.findIndex((i) => medianResidual(i) !== null);
      source.value = { kind: "bundle", label, bundle };
      index.value = first === -1 ? 0 : first;
    } else {
      source.value = { kind: "motion", label, motion: checkMotion1(raw) };
      index.value = 0;
    }
    joint.value = 0;
    tracesOn.value = {};
    playing.value = false;
    error.value = "";
    fitContent();
  } catch (e) {
    source.value = null;
    error.value = e instanceof Error ? e.message : String(e);
  }
};

const openFile = async (ev: Event) => {
  const file = (ev.target as HTMLInputElement).files?.[0];
  if (file) loadText(await file.text(), file.name);
  (ev.target as HTMLInputElement).value = "";
};

const loadToday = async () => {
  try {
    const res = await fetch(todayUrl);
    if (!res.ok) throw new Error(`${todayUrl} ${res.status}`);
    loadText(await res.text(), "Take 2 · today");
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
};

// --- Fixtures -------------------------------------------------------------
// A fixture is labelled as one: it pins the widget's code paths, while the
// Take 2 bundle is the honest readout.
const K = asMat3([720, 0, 480, 0, 720, 270, 0, 0, 1]);

const demoBundle = (): MvBundle => {
  const c = Math.cos(0.42), s = Math.sin(0.42);
  const R = [c, 0, s, 0, 1, 0, -s, 0, c];
  const t = [0.9, 0.03, -0.08];
  const T = asMat4([...R.slice(0, 3), t[0], ...R.slice(3, 6), t[1], ...R.slice(6, 9), t[2], 0, 0, 0, 1]);
  const room: [number, number, number][] = [];
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++) room.push([-2 + i * 0.8, 1.2, 2 + j]);
  const F = fundamental(K, K, T);
  const joints: [number, number][] = [[300, 150], [420, 180], [380, 260], [520, 210], [460, 320], [340, 330], [560, 300]];
  const instants = [0, 1 / 30, 2 / 30].map((time, n) => {
    const jA = joints.map(([x, y]) => ({ xy: [x + n * 2, y] as [number, number], visibility: 0.95 }));
    const joints_B = jA.map((j, k) => {
      const p = planePoint(K, j.xy);
      const X: Vec3 = p ? [p[0] * 3, p[1] * 3, p[2] * 3] : [0, 0, 3];
      const xb: Vec3 = [
        R[0] * X[0] + R[1] * X[1] + R[2] * X[2] + t[0],
        R[3] * X[0] + R[4] * X[1] + R[5] * X[2] + t[1],
        R[6] * X[0] + R[7] * X[1] + R[8] * X[2] + t[2],
      ];
      const jitter = [0, 18, -8, 5, -12, 9, 2][k] * (n + 1);
      return { xy: [(K[0] * xb[0]) / xb[2] + K[2] + jitter, (K[4] * xb[1]) / xb[2] + K[5]] as [number, number], visibility: 0.95 };
    });
    const residuals_px = jA.map((j, k) => {
      const l = F ? epipolarLine(F, j.xy) : null;
      if (!l) return null;
      if (k === 2) return null;
      return Math.abs(l[0] * joints_B[k].xy[0] + l[1] * joints_B[k].xy[1] + l[2]) / Math.hypot(l[0], l[1]);
    });
    return { t: time, d: -5, T_AB: [...T], K_A: [...K], K_B: [...K], room, joints_A: jA, joints_B, residuals_px };
  });
  return { format: "mv-bundle-1", units: { world: "m", image: "px" }, take_A: "demo-A", take_B: "demo-B", fps: 30, instants };
};

const demoMotion = (): Motion1 => {
  const frames = 90;
  const keypoints = Array.from({ length: frames }, (_, f) => {
    const u = (f / frames) * Math.PI * 2;
    return Array.from({ length: 25 }, (_, j) => {
      const ring = (j / 25) * Math.PI * 2;
      return [
        400 * Math.cos(u + ring),
        400 * Math.sin(u + ring),
        900 + 300 * Math.sin(u * 2 + ring) + 250 * Math.cos(ring),
      ];
    });
  });
  return checkMotion1({
    schema: "motion-1",
    id: "demo-orbit",
    name: "Demo orbit",
    fps: 30,
    joints: Array.from({ length: 25 }, (_, j) => `j${j}`),
    bones: Array.from({ length: 24 }, (_, j) => [j, j + 1]),
    keypoints,
  });
};

// --- three.js stage -------------------------------------------------------
const INK = 0xb4b4b4;
const DIM = 0x5c5c5c;
const PASS = 0x3f9e63;
const FAIL = 0xd14343;

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let view: THREE.PerspectiveCamera | null = null;
let group: THREE.Group | null = null;
let cam: Cam = { yaw: 40, pitch: 18, dist: 4500, target: [0, 1500, 0] };
let raf = 0;
let last = 0;
let clock = 0;
let drag: { x: number; y: number; pan: boolean } | null = null;
let observer: ResizeObserver | null = null;

const aim = () => {
  if (!view) return;
  view.position.set(...camPosition(cam));
  view.up.set(0, 0, 1);
  view.lookAt(cam.target[0], cam.target[1], cam.target[2]);
};

const resize = () => {
  const el = canvasEl.value;
  if (!el || !renderer || !view) return;
  const w = el.clientWidth || 640;
  const h = el.clientHeight || 420;
  // updateStyle on: the canvas is a HiDPI buffer, the CSS box is the layout's.
  renderer.setSize(w, h);
  view.aspect = w / h;
  view.updateProjectionMatrix();
};

const disposeObject = (o: THREE.Object3D) => {
  o.traverse((n) => {
    if (n instanceof THREE.Line || n instanceof THREE.Points || n instanceof THREE.Mesh) {
      n.geometry.dispose();
      const m = n.material as THREE.Material | THREE.Material[];
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else m.dispose();
    }
  });
};

const clear = () => {
  if (!group) return;
  disposeObject(group);
  group.clear();
};

const addLine = (pts: readonly [number, number, number][], color: number, opacity = 1, dashed = false) => {
  if (!group || pts.length < 2) return;
  const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
  const mat = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 60, gapSize: 40, transparent: opacity < 1, opacity })
    : new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  const line = new THREE.Line(geo, mat);
  if (dashed) line.computeLineDistances();
  group.add(line);
};

const addPoints = (pts: readonly [number, number, number][], color: number, size: number, opacity = 1) => {
  if (!group || pts.length === 0) return;
  const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
  const mat = new THREE.PointsMaterial({ color, size, transparent: opacity < 1, opacity, sizeAttenuation: false });
  group.add(new THREE.Points(geo, mat));
};

const visible = (j: { xy: [number, number]; visibility?: number } | undefined): j is { xy: [number, number]; visibility?: number } =>
  !!j && Number.isFinite(j.xy[0]) && Number.isFinite(j.xy[1]) && (j.visibility ?? 1) > 0.5;

const drawBundle = (bundle: MvBundle, i: number) => {
  const inst = bundle.instants[i];
  if (!inst) return;
  const KA = asMat3(inst.K_A);
  const KB = asMat3(inst.K_B);
  const T: Mat4 = asMat4(inst.T_AB);
  const F = fundamental(KA, KB, T);
  const cA: Vec3 = [0, 0, 0];
  const cB = cameraCentre(T);
  const [wA, hA] = imageSize(KA);
  const [wB, hB] = imageSize(KB);
  // Rays stop around the room, so a 1 m plane does not look like a speck.
  const room = inst.room.map((p) => p as Vec3);
  const depths = room.map((p) => Math.hypot(p[0], p[1], p[2])).filter((d) => d > 0.1).sort((a, b) => a - b);
  const depth = Math.max(1.5, Math.min(18, depths.length ? depths[depths.length >> 1] : 4));

  addPoints(room.map(cvToStudio), DIM, 2, 0.65);

  const corner = (K: Mat3, xy: [number, number]): Vec3 => planePoint(K, xy) ?? [0, 0, 1];
  const planeQuad = (K: Mat3, w: number, h: number, toA: (p: Vec3) => Vec3): [number, number, number][] =>
    [[0, 0], [w, 0], [w, h], [0, h]].map((xy) => cvToStudio(toA(corner(K, xy as [number, number]))));
  const frustum = (centre: Vec3, quad: [number, number, number][], color: number) => {
    const c = cvToStudio(centre);
    quad.forEach((p) => addLine([c, p], color, 0.4));
    addLine([...quad, quad[0]], color, 0.55);
    addPoints([c], color, 4);
  };

  if (showA.value) frustum(cA, planeQuad(KA, wA, hA, (p) => p), INK);
  if (showB.value) frustum(cB, planeQuad(KB, wB, hB, (p) => bToA(T, p)), DIM);

  const fails = new Set(failingJoints(inst));
  inst.joints_A.forEach((jA, k) => {
    const jB = inst.joints_B[k];
    if (showA.value && visible(jA)) {
      const p = planePoint(KA, jA.xy);
      if (p) {
        const color = fails.has(k) ? FAIL : PASS;
        addLine([cvToStudio(cA), cvToStudio([p[0] * depth, p[1] * depth, p[2] * depth])], color, 0.28);
        addPoints([cvToStudio(p)], k === joint.value ? INK : color, k === joint.value ? 9 : 5);
      }
    }
    if (showB.value && visible(jB)) {
      const p = planePoint(KB, jB.xy);
      if (p) {
        const color = fails.has(k) ? FAIL : PASS;
        addLine([cvToStudio(cB), cvToStudio(bToA(T, [p[0] * depth, p[1] * depth, p[2] * depth]))], color, 0.28);
        addPoints([cvToStudio(bToA(T, p))], k === joint.value ? INK : color, k === joint.value ? 9 : 5);
      }
    }
    if (!F || inst.residuals_px[k] === null) return;
    // Epipolar lines for the joints that fail the gate (plus the picked one):
    // the line the match should sit on, drawn in the view that disagrees.
    if (!fails.has(k) && k !== joint.value) return;
    if (visible(jA) && showB.value) {
      const l = epipolarLine(F, jA.xy);
      const seg = l ? clipLine(l, wB, hB) : null;
      if (seg) addLine(seg.map(([x, y]) => cvToStudio(bToA(T, corner(KB, [x, y])))), FAIL, k === joint.value ? 0.8 : 0.35, true);
    }
    if (visible(jB) && showA.value) {
      const l = F ? epipolarLine([F[0], F[3], F[6], F[1], F[4], F[7], F[2], F[5], F[8]], jB.xy) : null;
      const seg = l ? clipLine(l, wA, hA) : null;
      if (seg) addLine(seg.map(([x, y]) => cvToStudio(corner(KA, [x, y]))), FAIL, k === joint.value ? 0.8 : 0.35, true);
    }
  });
};

const drawRig = (r: RigInstant) => {
  r.bones.forEach(([a, b]) => {
    const pa = r.points[a];
    const pb = r.points[b];
    if (pa && pb) addLine([cvToStudio(pa.point), cvToStudio(pb.point)], INK, 0.85);
  });
  r.points.forEach((p) => {
    if (!p) return;
    addPoints([cvToStudio(p.point)], p.residual_px !== null && p.residual_px > MV_GATE_PX ? FAIL : PASS, 7);
  });
};

const drawMotion = (m: Motion1, f: number) => {
  const pts = m.keypoints[f];
  if (!pts) return;
  m.bones.forEach(([a, b]) => {
    if (pts[a] && pts[b]) addLine([pts[a] as [number, number, number], pts[b] as [number, number, number]], INK, 0.7);
  });
  addPoints(pts as [number, number, number][], INK, 4);
  addPoints([pts[joint.value] as [number, number, number]], PASS, 9);
  Object.entries(tracesOn.value).forEach(([k, on]) => {
    if (!on) return;
    const trace = traceAt(m, Number(k), f);
    addLine(trace, Number(k) === joint.value ? INK : DIM, Number(k) === joint.value ? 0.9 : 0.5);
  });
  // Floor grid at z=0, 2 m, so the figure has a ground to stand on.
  for (let g = -2000; g <= 2000; g += 500) {
    addLine([[g, -2000, 0], [g, 2000, 0]], DIM, 0.18);
    addLine([[-2000, g, 0], [2000, g, 0]], DIM, 0.18);
  }
};

const rebuild = () => {
  clear();
  const s = source.value;
  if (!s) return;
  if (s.kind === "bundle") {
    drawBundle(s.bundle, index.value);
    if (rig.value) drawRig(rig.value);
  } else drawMotion(s.motion, index.value);
};

const fitContent = () => {
  const s = source.value;
  if (!s) return;
  let pts: [number, number, number][] = [];
  if (s.kind === "bundle") {
    // Frame the subject: both cameras and where the joint rays go. The room
    // cloud is context and may stretch 12 m behind the wall; it must not
    // decide the view.
    const inst = s.bundle.instants[index.value] ?? s.bundle.instants[0];
    const T = asMat4(inst.T_AB);
    const KA = asMat3(inst.K_A);
    const KB = asMat3(inst.K_B);
    const near = (K: Mat3, xy: [number, number]): Vec3 => planePoint(K, xy) ?? [0, 0, 1];
    pts = [cvToStudio([0, 0, 0]), cvToStudio(cameraCentre(T))];
    const rigPts = (rig.value?.points ?? []).flatMap((p) => (p ? [cvToStudio(p.point)] : []));
    if (rigPts.length) {
      // The rig is the subject of this stage; rays and room are context.
      pts.push(...rigPts);
    } else {
      inst.joints_A.forEach((j, k) => {
        if (visible(j)) pts.push(cvToStudio(near(KA, j.xy)));
        const jb = inst.joints_B[k];
        if (visible(jb)) pts.push(cvToStudio(bToA(T, near(KB, jb.xy))));
      });
    }
    if (pts.length <= 2) pts.push(...inst.room.map((p) => cvToStudio(p as Vec3)));
  } else {
    pts = s.motion.keypoints[index.value] as [number, number, number][];
  }
  if (!pts.length) return;
  // Percentile bounds: a handful of far room outliers must not shrink the
  // dancer to a speck. Trim the extreme tenth per axis, keep both cameras.
  const trim = (vals: number[]): [number, number] => {
    const v = [...vals].sort((a, b) => a - b);
    const cut = v.length >= 10 ? Math.floor(v.length * 0.1) : 0;
    return [v[cut], v[v.length - 1 - cut]];
  };
  const [x0, x1] = trim(pts.map((p) => p[0]));
  const [y0, y1] = trim(pts.map((p) => p[1]));
  const [z0, z1] = trim(pts.map((p) => p[2]));
  const target: [number, number, number] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const radius = Math.max(500, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2);
  cam = { ...cam, target, dist: Math.max(2500, radius * 2.2) };
  aim();
};

const setTrace = (k: number, on: boolean) => {
  tracesOn.value = { ...tracesOn.value, [k]: on };
};

const setJoint = (k: number) => {
  joint.value = k;
};

const downloadCsv = () => {
  const inst = instant.value;
  if (!inst) return;
  const rows: string[][] = [["joint", "name", "A_x", "A_y", "B_x", "B_y", "residual_px", "gate_px"]];
  inst.joints_A.forEach((j, k) => {
    const b = inst.joints_B[k];
    const r = inst.residuals_px[k];
    rows.push([String(k), jointNames.value[k] ?? `j${k}`, ...j.xy.map((v) => v.toFixed(3)), ...b.xy.map((v) => v.toFixed(3)), r === null ? "" : r.toFixed(3), String(MV_GATE_PX)]);
  });
  const blob = new Blob([rows.map((r) => r.join(",")).join("\n") + "\n"], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mv-residuals-t${inst.t.toFixed(2)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

// --- Lifecycle ------------------------------------------------------------
onMounted(() => {
  const el = canvasEl.value;
  if (!el) return;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  el.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  view = new THREE.PerspectiveCamera(40, 1, 10, 100000);
  group = new THREE.Group();
  scene.add(group);
  aim();
  resize();
  observer = new ResizeObserver(resize);
  observer.observe(el);
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (playing.value && count.value > 1) {
      clock += dt;
      const step = 1 / fps.value;
      while (clock >= step) {
        clock -= step;
        index.value = (index.value + 1) % count.value;
      }
    }
    if (renderer && scene && view) renderer.render(scene, view);
  };
  raf = requestAnimationFrame(tick);
  // Today's bundle is the entry point: the stage opens on real data, not on an
  // empty canvas that needs a click to say anything.
  void loadToday();
});

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  observer?.disconnect();
  if (group) {
    disposeObject(group);
    group.clear();
  }
  renderer?.dispose();
  renderer = null;
  scene = null;
  view = null;
  group = null;
});

watch([source, index, showA, showB, showRig, tracesOn, joint], rebuild);
watch(count, (c) => {
  if (index.value >= c) index.value = Math.max(0, c - 1);
});

// Pointer orbit: drag orbits, shift/right-drag pans, wheel zooms.
const onPointerDown = (e: PointerEvent) => {
  drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 };
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
};
const onPointerMove = (e: PointerEvent) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  cam = drag.pan ? pan(cam, dx, dy) : orbit(cam, dx, dy);
  drag = { ...drag, x: e.clientX, y: e.clientY };
  aim();
};
const onPointerUp = () => {
  drag = null;
};
const onWheel = (e: WheelEvent) => {
  e.preventDefault();
  cam = zoom(cam, e.deltaY);
  aim();
};
</script>

<template>
  <section class="mv">
    <header class="mv-head">
      <h2>Multiview</h2>
      <span class="pill">{{ source?.label ?? "nothing loaded" }}</span>
      <label class="cmd file">
        Open
        <input type="file" accept=".json,application/json" @change="openFile" />
      </label>
      <button class="cmd" @click="loadToday">Take 2 bundle</button>
      <button class="cmd" @click="loadText(JSON.stringify(demoBundle()), 'Demo bundle (fixture)')">Demo bundle</button>
      <button class="cmd" @click="loadText(JSON.stringify(demoMotion()), 'Demo motion (fixture)')">Demo motion</button>
      <span v-if="error" class="err" role="alert">{{ error }}</span>
    </header>

    <div class="mv-grid">
      <div ref="canvasEl" class="mv-canvas" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp" @wheel="onWheel" @contextmenu.prevent></div>

      <aside class="mv-side">
        <div v-if="source?.kind === 'bundle'" class="mv-state" :class="gateState">
          <div class="mv-big tabular">{{ overallMedian === null ? "no pairs" : `${overallMedian.toFixed(1)} px` }}</div>
          <div class="muted">
            bundle median · {{ gateState === "pass" ? "within" : "above" }} the {{ MV_GATE_PX }} px gate
            · instant {{ instantMedian === null ? "no pairs" : `${instantMedian.toFixed(1)} px` }}
          </div>
          <div v-if="rigSummary" class="muted rig-line" :class="{ fail: gateState === 'fail' }">
            rig · unit baseline · {{ rigSummary.placed }}/{{ rigSummary.total }} joints · worst {{ rigSummary.worst.toFixed(1) }} px
            <template v-if="gateState === 'fail'"> · above gate - not a measurement</template>
          </div>
          <div v-else-if="rigAvailable" class="muted">3D rig hidden</div>
          <div v-else class="muted">2D joints, rays and epipolar lines only · no 3D dancer joints from a bundle</div>
        </div>
        <div v-if="source?.kind === 'motion'" class="mv-state pass">
          <div class="mv-big tabular">{{ speedAt(source.motion, joint, index).toFixed(0) }} mm/s</div>
          <div class="muted">joint {{ jointNames[joint] }} · acceleration {{ accelAt(source.motion, joint, index).toFixed(0) }} mm/s²</div>
          <div class="muted">{{ source.motion.keypoints.length }} frames · {{ source.motion.joints.length }} joints · {{ source.motion.fps }} fps</div>
        </div>

        <table v-if="source" class="mv-table">
          <thead>
            <tr v-if="source.kind === 'bundle'">
              <th>#</th><th>joint</th><th>A px</th><th>B px</th><th>residual</th>
            </tr>
            <tr v-else>
              <th>#</th><th>joint</th><th>mm/s</th><th>mm/s²</th><th>trace</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="source.kind === 'bundle'">
              <tr
                v-for="(j, k) in instant?.joints_A ?? []"
                :key="k"
                :class="{ picked: k === joint }"
                @click="setJoint(k)"
              >
                <td class="tabular">{{ k }}</td>
                <td>{{ jointNames[k] ?? `j${k}` }}</td>
                <td class="tabular">{{ j.xy[0].toFixed(0) }}, {{ j.xy[1].toFixed(0) }}</td>
                <td class="tabular">{{ instant?.joints_B[k]?.xy.map((v) => v.toFixed(0)).join(", ") ?? "—" }}</td>
                <td class="tabular" :class="jointState(k)">
                  {{ instant?.residuals_px[k] === null ? "—" : instant?.residuals_px[k]?.toFixed(1) }}
                </td>
              </tr>
            </template>
            <template v-else>
              <tr
                v-for="(name, k) in jointNames"
                :key="k"
                :class="{ picked: k === joint }"
                @click="setJoint(k)"
              >
                <td class="tabular">{{ k }}</td>
                <td>{{ name }}</td>
                <td class="tabular">{{ speedAt(source.motion, k, index).toFixed(0) }}</td>
                <td class="tabular">{{ accelAt(source.motion, k, index).toFixed(0) }}</td>
                <td><input type="checkbox" :checked="!!tracesOn[k]" @change="setTrace(k, ($event.target as HTMLInputElement).checked)" @click.stop /></td>
              </tr>
            </template>
          </tbody>
        </table>
        <button v-if="source?.kind === 'bundle'" class="cmd" @click="downloadCsv">Export CSV</button>
      </aside>
    </div>

    <footer class="mv-transport">
      <button class="cmd" :disabled="count < 2" @click="playing = !playing">{{ playing ? "Pause" : "Play" }}</button>
      <input v-model.number="index" type="range" min="0" :max="Math.max(0, count - 1)" step="1" aria-label="Timeline" />
      <span class="tabular">{{ timeLabel }} · {{ index + 1 }}/{{ count || 0 }}</span>
      <label class="muted" v-if="source?.kind === 'bundle'"><input v-model="showA" type="checkbox" /> view A</label>
      <label class="muted" v-if="source?.kind === 'bundle'"><input v-model="showB" type="checkbox" /> view B</label>
      <label class="muted" v-if="rigAvailable"><input v-model="showRig" type="checkbox" /> 3D rig</label>
      <span class="muted">drag orbits · shift-drag pans · wheel zooms</span>
    </footer>
  </section>
</template>

<style scoped>
.mv { display: grid; gap: var(--s3); }
.mv-head { display: flex; gap: var(--s3); align-items: center; flex-wrap: wrap; }
.mv-head h2 { margin: 0; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
.file { display: inline-flex; gap: 6px; align-items: center; cursor: pointer; }
.file input { display: none; }
.err { color: var(--danger); font-family: var(--mono); font-size: 12px; }
.mv-grid { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: var(--s3); align-items: start; }
@media (max-width: 1080px) { .mv-grid { grid-template-columns: minmax(0, 1fr); } }
.mv-canvas { border: 1px solid var(--hair); background: linear-gradient(180deg, var(--surface), var(--bg)); min-height: 520px; height: 62vh; cursor: grab; touch-action: none; overflow: hidden; }
.mv-canvas:active { cursor: grabbing; }
.mv-side { display: grid; gap: var(--s3); align-content: start; max-height: 62vh; overflow-y: auto; overflow-x: hidden; min-height: 0; }
.mv-state { border: 1px solid var(--line); padding: 10px 12px; display: grid; gap: 4px; }
.mv-state.pass { border-color: var(--color-success, var(--run)); }
.mv-state.fail { border-color: var(--danger); }
.mv-state.none { border-color: var(--line); }
.mv-big { font-size: 22px; font-weight: 600; }
.mv-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.mv-table th { text-align: left; font-weight: 600; color: var(--muted); border-bottom: 1px solid var(--line); padding: 4px 6px; }
.mv-table td { padding: 3px 6px; border-bottom: 1px solid var(--hair); }
.mv-table tr { cursor: pointer; }
.mv-table tr:hover { background: var(--surface2); }
.mv-table tr.picked { outline: 1px solid var(--ink); }
.mv-table td.pass { color: var(--run); }
.mv-table td.fail { color: var(--danger); }
.mv-table td.none { color: var(--muted); }
.rig-line.fail { color: var(--danger); }
.mv-transport { display: flex; gap: var(--s3); align-items: center; flex-wrap: wrap; }
.mv-transport input[type="range"] { flex: 1 1 240px; }
</style>
