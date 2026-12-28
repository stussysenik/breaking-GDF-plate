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
  jointVisible as visible,
  medianResidual,
  MV_GATE_PX,
  mulVec3,
  planePoint,
  type Mat3,
  type Mat4,
  type Vec3,
} from "../engine/multiview";
import { accelAt, checkMotion1, speedAt, traceAt, type Motion1 } from "../engine/motion1";
import {
  addAnnotation,
  loadAnnotations,
  parseAnnotations,
  removeAnnotation,
  saveAnnotations,
  serializeAnnotations,
  type Annotation,
} from "../engine/annotations";
import { fitSquare, MP33_BONES, mpJointNames, PROJECT, rigFromInstant, RIG25, RIG_TORSO, type Point2, type Projection, type RigInstant, type RigPoint } from "../engine/mvrig";
import {
  addCheckpoint,
  loadCheckpoints,
  lookOf,
  readoutOf,
  removeCheckpoint,
  saveCheckpoints,
  segmentTake,
  supportOf,
  symmetrize,
  type DancerCheckpoint,
  type DancerId,
  type DancerSegment,
  type Support,
} from "../engine/dancers";
import { takeBundle } from "../engine/take";
import todayUrl from "../../../../data/multiview/t2-1fps.json?url";
import take1Url from "../../../../data/multiview/t1-1fps.json?url";
import fullUrl from "../../../../data/multiview/t2-full.take.npz?url";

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
  if (s.kind === "bundle")
    return mpJointNames(s.bundle.instants[0], s.bundle.joint_names) ?? s.bundle.instants[0].joints_A.map((_, k) => `j${k}`);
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
// Per-dancer isolation: one figure at a time, so each can be judged alone.
const solo = (which: "a" | "b" | "rig") => {
  showA.value = which === "a";
  showB.value = which === "b";
  showRig.value = which === "rig";
};
const countA = computed(() => (instant.value ? instant.value.joints_A.filter((j) => visible(j)).length : null));
const countB = computed(() => (instant.value ? instant.value.joints_B.filter((j) => visible(j)).length : null));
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
// The honest difference between the shipped rates: how many poses, and the
// median step between them.
const density = computed(() => {
  const s = source.value;
  if (!s || s.kind !== "bundle") return "";
  const ts = s.bundle.instants.map((i) => i.t);
  const steps = ts.slice(1).map((v, k) => v - ts[k]).sort((a, b) => a - b);
  const m = steps.length ? steps[steps.length >> 1] : 0;
  const step = m >= 1 ? `${m.toFixed(2)} s` : `${Math.round(m * 1000)} ms`;
  return `${ts.length} poses · ${s.bundle.fps} fps · step ${step}`;
});
const jointState = (k: number): "pass" | "fail" | "none" => {
  const r = instant.value?.residuals_px[k];
  if (r === null || r === undefined) return "none";
  return r > MV_GATE_PX ? "fail" : "pass";
};

// --- The phase strip ------------------------------------------------------
// The pipeline as four readable steps: A, B, the pairing, the 3D rig. Each
// panel is drawn from the same numbers the stage uses, so a step cannot look
// better in the strip than it is.
type Dot = { x: number; y: number; state: "pass" | "fail" | "none" };
type Link = { x1: number; y1: number; x2: number; y2: number; state: "pass" | "fail" };
interface PhaseView {
  label: string;
  w: number;
  h: number;
  bones: [number, number, number, number][];
  dots: Dot[];
  links: Link[];
  caption: string;
  // Element sizes in image pixels, so the panel reads the same at any image size.
  r: number;
  bw: number;
  lw: number;
}

const phaseViews = computed<PhaseView[]>(() => {
  const s = source.value;
  const inst = instant.value;
  if (!s || s.kind !== "bundle" || !inst) return [];
  const KA = asMat3(inst.K_A);
  const KB = asMat3(inst.K_B);
  const T = asMat4(inst.T_AB);
  const [wA, hA] = imageSize(KA);
  const [wB, hB] = imageSize(KB);
  const isMp = mpJointNames(inst, s.bundle.joint_names) !== null;
  const dotState = (k: number): "pass" | "fail" | "none" => jointState(k);

  const view = (joints: MvInstant["joints_A"], w: number, h: number, label: string): PhaseView => {
    const dots: Dot[] = [];
    const at = new Map<number, Dot>();
    joints.forEach((j, k) => {
      if (!visible(j)) return;
      const d: Dot = { x: j.xy[0], y: j.xy[1], state: dotState(k) };
      dots.push(d);
      at.set(k, d);
    });
    const bones: [number, number, number, number][] = isMp
      ? MP33_BONES.flatMap(([a, b]) => {
          const pa = at.get(a);
          const pb = at.get(b);
          return pa && pb ? [[pa.x, pa.y, pb.x, pb.y] as [number, number, number, number]] : [];
        })
      : [];
    return { label, w, h, bones, dots, links: [], caption: `${label} · ${dots.length}/${joints.length} joints`, r: w / 96, bw: w / 120, lw: w / 160 };
  };

  const panels = [view(inst.joints_A, wA, hA, "view A"), view(inst.joints_B, wB, hB, "view B")];

  // Pairing: view B's joints brought into view A's camera through T_AB, drawn
  // against A's. A short line is a match; the colour is the gate's own verdict.
  const links: Link[] = [];
  const bDots: Dot[] = [];
  inst.joints_A.forEach((jA, k) => {
    const jB = inst.joints_B[k];
    const r = inst.residuals_px[k];
    if (!visible(jA) || !visible(jB)) return;
    const p = planePoint(KB, jB.xy);
    if (!p) return;
    const q = mulVec3(KA, bToA(T, p));
    if (q[2] <= 1e-9) return;
    const bx = q[0] / q[2];
    const by = q[1] / q[2];
    bDots.push({ x: bx, y: by, state: dotState(k) });
    links.push({ x1: jA.xy[0], y1: jA.xy[1], x2: bx, y2: by, state: r !== null && r <= MV_GATE_PX ? "pass" : "fail" });
  });
  const med = medianResidual(inst);
  panels.push({
    label: "pairs",
    w: wA,
    h: hA,
    bones: [],
    dots: bDots,
    links,
    caption: `pairs · A↔B · median ${med === null ? "—" : `${med.toFixed(1)} px`} · gate ${MV_GATE_PX}`,
    r: wA / 96,
    bw: wA / 120,
    lw: wA / 160,
  });
  return panels;
});

const rigSketches = computed(() => {
  const r = rig.value;
  if (!r) return [];
  const pts = r.points.map((p) => (p ? cvToStudio(p.point) : null));
  const placed = pts.flatMap((p, k) => (p ? [{ k, p }] : []));
  if (!placed.length) return [];
  const summary = rigSummary.value;
  const views: { key: Projection; caption: string }[] = [
    { key: "iso", caption: summary ? `3D rig · ${summary.placed}/${summary.total} joints · worst ${summary.worst.toFixed(1)} px` : "3D rig" },
    { key: "side", caption: "side · depth vs height" },
  ];
  return views.map(({ key, caption }, n) => {
    const fitted = fitSquare(placed.map(({ p }) => PROJECT[key](p)));
    const at: (Point2 | null)[] = Array(pts.length).fill(null);
    placed.forEach(({ k }, i) => {
      at[k] = fitted[i];
    });
    const bones = r.bones.flatMap(([a, b]) => {
      const pa = at[a];
      const pb = at[b];
      return pa && pb ? [[pa[0], pa[1], pb[0], pb[1]] as [number, number, number, number]] : [];
    });
    const torso = RIG_TORSO.flatMap((tri) => {
      const [a, b, c] = tri.map((k) => at[k]);
      return a && b && c ? [[a, b, c] as [number, number][]] : [];
    });
    const dots = at.flatMap((p, k) => {
      if (!p) return [];
      const res = r.points[k]?.residual_px ?? null;
      const state: Dot["state"] = res !== null && res > MV_GATE_PX ? "fail" : "pass";
      return [{ x: p[0], y: p[1], state }];
    });
    return { key, bones, torso, dots, caption: `${4 + n} · ${caption}` };
  });
});

// --- Loading --------------------------------------------------------------
const openBundle = (bundle: MvBundle, label: string) => {
  // Open on the first instant that has a pair to judge; an empty tail
  // instant would show a blank stage and a table of dashes.
  const first = bundle.instants.findIndex((i) => medianResidual(i) !== null);
  source.value = { kind: "bundle", label, bundle };
  index.value = first === -1 ? 0 : first;
  joint.value = 0;
  tracesOn.value = {};
  playing.value = false;
  error.value = "";
  fitContent();
};

const loadText = (text: string, label: string) => {
  try {
    const raw: unknown = JSON.parse(text);
    const isBundle = typeof raw === "object" && raw !== null && (raw as { format?: unknown }).format === "mv-bundle-1";
    if (isBundle) openBundle(checkMvBundle(raw), label);
    else {
      source.value = { kind: "motion", label, motion: checkMotion1(raw) };
      index.value = 0;
      joint.value = 0;
      tracesOn.value = {};
      playing.value = false;
      error.value = "";
      fitContent();
    }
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

const loadShipped = async (url: string, label: string) => {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} ${res.status}`);
    loadText(await res.text(), label);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
};
const loadToday = () => loadShipped(todayUrl, "Take 2 · today");
const loadTake1 = () => loadShipped(take1Url, "Take 1 · sync unresolved");

// The full-rate take is the same data the 1 fps bundle samples: 8053 frames at
// 30 fps, parsed in the page. Converted once, then reused.
const FULL_LABEL = "Take 2 · full rate (30 fps)";
let fullTake: MvBundle | null = null;
const busy = ref(false);
const loadFull = async () => {
  if (fullTake) return openBundle(fullTake, FULL_LABEL);
  busy.value = true;
  try {
    const res = await fetch(fullUrl);
    if (!res.ok) throw new Error(`${fullUrl} ${res.status}`);
    fullTake = await takeBundle(new Uint8Array(await res.arrayBuffer()));
    openBundle(fullTake, FULL_LABEL);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    busy.value = false;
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
// One colour, one meaning. Every draw call names a role, never a literal, and
// the legend below the canvas is the same map the owner can recolour.
const COLOR_ROLES = ["viewA", "viewB", "rig", "pass", "fail", "dim", "pick"] as const;
type ColorRole = (typeof COLOR_ROLES)[number];
const COLOR_LABELS: Record<ColorRole, string> = {
  viewA: "view A",
  viewB: "view B",
  rig: "3D rig",
  pass: "within gate",
  fail: "above gate",
  dim: "room",
  pick: "picked joint",
};
const COLOR_DEFAULTS: Record<ColorRole, string> = {
  viewA: "#d9a441",
  viewB: "#4a90d9",
  rig: "#2b2b2b",
  pass: "#3f9e63",
  fail: "#d14343",
  dim: "#5c5c5c",
  pick: "#ffffff",
};
// The rig default was near-white while the canvas is light: the skeleton was
// drawn and invisible. A stored copy of that old default is migrated, a stored
// custom colour is kept.
const OLD_RIG_DEFAULT = "#e6e6e6";
const loadColors = (): Record<ColorRole, string> => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("mv-colors") ?? "null");
    if (saved && typeof saved === "object") {
      const merged = { ...COLOR_DEFAULTS, ...(saved as Partial<Record<ColorRole, string>>) };
      if (merged.rig === OLD_RIG_DEFAULT) merged.rig = COLOR_DEFAULTS.rig;
      return merged;
    }
  } catch {
    // A corrupt preference is just the defaults.
  }
  return { ...COLOR_DEFAULTS };
};
const colors = ref(loadColors());
const color = (role: ColorRole): number => parseInt(colors.value[role].slice(1), 16);
watch(
  colors,
  (c) => {
    try {
      localStorage.setItem("mv-colors", JSON.stringify(c));
    } catch {
      // Storage can be denied; the palette still works for the session.
    }
  },
  { deep: true },
);

// The owner's notes on the current take: read when the take changes, written
// on every edit, never overwritten when the stored payload is unreadable.
const notes = ref<Annotation[]>([]);
const notesError = ref("");
const noteLabel = ref("");
const noteText = ref("");
const takeKey = computed(() => {
  const s = source.value;
  return s?.kind === "bundle" ? `${s.bundle.take_A}/${s.bundle.take_B}` : "";
});
const reloadNotes = () => {
  notesError.value = "";
  if (!takeKey.value) {
    notes.value = [];
    return;
  }
  try {
    notes.value = loadAnnotations(localStorage, takeKey.value);
  } catch (e) {
    notes.value = [];
    notesError.value = e instanceof Error ? e.message : String(e);
  }
};
watch(takeKey, reloadNotes, { immediate: true });
const persistNotes = (next: Annotation[]) => {
  notes.value = next;
  try {
    saveAnnotations(localStorage, takeKey.value, next);
  } catch {
    // Storage can be denied; the notes still work for the session.
  }
};
const addNote = () => {
  const text = noteText.value.trim();
  const i = instant.value;
  if (!text || !i) return;
  persistNotes(
    addAnnotation(
      notes.value,
      { take: takeKey.value, t: i.t, label: noteLabel.value.trim() || "note", note: text },
      { id: crypto.randomUUID(), now: new Date().toISOString() },
    ),
  );
  noteText.value = "";
};
const deleteNote = (id: string) => persistNotes(removeAnnotation(notes.value, id));
const jumpTo = (t: number) => {
  const s = source.value;
  if (s?.kind !== "bundle") return;
  let best = 0;
  let dist = Infinity;
  s.bundle.instants.forEach((inst, i) => {
    const dd = Math.abs(inst.t - t);
    if (dd < dist) {
      dist = dd;
      best = i;
    }
  });
  index.value = best;
};

// --- Dancer split, rig controls, checkpoints -------------------------------
// The split is derived, never stored: three continuous tracked segments in
// order of appearance. A take with fewer stays fewer - the split cannot invent
// a dancer - and the labels are positions inside one take, not identities.
const segments = computed<DancerSegment[]>(() =>
  source.value?.kind === "bundle" ? segmentTake(source.value.bundle.instants) : [],
);
const activeDancer = computed<DancerSegment | null>(() => {
  const i = instant.value;
  return i ? segments.value.find((s) => i.t >= s.start && i.t <= s.end) ?? null : null;
});

// The camera baseline is the one length the bundle does not carry: with it in
// metres the gauge turns metric, without it every number stays in baseline
// units. Empty is null, never a guess.
const baselineM = ref("");
const metresPerUnit = computed<number | null>(() => {
  const v = Number(baselineM.value);
  return Number.isFinite(v) && v > 0 ? v : null;
});

// One rig per instant, then per-segment readouts. Rigs are null where the
// instant is not MediaPipe-33, so a non-rig bundle gauges to nothing.
const dancerReadouts = computed(() => {
  const s = source.value;
  if (s?.kind !== "bundle") return [];
  const rigs = s.bundle.instants.map((i) => (mpJointNames(i, s.bundle.joint_names) ? rigFromInstant(i) : null));
  return segments.value.map((seg) => ({
    ...seg,
    ...readoutOf(
      s.bundle.instants.flatMap((i, k) => (i.t >= seg.start && i.t <= seg.end ? [rigs[k]] : [])),
      metresPerUnit.value,
    ),
  }));
});
const activeReadout = computed(() => dancerReadouts.value.find((d) => d.dancer === activeDancer.value?.dancer) ?? null);

// Symmetrize is a read, not an edit: the drawn rig is the mirrored average of
// each pair, the record is untouched.
const symmetrized = ref(false);
const drawnRig = computed<RigInstant | null>(() => {
  const r = rig.value;
  return r && symmetrized.value ? symmetrize(r) : r;
});
const support = computed<Support | null>(() => (drawnRig.value ? supportOf(drawnRig.value) : null));

// Checkpoints are the controls at one moment, kept per take in localStorage.
const checkpoints = ref<DancerCheckpoint[]>([]);
const cpName = ref("");
const reloadCheckpoints = () => {
  try {
    checkpoints.value = takeKey.value ? loadCheckpoints(localStorage, takeKey.value) : [];
  } catch {
    checkpoints.value = [];
  }
};
watch(takeKey, reloadCheckpoints, { immediate: true });
const persistCheckpoints = (next: DancerCheckpoint[]) => {
  checkpoints.value = next;
  try {
    saveCheckpoints(localStorage, takeKey.value, next);
  } catch {
    // Storage can be denied; the list still works for the session.
  }
};
const saveCp = () => {
  const i = instant.value;
  const name = cpName.value.trim();
  if (!i || !name) return;
  persistCheckpoints(
    addCheckpoint(checkpoints.value, {
      name,
      t: i.t,
      metresPerUnit: metresPerUnit.value,
      colors: { ...colors.value },
      segments: segments.value,
    }),
  );
  cpName.value = "";
};
const restoreCp = (cp: DancerCheckpoint) => {
  jumpTo(cp.t);
  colors.value = { ...colors.value, ...cp.colors } as Record<ColorRole, string>;
  baselineM.value = cp.metresPerUnit === null ? "" : String(cp.metresPerUnit);
};
const deleteCp = (name: string) => persistCheckpoints(removeCheckpoint(checkpoints.value, name));

const pctAt = (t: number): number => {
  const s = source.value;
  if (s?.kind !== "bundle" || s.bundle.instants.length < 2) return 0;
  const first = s.bundle.instants[0].t;
  const last = s.bundle.instants[s.bundle.instants.length - 1].t;
  return (100 * (t - first)) / Math.max(last - first, 1e-9);
};

// Outline style as an SVG dash: solid, dashed, dotted.
const dashOf = (id: DancerId): string | undefined => {
  const o = lookOf(id).outline;
  return o === "dashed" ? "3 2" : o === "dotted" ? "0.5 2.2" : undefined;
};
const notePct = (t: number): string => {
  const s = source.value;
  if (s?.kind !== "bundle" || s.bundle.instants.length < 2) return "0%";
  const first = s.bundle.instants[0].t;
  const last = s.bundle.instants[s.bundle.instants.length - 1].t;
  return `${(100 * (t - first)) / Math.max(last - first, 1e-9)}%`;
};
const exportNotes = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([serializeAnnotations(notes.value)], { type: "application/json" }));
  a.download = `mv-notes-${takeKey.value.replace(/[^A-Za-z0-9]+/g, "-")}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};
const importNotes = async (ev: Event) => {
  const file = (ev.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const incoming = parseAnnotations(await file.text());
    // Merge by id: the file wins on shared ids, local-only notes stay.
    const merged = [...notes.value.filter((n) => !incoming.some((p) => p.id === n.id)), ...incoming].sort(
      (a, b) => a.t - b.t,
    );
    persistNotes(merged);
    notesError.value = "";
  } catch (e) {
    notesError.value = e instanceof Error ? e.message : String(e);
  }
};

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;let view: THREE.PerspectiveCamera | null = null;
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

const addTris = (tris: readonly (readonly [number, number, number])[][], color: number, opacity: number) => {
  if (!group || tris.length === 0) return;
  const pos: number[] = [];
  const idx: number[] = [];
  tris.forEach((tri) => {
    const base = pos.length / 3;
    tri.forEach((p) => pos.push(...p));
    idx.push(base, base + 1, base + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
  group.add(new THREE.Mesh(geo, mat));
};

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

  addPoints(room.map(cvToStudio), color("dim"), 2, 0.65);

  const corner = (K: Mat3, xy: [number, number]): Vec3 => planePoint(K, xy) ?? [0, 0, 1];
  const planeQuad = (K: Mat3, w: number, h: number, toA: (p: Vec3) => Vec3): [number, number, number][] =>
    [[0, 0], [w, 0], [w, h], [0, h]].map((xy) => cvToStudio(toA(corner(K, xy as [number, number]))));
  const frustum = (centre: Vec3, quad: [number, number, number][], color: number) => {
    const c = cvToStudio(centre);
    quad.forEach((p) => addLine([c, p], color, 0.4));
    addLine([...quad, quad[0]], color, 0.55);
    addPoints([c], color, 4);
  };

  if (showA.value) frustum(cA, planeQuad(KA, wA, hA, (p) => p), color("viewA"));
  if (showB.value) frustum(cB, planeQuad(KB, wB, hB, (p) => bToA(T, p)), color("viewB"));

  const fails = new Set(failingJoints(inst));
  inst.joints_A.forEach((jA, k) => {
    const jB = inst.joints_B[k];
    if (showA.value && visible(jA)) {
      const p = planePoint(KA, jA.xy);
      if (p) {
        const state = fails.has(k) ? color("fail") : color("pass");
        addLine([cvToStudio(cA), cvToStudio([p[0] * depth, p[1] * depth, p[2] * depth])], state, 0.28);
        addPoints([cvToStudio(p)], k === joint.value ? color("pick") : state, k === joint.value ? 9 : 5);
      }
    }
    if (showB.value && visible(jB)) {
      const p = planePoint(KB, jB.xy);
      if (p) {
        const state = fails.has(k) ? color("fail") : color("pass");
        addLine([cvToStudio(cB), cvToStudio(bToA(T, [p[0] * depth, p[1] * depth, p[2] * depth]))], state, 0.28);
        addPoints([cvToStudio(bToA(T, p))], k === joint.value ? color("pick") : state, k === joint.value ? 9 : 5);
      }
    }
    if (!F || inst.residuals_px[k] === null) return;
    // Epipolar lines for the joints that fail the gate (plus the picked one):
    // the line the match should sit on, drawn in the view that disagrees.
    if (!fails.has(k) && k !== joint.value) return;
    if (visible(jA) && showB.value) {
      const l = epipolarLine(F, jA.xy);
      const seg = l ? clipLine(l, wB, hB) : null;
      if (seg) addLine(seg.map(([x, y]) => cvToStudio(bToA(T, corner(KB, [x, y])))), color("fail"), k === joint.value ? 0.8 : 0.35, true);
    }
    if (visible(jB) && showA.value) {
      const l = F ? epipolarLine([F[0], F[3], F[6], F[1], F[4], F[7], F[2], F[5], F[8]], jB.xy) : null;
      const seg = l ? clipLine(l, wA, hA) : null;
      if (seg) addLine(seg.map(([x, y]) => cvToStudio(corner(KA, [x, y]))), color("fail"), k === joint.value ? 0.8 : 0.35, true);
    }
  });
};

const drawRig = (r: RigInstant) => {
  const at = r.points.map((p) => (p ? cvToStudio(p.point) : null));
  const torso = RIG_TORSO.flatMap((tri) => {
    const [a, b, c] = tri.map((k) => at[k]);
    return a && b && c ? [[a, b, c] as [number, number, number][]] : [];
  });
  addTris(torso, color("rig"), 0.18);
  // The skeleton is the subject: bones at full strength, joints as small caps.
  r.bones.forEach(([a, b]) => {
    const pa = at[a];
    const pb = at[b];
    if (pa && pb) addLine([pa, pb], color("rig"));
  });
  at.forEach((p, k) => {
    if (!p) return;
    const res = r.points[k]?.residual_px ?? null;
    addPoints([p], res !== null && res > MV_GATE_PX ? color("fail") : color("pass"), 5);
  });
  // A head reads as a head: three wire rings around it, sized from the
  // measured neck-to-head span so nothing is invented.
  const head = at[RIG25.indexOf("head")];
  const neck = at[RIG25.indexOf("neck")];
  if (head && neck) {
    const rad = Math.hypot(head[0] - neck[0], head[1] - neck[1], head[2] - neck[2]) * 0.45;
    const ring = (axis: 0 | 1 | 2): [number, number, number][] =>
      Array.from({ length: 33 }, (_, k) => {
        const a = (k / 32) * Math.PI * 2;
        const c = Math.cos(a) * rad;
        const s = Math.sin(a) * rad;
        return axis === 0 ? [head[0], head[1] + c, head[2] + s] : axis === 1 ? [head[0] + c, head[1], head[2] + s] : [head[0] + c, head[1] + s, head[2]];
      });
    ([0, 1, 2] as const).forEach((axis) => addLine(ring(axis), color("rig"), 0.6));
  }
};

const drawSupport = (s: Support, r: RigInstant) => {
  addLine([s.plumb[0], s.plumb[1]], color("dim"), 0.7);
  // Ground ring at the plumb foot: where the body would tip, at this scale.
  const foot: [number, number, number] = s.plumb[1];
  const ring: [number, number, number][] = Array.from({ length: 33 }, (_, k) => {
    const a = (k / 32) * Math.PI * 2;
    return [foot[0] + 160 * Math.cos(a), foot[1] + 160 * Math.sin(a), foot[2]];
  });
  addLine(ring, color("dim"), 0.5, true);
  const contacts = s.contacts.flatMap((k) => {
    const p = r.points[k];
    return p ? [cvToStudio(p.point)] : [];
  });
  addPoints(contacts, color("pass"), 9);
};

const drawMotion = (m: Motion1, f: number) => {
  const pts = m.keypoints[f];
  if (!pts) return;
  m.bones.forEach(([a, b]) => {
    if (pts[a] && pts[b]) addLine([pts[a] as [number, number, number], pts[b] as [number, number, number]], color("rig"), 0.7);
  });
  addPoints(pts as [number, number, number][], color("rig"), 4);
  addPoints([pts[joint.value] as [number, number, number]], color("pass"), 9);
  Object.entries(tracesOn.value).forEach(([k, on]) => {
    if (!on) return;
    const trace = traceAt(m, Number(k), f);
    addLine(trace, Number(k) === joint.value ? color("pick") : color("dim"), Number(k) === joint.value ? 0.9 : 0.5);
  });
  // Floor grid at z=0, 2 m, so the figure has a ground to stand on.
  for (let g = -2000; g <= 2000; g += 500) {
    addLine([[g, -2000, 0], [g, 2000, 0]], color("dim"), 0.18);
    addLine([[-2000, g, 0], [2000, g, 0]], color("dim"), 0.18);
  }
};

const rebuild = () => {
  clear();
  const s = source.value;
  if (!s) return;
  if (s.kind === "bundle") {
    drawBundle(s.bundle, index.value);
    if (drawnRig.value) drawRig(drawnRig.value);
    if (support.value && drawnRig.value) drawSupport(support.value, drawnRig.value);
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

watch([source, index, showA, showB, showRig, tracesOn, joint, symmetrized], rebuild);
// A recolour is a redraw: the scene bakes colours into materials at build time.
watch(colors, rebuild, { deep: true });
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
      <Button size="small" severity="secondary" class="cmd" @click="loadToday">Take 2 bundle</Button>
      <Button size="small" severity="secondary" class="cmd" :disabled="busy" @click="loadFull">{{ busy ? "Reading take…" : "Take 2 full rate" }}</Button>
      <Button size="small" severity="secondary" class="cmd" @click="loadTake1">Take 1 bundle</Button>
      <Button size="small" severity="secondary" class="cmd" @click="fitContent">Fit</Button>
      <Button size="small" severity="secondary" class="cmd" @click="loadText(JSON.stringify(demoBundle()), 'Demo bundle (fixture)')">Demo bundle</Button>
      <Button size="small" severity="secondary" class="cmd" @click="loadText(JSON.stringify(demoMotion()), 'Demo motion (fixture)')">Demo motion</Button>
      <span v-if="error" class="err" role="alert">{{ error }}</span>
    </header>

    <div class="mv-grid">
      <div class="mv-main">
        <div ref="canvasEl" class="mv-canvas" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp" @wheel="onWheel" @contextmenu.prevent></div>

        <div v-if="phaseViews.length" class="mv-phases" aria-label="Pipeline phases">
          <figure v-for="(p, n) in phaseViews" :key="p.label" class="mv-phase">
            <svg :viewBox="`0 0 ${p.w} ${p.h}`" preserveAspectRatio="xMidYMid meet">
              <line v-for="(b, k) in p.bones" :key="`b${k}`" :x1="b[0]" :y1="b[1]" :x2="b[2]" :y2="b[3]" :stroke="colors.rig" :stroke-width="p.bw" stroke-linecap="round" />
              <line v-for="(l, k) in p.links" :key="`l${k}`" :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2" :stroke="l.state === 'pass' ? colors.pass : colors.fail" :stroke-width="p.lw" />
              <circle v-for="(d, k) in p.dots" :key="`d${k}`" :cx="d.x" :cy="d.y" :r="p.r" :fill="d.state === 'pass' ? colors.pass : d.state === 'fail' ? colors.fail : colors.dim" />
            </svg>
            <figcaption class="tabular">{{ n + 1 }} · {{ p.caption }}</figcaption>
          </figure>
          <figure v-for="sk in rigSketches" :key="sk.key" class="mv-phase">
            <svg viewBox="0 0 240 240" preserveAspectRatio="xMidYMid meet" class="square">
              <polygon v-for="(t, k) in sk.torso" :key="`t${k}`" :points="t.map((q) => q.join(',')).join(' ')" :fill="colors.rig" fill-opacity="0.12" :stroke="colors.rig" stroke-width="2" />
              <line v-for="(b, k) in sk.bones" :key="`b${k}`" :x1="b[0]" :y1="b[1]" :x2="b[2]" :y2="b[3]" :stroke="colors.rig" stroke-width="3" stroke-linecap="round" />
              <circle v-for="(d, k) in sk.dots" :key="`d${k}`" :cx="d.x" :cy="d.y" r="5" :fill="d.state === 'pass' ? colors.pass : colors.fail" />
            </svg>
            <figcaption class="tabular">{{ sk.caption }}</figcaption>
          </figure>
        </div>

        <div class="mv-legend">
          <label v-for="role in COLOR_ROLES" :key="role" class="legend">
            <input type="color" v-model="colors[role]" />
            <span>{{ COLOR_LABELS[role] }}</span>
          </label>
        </div>
      </div>

      <aside class="mv-side">
        <div v-if="source?.kind === 'bundle'" class="mv-dancers" aria-label="Dancers">
          <div class="dancer">
            <input v-model="showA" type="checkbox" aria-label="show view A" />
            <span class="swatch" :style="{ background: colors.viewA }"></span>
            <span class="dname">view A</span>
            <span class="tabular muted">{{ countA ?? 0 }}/{{ instant?.joints_A.length ?? 0 }}</span>
            <Button size="small" severity="secondary" class="cmd solo" @click="solo('a')">Solo</Button>
          </div>
          <div class="dancer">
            <input v-model="showB" type="checkbox" aria-label="show view B" />
            <span class="swatch" :style="{ background: colors.viewB }"></span>
            <span class="dname">view B</span>
            <span class="tabular muted">{{ countB ?? 0 }}/{{ instant?.joints_B.length ?? 0 }}</span>
            <Button size="small" severity="secondary" class="cmd solo" @click="solo('b')">Solo</Button>
          </div>
          <div class="dancer">
            <input v-model="showRig" type="checkbox" :disabled="!rigAvailable" aria-label="show 3D rig" />
            <span class="swatch" :style="{ background: colors.rig }"></span>
            <span class="dname">3D rig</span>
            <span class="tabular muted">{{ rigSummary ? `${rigSummary.placed}/${rigSummary.total} · worst ${rigSummary.worst.toFixed(1)} px` : "hidden" }}</span>
            <Button size="small" severity="secondary" class="cmd solo" :disabled="!rigAvailable" @click="solo('rig')">Solo</Button>
          </div>
        </div>
        <div v-if="source?.kind === 'bundle'" class="mv-dancers" aria-label="Dancer split">
          <div class="notes-head">
            <span class="notes-title">dancers · continuous segments</span>
            <span class="tabular muted">{{ segments.length }}/3</span>
          </div>
          <Button
            v-for="d in dancerReadouts"
            :key="d.dancer"
            class="dancer row"
            :class="{ active: activeDancer?.dancer === d.dancer }"
            @click="jumpTo(d.start)"
          >
            <svg class="mark" viewBox="0 0 20 20" aria-hidden="true">
              <polygon v-if="lookOf(d.dancer).shape === 'diamond'" points="10,2 18,10 10,18 2,10" :fill="lookOf(d.dancer).color" fill-opacity="0.25" :stroke="lookOf(d.dancer).color" stroke-width="1.5" stroke-linecap="round" :stroke-dasharray="dashOf(d.dancer)" />
              <rect v-else-if="lookOf(d.dancer).shape === 'square'" x="4" y="4" width="12" height="12" :fill="lookOf(d.dancer).color" fill-opacity="0.25" :stroke="lookOf(d.dancer).color" stroke-width="1.5" stroke-linecap="round" :stroke-dasharray="dashOf(d.dancer)" />
              <circle v-else cx="10" cy="10" r="6" :fill="lookOf(d.dancer).color" fill-opacity="0.25" :stroke="lookOf(d.dancer).color" stroke-width="1.5" stroke-linecap="round" :stroke-dasharray="dashOf(d.dancer)" />
            </svg>
            <span class="dname">{{ d.dancer }}</span>
            <span class="tabular muted">{{ d.start.toFixed(1) }}–{{ d.end.toFixed(1) }}s · {{ d.instants }}</span>
            <span class="tabular">{{ d.gauge.cm === null ? (d.gauge.stature === null ? "—" : d.gauge.stature.toFixed(2)) : `${d.gauge.cm.toFixed(0)} cm` }}</span>
            <span class="tabular muted">{{ d.symmetry === null ? "sym —" : `sym ${d.symmetry.toFixed(2)}` }}</span>
          </Button>
          <div class="note-add">
            <input v-model="baselineM" name="baseline" class="note-label" inputmode="decimal" placeholder="baseline m" aria-label="camera baseline in metres" />
            <Button size="small" severity="secondary" class="cmd" :class="{ on: symmetrized }" @click="symmetrized = !symmetrized">symmetrize</Button>
          </div>
          <div class="muted small">
            <template v-if="activeReadout?.gauge.kg">weight band {{ activeReadout.gauge.kg[0].toFixed(0) }}–{{ activeReadout.gauge.kg[1].toFixed(0) }} kg · BMI prior, not a measurement</template>
            <template v-else>weight band needs the baseline · stature stays in baseline units</template>
          </div>
        </div>
        <div v-if="source?.kind === 'bundle'" class="mv-notes" aria-label="Checkpoints">
          <div class="notes-head">
            <span class="notes-title">checkpoints</span>
            <span class="tabular muted">{{ checkpoints.length }}</span>
          </div>
          <div class="note-add">
            <input v-model="cpName" name="checkpoint" class="note-label" placeholder="name" aria-label="checkpoint name" @keydown.enter="saveCp" />
            <Button size="small" severity="secondary" class="cmd" :disabled="!cpName.trim()" @click="saveCp">save at {{ timeLabel }}</Button>
          </div>
          <ol v-if="checkpoints.length" class="note-list">
            <li v-for="cp in checkpoints" :key="cp.name">
              <Button size="small" severity="secondary" class="cmd jump tabular" @click="restoreCp(cp)">{{ cp.t.toFixed(1) }}s</Button>
              <span class="note-tag">{{ cp.name }}</span>
              <span class="note-body muted">{{ cp.segments.map((s) => s.dancer).join("") || "no split" }}{{ cp.metresPerUnit === null ? "" : ` · ${cp.metresPerUnit} m` }}</span>
              <Button size="small" severity="secondary" class="cmd del" aria-label="delete checkpoint" @click="deleteCp(cp.name)">×</Button>
            </li>
          </ol>
        </div>
        <div v-if="source?.kind === 'bundle'" class="mv-notes" aria-label="Notes">
          <div class="notes-head">
            <span class="notes-title">notes</span>
            <Button size="small" severity="secondary" class="cmd" :disabled="!notes.length" @click="exportNotes">export</Button>
            <label class="cmd file">import<input type="file" accept="application/json,.json" hidden @change="importNotes" /></label>
          </div>
          <div v-if="notesError" class="notes-error">{{ notesError }}</div>
          <div class="note-add">
            <input v-model="noteLabel" class="note-label" placeholder="label" aria-label="note label" />
            <input v-model="noteText" class="note-text" placeholder="note at this moment" aria-label="note text" @keydown.enter="addNote" />
            <Button size="small" severity="secondary" class="cmd" :disabled="!noteText.trim()" @click="addNote">add · {{ timeLabel }}</Button>
          </div>
          <ol v-if="notes.length" class="note-list">
            <li v-for="n in notes" :key="n.id">
              <Button size="small" severity="secondary" class="cmd jump tabular" @click="jumpTo(n.t)">{{ n.t.toFixed(1) }}s</Button>
              <span class="note-tag">{{ n.label }}</span>
              <span class="note-body">{{ n.note }}</span>
              <Button size="small" severity="secondary" class="cmd del" aria-label="delete note" @click="deleteNote(n.id)">×</Button>
            </li>
          </ol>
        </div>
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
          <div v-if="support" class="muted">support · {{ support.contacts.length }} contacts · floor {{ support.floor.toFixed(0) }} mm · {{ symmetrized ? "symmetrized read" : "raw read" }}</div>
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
        <Button size="small" severity="secondary" v-if="source?.kind === 'bundle'" class="cmd" @click="downloadCsv">Export CSV</Button>
      </aside>
    </div>

    <footer class="mv-transport">
      <Button size="small" severity="secondary" class="cmd" :disabled="count < 2" @click="playing = !playing">{{ playing ? "Pause" : "Play" }}</Button>
      <div class="scrub">
        <input v-model.number="index" type="range" min="0" :max="Math.max(0, count - 1)" step="1" aria-label="Timeline" />
        <div v-if="source?.kind === 'bundle' && segments.length" class="mv-segments" aria-hidden="true">
          <span v-for="s in segments" :key="s.dancer" class="seg" :style="{ left: `${pctAt(s.start)}%`, width: `${pctAt(s.end) - pctAt(s.start)}%`, background: lookOf(s.dancer).color }" :title="s.dancer" />
        </div>
        <div v-if="source?.kind === 'bundle' && notes.length" class="mv-marks" aria-hidden="true">
          <span v-for="n in notes" :key="n.id" class="mark" :style="{ left: notePct(n.t) }" :title="n.label" />
        </div>
      </div>
      <span class="tabular">{{ timeLabel }} · {{ index + 1 }}/{{ count || 0 }}</span>
      <span v-if="density" class="muted tabular">{{ density }}</span>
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
.mv-main { display: grid; gap: var(--s3); min-width: 0; }
.mv-phases { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--s3); }
@media (max-width: 720px) { .mv-phases { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.mv-phase { margin: 0; display: grid; gap: 4px; min-width: 0; }
.mv-phase svg { width: 100%; aspect-ratio: 16 / 9; background: var(--surface); border: 1px solid var(--hair); display: block; }
.mv-phase svg.square { aspect-ratio: 1; }
.mv-phase figcaption { font-size: 11px; color: var(--muted); line-height: 1.3; }
.mv-legend { display: flex; gap: var(--s3); flex-wrap: wrap; align-items: center; }
.legend { display: inline-flex; gap: 5px; align-items: center; font-size: 11px; color: var(--muted); }
.legend input[type="color"] { width: 18px; height: 18px; padding: 0; border: 1px solid var(--hair); background: none; cursor: pointer; }
.mv-canvas { border: 1px solid var(--hair); background: linear-gradient(180deg, var(--surface), var(--bg)); min-height: 520px; height: 62vh; cursor: grab; touch-action: none; overflow: hidden; }
.mv-canvas:active { cursor: grabbing; }
.mv-side { display: grid; gap: var(--s3); align-content: start; max-height: 62vh; overflow-y: auto; overflow-x: hidden; min-height: 0; }
.mv-dancers { border: 1px solid var(--line); padding: 8px 12px; display: grid; gap: 4px; }
.dancer { display: flex; gap: 8px; align-items: center; font-size: 12px; }
.dancer.row { background: none; border: 1px solid transparent; color: inherit; font: inherit; font-size: 12px; padding: 3px 4px; text-align: left; cursor: pointer; }
.dancer.row:hover { border-color: var(--hair); }
.dancer.row.active { border-color: var(--line); background: var(--surface2); }
.dancer .mark { width: 14px; height: 14px; flex: none; }
.cmd.on { background: var(--ink); color: var(--bg); }
.small { font-size: 11px; }
.mv-segments { position: absolute; left: 0; right: 0; top: -6px; height: 4px; pointer-events: none; }
.seg { position: absolute; height: 4px; }
.dancer .dname { flex: 1; }
.swatch { width: 10px; height: 10px; border-radius: 50%; flex: none; }
.solo { padding: 1px 8px; font-size: 11px; }
.mv-notes { border: 1px solid var(--line); padding: 8px 12px; display: grid; gap: 6px; }
.notes-head { display: flex; gap: 8px; align-items: center; }
.notes-title { flex: 1; color: var(--muted); font-size: 11px; }
.notes-head .cmd, .note-add .cmd, .note-list .cmd { padding: 1px 8px; font-size: 11px; }
.file { cursor: pointer; border: 1px solid var(--line); }
.notes-error { color: var(--red, #b3261e); font-size: 11px; overflow-wrap: anywhere; }
.note-add { display: flex; gap: 4px; }
.note-add input { background: transparent; border: 1px solid var(--line); color: inherit; font: inherit; font-size: 12px; padding: 2px 6px; border-radius: 3px; min-width: 0; }
.note-label { width: 72px; flex: none; }
.note-text { flex: 1; }
.note-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; max-height: 140px; overflow-y: auto; }
.note-list li { display: flex; gap: 6px; align-items: baseline; font-size: 11px; }
.note-tag { color: var(--muted); flex: none; }
.note-body { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.scrub { position: relative; flex: 1 1 240px; display: flex; }
.scrub input[type="range"] { flex: 1; }
.mv-marks { position: absolute; left: 0; right: 0; bottom: -5px; height: 5px; pointer-events: none; }
.mark { position: absolute; width: 2px; height: 5px; background: var(--ink); opacity: 0.55; }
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
