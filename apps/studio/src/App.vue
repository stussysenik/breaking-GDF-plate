<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createActor } from "xstate";
import { Effect } from "effect";
import { buildSkeleton, createStage, JOINT_R } from "./engine/stage";
import { thumbFrameCount, thumbPose, thumbSourceFrame, type ThumbPose } from "./engine/thumb";
import { deriveMarks } from "./engine/feedback";
import { transportMachine } from "./machines/transport";
import { loadBundle, loadRig } from "./engine/load";
import { loadMotion, motionRecord, spaceNote } from "./engine/mocap";
import { analyzeBeatMap, beatMapFrames, type BeatMap } from "./engine/beatmap";
import { evaluateBeatMatch, fitKeysToBeats, gridPoints, planSnap, snapToleranceFrames, SUBDIVISIONS, type Subdivision } from "./engine/beatmatch";
import { buildKeysFile, keySegments, parseKeysFile, type KeySegment } from "./engine/keysfile";
import { clipToRecord, validateClip, type Clip1 } from "./engine/clips";
import { BBOY_CATEGORY_ORDER, findBboyClip, loadBboyManifest, loadBboyMovebook, loadBboyRecord, type BboyManifest, type BboyMovebook } from "./engine/bboy";
import { solveRecord, solveInputHash, type AuthoringBlock, type SolveParams } from "./engine/evaluate";
import { analyzeKeypoints, fetchMechanisms, generateMechanism } from "./engine/mechanism";
import { fromKeys, mechanismDefaults } from "./engine/mechanismKeys";
import type { GeneratedKeysOk, PlantSide, PowermoveAnalysis, PowermoveMechanism } from "../../../packages/contracts/src/index";
import { autosaveSketch, clearAutosave, parseSketch, restoreSketch, sketchRigError, type Sketch } from "./engine/sketch";
import { loadPoses, poseDeltas, savePoses, type SavedPose } from "./engine/poses";
import { clearVersions, deleteVersion, loadVersions, pushVersion, versionName, type Version } from "./engine/versions";
import { copyPose, pastePose, type PoseClip } from "./engine/clipboard";
import { exportWorkspace, parseWorkspace, restoreWorkspace } from "./engine/workspace";
import { NAV_VIEWS, VIEW_PRESETS, type StudioViewId, type ViewName } from "./engine/views";
import { PALETTE_GROUPS, PALETTE_PRESETS, STAGE_BG, findPreset, hasPalette, loadPalette, savePalette, solvePreset, type PalettePreset, type StagePalette } from "./engine/palette";
import { BODY_RIGS, type BodyRigId } from "./engine/body";
import { frameFromQuery, recordFromQuery, routeFromHash, viewPreset } from "./engine/routing";
import { keyPath, plotScale, plotX, plotY } from "./engine/curvePlot";
import type { CurveName } from "./engine/easing";
import { bakeKeys } from "./engine/bake";
import { referenceFrames, referenceIndex, stepKey } from "./engine/frames";
import { cameraFacts, deckFacts, loadFacts, plateFacts } from "./engine/facts";
import { recordIdentity, subjectFacts } from "./engine/subject";
import { battleGroups, battleOf, catalogOf, danceMetaOf, detailIdOf, familyOf, filterRecords, genreOf, licenseLabel, licenseOf, provenanceOf, regimeLabel, regimeOf, SEX_LABEL, SETTING_ORDER, settingLabel, settingName, settingOf, statusOf, titleOf, type DanceMeta, type Family, type Setting } from "./engine/library";
import { shortcutFor, SHORTCUT_HELP } from "./engine/shortcuts";
import { restoreLayout, watchLayout } from "./engine/layout";
import { jointDelta } from "./engine/joints";
import { jointContacts } from "./engine/contacts";
import { LIMB_KEYS, limbActivation } from "./engine/activation";
import { editsMatchJoints, clearRecordData, loadEdits, loadHistory, saveEdits, saveHistory, saveKeyLabels, saveSequence, type KeyLabelEdit } from "./engine/edits";
import { sequenceGaps, appendClipToSequence, closeGapInSequence, resizeGapInSequence, insertGapInSequence, removeClipFromSequence, setGapEase as setGapEasePure, clipSourceLabel as clipSourceLabelText, displayClipName, alignPoseXY, pelvisOf, type SequenceClip, type SequenceGap, type GapEaseEntry, type GapEase } from "./engine/sequence";
import { authoredRecord, duplicateRecord, isAuthored, loadAuthored, mergeAuthored, mirrorRecord, saveAuthored, type MetaRecord } from "./engine/authored";
import { addTag, loadTags, normalizeTag, removeTag, saveTags, tagCounts, tagsOf, type TagStore } from "./engine/tags";
import { buildCombo, duplicatePick, loadCombo, movePick, saveCombo, type ComboPick } from "./engine/combo";
import { mirrorPartners, mirrorPose as mirrorPoseRows } from "./engine/mirror";
import { beatFrames, detectTempo, snapFrame, waveformPeaks } from "./engine/music";
import { fileMeta, intake, isTextIntake } from "./engine/intake";
import { parseRecipe, recipeRecord, recordToRecipe, type Recipe } from "./engine/recipe";
import { createAutomation, parseUiRecipeText, type UiBindings, type UiRecipe, type UiRun } from "./engine/automation";
import CopCanvas from "./components/CopCanvas.vue";
import FigurineEditor from "./components/FigurineEditor.vue";
import SupportPolygon from "./components/SupportPolygon.vue";
import ForceGrid from "./components/ForceGrid.vue";
import StatusStrip from "./components/StatusStrip.vue";
import PoseShelf from "./components/PoseShelf.vue";
import Waveform from "./components/Waveform.vue";
import Contacts from "./components/Contacts.vue";
import Timeline from "./components/Timeline.vue";
import ModelerTimelines, { type HistoryMark } from "./components/ModelerTimelines.vue";
import { haptic, type HapticKind } from "./engine/haptics";
import UiConsole from "./components/UiConsole.vue";
import UiKit from "./components/UiKit.vue";
import CommandPalette from "./components/CommandPalette.vue";
import MultiviewStage from "./components/MultiviewStage.vue";
import JobStrip from "./components/JobStrip.vue";
import { ui } from "./engine/ui";
import { jobs } from "./engine/jobStatus";
import { loadPanel, panelsFor, savePanel, SIDEBAR_PANELS, type SidebarPanelId } from "./engine/panels";
import { leadRuns, loadLayers, saveLayers, type AnalyticsLayers } from "./engine/analytics";
import { LASER_DENSITIES, loadLaserDensity, readingOf, saveLaserDensity, type LaserDensityId } from "./engine/levels";
import { readPref, writePref } from "./engine/storage";
import { rotationAt } from "./engine/rotation";
import type { UiElement } from "./engine/uiRegistry";
import FrameMarkers from "./components/FrameMarkers.vue";
import MuReqChart from "./components/MuReqChart.vue";
import Segmented from "./components/primitives/Segmented.vue";
import { spaceOf, type Bundle, type RecordItem, type Rig } from "../../../packages/contracts/src/index";

type View = StudioViewId;
const view = ref<View>("studio");
const activePanel = ref<SidebarPanelId>(loadPanel());
watch(activePanel, (p) => savePanel(p));
// Mobile sheet: on a phone the inspector docks at the bottom and starts
// collapsed so the stage keeps the screen. Desktop ignores the state in CSS.
const sheet = ref<"closed" | "half" | "full">("closed");
function cycleSheet() {
  sheet.value = sheet.value === "full" ? "half" : "full";
}
const routeNote = ref("");
const bundle = ref<Bundle | null>(null);
const rig = ref<Rig | null>(null);
const rigErr = ref<string>("");
const selectedId = ref<string>("");
const libFilter = ref<"all" | "up" | "down">("all");
const libFamily = ref<"all" | Family>("all");
const libGenre = ref<string>("all");
const libSetting = ref<"all" | Setting>("all");
// The AIST++ database row is a set of fields, so each one is a criterion.
const libDancer = ref<string>("all");
const libRound = ref<string>("all");
const libSex = ref<string>("all");
const libTag = ref<string>("all");
const libQuery = ref<string>("");
const libGroup = ref<"catalog" | "battle">("catalog");
const customTags = ref<TagStore>(loadTags());
const tagEditId = ref<string>("");
const tagDraft = ref<string>("");
// A string ref inside v-for collects an array of elements, even when v-if
// leaves exactly one mounted.
const tagInput = ref<HTMLInputElement[] | null>(null);
const err = ref<string>("");
const THEME_KEY = "bf.theme";
const theme = ref<"light" | "dark">(readPref(THEME_KEY) === "dark" ? "dark" : "light");
const frame = ref(0);
const total = ref(0);
const playing = ref(false);
// Playback rate and frame shape are stage settings, not document facts: they
// change how a take plays and exports, never the record itself.
const speed = ref(1);
type AspectId = "free" | "16:9" | "9:16" | "1:1";
const ASPECT_OPTIONS: { label: string; value: AspectId }[] = [
  { label: "Free", value: "free" },
  { label: "16:9", value: "16:9" },
  { label: "9:16", value: "9:16" },
  { label: "1:1", value: "1:1" },
];
const aspect = ref<AspectId>("free");
const evalState = ref<"idle"|"running"|"done">("idle");
const evalNote = ref<string>("");
const physicsFloor = ref(1.2);
const physicsSpeed = ref(1);
const physicsMass = ref(70);
const physicsHeight = ref(175);
const physicsHash = ref("");
const physicsPendingHash = ref("");
const physicsAuthoring = ref<AuthoringBlock | null>(null);
const physicsGate1 = ref<{ status?: string; reason?: string; numbers?: Record<string, unknown> } | null>(null);
const physicsError = ref("");
// Physics is a check, not the default surface: off means the figure moves
// exactly as keyed, and every solve path returns early until the box is ticked.
const PHYSICS_KEY = "bf.modeler.physicsOn";
const HAPTICS_KEY = "bf.haptics";
const physicsOn = ref(readPref(PHYSICS_KEY) === "1");
const hapticsOn = ref(readPref(HAPTICS_KEY) !== "0");
function buzz(kind: HapticKind) { haptic(kind, hapticsOn.value); }
watch(physicsOn, (on) => {
  writePref(PHYSICS_KEY, on ? "1" : "0");
  if (!on) {
    if (solveTimer) { clearTimeout(solveTimer); solveTimer = null; }
    if (solveAbort) { solveAbort.abort(); solveAbort = null; }
    physicsAuthoring.value = null;
    physicsGate1.value = null;
    physicsError.value = "";
    evalState.value = "idle";
    evalNote.value = "physics off";
    actor.send({ type: "PHYSICS_DONE" });
  } else {
    schedulePhysicsSolve(0);
  }
});
watch(hapticsOn, (on) => writePref(HAPTICS_KEY, on ? "1" : "0"));
let solveAbort: AbortController | null = null;
let solveTimer: ReturnType<typeof setTimeout> | null = null;
// The last few edits/undo/redo land on the keyframe timeline as marks.
const actionMarks = ref<HistoryMark[]>([]);
function noteAction(kind: HistoryMark["kind"], label: string, at = stage.getFrame()) {
  actionMarks.value = [...actionMarks.value.slice(-7), { frame: at, kind, label }];
}
const historyDepth = ref<[number, number]>([0, 0]);
// Load status of the open record's stored edits; kept apart from evalNote so a
// restore can never overwrite a Gate verdict.
const loadNote = ref<string>("");
const importMeta = ref<[string, string][]>([]);
const importNote = ref("No file loaded.");
const stageEl = ref<HTMLElement | null>(null);
const deckEl = ref<HTMLElement | null>(null);
const modelerEl = ref<HTMLElement | null>(null);
const joint = ref(9);
const locked = ref<number[]>([]);
const lockNote = ref("");
const retimeFactor = ref(1);
const frameCount = ref(60);
const poseNow = ref<number[][] | null>(null);
const savedSketch = ref<Sketch | null>(null);
const dropActive = ref(false);
const importedBundle = ref(false);
const joints = computed(() => rig.value?.joints ?? []);
// The wider per-joint set decides whether the plate is loaded this frame. A
// readout that outlives its contact is a lie, so every current-frame consumer
// (tile load, CoP, stage marks) reads this one gate.
const contactNow = computed(() => {
  const p = poseNow.value;
  const names = joints.value;
  if (!p || !names.length) return [] as string[];
  const set = jointContacts([p], names, { radius: JOINT_R })[0];
  return [...set].map((i) => names[i]);
});
const hasContact = computed(() => contactNow.value.length > 0);
// The rig contract is the truth; the declared render radii are ours. Surface
// disagreement instead of hiding a fallback or a stale name.
const rigAudit = computed(() => {
  const r = rig.value;
  if (!r) return null;
  const served = new Set(r.joints);
  const rows = r.joints.map((name, i) => ({ i, name, mass: r.mass_fraction?.[i], radius: JOINT_R[name] }));
  return {
    rows,
    missingRadius: rows.filter((x) => x.radius == null).map((x) => x.name),
    staleRadius: Object.keys(JOINT_R).filter((n) => !served.has(n)),
    massSum: r.mass_fraction?.reduce((a, b) => a + b, 0) ?? null,
  };
});

const keyframes = ref<number[]>([0]);
const keysSel = ref<number[]>([]);
const keyLabelMap = ref<Record<number, string>>({});
const keyClipCount = ref(0);
const stage = createStage();
// Stage colours and the CCTV pane assignment are UI state: the stage draws
// them, localStorage keeps the colours across reloads.
// A fresh install starts from the floor preset solved for the current theme,
// so the palette is always preset-owned until the first hand edit.
const palette = ref<StagePalette>(hasPalette() ? loadPalette() : solvePreset(PALETTE_PRESETS[0], STAGE_BG.light));
const dotVars = computed(() => ({
  "--dot-pass": palette.value.dotPass,
  "--dot-fail": palette.value.dotFail,
  "--dot-motion": palette.value.dotMotion,
} as Record<string, string>));
// Dancer body template: a setting, not a document fact, so it persists on this
// machine the same way the palette does.
const BODY_KEY = "bf.bodyRig";
// The old setting stored a bare SMPL-X model id; carry it over as its rig id
// so a saved choice survives the rename.
const LEGACY: Record<string, BodyRigId> = { neutral: "smplx-neutral", female: "smplx-female", male: "smplx-male" };
const savedRig = readPref(BODY_KEY) ?? LEGACY[readPref("bf.bodyModel") ?? ""] ?? null;
const bodyRig = ref<BodyRigId>(BODY_RIGS.some((r) => r.id === savedRig) ? (savedRig as BodyRigId) : "skeleton");
watch(bodyRig, (id) => {
  writePref(BODY_KEY, id);
  stage.setBodyRig(id);
});
// Skeleton overlay: on/off and its colour are settings of their own, kept
// beside the rig choice so any surface can be read against the bones.
const SKELETON_KEY = "bf.skeletonOn";
const skeletonOn = ref(readPref(SKELETON_KEY) !== "0");
watch(skeletonOn, (on) => {
  writePref(SKELETON_KEY, on ? "1" : "0");
  stage.setSkeleton(on);
});
// Skeleton colour: the rig's own colours, or one custom hex kept on this
// machine. "custom" is the only mode that writes a colour.
const SKELETON_MODE_KEY = "bf.skeletonMode";
const SKELETON_COLOR_KEY = "bf.skeletonColor";
const skeletonMode = ref<"original" | "custom">(readPref(SKELETON_MODE_KEY) === "custom" ? "custom" : "original");
const skeletonColor = ref(readPref(SKELETON_COLOR_KEY) ?? "#18a0fb");
const skeletonHex = computed(() => (skeletonMode.value === "custom" ? parseInt(skeletonColor.value.slice(1), 16) : null));
watch([skeletonMode, skeletonColor], () => {
  writePref(SKELETON_MODE_KEY, skeletonMode.value);
  writePref(SKELETON_COLOR_KEY, skeletonColor.value);
  stage.setSkeletonColor(skeletonHex.value);
});
const POSEMODE_KEY = "bf.modeler.poseMode";
const SNAP_KEY = "bf.modeler.snapOn";
const SNAP_MM_KEY = "bf.modeler.snapMm";
const SNAP_AXES_KEY = "bf.modeler.snapAxes";
const poseMode = ref(readPref(POSEMODE_KEY) !== "0");
const snapOn = ref(readPref(SNAP_KEY) !== "0");
const snapMm = ref(Math.max(1, Number(readPref(SNAP_MM_KEY) ?? "25") || 25));
const snapAxes = ref({ x: true, y: true, z: true });
try { const raw = readPref(SNAP_AXES_KEY); if (raw) snapAxes.value = { ...snapAxes.value, ...JSON.parse(raw) }; } catch {}
const timelineZoom = ref(1);
watch(poseMode, (on) => { writePref(POSEMODE_KEY, on ? "1" : "0"); stage.setPoseMode(on); });
watch([snapOn, snapMm, snapAxes], () => {
  writePref(SNAP_KEY, snapOn.value ? "1" : "0");
  writePref(SNAP_MM_KEY, String(snapMm.value));
  writePref(SNAP_AXES_KEY, JSON.stringify(snapAxes.value));
  stage.setSnapMm(snapOn.value ? snapMm.value : 0);
  stage.setSnapAxes(snapAxes.value);
}, { deep: true });
// The stage canvas is transparent over the page, so the palette solves against
// the page background: white in light, black in dark.
const stageBg = computed(() => STAGE_BG[theme.value]);
const activePreset = computed(() => findPreset(palette.value)?.preset.id ?? null);
const presetSwatches = computed(() =>
  PALETTE_PRESETS.map((preset) => {
    const s = solvePreset(preset, stageBg.value);
    return { preset, colors: [s.force, s.cop, s.com, s.select, s.ghost, s.figurine] };
  }),
);
const CCTV_VIEWS: ViewName[] = ["track", "front", "side", "plan", "force"];
const cctvViews = ref<ViewName[]>(["track", "front", "side", "plan"]);
const cctvFocus = ref<number | null>(null);
const actor = createActor(transportMachine);
actor.subscribe((snap) => {
  playing.value = snap.matches("playing");
  frame.value = snap.context.frame;
  total.value = snap.context.total;
  if (snap.matches("evaluatingPhysics")) evalState.value = "running";
});
actor.start();

const records = computed(() => bundle.value?.records ?? []);
const selected = computed(() => records.value.find((r) => r.id === selectedId.value) ?? records.value[0] ?? null);
// The viewport projection switch: 2D is the flat orthographic drawing, 3D the
// orbit. It changes the projection only; a 2D record never gains depth.
const SPACE_OPTIONS = [
  { value: "2d", label: "2D flat" },
  { value: "3d", label: "3D orbit" },
];
const flatView = ref(false);
const is2d = computed(() => spaceOf(selected.value ?? {}) === "2d");
const clipMeta = ref<Clip1 | null>(null);
const clipRecordId = ref("");
const shownClip = computed(() => (clipRecordId.value && selectedId.value === clipRecordId.value ? clipMeta.value : null));
function setSpaceMode(v: string) {
  flatView.value = v === "2d";
  stage.setFlat(flatView.value);
}
// The stage computes the 2D gate once per loaded record; reading it back keeps
// one formula. selectedId is read so the computed re-runs after stage.load.
const gate2d = computed(() => {
  void selectedId.value;
  return is2d.value ? stage.gate2d() : null;
});
const torsoMedianPx = computed(() => {
  const s = selected.value?.torso_scale ?? [];
  if (!s.length) return null;
  const sorted = [...s].sort((a, b) => a - b);
  return Math.round(sorted[Math.floor(sorted.length / 2)] * 10) / 10;
});
const peakTiles = computed(() => {
  const r = selected.value as any;
  const force = r?.force as number[][][] | undefined;
  const out = Array(9).fill(0);
  if (!force) return out;
  for (const fr of force) for (let t=0;t<Math.min(9, fr.length); t++) {
    const sum = (fr[t]||[]).reduce((a:number,v:number)=>a+(+v||0),0);
    if (sum>out[t]) out[t]=sum;
  }
  return out.map((v:number)=>Math.round(v));
});
const hasDcop = computed(() => !!((selected.value as any)?.dcop?.length));
const hasForce = computed(() => !!((selected.value as any)?.force?.length));
const frameIndex = computed(() => Math.max(0, Math.min(frame.value, Math.max(0, total.value - 1))));
// Rigify muscle volumes read the plate: each loaded tile is attributed to the
// nearest contacting limb. A proximity heuristic, labelled as such on the
// readout, never a measured per-muscle force.
const activation = computed(() => {
  if (bodyRig.value !== "rigify") return null;
  const p = poseNow.value, names = joints.value;
  const r = selected.value as any;
  const force = r?.force?.[Math.max(0, Math.min(frameIndex.value, (r?.force?.length ?? 1) - 1))] as number[][] | undefined;
  if (!p || !names.length || !force) return null;
  return limbActivation(force, p, names, { radius: JOINT_R });
});
const activationText = computed(() => {
  const a = activation.value;
  if (!a) return "";
  return LIMB_KEYS.filter((k) => a[k] > 0).map((k) => `${k} ${Math.round(a[k] * 100)}%`).join(" · ");
});
watch(activation, (a) => stage.setActivation(a));
const frictionLimit = computed<number | undefined>(() => {
  const v = (selected.value as any)?.gates?.gate1?.numbers?.friction;
  return v == null ? undefined : Number(v);
});
const frameTiles = computed(() => {
  // No contact, no load: the plate is a reaction, so an airborne frame shows
  // empty tiles instead of the record's numbers.
  if (!hasContact.value) return Array(9).fill(null);
  const r = selected.value as any;
  const fr = r?.force?.[Math.max(0, Math.min((r?.force?.length||1)-1, frame.value))];
  if (!fr) return Array(9).fill(null);
  return fr.slice(0,9).map((tile: number[]) => Math.round((tile||[]).reduce((a:number,v:number)=>a+(+v||0),0)));
});
// The Library is the dataset's front page: filter by source, by the genre code
// the source itself carries, and by regime; rows group under those headers.
const FAMILY_ORDER: Family[] = ["AIST++", "BRACE", "CMU", "LAFAN1", "Studio"];
const familyCounts = computed(() => {
  const m = new Map<Family, number>();
  for (const r of records.value) {
    const f = familyOf(r, bundle.value?.source);
    m.set(f, (m.get(f) ?? 0) + 1);
  }
  return FAMILY_ORDER.filter((f) => m.has(f)).map((f) => ({ family: f, count: m.get(f) ?? 0 }));
});
const genreOptions = computed(() => {
  const m = new Map<string, { code: string; label: string; family: Family; count: number }>();
  for (const r of records.value) {
    const g = genreOf(r, bundle.value?.source);
    if (!g) continue;
    const cur = m.get(g.code) ?? { ...g, count: 0 };
    cur.count++;
    m.set(g.code, cur);
  }
  return [...m.values()].sort((a, b) => FAMILY_ORDER.indexOf(a.family) - FAMILY_ORDER.indexOf(b.family) || a.label.localeCompare(b.label));
});
const visibleGenres = computed(() => libFamily.value === "all" ? genreOptions.value : genreOptions.value.filter((g) => g.family === libFamily.value));
function setFamily(v: string) {
  libFamily.value = v as "all" | Family;
  if (libGenre.value !== "all" && !visibleGenres.value.some((g) => g.code === libGenre.value)) libGenre.value = "all";
}
const settingCounts = computed(() => {
  const m = new Map<Setting, number>();
  for (const r of records.value) {
    const s = settingOf(r, bundle.value?.source);
    m.set(s, (m.get(s) ?? 0) + 1);
  }
  return SETTING_ORDER.filter((s) => m.has(s)).map((s) => ({ setting: s, label: settingName(s), count: m.get(s) ?? 0 }));
});
// Each AIST++ criterion is one field of the name, counted for the pickers.
const danceMetas = computed(() => records.value.map((r) => danceMetaOf(r)).filter((m): m is DanceMeta => m !== null));
function counted(values: string[]): { value: string; count: number }[] {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true }));
}
const dancerOptions = computed(() => counted(danceMetas.value.map((m) => m.dancer)));
const roundOptions = computed(() => counted(danceMetas.value.map((m) => m.round)));
const sexOptions = computed(() => counted(danceMetas.value.map((m) => SEX_LABEL[m.sex])));
function rowTags(r: RecordItem): string[] {
  return [...new Set([...(r.tags ?? []), ...tagsOf(customTags.value, r.id)])];
}
// Tags are a finding aid, not a dump: a fixed few show, the rest stay one
// hover away, so every row keeps the same shape.
const TAG_SHOWN = 4;
function shownTags(r: RecordItem): string[] { return rowTags(r).slice(0, TAG_SHOWN); }
function restTags(r: RecordItem): string[] { return rowTags(r).slice(TAG_SHOWN); }
const tagOptions = computed(() => {
  const m = new Map<string, number>();
  for (const r of records.value) for (const t of rowTags(r)) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
});
// Row previews are cached per record: the library re-renders on every filter
// change, and the pose geometry only changes when the keypoints do.
const thumbs = new Map<string, { kp: unknown; pose: ThumbPose | null }>();
// The rig's bone edges are the same for every row, so they are mapped once.
const rigBones = computed<[number, number][] | null>(() =>
  rig.value ? buildSkeleton(rig.value).map((b) => [b.a, b.b] as [number, number]) : null,
);
// Preview playback: one row at a time, so the shared timer only redraws the
// clip being watched. A click pins it; the same click releases it.
const playId = ref("");
const playPos = ref(0);
let playTimer: number | undefined;
function stopPlay() {
  playId.value = "";
  playPos.value = 0;
  if (playTimer !== undefined) { clearInterval(playTimer); playTimer = undefined; }
}
function togglePlay(r: RecordItem) {
  if (playId.value === r.id) { stopPlay(); return; }
  stopPlay();
  if (thumbFrameCount(r.keypoints) < 2) return;
  playId.value = r.id;
  playTimer = window.setInterval(() => {
    const rec = records.value.find((x) => x.id === playId.value);
    if (!rec) { stopPlay(); return; }
    const count = thumbFrameCount(rec.keypoints);
    if (count < 2) { stopPlay(); return; }
    // One pass, then stop: the preview shows the take, it does not loop.
    if (playPos.value + 1 >= count) { stopPlay(); return; }
    playPos.value += 1;
  }, 90);
}
// Filtering a playing row away ends its playback instead of leaving a timer.
watch([libFilter, libFamily, libGenre], stopPlay);
onBeforeUnmount(stopPlay);
function thumbOf(r: RecordItem): ThumbPose | null {
  const space = spaceOf(r);
  const bones = space === "2d" ? null : rigBones.value;
  if (playId.value === r.id) {
    const count = thumbFrameCount(r.keypoints);
    const total = (r.keypoints ?? []).length;
    return thumbPose(r.keypoints, { space, bones, frame: thumbSourceFrame(playPos.value, count, total) });
  }
  const hit = thumbs.get(r.id);
  if (hit && hit.kp === r.keypoints) return hit.pose;
  const pose = thumbPose(r.keypoints, { space, bones });
  thumbs.set(r.id, { kp: r.keypoints, pose });
  return pose;
}
function setTags(next: TagStore) {
  customTags.value = next;
  if (!saveTags(next)) evalNote.value = "tags not saved · storage unavailable or full";
}
function startTag(id: string) {
  if (tagEditId.value && tagDraft.value.trim()) commitTag(tagEditId.value);
  tagEditId.value = id;
  tagDraft.value = "";
  void nextTick(() => tagInput.value?.[0]?.focus());
}
function cancelTag() {
  tagEditId.value = "";
  tagDraft.value = "";
}
function commitTag(id: string) {
  const tag = normalizeTag(tagDraft.value);
  if (tag) setTags(addTag(customTags.value, id, tag));
  tagEditId.value = "";
  tagDraft.value = "";
}
function blurTag(id: string) {
  if (tagEditId.value !== id) return;
  if (tagDraft.value.trim()) commitTag(id);
  else cancelTag();
}
function dropTag(id: string, tag: string) {
  setTags(removeTag(customTags.value, id, tag));
}
const filtered = computed(() => {
  const src = bundle.value?.source;
  let list = filterRecords(records.value, libFilter.value);
  if (libFamily.value !== "all") list = list.filter((r) => familyOf(r, src) === libFamily.value);
  if (libGenre.value !== "all") list = list.filter((r) => genreOf(r, src)?.code === libGenre.value);
  if (libSetting.value !== "all") list = list.filter((r) => settingOf(r, src) === libSetting.value);
  if (libDancer.value !== "all") list = list.filter((r) => danceMetaOf(r)?.dancer === libDancer.value);
  if (libRound.value !== "all") list = list.filter((r) => danceMetaOf(r)?.round === libRound.value);
  if (libSex.value !== "all") list = list.filter((r) => { const m = danceMetaOf(r); return m ? SEX_LABEL[m.sex] === libSex.value : false; });
  if (libTag.value !== "all") list = list.filter((r) => rowTags(r).includes(libTag.value));
  const q = libQuery.value.trim().toLowerCase();
  if (q) list = list.filter((r) => `${r.id} ${r.name ?? ""} ${rowTags(r).join(" ")}`.toLowerCase().includes(q));
  return [...list].sort((a, b) =>
    FAMILY_ORDER.indexOf(familyOf(a, src)) - FAMILY_ORDER.indexOf(familyOf(b, src)) ||
    catalogOf(a, src).localeCompare(catalogOf(b, src)) ||
    (a.name || a.id || "").localeCompare(b.name || b.id || ""));
});
function groupCatalog(list: RecordItem[]): { head: string; recs: RecordItem[] }[] {
  const src = bundle.value?.source;
  const out: { head: string; recs: RecordItem[] }[] = [];
  let last = "";
  for (const r of list) {
    const head = catalogOf(r, src);
    if (head !== last) { last = head; out.push({ head, recs: [] }); }
    out[out.length - 1].recs.push(r);
  }
  return out;
}
const grouped = computed(() => {
  if (libGroup.value !== "battle") return groupCatalog(filtered.value);
  const battles = battleGroups(filtered.value).map((b) => ({
    head: `${b.label} · ${b.clips.length} clips · ${b.rounds.length} rounds · ${b.dancers.length} dancers`,
    recs: b.clips,
  }));
  return [...battles, ...groupCatalog(filtered.value.filter((r) => !battleOf(r)))];
});
// A motion file says where it came from; BRACE-derived motion is S-Lab 1.0
// non-commercial, so the chip shows it and every export keeps the field.
function licenceChip(r: RecordItem): { text: string; title: string } | null {
  // The licence rides in meta on served datasets and top-level on generated
  // motion files; either way it must show, or a non-commercial clip reads free.
  const lic = (r as MetaRecord).meta?.license ?? r.license;
  if (typeof lic !== "string" || !lic) return null;
  const nc = /non-?commercial/i.test(lic);
  return {
    text: nc ? "non-commercial" : lic,
    title: nc ? "BRACE-derived motion · S-Lab 1.0 · commercial use needs a license from the BRACE authors" : lic,
  };
}
const licences = computed(() => new Map(records.value.map((r) => [r.id, licenceChip(r)])));

function provenance(r: RecordItem | null): string {
  return r ? provenanceOf(r, bundle.value?.source) : "—";
}
function regime(r: RecordItem): string {
  // A 2D record has no depth: regime is a 3D reading and stays unverified.
  return spaceOf(r) === "2d" ? "2D (unverified)" : regimeLabel(r);
}
// Regime scans every keypoint of a clip through reactive proxies; the template
// asks per record per render, so it is computed once per record instead.
const regimes = computed(() => new Map(records.value.map((r) => [r.id, regime(r)])));
function toggleTheme() {
  theme.value = theme.value === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = theme.value;
  writePref(THEME_KEY, theme.value);
  // A preset-owned palette re-solves for the new background; hand edits stay.
  const owned = findPreset(palette.value);
  if (owned) palette.value = { ...solvePreset(owned.preset, stageBg.value) };
}
function syncTransport() {
  total.value = stage.getTotal();
  frame.value = stage.getFrame();
  keyframes.value = stage.keyframes();
  frameCount.value = total.value;
  historyDepth.value = stage.historyDepth();
  keyLabelMap.value = Object.fromEntries(stage.keyLabels().map((k) => [k.frame, k.label]));
  keysSel.value = keysSel.value.filter((f) => keyframes.value.includes(f));
  keyClipCount.value = stage.keyClipboardCount();
  syncSequenceFromStage();
}
// Switching records must not discard authored keys or the undo steps that
// produced them: both are saved under the record's id and restored rig-checked.
function stageKeyLabels(): KeyLabelEdit[] {
  return stage.keyLabels().filter((k) => k.label).map((k) => [k.frame, k.label] as KeyLabelEdit);
}
function saveStageEdits(id: string, joints: string[], keys = stage.exportKeys(), curves = stage.exportCurves(), labels: KeyLabelEdit[] = stageKeyLabels()) {
  saveEdits(id, joints, keys, curves);
  saveKeyLabels(id, joints, labels);
  saveSequence(id, joints, { clips: stage.clips(), gapEases: stage.gapEases(), total: stage.getTotal() });
}
function keepEdits() {
  const id = selected.value?.id;
  if (!id) return;
  const joints = rig.value?.joints ?? [];
  saveStageEdits(id, joints);
  saveHistory(id, joints, stage.exportHistory());
}
function restoreEdits(id: string) {
  const stored = loadEdits(id);
  loadNote.value = "";
  // Clips are annotations, not joint-dependent keys: they restore even when
  // the envelope's keys came from another rig.
  seqClipsState.value = stored?.clips ?? [];
  seqGapEases.value = stored?.gapEases ?? [];
  if (!stored) { stage.setSequence([], [], stage.getTotal()); return; }
  if (!editsMatchJoints(stored, rig.value?.joints ?? [])) {
    stage.setSequence(stored.clips ?? [], stored.gapEases ?? [], stored.total);
    loadNote.value = `stored edits for ${id} are from another rig; not restored`;
    return;
  }
  stage.importKeys(stored.keys, stored.curves);
  stage.importKeyLabels(stored.labels ?? []);
  stage.setSequence(stored.clips ?? [], stored.gapEases ?? [], stored.total ?? stage.getTotal());
  const hist = loadHistory(id);
  const n = hist && editsMatchJoints(hist, rig.value?.joints ?? []) ? stage.importHistory(hist.entries) : 0;
  syncSequenceFromStage();
  loadNote.value = `restored ${stored.keys.length} keys${n ? ` · ${n} undo steps` : ""} for ${id}`;
}
function openRecord(r: RecordItem, to: View) {
  keepEdits();
  selectedId.value = r.id;
  // A reference that becomes the open record is no longer a reference.
  if (ghostId.value === r.id) setGhostMove("");
  if (bundle.value) stage.load(bundle.value, r.id);
  // A pinned route keeps its projection (the 3D viewer refuses a 2D record
  // with a reason); otherwise the record's own space decides: 2D opens flat.
  if (to === "studio-2d") setSpaceMode("2d");
  else if (to === "studio-3d") setSpaceMode("3d");
  else flatView.value = stage.flat();
  restoreEdits(r.id);
  refreshVersions();
  syncTransport();
  view.value = to;
}
// Authored moves live on this machine only: they ride in the in-memory bundle
// and every change writes the whole authored set back to local storage.
function saveLocalAuthored() {
  if (!saveAuthored(bundle.value?.records ?? [])) evalNote.value = "authored moves not saved · storage unavailable or full";
}
function newMove() {
  const b = bundle.value, base = selected.value ?? b?.records[0];
  if (!b || !rig.value || !base) { evalNote.value = "new move needs a loaded bundle and rig"; return; }
  const rec = authoredRecord(b.records, rig.value, base);
  b.records.push(rec);
  saveLocalAuthored();
  openRecord(rec, "studio");
  evalNote.value = "new move · key a pose, move it, tween";
}
function duplicateMove() {
  const b = bundle.value, r = selected.value;
  if (!b || !r) return;
  keepEdits();
  const rec = duplicateRecord(b.records, r);
  b.records.push(rec);
  // A copy branches from the current keys, like legacy's `_keys` copy, so the
  // new record opens with the same authored keys and undo steps.
  const joints = rig.value?.joints ?? [];
  saveStageEdits(rec.id, joints);
  saveHistory(rec.id, joints, stage.exportHistory());
  saveLocalAuthored();
  openRecord(rec, "studio");
  evalNote.value = `duplicated as ${rec.id}`;
}
function mirrorMove() {
  const b = bundle.value, r = selected.value, joints = rig.value?.joints ?? [];
  if (!b || !r) return;
  if (!joints.length) { evalNote.value = "mirror needs a rig"; return; }
  if (!(r.keypoints as unknown[] | undefined)?.length) { evalNote.value = "mirror: this move has no keypoints"; return; }
  keepEdits();
  const rec = mirrorRecord(b.records, r, joints);
  b.records.push(rec);
  // Keys and easing swap sides with the motion, so the mirrored move opens
  // with its own mirrored keys instead of the source's.
  const partners = mirrorPartners(joints);
  saveStageEdits(
    rec.id,
    joints,
    stage.exportKeys().map((k) => ({ frame: k.frame, pose: mirrorPoseRows(k.pose, joints) })),
    stage.exportCurves().map(([j, c]) => [partners[j] ?? j, c]),
  );
  saveLocalAuthored();
  openRecord(rec, "studio");
  evalNote.value = `mirrored as ${rec.id}`;
}
function deleteMove(r: RecordItem) {
  const b = bundle.value;
  if (!b) return;
  if (!window.confirm(`Delete ${r.name || r.id}? Its saved edits on this machine are removed too.`)) return;
  const was = selected.value?.id === r.id;
  b.records = b.records.filter((x) => x.id !== r.id);
  clearRecordData(r.id);
  clearVersions(r.id);
  if (ghostId.value === r.id) setGhostMove("");
  saveLocalAuthored();
  if (was && b.records.length) openRecord(b.records[0], view.value);
  else if (!b.records.length) { selectedId.value = ""; versions.value = []; }
  evalNote.value = `deleted ${r.id}`;
}
// Combo: a queue of record ids joined into one motion, legacy's buildCombo.
// The queue is saved on every change so a reload never loses it.
const combo = ref<string[]>(loadCombo());
const comboNote = ref("+ Combo on a move appends it to the combo");
function refreshComboNote() {
  comboNote.value = combo.value.length
    ? `${combo.value.length} move${combo.value.length > 1 ? "s" : ""} · ${combo.value.join(" → ")}`
    : "+ Combo on a move appends it to the combo";
}
watch(combo, (ids) => {
  if (!saveCombo(ids)) comboNote.value = "combo not saved · storage unavailable or full";
});
refreshComboNote();
function addToCombo(r: RecordItem) {
  combo.value = [...combo.value, r.id];
  refreshComboNote();
}
function removeCombo(i: number) {
  combo.value = combo.value.filter((_, k) => k !== i);
  refreshComboNote();
}
function reorderCombo(i: number, delta: number) {
  combo.value = movePick(combo.value, i, delta);
  refreshComboNote();
}
function duplicateCombo(i: number) {
  combo.value = duplicatePick(combo.value, i);
  refreshComboNote();
}
function clearCombo() {
  combo.value = [];
  refreshComboNote();
}
function buildComboAction() {
  const b = bundle.value;
  if (!b) return;
  const picks: ComboPick[] = combo.value.flatMap((id) => {
    const rec = b.records.find((r) => r.id === id);
    if (!rec) return [];
    // The open record's live keys win over its last saved envelope.
    if (rec.id === selected.value?.id) return [{ rec, keys: stage.exportKeys(), curves: stage.exportCurves() }];
    const e = loadEdits(rec.id);
    return [{ rec, keys: e?.keys ?? [], curves: e?.curves ?? [] }];
  });
  const out = buildCombo(picks);
  if ("error" in out) { comboNote.value = out.error; return; }
  const i = b.records.findIndex((r) => r.id === out.id);
  if (i >= 0) b.records[i] = out.rec; else b.records.push(out.rec);
  const joints = rig.value?.joints ?? [];
  // A rebuilt combo starts clean: stale edits, undo and versions under the
  // same derived id must not land on fresh frames (legacy's `_edits = new Map()`).
  saveEdits(out.id, joints, out.keys, out.curves);
  saveHistory(out.id, joints, []);
  clearVersions(out.id);
  saveLocalAuthored();
  openRecord(out.rec, "studio");
  comboNote.value = `${out.id} · ${out.seconds.toFixed(1)}s · export it as one motion`;
}
function playPause() {
  if (stage.isPlaying()) {
    stage.pause();
    actor.send({ type: "PAUSE" });
    buzz("light");
  } else {
    stage.play();
    actor.send({ type: "PLAY" });
    buzz("medium");
  }
  syncTransport();
}
function step(dir: number) {
  stage.pause();
  actor.send({ type: "PAUSE" });
  stage.setFrame(stage.getFrame() + dir);
  actor.send({ type: "SCRUB", frame: stage.getFrame() });
  actor.send({ type: "SCRUB_END" });
  buzz("light");
  syncTransport();
}
function setSpeed(v: number) { speed.value = v; stage.setSpeed(v); }
function setAspect(v: AspectId) {
  aspect.value = v;
  stage.setAspect(v === "16:9" ? 16 / 9 : v === "9:16" ? 9 / 16 : v === "1:1" ? 1 : null);
}
// Legacy snap: only scrubbing lands on the beat grid; key steps stay exact.
function scrubTo(e: Event | number) {
  const v = typeof e === "number" ? e : Number((e.target as HTMLInputElement).value);
  stage.pause();
  const f = snapToBeat.value ? snapFrame(v, beatGridPoints.value) : v;
  actor.send({ type: "SCRUB", frame: f });
  stage.setFrame(f);
  actor.send({ type: "SCRUB_END" });
  syncTransport();
}
function scrubSeek(f: number) {
  let n = snapToBeat.value ? snapFrame(f, beatGridPoints.value) : f;
  if (seqClipsState.value.length) {
    const near = seqClipsState.value.flatMap((c) => [c.start, c.end]).find((e) => Math.abs(e - n) <= 1);
    if (near !== undefined) n = near;
  }
  seek(n);
}

// Music is rehearsal context, never part of the exported motion: the track
// stays on this machine and the record stays pure animation interchange.
type MusicTrack = {
  el: HTMLAudioElement; url: string; name: string; bpm: number; phase: number; dur: number; peaks: Float32Array | null;
  beats?: number[]; beatMap?: BeatMap | null; audioHash?: string;
  // Built on the first recording: the element feeds both the speakers and a
  // stream destination, so the clip carries the track.
  ctx?: AudioContext; dest?: MediaStreamAudioDestinationNode;
};
const music = ref<MusicTrack | null>(null);
const snapToBeat = ref(false);
const musicLabel = computed(() => {
  const m = music.value;
  if (!m) return "no track";
  if (m.beatMap) {
    return m.beatMap.status === "grid"
      ? `${m.name} · ${Math.round(m.beatMap.tempoSegments[0]?.bpm ?? m.bpm)} bpm · ${m.beatMap.beats.length} beats / ${m.beatMap.bars.length} bars · conf ${Math.round(m.beatMap.confidence * 100)}%`
      : `${m.name} · no regular beat`;
  }
  return `${m.name} · ${m.bpm ? Math.round(m.bpm) + " bpm" : "no tempo"}`;
});
function beatGrid(): number[] | null {
  const m = music.value;
  const r = selected.value;
  if (!m || !r) return null;
  const fps = r.fps ?? 30;
  if (m.beatMap) {
    if (m.beatMap.status !== "grid" || !m.beatMap.beats.length) return null;
    return [...new Set(m.beatMap.beats.map((b) => Math.round(b.t * fps)))].sort((a, b) => a - b);
  }
  if (!m.bpm || !m.dur) return null;
  return beatFrames(m.bpm, m.phase, m.dur, total.value, fps);
}
// Beat matching state: subdivision, fit beat count and the last action note.
const snapSub = ref<Subdivision>(1);
const fitBeats = ref(8);
const beatNote = ref("");
const subOptions = SUBDIVISIONS.map((s) => ({ label: s === 1 ? "beat" : `1/${s}`, value: s }));
const beatGridPoints = computed<number[] | null>(() => {
  const beats = beatGrid();
  return beats?.length ? gridPoints(beats, snapSub.value) : null;
});
function beatTimes(): { times: number[]; bpm: number } | null {
  const m = music.value;
  const beats = beatGrid();
  if (!m || !beats?.length) return null;
  if (m.beatMap && m.beatMap.status === "grid" && m.beatMap.beats.length) {
    return { times: m.beatMap.beats.map((b) => b.t), bpm: m.beatMap.tempoSegments[0]?.bpm || m.bpm || 0 };
  }
  return { times: beats.map((f) => f / (selected.value?.fps ?? 30)), bpm: m.bpm || 0 };
}
const beatScope = computed<"selection" | "all">(() => (keysSel.value.length ? "selection" : "all"));
const beatEval = computed(() => {
  const grid = beatGridPoints.value;
  const r = selected.value;
  if (!grid?.length || !r) return null;
  const scope = keysSel.value.length ? keysSel.value : keyframes.value;
  if (!scope.length) return null;
  const fps = r.fps ?? 30;
  return evaluateBeatMatch(scope, grid, fps, snapToleranceFrames(fps));
});
const beatEvalText = computed(() => {
  const e = beatEval.value;
  if (!e || !e.keys) return "";
  const sc = beatScope.value === "selection" ? "selection · " : "";
  return `${sc}${e.on}/${e.keys} on beat · mean ±${e.meanAbsOffsetMs} ms · max ${e.maxOffsetFrames} f`;
});
const beatEvalOff = computed(() => {
  const e = beatEval.value;
  if (!e) return "";
  const off = e.rows.filter((r) => !r.on);
  if (!off.length) return "every key inside tolerance";
  return `off-beat: ${off.slice(0, 6).map((r) => `${r.frame} (${r.offsetFrames > 0 ? "+" : ""}${r.offsetFrames} f)`).join(", ")}${off.length > 6 ? " …" : ""}`;
});
const beatHeadline = computed(() => {
  const m = music.value;
  if (!m) return "no music loaded";
  const grid = beatGridPoints.value;
  if (!grid?.length) return "no regular beat on this track";
  const fps = selected.value?.fps ?? 30;
  const tol = snapToleranceFrames(fps);
  return `grid ${grid.length} points · ±${Math.round((tol / fps) * 1000)} ms`;
});
function snapKeysToBeat() {
  const grid = beatGridPoints.value;
  const r = selected.value;
  if (!grid?.length || !r) { beatNote.value = "snap keys: load music with a regular beat"; evalNote.value = beatNote.value; return; }
  const targets = keysSel.value.length ? keysSel.value : keyframes.value;
  if (!targets.length) { beatNote.value = "snap keys: no keys yet"; evalNote.value = beatNote.value; return; }
  const plan = planSnap(targets, grid, snapToleranceFrames(r.fps ?? 30));
  const res = plan.moves.length
    ? stage.rekey(plan.moves.map((m) => ({ from: m.from, to: m.to })), "snap keys to beat", { extend: true })
    : { ok: false, moved: 0, skipped: 0, conflict: 0, reason: "nothing to move" };
  const conflicts = plan.conflicts.length + res.conflict;
  if (res.ok) {
    const parts = [`snapped ${res.moved} key${res.moved === 1 ? "" : "s"}`];
    if (plan.kept.length) parts.push(`kept ${plan.kept.length} off-beat`);
    if (conflicts) parts.push(`${conflicts} conflict${conflicts === 1 ? "" : "s"}`);
    beatNote.value = parts.join(" · ");
    noteAction("edit", "snap keys to beat");
    setTween(true);
    syncTransport();
    schedulePhysicsSolve();
  } else {
    beatNote.value = conflicts ? `snap keys: ${conflicts} grid point${conflicts === 1 ? " is" : "s are"} already taken` : "snap keys: every key is already on or outside tolerance";
  }
  evalNote.value = beatNote.value;
}
function fitToBeats() {
  const r = selected.value;
  if (!r) return;
  const info = beatTimes();
  if (!info) { beatNote.value = "fit keys: load music with a regular beat"; evalNote.value = beatNote.value; return; }
  const n = Math.max(1, Math.min(64, Math.round(Number(fitBeats.value) || 0)));
  fitBeats.value = n;
  const fps = r.fps ?? 30;
  const keys = stage.exportKeys().slice().sort((a, b) => a.frame - b.frame);
  const res = fitKeysToBeats(keys, info.times, info.bpm, fps, n);
  if (!res.ok) { beatNote.value = `fit keys: ${res.reason}`; evalNote.value = beatNote.value; return; }
  const moves = keys.map((k, i) => ({ from: k.frame, to: res.keys[i].frame })).filter((m) => m.from !== m.to);
  const rr = moves.length
    ? stage.rekey(moves, `fit to ${n} beats`, { extend: true })
    : { ok: false, moved: 0, skipped: 0, conflict: 0, reason: "nothing to move" };
  const end = res.keys.length ? Math.max(...res.keys.map((k) => k.frame)) : 0;
  if (rr.ok) {
    beatNote.value = `fitted to ${n} beats at ${Math.round(info.bpm)} bpm · ${rr.moved} key${rr.moved === 1 ? "" : "s"} moved · end frame ${end}`;
    noteAction("edit", `fit to ${n} beats`);
    setTween(true);
    syncTransport();
    schedulePhysicsSolve();
  } else {
    beatNote.value = `fit keys: already ${n} beats long`;
  }
  evalNote.value = beatNote.value;
}
// Segments: consecutive keys with the same source label, in timeline order.
const segments = computed<KeySegment[]>(() => {
  const ks = keyframes.value.slice().sort((a, b) => a - b);
  if (!ks.length) return [];
  const labels = Object.entries(keyLabelMap.value).map(([f, l]) => [Number(f), l] as [number, string]);
  return keySegments(ks.map((frame) => ({ frame, pose: [] })), labels);
});
function segmentKeys(s: KeySegment): number[] { return keyframes.value.filter((f) => f >= s.from && f <= s.to); }
function selectSegment(s: KeySegment) { selectKeyFrames(segmentKeys(s)); seek(s.from); }
async function onMusicFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  clearMusic();
  const el = new Audio(URL.createObjectURL(file));
  el.loop = true;
  music.value = { el, url: el.src, name: file.name, bpm: 0, phase: 0, dur: 0, peaks: null };
  try {
    const bytes = await file.arrayBuffer();
    let audioHash = "";
    try {
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      audioHash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch { /* non-secure context still plays; hash is only the sidecar key */ }
    const ctx = new AudioContext();
    const audio = await ctx.decodeAudioData(bytes.slice(0));
    ctx.close();
    const m = music.value;
    if (!m || m.name !== file.name) return;
    m.dur = audio.duration;
    m.audioHash = audioHash;
    const ch = audio.getChannelData(0);
    m.peaks = waveformPeaks(ch);
    const map = analyzeBeatMap(ch, audio.sampleRate, audioHash, { fps: selected.value?.fps ?? 30, durationSec: audio.duration });
    m.beatMap = map;
    m.beats = map.status === "grid" ? beatMapFrames(map) : [];
    const tempo = detectTempo(ch, audio.sampleRate);
    if (tempo) { m.bpm = tempo.bpm; m.phase = tempo.phase; }
    if (map.status === "grid" && map.tempoSegments.length) m.bpm = map.tempoSegments[0].bpm;
  } catch { /* an unreadable track still plays; it just has no grid */ }
}
function clearMusic() {
  const m = music.value;
  if (!m) return;
  m.el.pause();
  URL.revokeObjectURL(m.url);
  music.value = null;
}
// Legacy musicSync: the stage is the master clock; a loop wrap or a scrub
// moves it and the audio follows, resyncing only past the drift threshold.
function musicSync() {
  const m = music.value;
  const r = selected.value;
  if (!m || !r) return;
  if (!playing.value) { if (!m.el.paused) m.el.pause(); return; }
  const want = Math.max(0, frame.value / (r.fps ?? 30));
  if (m.el.paused) { m.el.currentTime = want; m.el.play().catch(() => {}); return; }
  if (Math.abs(m.el.currentTime - want) > 0.3) m.el.currentTime = want;
}
function musicTracks(): MediaStreamTrack[] {
  const m = music.value;
  if (!m) return [];
  if (!m.ctx) {
    const ctx = new AudioContext();
    const src = ctx.createMediaElementSource(m.el);
    src.connect(ctx.destination);
    const dest = ctx.createMediaStreamDestination();
    src.connect(dest);
    m.ctx = ctx;
    m.dest = dest;
  }
  if (m.ctx.state === "suspended") void m.ctx.resume();
  return m.dest!.stream.getAudioTracks();
}

// The source video is a comparison aid, session-only like the music track:
// an object URL over a local file, never part of the export.
const videoUrl = ref("");
const videoName = ref("");
const videoOn = ref(true);
const VIDEO_SYNC_KEY = "bf.videoSync";
const videoSyncOn = ref(readPref(VIDEO_SYNC_KEY) !== "0");
watch(videoSyncOn, (on) => writePref(VIDEO_SYNC_KEY, on ? "1" : "0"));
function loadVideo(f: File) {
  clearVideo();
  videoUrl.value = URL.createObjectURL(f);
  videoName.value = f.name;
  videoOn.value = true;
}
// Every mounted footage pane is a copy of the one source; marking elements
// instead of holding a template ref lets the modeler show the same clip
// without a second clock or a ref collision.
function footageEls() {
  return Array.from(document.querySelectorAll<HTMLVideoElement>("video[data-footage]"));
}
function clearVideo() {
  footageEls().forEach((el) => el.pause());
  const old = videoUrl.value;
  videoUrl.value = "";
  videoName.value = "";
  videoOn.value = false;
  // The element still holds the URL until Vue patches src away.
  if (old) void nextTick(() => URL.revokeObjectURL(old));
}
function onVideoInput(e: Event) {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = "";
  if (f) loadVideo(f);
}
// The checkbox is the picker's face: checked means a clip is loaded, and
// unchecking drops it. The picker decides the check, so a cancel leaves it off.
const videoInput = ref<HTMLInputElement | null>(null);
function onLoadVideoToggle(checked: boolean | Event) {
  const on = typeof checked === "boolean" ? checked : (checked.target as HTMLInputElement).checked;
  if (on) {
    videoInput.value?.click();
  } else {
    clearVideo();
  }
}
// The stage is the master clock, like musicSync: playback drives the clip and
// a paused scrub still moves it to the playhead's second.
function videoFollow() {
  if (!videoSyncOn.value || !videoOn.value) return;
  const want = Math.max(0, frame.value / (selected.value?.fps ?? 30));
  for (const el of footageEls()) {
    const dur = Number.isFinite(el.duration) ? el.duration : Infinity;
    if (!playing.value) {
      if (!el.paused) el.pause();
      const t = Math.min(want, dur);
      if (Math.abs(el.currentTime - t) > 0.1) el.currentTime = t;
      continue;
    }
    // Past the clip's end there is nothing to play; pausing beats a restart loop.
    if (want > dur) { if (!el.paused) el.pause(); continue; }
    if (el.paused) { el.currentTime = want; void el.play().catch(() => {}); }
    else if (Math.abs(el.currentTime - want) > 0.25) el.currentTime = want;
  }
}
// The stage sizes its canvas from the host box; the video pane changes it.
watch([videoOn, videoUrl], async () => { await nextTick(); stage.resize(); });
watch(selectedId, () => {
  if (physicsOn.value) markPhysicsUnrun("edits pending solve");
  physicsAuthoring.value = null;
  physicsGate1.value = null;
  actionMarks.value = [];
});
// 2D is the reference view: a loaded video is always shown when the flat
// drawing opens, unless the owner unchecks it again there.
watch(flatView, (on) => { if (on && videoUrl.value) videoOn.value = true; });

// One pass of the region as WebM: the canvas is captured at the record's own
// fps while the stage plays lo→hi once, so the clip is exactly what the
// viewport showed. The button is the only entry point; a drag would capture
// half-poses.
const recording = ref(false);
const recordNote = ref("");
let recorder: MediaRecorder | null = null;
function recordStage() {
  if (recorder) {
    if (recorder.state === "recording") recorder.stop();
    stage.pause();
    return;
  }
  const r = selected.value;
  const canvas = stage.canvas();
  if (!r || typeof MediaRecorder === "undefined" || !canvas.captureStream) {
    recordNote.value = "video recording is not supported in this browser";
    return;
  }
  const totalN = stage.getTotal();
  const has = regionA.value !== null && regionB.value !== null;
  const lo = has ? Math.max(0, Math.min(regionA.value!, regionB.value!)) : 0;
  const hi = has ? Math.min(totalN - 1, Math.max(regionA.value!, regionB.value!)) : totalN - 1;
  if (hi <= lo) { recordNote.value = "region is empty"; return; }
  const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
    .find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
  const chunks: BlobPart[] = [];
  const stream = canvas.captureStream(r.fps ?? 30);
  for (const t of musicTracks()) stream.addTrack(t);
  recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : undefined);
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `breakfloor-${r.id.replace(/\W+/g, "-")}-f${lo}-${hi}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    recorder = null;
    recording.value = false;
    actor.send({ type: "PAUSE" });
    syncTransport();
    recordNote.value = `recorded ${(blob.size / 1e6).toFixed(1)} MB · f ${lo}–${hi}`;
  };
  recording.value = true;
  recordNote.value = `recording · f ${lo}–${hi}`;
  actor.send({ type: "PLAY" });
  recorder.start();
  void stage.playOnce(lo, hi).then(() => {
    if (recorder?.state === "recording") recorder.stop();
  });
}
function addKey() {
  const at = stage.getFrame();
  const had = stage.keyframes().includes(at);
  stage.toggleKeyframe();
  actor.send({ type: "EDIT_KEYFRAME" });
  actor.send({ type: "COMMIT_KEYFRAME" });
  noteAction("edit", had ? `removed key at ${at}` : `key at ${at}`, at);
  buzz("medium");
  syncTransport();
  schedulePhysicsSolve();
}
function seek(frameNum: number) {
  stage.pause();
  actor.send({ type: "SCRUB", frame: frameNum });
  stage.setFrame(frameNum);
  actor.send({ type: "SCRUB_END" });
  syncTransport();
}
// Legacy stepKey: jump to the next or previous authored key, no-op at the end.
function stepToKey(dir: 1 | -1) {
  const k = stepKey(keyframes.value, frame.value, dir);
  if (k !== null) seek(k);
}
function currentSolveParams(): SolveParams {
  return { floor: physicsFloor.value, speed: physicsSpeed.value, mass_kg: physicsMass.value, height_mm: physicsHeight.value * 10 };
}

async function currentSolveHash(): Promise<string> {
  const target = selected.value;
  const kp = stage.bakedKeypoints() ?? target?.keypoints;
  return solveInputHash({
    keypoints: kp ?? [],
    fps: target?.fps ?? 60,
    mass_kg: physicsMass.value,
    height_mm: physicsHeight.value * 10,
    friction: physicsFloor.value,
    speed: physicsSpeed.value,
    macros: {},
  });
}

function markPhysicsUnrun(reason = "edits pending solve") {
  physicsAuthoring.value = null;
  physicsGate1.value = { status: "UNRUN", reason };
  physicsError.value = "";
  evalState.value = "idle";
  evalNote.value = reason;
}

function schedulePhysicsSolve(delay = 200) {
  if (!physicsOn.value) {
    // Physics is off: clear any stale result and never run the solver.
    if (solveTimer) { clearTimeout(solveTimer); solveTimer = null; }
    physicsAuthoring.value = null;
    physicsGate1.value = null;
    physicsError.value = "";
    if (evalState.value === "running") { evalState.value = "idle"; actor.send({ type: "PHYSICS_DONE" }); }
    return;
  }
  if (is2d.value) { markPhysicsUnrun("motion-only — Gate 1 needs a 3D pose"); return; }
  if (solveTimer) clearTimeout(solveTimer);
  markPhysicsUnrun("edits pending solve");
  solveTimer = setTimeout(() => { void evaluatePhysics(); }, delay);
}

async function evaluatePhysics() {
  if (!physicsOn.value) { evalNote.value = "physics is off · tick Physics to check the move"; return; }
  if (is2d.value) {
    evalState.value = "done";
    markPhysicsUnrun("motion-only — Gate 1 needs a 3D pose");
    return;
  }
  if (solveTimer) { clearTimeout(solveTimer); solveTimer = null; }
  const hash = await currentSolveHash();
  physicsHash.value = hash;
  physicsPendingHash.value = hash;
  actor.send({ type: "EVALUATE_PHYSICS" });
  evalState.value = "running";
  evalNote.value = "checking...";
  jobs.set("solve", "loading", "running physics");
  if (solveAbort) solveAbort.abort();
  solveAbort = new AbortController();
  const signal = solveAbort.signal;
  const target = selected.value;
  const params = currentSolveParams();
  await Effect.runPromise(
    Effect.match(solveRecord({
      id: target?.id ?? "",
      name: target?.name ?? target?.id ?? "",
      keypoints: stage.bakedKeypoints() ?? target?.keypoints,
      fps: target?.fps,
      mass_kg: physicsMass.value,
      height_mm: physicsHeight.value * 10,
      source: target?.source,
    }, params, signal), {
      onFailure: (e) => {
        if (signal.aborted) return;
        evalState.value = "done";
        evalNote.value = e.message;
        physicsError.value = e.message;
        physicsGate1.value = { status: "UNRUN", reason: e.message };
        physicsAuthoring.value = null;
        jobs.set("solve", "error", e.message);
        actor.send({ type: "PHYSICS_DONE" });
      },
      onSuccess: (r) => {
        if (signal.aborted) return;
        const respHash = r.authoring?.input_hash ?? "";
        // discard stale response (superseded request changed the target hash)
        if (physicsHash.value && hash !== physicsHash.value) return;
        if (respHash) physicsHash.value = respHash;
        evalState.value = "done";
        evalNote.value = r.note;
        physicsError.value = "";
        physicsAuthoring.value = (r.authoring as AuthoringBlock | null) ?? null;
        physicsGate1.value = r.gate1 ?? null;
        jobs.set("solve", "done", r.note);
        if (r.bundle) { keepEdits(); stage.load(r.bundle as Bundle, selectedId.value); restoreEdits(selectedId.value); syncTransport(); }
        actor.send({ type: "PHYSICS_DONE" });
      },
    }),
  );
}
// restore=false for a fresh import: the file the user just loaded wins over
// edits stored under a colliding id. Startup and physics reloads keep them.
function applyBundle(b: Bundle, id?: string, restore = true) {
  keepEdits();
  // Authored moves are not in the served file: keep the ones made on this
  // machine across every load, or a reload would erase the user's work.
  const merged = mergeAuthored(b, loadAuthored());
  bundle.value = merged;
  selectedId.value = id ?? merged.records[0]?.id ?? "";
  stage.load(merged, selectedId.value);
  if (restore) restoreEdits(selectedId.value);
  refreshVersions();
  syncTransport();
}
async function handleFile(f: File) {
  const r = intake(f.name, isTextIntake(f.name) ? await f.text() : undefined, f.size);
  importMeta.value = fileMeta(r, f);
  importNote.value = r.note;
  if (r.kind === "2d-video") {
    loadVideo(f);
    importNote.value = `${r.note} "${f.name}" is open beside the stage for comparison.`;
  }
  if (r.sketch) {
    const n = stage.importKeys(r.sketch.keys);
    keyframes.value = stage.keyframes();
    importNote.value = `Sketch: ${n} keys imported from ${r.sketch.name ?? r.sketch.record ?? f.name}. Keys only; no physics was run.`;
    syncTransport();
  } else if (r.recipe) {
    loadRecipe(r.recipe);
    importNote.value = `Recipe "${r.recipe.name}" loaded as a new authored move. Keys only; no physics was run.`;
  } else if (r.clip) {
    loadClip(r.clip, f.name);
  } else if (r.bundle) {
    applyBundle(r.bundle, undefined, false);
    importedBundle.value = true;
  }
}
// clip-1 → playable record on the shared stage. Validates first; a refusal
// shows the named reason and loads nothing. Replay fidelity is a motion claim,
// never physics.
function loadClip(clip: Clip1, fileName?: string): boolean {
  const v = validateClip(clip);
  if (!v.valid) {
    const msg = `clip-1 refused: ${v.reason}`;
    importNote.value = msg; evalNote.value = msg;
    return false;
  }
  const id = clip.id ?? `clip-${(fileName ?? "clip").replace(/\W+/g, "-").toLowerCase()}`;
  const res = clipToRecord(clip, rig.value?.joints, { id });
  if (!res.ok || !res.record) {
    const msg = `clip-1 refused: ${res.reason ?? "no playable keys"}`;
    importNote.value = msg; evalNote.value = msg;
    return false;
  }
  const b = bundle.value;
  if (!b) { evalNote.value = "clip-1 needs a loaded bundle"; return false; }
  const rec = res.record;
  b.records = [...b.records.filter((r) => r.id !== rec.id), rec as unknown as RecordItem];
  clipMeta.value = clip;
  clipRecordId.value = rec.id;
  openRecord(rec as unknown as RecordItem, view.value === "modeler" ? "modeler" : "studio");
  syncTransport();
  const note = `clip-1 ${rec.name} · ${rec.frames} frames @ ${rec.fps} fps · ${clip.provenance.method} · source ${clip.source?.file ?? clip.source?.game ?? "—"} · replay (not physics)`;
  importNote.value = note; evalNote.value = note; loadNote.value = note;
  if (!playing.value) playPause();
  return true;
}
async function onMotionClipFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = "";
  if (!f) return;
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "set") { evalNote.value = `raw .SET refused: run bf ps2set decode ${f.name}`; importNote.value = evalNote.value; return; }
  if (ext === "bvh") { evalNote.value = `raw .bvh refused: run bf vision ${f.name}`; importNote.value = evalNote.value; return; }
  if (ext === "npz") { evalNote.value = "raw .npz refused: run bf motion ... first"; importNote.value = evalNote.value; return; }
  let parsed: unknown;
  try { parsed = JSON.parse(await f.text()); } catch { evalNote.value = "motion/clip import failed: not JSON"; return; }
  const c = parsed as Record<string, unknown> | null;
  if (c && typeof c === "object" && c.skeleton && Array.isArray(c.tracks) && c.provenance) {
    loadClip(c as unknown as Clip1, f.name);
    return;
  }
  const rec = motionRecord(parsed);
  if (!rec) { evalNote.value = "motion/clip refused: not clip-1, motion-1 or a record"; return; }
  const b = bundle.value;
  if (!b) { evalNote.value = "motion needs a loaded bundle"; return; }
  b.records = [...b.records.filter((r) => r.id !== rec.id), rec];
  clipMeta.value = null; clipRecordId.value = "";
  openRecord(rec, view.value === "modeler" ? "modeler" : "studio");
  syncTransport();
  const note = `motion ${rec.name ?? rec.id} · ${rec.frames ?? rec.keypoints?.length ?? 0} frames @ ${rec.fps ?? 30} fps`;
  evalNote.value = note; importNote.value = note;
  if (!playing.value) playPause();
}
function onImportFile(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) void handleFile(f);
}
function onDrop(e: DragEvent) {
  dropActive.value = false;
  const f = e.dataTransfer?.files?.[0];
  if (f) void handleFile(f);
}
async function restoreLibrary() {
  await Effect.runPromise(
    Effect.match(loadBundle(), {
      onFailure: (e) => { err.value = e.message; },
      onSuccess: (b) => {
        applyBundle(b);
        importedBundle.value = false;
        importNote.value = "Session library restored from the gateway.";
      },
    }),
  );
}
const timelineMarks = computed(() => {
  const r = selected.value as any;
  return deriveMarks({ muReq: r?.mu_req, force: r?.force, friction: frictionLimit.value });
});
const tween = ref(false);
const loop = ref(false);
function setLoop(e: Event | boolean) { loop.value = typeof e === "boolean" ? e : (e.target as HTMLInputElement).checked; stage.setLoop(loop.value); }
function setTween(e: Event | boolean) { tween.value = typeof e === "boolean" ? e : (e.target as HTMLInputElement).checked; stage.setTween(tween.value); }
function resetPose() { stage.resetPose(); syncTransport(); }
function mirrorPose() { stage.mirrorPose(); syncTransport(); }
// Legacy S.sym toggle: drag one side, solve the other in the same gesture.
const sym = ref(false);
// Legacy brush radius: a drag eases into neighbouring authored keys.
const brush = ref(0);
function toggleSym() { sym.value = !sym.value; stage.setSym(sym.value); }
function mirrorAll() { evalNote.value = stage.mirrorAll(); syncTransport(); schedulePhysicsSolve(); }
const viewNames = Object.keys(VIEW_PRESETS) as ViewName[];
function setView(n: ViewName) { stage.setView(n); flatView.value = stage.flat(); }
// The export envelope is what Import accepts, so the authored motion leaves
// the studio as a record that can come back in.
function exportRecord() {
  const r = selected.value;
  if (!r) { evalNote.value = "record: nothing selected"; return; }
  const keys = new Map(stage.exportKeys().map((k) => [k.frame, k.pose] as [number, number[][]]));
  const b = bakeKeys(r, keys);
  const url = URL.createObjectURL(new Blob([b.text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `record-${r.id.replace(/[^a-z0-9-]+/gi, "_")}.json`;
  a.click();
  URL.revokeObjectURL(url);
  evalNote.value = `record: ${b.baked} keys baked${b.skipped.length ? ` · skipped ${b.skipped.join(", ")}` : ""}`;
}
function copyKey() { stage.copyKey(); }
function pasteKey() { if (stage.pasteKey()) { keyframes.value = stage.keyframes(); syncTransport(); schedulePhysicsSolve(); } }
// Timeline tools: what each key came from, and multi-key selection actions.
function clipSourceLabel(rec: RecordItem): string {
  const cut = rec.name || rec.id;
  const hit = bboyCatalog.value ? findBboyClip(bboyCatalog.value, rec.id) : null;
  return hit?.clip.category ? `${hit.clip.category} · ${cut}` : cut;
}
function selectKeyFrames(frames: number[]) {
  const have = new Set(keyframes.value);
  keysSel.value = [...new Set(frames)].filter((f) => have.has(f) && Number.isFinite(f)).sort((a, b) => a - b);
}
function selectAllKeys() { selectKeyFrames(keyframes.value); }
function clearKeySel() { keysSel.value = []; }
function onTimelineSelect(frames: number[], mode?: "set" | "toggle") {
  if (mode === "toggle") {
    const cur = new Set(keysSel.value);
    for (const f of frames) { if (cur.has(f)) cur.delete(f); else cur.add(f); }
    selectKeyFrames([...cur]);
  } else selectKeyFrames(frames);
}
function keySelTargets(): number[] {
  return keysSel.value.length ? keysSel.value : (keyframes.value.includes(frame.value) ? [frame.value] : []);
}
function copySelectedKeys(): number {
  const fs = keySelTargets();
  const n = stage.copyKeys(fs);
  evalNote.value = n ? `copied ${n} key${n === 1 ? "" : "s"}` : "select a key first";
  syncTransport();
  return n;
}
function cutSelectedKeys(): number {
  const fs = keySelTargets();
  const n = stage.cutKeys(fs);
  if (n) { evalNote.value = `cut ${n} key${n === 1 ? "" : "s"}`; keysSel.value = []; noteAction("edit", "cut keys"); syncTransport(); schedulePhysicsSolve(); }
  else evalNote.value = "select a key first";
  return n;
}
function deleteSelectedKeys(): number {
  const fs = keySelTargets();
  const n = stage.deleteKeys(fs);
  if (n) { evalNote.value = `deleted ${n} key${n === 1 ? "" : "s"}`; keysSel.value = []; noteAction("edit", "delete keys"); syncTransport(); schedulePhysicsSolve(); }
  else evalNote.value = "select a key first";
  return n;
}
function pasteKeysAtFrame(at: number = frame.value): number {
  const target = Math.max(0, Math.round(at));
  const n = stage.pasteKeys(target);
  if (n) {
    evalNote.value = `pasted ${n} key${n === 1 ? "" : "s"} at frame ${target}`;
    noteAction("edit", "paste keys");
    setTween(true);
    syncTransport();
    if (target !== frame.value) seek(target);
    schedulePhysicsSolve();
  } else evalNote.value = stage.keyClipboardCount() ? "paste: past the 3600-frame stage limit" : "copy keys first";
  return n;
}
function newMoveFromKeys(): number {
  const fs = keySelTargets();
  if (!fs.length) { evalNote.value = "select keys first"; return 0; }
  const n = stage.copyKeys(fs);
  if (!n) return 0;
  newModelerMove();
  if (stage.keyframes().length) { stage.clearKeys(); stage.clearHistory(); }
  const pasted = stage.pasteKeys(0);
  evalNote.value = `new move from ${pasted} key${pasted === 1 ? "" : "s"}`;
  keysSel.value = [];
  noteAction("edit", "new move from keys");
  setTween(true);
  syncTransport();
  return pasted;
}
function deleteKey(k: number) { if (stage.deleteKey(k)) { syncTransport(); schedulePhysicsSolve(); } }
function moveKey(from: number, to: number) {
  if (stage.moveKey(from, to)) { syncTransport(); schedulePhysicsSolve(); }
  else evalNote.value = `move refused · frame ${to} is taken or out of range`;
}
// Export panel: one format choice, one aspect choice and a live preview of the
// frame the export captures (pose, layers, camera, aspect).
type ExportFormat = "keys" | "motion" | "record" | "video";
const EXPORT_FORMATS: { label: string; value: ExportFormat }[] = [
  { label: "Keys JSON", value: "keys" },
  { label: "Motion JSON", value: "motion" },
  { label: "Record JSON", value: "record" },
  { label: "Video WebM", value: "video" },
];
const EXPORT_HINTS: Record<ExportFormat, string> = {
  keys: "Keys JSON: keyframes, curve choices, source labels and segments. Loads back with Load keys.",
  motion: "Motion JSON (motion-1): every frame, units mm.",
  record: "Record JSON: this record with the keys baked in.",
  video: "Video WebM: one pass of the stage view at the chosen aspect, with the local music.",
};
const EXPORT_FORMAT_KEY = "bf.modeler.exportFormat";
const savedFormat = readPref(EXPORT_FORMAT_KEY);
const exportFormat = ref<ExportFormat>(EXPORT_FORMATS.some((f) => f.value === savedFormat) ? (savedFormat as ExportFormat) : "keys");
watch(exportFormat, (f) => writePref(EXPORT_FORMAT_KEY, f));
const exportFormatLabel = computed(() => EXPORT_FORMATS.find((f) => f.value === exportFormat.value)?.label ?? "Keys JSON");
type ExportStyle = "what you see" | "computer vision";
const EXPORT_STYLES: { label: string; value: ExportStyle }[] = [
  { label: "What you see", value: "what you see" },
  { label: "Computer vision", value: "computer vision" },
];
const EXPORT_STYLE_KEY = "bf.modeler.exportStyle";
const savedStyle = readPref(EXPORT_STYLE_KEY);
const exportStyle = ref<ExportStyle>(EXPORT_STYLES.some((s) => s.value === savedStyle) ? (savedStyle as ExportStyle) : "what you see");
watch(exportStyle, (s) => writePref(EXPORT_STYLE_KEY, s));
const exportStyleLabel = computed(() => EXPORT_STYLES.find((s) => s.value === exportStyle.value)?.label ?? "What you see");
const aspectLabel = computed(() => ASPECT_OPTIONS.find((a) => a.value === aspect.value)?.label ?? "Free");
const exportNote = ref("");
watch([exportFormat, aspect], () => { exportNote.value = ""; });
const exportRange = computed(() => {
  const n = Math.max(1, total.value);
  const has = regionA.value !== null && regionB.value !== null;
  const lo = has ? Math.max(0, Math.min(regionA.value!, regionB.value!)) : 0;
  const hi = has ? Math.min(n - 1, Math.max(regionA.value!, regionB.value!)) : n - 1;
  return { lo, hi };
});
const exportSummary = computed(() => {
  const fps = selected.value?.fps && selected.value.fps > 0 ? selected.value.fps : 30;
  const n = total.value || 0;
  const secs = (f: number) => (f / fps).toFixed(2);
  if (exportFormat.value === "keys") return `${keyframes.value.length} keys · ${segments.value.length} segments · ${n} frames · ${secs(n)} s @ ${fps} fps`;
  if (exportFormat.value === "motion") return `${n} frames × ${joints.value.length} joints · ${secs(n)} s @ ${fps} fps · mm`;
  if (exportFormat.value === "record") return `${n} frames · ${keyframes.value.length} keys baked · ${fps} fps`;
  const { lo, hi } = exportRange.value;
  return `WebM · ${aspectLabel.value} · frames ${lo}–${hi} · ${secs(hi - lo + 1)} s · ${music.value ? "local music" : "no music"}`;
});
const exportPreview = ref("");
let previewTimer = 0;
function refreshExportPreview() {
  if (view.value !== "modeler" || !stageEl.value) return;
  const url = stage.snapshot(360, 0.72, exportStyle.value);
  if (url) exportPreview.value = url;
}
// The preview follows the playhead, the stage shape and the open record; while
// playing it refreshes about 8 times a second so scrubbing stays light.
watch([view, frame, aspect, total, selectedId, exportFormat, exportStyle, playing], () => {
  if (previewTimer) return;
  previewTimer = window.setTimeout(() => {
    previewTimer = 0;
    refreshExportPreview();
  }, playing.value ? 120 : 20);
});
function previewExport() {
  const { lo, hi } = exportRange.value;
  if (hi <= lo) { exportNote.value = "preview: region is empty"; return; }
  stage.pause();
  actor.send({ type: "PAUSE" });
  exportNote.value = `preview · ${exportFormatLabel.value} · ${aspectLabel.value} · frames ${lo}–${hi} · ${exportStyleLabel.value}`;
  void stage.playOnce(lo, hi).then(() => syncTransport());
}
function runExport() {
  recordNote.value = "";
  const f = exportFormat.value;
  if (f === "keys") exportKeysFile();
  else if (f === "motion") exportMotionFile();
  else if (f === "record") exportRecord();
  else { exportNote.value = ""; recordStage(); return; }
  exportNote.value = evalNote.value;
  if (exportNote.value) buzz("success");
}
// The keys file is the record's animation without the record: frames, poses
// and curve choices, so a movement can leave the browser and come back.
function exportKeysFile() {
  const id = selected.value?.id ?? "record";
  const data = buildKeysFile({
    id,
    name: selected.value?.name ?? null,
    fps: selected.value?.fps ?? null,
    frames: total.value,
    joints: rig.value?.joints ?? [],
    keys: stage.exportKeys(),
    curves: stage.exportCurves(),
    labels: stageKeyLabels(),
  });
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `breakfloor-keys-${id.replace(/\W+/g, "-")}.json`;
  a.click();
  void nextTick(() => URL.revokeObjectURL(url));
  evalNote.value = `keys exported · ${data.keys.length} keys · ${data.segments.length} segments`;
}
function onKeysFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = "";
  if (!f) return;
  void f.text().then((t) => {
    let raw: unknown;
    try { raw = JSON.parse(t); } catch { evalNote.value = "keys import failed: not JSON"; return; }
    const parsed = parseKeysFile(raw);
    if (!parsed.ok) { evalNote.value = `keys import failed: ${parsed.reason}`; return; }
    const n = stage.importKeys(parsed.file.keys, parsed.file.curves);
    const ln = stage.importKeyLabels(parsed.file.labels);
    evalNote.value = `${n} keys imported · ${ln} source label${ln === 1 ? "" : "s"}`;
    syncTransport();
  });
}
const poseShelf = ref<SavedPose[]>(loadPoses());
function savePose(name: string) {
  const pose = stage.pose();
  const joints = rig.value?.joints;
  if (!pose || !joints) { evalNote.value = "save pose needs a rig and a pose"; return; }
  const entry: SavedPose = { name: name || `pose ${poseShelf.value.length + 1}`, joints: [...joints], pose: pose.map((q) => q.slice()) };
  poseShelf.value = [...poseShelf.value, entry];
  savePoses(poseShelf.value);
  evalNote.value = `saved ${entry.name}`;
}
function insertPose(i: number) {
  const saved = poseShelf.value[i];
  const base = stage.pose();
  const joints = rig.value?.joints;
  if (!saved || !base || !joints) { evalNote.value = "insert needs a rig and a pose"; return; }
  const r = poseDeltas(base, saved, joints);
  if (!r.ok) { evalNote.value = `insert refused: ${r.reason}`; return; }
  const n = stage.applyPose(r.deltas);
  syncTransport();
  evalNote.value = `inserted ${saved.name} · ${n} joint${n === 1 ? "" : "s"}`;
}
function removePose(i: number) {
  poseShelf.value = poseShelf.value.filter((_, k) => k !== i);
  savePoses(poseShelf.value);
}
// Ghost overlays, legacy's ghost controls: another move wired at this frame,
// onion peels around the playhead, and this record's pose before edits.
const ghostId = ref("");
// The Modeler's reference list: any other 3D capture, downward work first so
// the powermoves sit at the top. A 2D clip can never reference a 3D pose.
const referenceOptions = computed(() =>
  records.value
    .filter((r) => r.id !== selectedId.value && spaceOf(r) === "3d")
    .sort((a, b) => (regimeOf(a) === "down" ? 0 : 1) - (regimeOf(b) === "down" ? 0 : 1) || (a.name || a.id).localeCompare(b.name || b.id)),
);
const bakeStep = ref(6);
const referenceNote = ref("");
function keyReferencePose() {
  referenceNote.value = stage.keyReferencePose();
  syncTransport();
}
function keyMotion(source: "record" | "reference") {
  referenceNote.value = stage.keyMotion(bakeStep.value, source);
  syncTransport();
}
// Motion → keys: sample the open motion onto the keyframe timeline so the
// result is an authored move the user can edit and export.
function copyMotionToKeys() {
  if (is2d.value) { evalNote.value = "copy motion: pick a 3D move first"; return; }
  const step = Math.max(1, Math.min(60, Math.round(Number(bakeStep.value) || 6)));
  const msg = stage.keyMotion(step, "record");
  referenceNote.value = msg;
  evalNote.value = msg;
  if (stage.keyframes().length > 1) {
    if (selected.value) stage.labelKeys(0, stage.getTotal() - 1, clipSourceLabel(selected.value));
    setTween(true);
    noteAction("edit", "motion → keys");
    buzz("success");
  } else {
    buzz("warn");
  }
  syncTransport();
  schedulePhysicsSolve();
}
// Pickers for the Modeler: My moves, all mocap families, the B-Boy game
// clips and powermoves, one source tab at a time so the list stays short.
type PickSource = "mine" | "mocap" | "power";
const PICK_SOURCES: { id: PickSource; label: string }[] = [
  { id: "mine", label: "My moves" },
  { id: "mocap", label: "Mocap" },
  { id: "power", label: "Powermoves" },
];
const pickSource = ref<PickSource>("mine");
const modelerMoves = computed(() =>
  records.value
    .filter((r) => isAuthored(r))
    .sort((a, b) => (b.name || b.id).localeCompare(a.name || a.id)),
);
const bboyCatalog = ref<BboyManifest | null>(null);
const bboyChars = computed(() => bboyCatalog.value?.chars ?? []);
const bboyChar = ref("all");
const bboyClipId = ref("");
watch(bboyChars, (chars) => {
  if (bboyChar.value !== "all" && !chars.some((c) => c.char === bboyChar.value)) bboyChar.value = chars[0]?.char ?? "";
}, { immediate: true });
const BBOY_CAT_KEY = "bf.modeler.bboyCategory";
const bboyCat = ref(readPref(BBOY_CAT_KEY) ?? "all");
watch(bboyCat, (c) => writePref(BBOY_CAT_KEY, c));
const bboyClipsAll = computed(() => bboyChar.value === "all"
  ? bboyChars.value.flatMap((c) => c.clips)
  : bboyChars.value.find((c) => c.char === bboyChar.value)?.clips ?? []);
const bboyCatOf = (c: { category?: string }) => c.category ?? "Other";
const bboyCatCounts = computed(() => {
  const counts = new Map<string, number>();
  for (const c of bboyClipsAll.value) counts.set(bboyCatOf(c), (counts.get(bboyCatOf(c)) ?? 0) + 1);
  return counts;
});
const bboyCatOptions = computed(() => {
  const opts = [{ label: `All moves · ${bboyClipsAll.value.length}`, value: "all" }];
  const seen = new Set<string>();
  for (const cat of [...BBOY_CATEGORY_ORDER, ...bboyCatCounts.value.keys()]) {
    if (seen.has(cat)) continue;
    seen.add(cat);
    const n = bboyCatCounts.value.get(cat) ?? 0;
    if (n) opts.push({ label: `${cat} · ${n}`, value: cat });
  }
  return opts;
});
const bboyClips = computed(() =>
  bboyCat.value === "all" ? bboyClipsAll.value : bboyClipsAll.value.filter((c) => bboyCatOf(c) === bboyCat.value),
);
// A category filter skips characters with no clips in that category.
watch([bboyCat, bboyChars], () => {
  if (bboyCat.value === "all") return;
  if (bboyChar.value === "all") return;
  const has = (c: { clips: { category?: string }[] }) => c.clips.some((k) => bboyCatOf(k) === bboyCat.value);
  const cur = bboyChars.value.find((c) => c.char === bboyChar.value);
  if (cur && has(cur)) return;
  const next = bboyChars.value.find(has);
  if (next) bboyChar.value = next.char;
}, { immediate: true });
watch(bboyClips, (list) => {
  if (!list.some((c) => c.id === bboyClipId.value)) bboyClipId.value = list[0]?.id ?? "";
}, { immediate: true });
// Opening a B-Boy clip by recipe or history moves the picker to it.
watch(selectedId, (id) => {
  const m = /^bboy-([a-z0-9]+)-c\d+$/.exec(id);
  if (!m) return;
  const ch = bboyChars.value.find((c) => c.char.toLowerCase() === m[1]);
  if (!ch) return;
  bboyChar.value = ch.char;
  bboyClipId.value = id;
});
const bboyClipOptions = computed(() =>
  bboyClips.value.map((c) => ({ label: `${c.name} · ${c.id} · ${bboyCatOf(c)} · ${c.frames} f`, value: c.id })),
);
const bboyCharOptions = computed(() => [
  { label: "All characters", value: "all" },
  ...bboyChars.value.map((c) => ({ label: `${c.char} · ${c.clips.length} clips`, value: c.char })),
]);
// The creators' movebook (categories + move ids from the game XMLs) is reference
// only: the .SET clip chunks carry no move ids, so clips stay pose-categorized.
const movebook = ref<BboyMovebook | null>(null);
onMounted(() => { void loadBboyMovebook().then((m) => { if (m) movebook.value = m; }); });
function movebookLabel(id: string): string {
  return movebook.value?.moves.find((m) => m.id === id)?.label ?? id;
}
async function ensureBboyCatalog(): Promise<BboyManifest | null> {
  if (bboyCatalog.value) return bboyCatalog.value;
  bboyCatalog.value = await loadBboyManifest();
  return bboyCatalog.value;
}
// The full B-Boy library is fetched per clip: one manifest for the picker,
// one character binary the first time a clip of that character is opened.
async function ensureBboyRecord(id: string): Promise<RecordItem | null> {
  const have = records.value.find((r) => r.id === id);
  if (have) return have;
  const m = await ensureBboyCatalog();
  const rec = m ? await loadBboyRecord(m, id) : null;
  if (rec && bundle.value) bundle.value.records = [...bundle.value.records.filter((r) => r.id !== rec.id), rec];
  return rec;
}
// Open-as-keys: every non-authored motion (mocap, B-Boy) lands on the
// keyframe timeline as pose keys, sampled every `bakeStep` frames.
const OPEN_KEYS_KEY = "bf.modeler.openAsKeys";
const openAsKeys = ref(readPref(OPEN_KEYS_KEY) !== "0");
watch(openAsKeys, (on) => writePref(OPEN_KEYS_KEY, on ? "1" : "0"));
// True while a picked motion is being opened in the Modeler, so the blank-
// move watcher does not replace it with a new authored move.
let openingPickedInModeler = false;
// Reframe the Modeler stage to the whole opened motion so no limb leaves the
// frame: floor moves lift the legs high above the standing camera.
watch([selectedId, view], async () => {
  if (view.value !== "modeler") return;
  await nextTick();
  stage.resize();
  stage.fitMotion();
});
function openMotionInModeler(rec: RecordItem) {
  openingPickedInModeler = true;
  openRecord(rec, "modeler");
  void nextTick(() => { openingPickedInModeler = false; });
  syncTransport();
  setTween(true);
  if (openAsKeys.value && !isAuthored(rec)) {
    if (is2d.value) {
      evalNote.value = "2D mocap · keyframes need a 3D pose";
    } else {
      // Open as keys keys the clip fresh: stored edits or the previous move's
      // keys never leak into the new keyframe timeline.
      if (stage.keyframes().length) {
        stage.clearKeys();
        stage.clearHistory();
      }
      const step = Math.max(1, Math.min(60, Math.round(Number(bakeStep.value) || 6)));
      const msg = stage.keyMotion(step, "record");
      referenceNote.value = msg;
      evalNote.value = msg;
      if (stage.keyframes().length > 0) {
        stage.labelKeys(0, stage.getTotal() - 1, clipSourceLabel(rec));
        noteAction("edit", "motion → keys");
      }
      syncTransport();
    }
  }
  buzz("light");
}
function openModelerMove(id: string) {
  const r = records.value.find((x) => x.id === id);
  if (r) openMotionInModeler(r);
}
async function openBboyClip(id: string) {
  if (!id) return;
  const rec = await ensureBboyRecord(id);
  if (!rec) { evalNote.value = `B-Boy clip not available: ${id}`; return; }
  openMotionInModeler(rec);
}
async function openBboyClipIn(id: string, to: View) {
  if (!id) return;
  const rec = await ensureBboyRecord(id);
  if (!rec) { evalNote.value = `B-Boy clip not available: ${id}`; return; }
  if (to === "modeler") openMotionInModeler(rec);
  else { openRecord(rec, to); syncTransport(); buzz("light"); }
}
// Mocap sources already loaded from manifests: CMU, BRACE, LAFAN1, AIST++.
const MOCAP_FAMILIES = ["CMU", "BRACE", "LAFAN1", "AIST++"] as const;
type MocapFamily = (typeof MOCAP_FAMILIES)[number];
const famOf = (r: RecordItem) => familyOf(r, bundle.value?.source);
const mocapRecords = computed(() =>
  records.value.filter((r) => !isAuthored(r) && !r.id.startsWith("bboy-") && (MOCAP_FAMILIES as readonly string[]).includes(famOf(r))),
);
const mocapFamilies = computed(() => MOCAP_FAMILIES.filter((f) => mocapRecords.value.some((r) => famOf(r) === f)));
const mocapFamily = ref<MocapFamily>("CMU");
watch(mocapFamilies, (list) => {
  if (!list.includes(mocapFamily.value)) mocapFamily.value = list[0] ?? "CMU";
}, { immediate: true });
const mocapFamilyOptions = computed(() =>
  mocapFamilies.value.map((f) => ({ label: `${f} · ${mocapRecords.value.filter((r) => famOf(r) === f).length}`, value: f })),
);
const mocapList = computed(() =>
  mocapRecords.value
    .filter((r) => famOf(r) === mocapFamily.value)
    .sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id)),
);
const mocapId = ref("");
watch(mocapList, (list) => {
  if (!list.some((r) => r.id === mocapId.value)) mocapId.value = list[0]?.id ?? "";
}, { immediate: true });
const mocapOptions = computed(() =>
  mocapList.value.map((r) => {
    const frames = r.frames ?? 0;
    const fps = r.fps ?? 30;
    const secs = fps > 0 ? ` · ${(frames / fps).toFixed(1)} s` : "";
    return { label: `${r.name || r.id}${r.name && r.name !== r.id ? ` · ${r.id}` : ""}${secs}`, value: r.id };
  }),
);
function openMocapMove(id: string) {
  const r = records.value.find((x) => x.id === id);
  if (r) openMotionInModeler(r);
}
// Sample a record's pose at `step` frames of the open stage and place it after
// the current keys, so several clips arrange into one keyed move.
function sampleRecordMotion(rec: RecordItem, step: number): { frames: number; keys: { frame: number; pose: number[][] }[] } {
  const rows = rec.keypoints as number[][][] | undefined;
  if (!rows?.length) return { frames: 0, keys: [] };
  const srcFps = rec.fps && rec.fps > 0 ? rec.fps : 30;
  const dstFps = selected.value?.fps && selected.value.fps > 0 ? selected.value.fps : 30;
  const frames = Math.max(2, Math.round(((rows.length - 1) / srcFps) * dstFps) + 1);
  const fs = referenceFrames(frames, dstFps, rows.length, srcFps, step);
  const keys: { frame: number; pose: number[][] }[] = [];
  for (const f of fs) {
    const pose = rows[referenceIndex(f, dstFps, rows.length, srcFps)];
    if (pose) keys.push({ frame: f, pose: pose.map((q) => q.slice()) });
  }
  return { frames, keys };
}
function appendRecordToMove(rec: RecordItem | null): boolean {
  if (!rec) { evalNote.value = "append: clip not found"; buzz("warn"); return false; }
  if (is2d.value) { evalNote.value = "append needs a 3D move"; buzz("warn"); return false; }
  const step = Math.max(1, Math.min(60, Math.round(Number(bakeStep.value) || 6)));
  const m = sampleRecordMotion(rec, step);
  if (!m.keys.length) { evalNote.value = "append: clip has no 3D frames"; buzz("warn"); return false; }

  const sel = selected.value;
  const curClips = stage.clips();
  const curKeys = stage.keyframes();
  const totalNow = stage.getTotal();
  const blankStarter = curClips.length === 0 && (totalNow <= 1 || (!!sel && isAuthored(sel) && curKeys.length <= 1 && stage.historyDepth()[0] === 0 && totalNow <= 120));
  // Wrap existing stage motion as Clip 1 so append never orphans content.
  let baseClips = curClips.slice();
  let baseGapEases = stage.gapEases().slice();
  let baseTotal = totalNow;
  if (!blankStarter && curClips.length === 0 && totalNow > 1) {
    const src = sel;
    const c1: SequenceClip = {
      uid: `clip-1-${src?.id ?? "stage"}`,
      sourceId: src?.id ?? "stage",
      name: src?.name || src?.id || "move",
      ...(((src as any)?.category) ? { category: String((src as any).category) } : {}),
      start: 0,
      end: totalNow - 1,
    };
    baseClips = [c1];
    baseGapEases = [];
    stage.setSequence(baseClips, baseGapEases, baseTotal);
    stage.labelKeys(0, baseTotal - 1, `1 · ${clipSourceLabelText(c1.name, c1.category)}`);
  }

  const gap = Math.max(0, Math.min(60, Math.round(Number(appendGapFrames.value) || 0)));
  const seqState = { total: blankStarter ? m.frames : Math.max(stage.getTotal(), baseTotal), clips: blankStarter ? [] : baseClips, gapEases: blankStarter ? [] : baseGapEases };
  const plan = appendClipToSequence(seqState, { sourceId: rec.id, name: rec.name || rec.id, ...(((rec as any).category) ? { category: String((rec as any).category) } : {}), frames: m.frames, appendGapFrames: gap }, { replaceBlankStarter: blankStarter });
  if (!plan.ok) { evalNote.value = plan.reason; buzz("warn"); return false; }
  const offset = plan.clip.start;

  // Continue XY: shift appended pose so pelvis x/y continues from previous end.
  let keysToAdd = m.keys.map((k) => ({ frame: k.frame, pose: k.pose.map((q) => q.slice()) }));
  if (!blankStarter && continueXY.value && baseClips.length) {
    const prevEnd = Math.max(0, offset - gap - 1);
    const prevPose = stage.poseAtFrame(prevEnd) ?? stage.poseAtFrame(stage.getTotal() - 1);
    const nextPose = keysToAdd[0]?.pose ?? null;
    const prevPelvis = pelvisOf(prevPose, 0);
    const nextPelvis = pelvisOf(nextPose, 0);
    if (prevPelvis && nextPelvis) {
      const dx = prevPelvis[0] - nextPelvis[0];
      const dy = prevPelvis[1] - nextPelvis[1];
      keysToAdd = keysToAdd.map((k) => ({ frame: k.frame, pose: alignPoseXY(k.pose, dx, dy) }));
    }
  }

  const msg = stage.appendMotion(keysToAdd, m.frames, { offset, replace: blankStarter, loopRange: false });
  if (!msg.startsWith("appended")) { evalNote.value = `append refused: ${msg}`; buzz("warn"); return false; }

  stage.setSequence(plan.state.clips, plan.state.gapEases, Math.max(stage.getTotal(), plan.state.total));
  stage.labelKeys(offset, offset + m.frames - 1, `${plan.state.clips.length} · ${clipSourceLabelText(plan.clip.name, plan.clip.category)}`);
  setTween(true);
  stage.setLoop(false);
  syncTransport();
  seek(offset);
  evalNote.value = `appended ${rec.name || rec.id} at frame ${offset} · ${msg}`;
  noteAction("edit", "append clip");
  persistSequence();
  buzz("success");
  return true;
}
function appendBboyClip(id: string) {
  if (!id) return;
  void ensureBboyRecord(id).then((rec) => appendRecordToMove(rec));
}
function appendMocapMove(id: string) {
  appendRecordToMove(records.value.find((r) => r.id === id) ?? null);
}
// Powermoves: built-in recipe files plus mechanisms generated by the server.
const powermoveOptions = computed(() => [
  ...builtinRecipes.map((r) => ({ label: `${r.name} · keyed recipe`, value: `recipe:${r.name}` })),
  ...mechanisms.value.map((m) => ({ label: `${m.name} · generated rig`, value: `mech:${m.slug}` })),
]);
async function pickPowermove(v: string) {
  if (!v) return;
  if (v.startsWith("recipe:")) {
    const name = v.slice(7);
    const rec = builtinRecipes.find((r) => r.name === name);
    if (rec) {
      loadRecipe(rec, "modeler");
      setTween(true);
      buzz("success");
    }
    return;
  }
  if (v.startsWith("mech:")) await openPowermoveMechanism(v.slice(5));
}
async function openPowermoveMechanism(slug: string) {
  const mech = mechanisms.value.find((m) => m.slug === slug);
  if (mech) {
    const d = mechanismDefaults(mech);
    mechSlug.value = slug;
    mechRevs.value = d.revolutions;
    mechSec.value = d.seconds_per_rev;
    mechPlant.value = d.plant_side;
    mechStep.value = d.key_step;
  }
  // A fresh authored move holds the generated powermove keys.
  newModelerMove();
  await runMechanism(false);
  const id = selected.value?.id;
  const joints = rig.value?.joints;
  if (id && joints) {
    saveStageEdits(id, joints);
    saveLocalAuthored();
  }
  evalNote.value = mechNote.value;
  noteAction("edit", `powermove ${slug}`);
  syncTransport();
  buzz("success");
}
const motionDetailLine = computed(() => {
  const r = selected.value;
  if (!r) return "";
  // An authored move plays from its keys, so the stage length is the truth.
  if (isAuthored(r)) return `${total.value} frames · ${keyframes.value.length} keys · ${r.fps ?? 30} fps`;
  const frames = r.frames ?? 0;
  const fps = r.fps ?? 30;
  return `${frames} frames · ${fps} fps · ${(frames / fps).toFixed(1)} s`;
});
const statusLine = computed(() => {
  const state = playing.value ? "Playing" : "Paused";
  const key = keyframes.value.includes(frame.value) ? "key on this frame" : "no key on this frame";
  return `${state} · frame ${frame.value} of ${Math.max(0, total.value - 1)} · ${keyframes.value.length} keys · ${key}`;
});
// One clear export route: keyframes (what was authored) and motion-1 (what
// plays), both plain JSON the user can keep, move and import again.
function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  void nextTick(() => URL.revokeObjectURL(url));
}
function exportMotionFile() {
  const r = selected.value;
  const kp = stage.bakedKeypoints() ?? (r?.keypoints as number[][][] | undefined);
  if (!r || !kp?.length) { evalNote.value = "export motion: nothing to export yet"; return; }
  const data = {
    schema: "motion-1",
    id: r.id,
    name: r.name ?? r.id,
    fps: r.fps ?? 30,
    frames: kp.length,
    source: isAuthored(r) ? "studio-authored" : (r.source ?? "studio"),
    space: "3d",
    units: "mm",
    joints: rig.value?.joints ?? [],
    subject_height_mm: r.height_mm ?? 1720,
    keypoints: kp.map((row) => row.map((p) => p.map((n) => Math.round(n * 10) / 10))),
    provenance: { method: isAuthored(r) ? "authored" : "decoded", from: r.id, keys: stage.keyframes().length },
  };
  downloadJson(`motion-${r.id.replace(/\W+/g, "-")}.json`, data);
  evalNote.value = `motion exported · ${kp.length} frames`;
  noteAction("edit", "export motion");
  buzz("success");
  syncTransport();
}
// Powermove mechanisms: generated server-side from data/mechanisms/*.json
// (openspec powermove-mechanism-modeler §3). Debounced, last request wins; a
// refusal keeps the keys already on stage and shows the named reason.
const MECH_KEY = "bf.modeler.mechanism";
const mechanisms = ref<PowermoveMechanism[]>([]);
const mechSlug = ref("windmill");
const mechRevs = ref(4);
const mechSec = ref(0.84);
const mechPlant = ref<PlantSide>("left");
const mechStep = ref(3);
const mechNote = ref("");
const mechMetrics = ref<GeneratedKeysOk["metrics"] | null>(null);
const mechAnalysis = ref<PowermoveAnalysis | null>(null);
let mechSeq = 0;
let mechTimer: ReturnType<typeof setTimeout> | null = null;
try {
  const saved = JSON.parse(readPref(MECH_KEY) ?? "{}") as Record<string, unknown>;
  if (typeof saved.slug === "string") mechSlug.value = saved.slug;
  if (typeof saved.revolutions === "number") mechRevs.value = saved.revolutions;
  if (typeof saved.seconds_per_rev === "number") mechSec.value = saved.seconds_per_rev;
  if (saved.plant_side === "left" || saved.plant_side === "right") mechPlant.value = saved.plant_side;
  if (typeof saved.key_step === "number") mechStep.value = saved.key_step;
} catch {
  // corrupt saved params fall back to the mechanism defaults
}
function persistMechanism() {
  writePref(MECH_KEY, JSON.stringify({
    slug: mechSlug.value, revolutions: mechRevs.value, seconds_per_rev: mechSec.value,
    plant_side: mechPlant.value, key_step: mechStep.value,
  }));
}
async function loadMechanisms() {
  try {
    mechanisms.value = await fetchMechanisms();
    const mech = mechanisms.value.find((m) => m.slug === mechSlug.value);
    if (mech && !readPref(MECH_KEY)) {
      const d = mechanismDefaults(mech);
      mechRevs.value = d.revolutions; mechSec.value = d.seconds_per_rev;
      mechPlant.value = d.plant_side; mechStep.value = d.key_step;
    }
  } catch (e) {
    mechNote.value = `mechanisms: ${e instanceof Error ? e.message : String(e)}`;
  }
}
onMounted(() => { void loadMechanisms(); });
async function runMechanism(autoplay: boolean) {
  if (mechTimer) { clearTimeout(mechTimer); mechTimer = null; }
  const seq = ++mechSeq;
  persistMechanism();
  try {
    const res = await generateMechanism({
      name: mechSlug.value, revolutions: mechRevs.value, seconds_per_rev: mechSec.value,
      plant_side: mechPlant.value, key_step: mechStep.value,
    });
    if (seq !== mechSeq) return;
    if (!res.ok) {
      mechNote.value = `refused: ${res.reason}`;
      if (res.frame != null) mechNote.value += ` · frame ${res.frame}`;
      return;
    }
    mechMetrics.value = res.metrics;
    mechAnalysis.value = null;
    mechNote.value = stage.replaceGenerated(fromKeys(res), res.frames);
    stage.labelKeys(0, res.frames - 1, `generated rig · ${mechSlug.value}`);
    // replaceGenerated turns interpolation on in the stage; keep the UI switch in step.
    setTween(true);
    syncTransport();
    if (autoplay && !playing.value) playPause();
  } catch (e) {
    if (seq !== mechSeq) return;
    mechNote.value = `generate: ${e instanceof Error ? e.message : String(e)}`;
  }
}
function scheduleMechanism() {
  persistMechanism();
  if (mechTimer) clearTimeout(mechTimer);
  mechTimer = setTimeout(() => { void runMechanism(false); }, 120);
}
function onMechSlug(slug: string) {
  mechSlug.value = slug;
  const mech = mechanisms.value.find((m) => m.slug === slug);
  if (mech) {
    const d = mechanismDefaults(mech);
    mechRevs.value = d.revolutions; mechSec.value = d.seconds_per_rev;
    mechPlant.value = d.plant_side; mechStep.value = d.key_step;
  }
  scheduleMechanism();
}
function viewerPickMechanism(slug: string) {
  mechSlug.value = slug;
  const mech = mechanisms.value.find((m) => m.slug === slug);
  if (mech) {
    const d = mechanismDefaults(mech);
    mechRevs.value = d.revolutions; mechSec.value = d.seconds_per_rev;
    mechPlant.value = d.plant_side; mechStep.value = d.key_step;
  }
  persistMechanism();
  void runMechanism(true);
}
async function analyzeCurrent() {
  const kp = stage.bakedKeypoints();
  if (!kp) { mechNote.value = "analyze: no keys on stage to analyze"; return; }
  try {
    mechAnalysis.value = await analyzeKeypoints(kp, selected.value?.fps ?? 60, 70);
    mechNote.value = "analysis updated";
  } catch (e) {
    mechNote.value = `analyze: ${e instanceof Error ? e.message : String(e)}`;
  }
}
// Modeler panels fold like widgets and remember it across loads. Defaults are
// the desk's first impression; a saved id wins, an unknown id keeps its default,
// and the stage re-fits its canvas when it reopens (a hidden host measures 0px).
const FOLD_KEY = "bf.modeler.folds";
const FOLD_DEFAULTS: Record<string, boolean> = { reference: false, generator: false, structure: false, keysfile: true, analytics: false };
function readFolds(): Record<string, boolean> {
  const out = { ...FOLD_DEFAULTS };
  try {
    const data = JSON.parse(readPref(FOLD_KEY) ?? "{}") as unknown;
    if (data && typeof data === "object" && !Array.isArray(data))
      for (const [id, open] of Object.entries(data)) if (typeof open === "boolean") out[id] = open;
  } catch {
    // a corrupt fold map falls back to the defaults instead of bricking the desk
  }
  return out;
}
const folds = ref<Record<string, boolean>>(readFolds());
const foldOpen = (id: string) => folds.value[id] ?? true;
function onFold(id: string, e: Event) {
  const open = (e.target as HTMLDetailsElement).open;
  folds.value = { ...folds.value, [id]: open };
  writePref(FOLD_KEY, JSON.stringify(folds.value));
  if (open && id === "stage") nextTick(() => stage.resize());
}
// Panels reorder by dragging their summary and can cross columns, remembered
// like the folds. Order is a CSS `order`; the column is the Teleport target.
const ORDER_KEY = "bf.modeler.order";
const COL_KEY = "bf.modeler.cols";
const PANEL_IDS = ["stage", "transport", "keys", "pose", "keysfile", "analytics"];
const COL_DEFAULTS: Record<string, 1 | 2> = { pose: 2, keysfile: 2, analytics: 2 };
function readOrder(): string[] {
  try {
    const data = JSON.parse(readPref(ORDER_KEY) ?? "[]") as unknown;
    if (!Array.isArray(data)) return [...PANEL_IDS];
    const saved = [...new Set(data.filter((id): id is string => typeof id === "string" && PANEL_IDS.includes(id)))];
    return [...saved, ...PANEL_IDS.filter((id) => !saved.includes(id))];
  } catch {
    // a corrupt order falls back to the desk's natural order
    return [...PANEL_IDS];
  }
}
function readCols(): Record<string, 1 | 2> {
  const out = {} as Record<string, 1 | 2>;
  for (const id of PANEL_IDS) out[id] = COL_DEFAULTS[id] ?? 1;
  try {
    const data = JSON.parse(readPref(COL_KEY) ?? "{}") as unknown;
    if (data && typeof data === "object" && !Array.isArray(data))
      for (const [id, col] of Object.entries(data))
        if (PANEL_IDS.includes(id) && (col === 1 || col === 2)) out[id] = col;
  } catch {
    // a corrupt column map falls back to the desk's natural split
  }
  return out;
}
const panelOrder = ref<string[]>(readOrder());
const panelCols = ref<Record<string, 1 | 2>>(readCols());
const orderOf = (id: string) => panelOrder.value.indexOf(id);
const colOf = (id: string) => panelCols.value[id] ?? 1;
const colTarget = (id: string) => (colOf(id) === 2 ? "#modeler-col-2" : "#modeler-col-1");
const dragId = ref<string | null>(null);
// Where the dragged panel would land: an edge of a panel, or a column body.
const overId = ref<string | null>(null);
const overAfter = ref(false);
const overCol = ref<1 | 2 | null>(null);
function clearDrag() {
  dragId.value = null;
  overId.value = null;
  overCol.value = null;
}
function onDragStart(id: string, e: DragEvent) {
  dragId.value = id;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
  }
}
function onDragEnd() {
  clearDrag();
}
function onPanelOver(id: string, e: DragEvent) {
  if (!dragId.value || dragId.value === id) return;
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  overId.value = id;
  overAfter.value = e.clientY > r.top + r.height / 2;
  overCol.value = null;
}
function onColumnOver(col: 1 | 2) {
  if (!dragId.value) return;
  overCol.value = col;
  overId.value = null;
}
function place(id: string, col: 1 | 2) {
  if (colOf(id) === col) return;
  panelCols.value = { ...panelCols.value, [id]: col };
  writePref(COL_KEY, JSON.stringify(panelCols.value));
  // the stage canvas keeps its context through the move; only its size is stale
  nextTick(() => stage.resize());
}
function onPanelDrop(target: string) {
  const from = dragId.value;
  if (!from || from === target) return clearDrag();
  place(from, colOf(target));
  const next = panelOrder.value.filter((id) => id !== from);
  next.splice(next.indexOf(target) + (overAfter.value ? 1 : 0), 0, from);
  panelOrder.value = next;
  writePref(ORDER_KEY, JSON.stringify(next));
  clearDrag();
}
function onColumnDrop(col: 1 | 2) {
  const from = dragId.value;
  if (!from) return;
  place(from, col);
  const next = panelOrder.value.filter((id) => id !== from);
  next.push(from);
  panelOrder.value = next;
  writePref(ORDER_KEY, JSON.stringify(next));
  clearDrag();
}
const peels = ref(0);
const showOrig = ref(false);
const trail = ref(true);
function toggleTrail() {
  ui.setVisible("stage.trail", !trail.value, "trail checkbox");
}
function toggleGrid() {
  ui.setVisible("stage.grid", !ui.visible("stage.grid"), "grid checkbox");
  if (!ui.visible("stage.grid")) { cctvFocus.value = null; stage.setGridFocus(null); }
}
function toggleDeck() {
  const on = !ui.visible("stage.deck");
  ui.setVisible("stage.deck", on, "floor plates checkbox");
  stage.setDeckVisible(on);
}
const shadowOn = ref(readPref("bf.shadow") !== "0");
function toggleShadow() {
  shadowOn.value = !shadowOn.value;
  writePref("bf.shadow", shadowOn.value ? "1" : "0");
  stage.setShadowVisible(shadowOn.value);
}
const tileOn = ref<boolean[]>(Array.from({ length: 9 }, (_, i) => readPref(`bf.tile.${i}`) !== "0"));
function toggleTile(t: number) {
  tileOn.value = tileOn.value.map((v, i) => (i === t ? !v : v));
  writePref(`bf.tile.${t}`, tileOn.value[t] ? "1" : "0");
  stage.setTileVisible(t, tileOn.value[t]);
}
function toggleCompass() {
  ui.setVisible("stage.compass", !ui.visible("stage.compass"), "compass checkbox");
}
// The compass is a corner rose projected from the camera's yaw/pitch: the stage
// announces each orbit, zoom or preset change and this keeps the last one.
const camAngles = ref({ yaw: 0, pitch: 0 });
function onCam(ev: Event) {
  const d = (ev as CustomEvent<{ yaw: number; pitch: number }>).detail;
  if (d) camAngles.value = d;
}
// World axes on the camera's screen plane, near axes drawn last so the rose
// reads as the current view rather than a fixed map.
const compassAxes = computed(() => {
  const a = (camAngles.value.yaw * Math.PI) / 180;
  const b = (camAngles.value.pitch * Math.PI) / 180;
  const f = [-Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), -Math.sin(b)];
  const r = [f[1], -f[0], 0];
  const rl = Math.hypot(r[0], r[1]) || 1;
  r[0] /= rl; r[1] /= rl;
  const u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const R = 26;
  return [
    { k: "X", v: [1, 0, 0], c: palette.value.axisX },
    { k: "Y", v: [0, 1, 0], c: palette.value.axisY },
    { k: "Z", v: [0, 0, 1], c: palette.value.axisZ },
  ].map(({ k, v, c }) => {
    const d = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
    return {
      k, c, d,
      x: (v[0] * r[0] + v[1] * r[1]) * R,
      y: -(v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) * R,
      o: d <= 0 ? 1 : 0.35,
    };
  }).sort((p, q) => q.d - p.d);
});
// CCTV panes are four independent cameras: each can be reassigned, reset to
// its preset, or focused full-stage. The pane controls mirror the stage API.
function setPaneView(i: number, v: ViewName) {
  cctvViews.value = cctvViews.value.map((x, k) => (k === i ? v : x));
  stage.setGridPane(i, v);
}
function resetPane(i: number) {
  stage.resetGridPane(i);
}
function togglePaneFocus(i: number) {
  cctvFocus.value = cctvFocus.value === i ? null : i;
  stage.setGridFocus(cctvFocus.value);
}
// Stage colours: one ref is the whole palette; every change redraws and saves.
function setColor(id: keyof StagePalette, value: string) {
  palette.value = { ...palette.value, [id]: value };
}
function applyPreset(p: PalettePreset) {
  palette.value = { ...solvePreset(p, stageBg.value) };
}
function resetColors() {
  applyPreset(PALETTE_PRESETS[0]);
}
watch(palette, (p) => {
  if (!savePalette(p)) evalNote.value = "palette not saved · storage unavailable or full";
  else if (evalNote.value.startsWith("palette not saved")) evalNote.value = "";
  stage.setColors(p);
}, { deep: true });
function toggleGhost(dir: "prev" | "next") {
  const id = dir === "prev" ? "stage.ghostPrev" : "stage.ghostNext";
  ui.setVisible(id, !ui.visible(id), `ghost ${dir} checkbox`);
}
// The figurine overlay is a stage drawing mode, not a stored preference: it
// loads the saved figurine when switched on and mirrors sidebar edits while on.
const figInStage = ref(false);
function toggleFigurineStage() {
  figInStage.value = !figInStage.value;
  stage.showFigurine(figInStage.value);
}
// Analytics overlays: a persisted toggle list over the record's own motion.
// Each item names the palette roles its marks draw with, so the list doubles
// as the legend for the stage and follows any preset.
// Palette role → human label, so an inline swatch names the colour it edits.
const PALETTE_LABELS: Record<string, string> = Object.fromEntries(PALETTE_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.label])));
const ANA_ITEMS: { id: keyof AnalyticsLayers; label: string; hint: string; colors: (keyof StagePalette)[] }[] = [
  { id: "com", label: "COM trail", hint: "Mass-weighted centre of mass across the record, with its deck shadow", colors: ["com"] },
  { id: "lead", label: "Leading limb", hint: "The limb carrying the most speed at this frame", colors: ["lead"] },
  { id: "flow", label: "Limb flow", hint: "Each limb's centroid path, coloured per limb", colors: ["flowArmL", "flowArmR", "flowLegL", "flowLegR", "flowOther"] },
  { id: "grid", label: "Laser lattice", hint: "Measured light: floor grid plus a level ring around the figure, with tick crosses on the centre axis", colors: ["laser"] },
  { id: "gimbal", label: "XYZ gimbal", hint: "World axes at the COM (X · Y · Z), a plumb line to the deck and the torso axis", colors: ["axisX", "axisY", "axisZ"] },
];
const ana = ref<AnalyticsLayers>(loadLayers());
watch(ana, (v) => { saveLayers(v); stage.setAnalytics(v); }, { deep: true });
// Lattice spacing is a persisted preference, applied like the layer toggles.
const laserId = ref<LaserDensityId>(loadLaserDensity());
watch(laserId, (id) => { saveLaserDensity(id); stage.setLaserDensity(id); });
function setAna(id: keyof AnalyticsLayers, on: boolean) {
  ana.value = { ...ana.value, [id]: on };
}
const leadSummary = computed(() => {
  const k = selected.value?.keypoints as number[][][] | undefined;
  if (!k?.length || !rig.value?.joints.length) return "no motion data";
  const runs = leadRuns(k, rig.value.joints, selected.value?.fps ?? 60);
  if (!runs.length) return "no motion data";
  const shown = runs.slice(0, 4).map((r) => `${r.limb} ${r.from}–${r.to}`);
  return shown.join(" · ") + (runs.length > 4 ? ` · +${runs.length - 4}` : "");
});
// Level instrument: one pure reading per frame, drawn as a bubble plus numbers.
const reading = computed(() => {
  const k = selected.value?.keypoints as number[][][] | undefined;
  const j = rig.value?.joints;
  if (!k?.length || !j?.length) return null;
  const f = Math.max(0, Math.min(k.length - 1, frameIndex.value));
  return readingOf(k[f], j, JOINT_R, rig.value?.mass_fraction);
});
const deg = (v: number | null | undefined) => (v == null ? "–" : `${v.toFixed(1)}°`);
// Rotation instrument: the tangential/radial/axial split of this frame's motion
// about the support pivot - the physics vocabulary the breaking corpus uses.
const rot = computed(() => {
  const k = selected.value?.keypoints as number[][][] | undefined;
  const j = rig.value?.joints;
  if (!k?.length || !j?.length) return null;
  return rotationAt(k, j, frameIndex.value, {
    fps: selected.value?.fps ?? 60,
    radius: JOINT_R,
    massFraction: rig.value?.mass_fraction,
  });
});
const bubbleColor = computed(() => {
  const s = reading.value?.bubble?.state;
  return s === "out" ? palette.value.levelOut : s === "near" ? palette.value.levelNear : palette.value.levelOk;
});
function setGhostMove(id: string) {
  ghostId.value = id;
  stage.setGhostMove(id || null);
}
function setPeels(n: number) {
  peels.value = Math.max(0, Math.min(8, Math.round(n)));
  stage.setPeels(peels.value);
  ui.setVisible("stage.peels", peels.value > 0, "peels slider");
}
function toggleOrig() {
  ui.setVisible("stage.orig", !showOrig.value, "orig button");
}

// One registry owns what is on screen: every entry below is a real element in
// this template, the Windows console lists the same entries, and the legacy
// checkboxes write through the registry too, so the two can never disagree.
const UI_ELEMENTS: UiElement[] = [
  { id: "rail.views", region: "rail", owner: "shell", label: "View rail", priority: 10 },
  { id: "view.studio", region: "rail", owner: "shell", label: "View: Studio", priority: 20 },
  { id: "view.studio-2d", region: "rail", owner: "shell", label: "View: 2D", priority: 21 },
  { id: "view.studio-3d", region: "rail", owner: "shell", label: "View: 3D", priority: 22 },
  { id: "view.ground-force", region: "rail", owner: "shell", label: "View: Ground force", priority: 23 },
  { id: "view.library", region: "rail", owner: "shell", label: "View: Library", priority: 30 },
  { id: "view.deck", region: "rail", owner: "shell", label: "View: Deck", priority: 40 },
  { id: "view.diagnostics", region: "rail", owner: "shell", label: "View: Diagnostics", priority: 50 },
  { id: "view.import", region: "rail", owner: "shell", label: "View: Import", priority: 60 },
  { id: "view.rig", region: "rail", owner: "shell", label: "View: Rig", priority: 70 },
  { id: "view.modeler", region: "rail", owner: "shell", label: "View: Modeler", priority: 80 },
  { id: "view.multiview", region: "rail", owner: "shell", label: "View: Multiview", priority: 90 },
  { id: "hud.record", region: "hud", owner: "shell", label: "Record pill", priority: 10 },
  { id: "hud.provenance", region: "hud", owner: "shell", label: "Provenance pill", priority: 20 },
  { id: "hud.license", region: "hud", owner: "shell", label: "Licence pill", priority: 25 },
  { id: "hud.theme", region: "hud", owner: "shell", label: "Theme toggle", priority: 30 },
  { id: "hud.jobs", region: "hud", owner: "jobs", label: "Background jobs", priority: 35 },
  { id: "deck.status", region: "hud", owner: "status", label: "Status strip (load, μ, CoP, gate)", priority: 40 },
  { id: "stage.trail", region: "stage", owner: "body", label: "Trail dots", priority: 10 },
  { id: "stage.orig", region: "stage", owner: "body", label: "Original pose", priority: 20, defaultVisible: false },
  { id: "stage.peels", region: "stage", owner: "body", label: "Onion peels", priority: 30, defaultVisible: false },
  { id: "stage.ghostPrev", region: "stage", owner: "body", label: "Ghost · start pose", priority: 35, defaultVisible: false },
  { id: "stage.ghostNext", region: "stage", owner: "body", label: "Ghost · end pose", priority: 36, defaultVisible: false },
  { id: "stage.grid", region: "stage", owner: "stage", label: "CCTV grid", priority: 40, defaultVisible: false },
  { id: "stage.deck", region: "stage", owner: "stage", label: "Floor plates", priority: 41 },
  { id: "stage.compass", region: "stage", owner: "stage", label: "View compass", priority: 42 },
  { id: "stage.overlay2d", region: "stage", owner: "stage", label: "2D overlay", priority: 43 },
  { id: "timeline.transport", region: "timeline", owner: "shell", label: "Transport bar", priority: 10 },
  { id: "timeline.stepback", region: "timeline", owner: "shell", label: "Step back", priority: 11 },
  { id: "timeline.play", region: "timeline", owner: "shell", label: "Play / pause", priority: 12 },
  { id: "timeline.record", region: "timeline", owner: "shell", label: "Record region", priority: 13 },
  { id: "timeline.step", region: "timeline", owner: "shell", label: "Step forward", priority: 14 },
  { id: "timeline.addkey", region: "timeline", owner: "shell", label: "Add key", priority: 15 },
  { id: "timeline.copykey", region: "timeline", owner: "shell", label: "Copy key", priority: 15.5 },
  { id: "timeline.pastekey", region: "timeline", owner: "shell", label: "Paste key", priority: 15.7 },
  { id: "timeline.evaluate", region: "timeline", owner: "shell", label: "Evaluate", priority: 16 },
  { id: "timeline.timeline", region: "timeline", owner: "shell", label: "Timeline scrubber", priority: 20 },
  { id: "timeline.playhead", region: "timeline", owner: "shell", label: "Playhead", priority: 21 },
  { id: "timeline.keys", region: "timeline", owner: "shell", label: "Key ticks", priority: 22 },
  { id: "timeline.beats", region: "timeline", owner: "music", label: "Beat marks", priority: 23 },
  { id: "timeline.markers", region: "timeline", owner: "contacts", label: "Feedback markers", priority: 24 },
  { id: "timeline.region", region: "timeline", owner: "shell", label: "Region handles", priority: 25 },
  { id: "timeline.clips", region: "timeline", owner: "shell", label: "Clip spans", priority: 26 },
  { id: "timeline.waveform", region: "timeline", owner: "music", label: "Music waveform", priority: 30 },
  { id: "timeline.contacts", region: "timeline", owner: "contacts", label: "Contact rows", priority: 40 },
  { id: "sidebar.rail", region: "sidebar", owner: "shell", label: "Panel rail", priority: 5 },
  { id: "sidebar.pose", region: "sidebar", owner: "pose", label: "Pose controls", priority: 10 },
  { id: "sidebar.figurine", region: "sidebar", owner: "figurine", label: "Figurine editor", priority: 12 },
  { id: "sidebar.tiles", region: "sidebar", owner: "forces", label: "Tile load", priority: 20 },
  { id: "sidebar.ghost", region: "sidebar", owner: "ghost", label: "Ghost controls", priority: 25 },
  { id: "sidebar.stage", region: "sidebar", owner: "stage", label: "Stage display", priority: 27 },
  { id: "sidebar.music", region: "sidebar", owner: "music", label: "Music track", priority: 28 },
  { id: "sidebar.authoring", region: "sidebar", owner: "authoring", label: "Keyframe authoring", priority: 30 },
  // The Modeler page's panels, in the desk's default reading order. They group
  // as one page in the Windows console instead of mixing into the sidebar.
  { id: "modeler.header", region: "modeler", owner: "modeler", label: "Desk header", priority: 5 },
  { id: "modeler.stage", region: "modeler", owner: "modeler", label: "Stage 3D", priority: 10 },
  { id: "modeler.transport", region: "modeler", owner: "modeler", label: "Transport", priority: 20 },
  { id: "modeler.keys", region: "modeler", owner: "modeler", label: "Keys", priority: 30 },
  { id: "modeler.pose", region: "modeler", owner: "modeler", label: "Pose", priority: 40 },
  { id: "modeler.keysfile", region: "modeler", owner: "modeler", label: "Keys file", priority: 80 },
  { id: "modeler.analytics", region: "modeler", owner: "modeler", label: "Analytics overlay", priority: 90 },
  { id: "overlay.console", region: "overlay", owner: "shell", label: "Windows console", priority: 10, defaultVisible: false },
  { id: "overlay.palette", region: "overlay", owner: "shell", label: "Command palette", priority: 20, defaultVisible: false },
];
UI_ELEMENTS.forEach((e) => ui.register(e));

const uiVersion = ref(0);
const consoleOpen = computed(() => {
  uiVersion.value;
  return ui.visible("overlay.console");
});
const paletteOpen = computed(() => {
  uiVersion.value;
  return ui.visible("overlay.palette");
});
// Focus returns to whatever opened an overlay, so the user never loses place.
let opener: HTMLElement | null = null;
watch(paletteOpen, (open) => {
  if (open) opener = document.activeElement as HTMLElement | null;
  else opener?.focus();
});
function newModelerMove() {
  const b = bundle.value, base = selected.value ?? b?.records[0];
  if (!b || !rig.value || !base) { evalNote.value = "new move needs a loaded bundle and rig"; return; }
  const rec = authoredRecord(b.records, rig.value, base);
  b.records.push(rec);
  saveLocalAuthored();
  openRecord(rec, "modeler");
  lockTorso();
  evalNote.value = "blank move · torso locked · pose, key, export";
}
function ensureModelerBlank() {
  if (isAuthored(selected.value)) return;
  newModelerMove();
}
function goView(v: string) {
  const route = routeFromHash("#" + v);
  view.value = route.view;
  if (location.hash !== "#" + route.view) location.hash = "#" + route.view;
  routeNote.value = route.note ?? "";
}
watch([view, bundle, rig], () => {
  if (view.value !== "modeler" || !bundle.value || !rig.value) return;
  if (!openingPickedInModeler) ensureModelerBlank();
  if (!ana.value.grid) { ana.value.grid = true; ui.setVisible("stage.grid", true, "modeler"); stage.setAnalytics(ana.value); }
});
function closePalette() {
  ui.setVisible("overlay.palette", false, "palette");
}
function shown(id: string) {
  uiVersion.value; // subscribe the template to registry changes
  return ui.visible(id);
}
// A commented-out panel has no entry, so its template block must stay inert.
const panelEl = (id: SidebarPanelId) => SIDEBAR_PANELS.find((p) => p.id === id);
const panelActive = (id: SidebarPanelId) => activePanel.value === id;
const panelShown = (id: SidebarPanelId) => { const p = panelEl(id); return p ? panelActive(id) && shown(p.element) : false; };
// Arrow keys move the rail like a toolbar; focus follows the selection.
function swapPanel(i: number, d: number) {
  const n = sidePanels.value.length;
  const next = sidePanels.value[(i + d + n) % n];
  activePanel.value = next.id;
  nextTick(() => document.getElementById(`panel-tab-${next.id}`)?.focus());
}
function toggleConsole() {
  ui.setVisible("overlay.console", !ui.visible("overlay.console"), "header button");
}
// The registry is the truth; these mirrors push it onto the stage and the
// legacy refs so both surfaces always read the same state.
ui.subscribe(() => {
  uiVersion.value++;
  const t = ui.visible("stage.trail"), o = ui.visible("stage.orig"), p = ui.visible("stage.peels");
  if (trail.value !== t) { trail.value = t; stage.setTrail(t); }
  if (showOrig.value !== o) { showOrig.value = o; stage.setShowOrig(o); }
  if ((peels.value > 0) !== p) { peels.value = p ? Math.max(1, peels.value) : 0; stage.setPeels(peels.value); }
  stage.setGrid(ui.visible("stage.grid"));
  stage.setGhosts(ui.visible("stage.ghostPrev"), ui.visible("stage.ghostNext"));
  stage.setOverlay2d(ui.visible("stage.overlay2d"));
});
// Hiding the stage keeps the canvas alive (v-show); re-fit it when it returns.
watch(
  () => shown("modeler.stage"),
  async (on) => {
    if (on) {
      await nextTick();
      stage.resize();
    }
  },
);
// Recipes: movements as plain JSON with joint names. Built-ins ship in
// apps/studio/recipes; any recipe file loads through the same parser.
const builtinRecipes = (Object.values(import.meta.glob("../recipes/*.json", { eager: true, query: "?raw", import: "default" })) as string[])
  .map((text) => parseRecipe(text))
  .flatMap((r) => (r.ok ? [r.recipe] : []));
function loadRecipe(recipe: Recipe, to: View = "studio") {
  const b = bundle.value, base = selected.value ?? b?.records[0];
  if (!b || !rig.value || !base) { evalNote.value = "recipe needs a loaded bundle and rig"; return; }
  const res = recipeRecord(recipe, rig.value, base, b.records);
  if (!res.ok) { evalNote.value = `recipe refused: ${res.error}`; return; }
  b.records.push(res.record);
  saveLocalAuthored();
  // The recipe's key frames become the new record's authored keys, so the
  // timeline shows them and a re-export returns the same movement.
  const joints = rig.value.joints;
  const kp = res.record.keypoints as number[][][];
  saveEdits(res.record.id, joints, recipe.keys.map((k) => ({ frame: k.frame, pose: kp[k.frame] })), []);
  openRecord(res.record, to);
  stage.labelKeys(0, stage.getTotal() - 1, `recipe · ${recipe.name}`);
  saveKeyLabels(res.record.id, joints, stageKeyLabels());
  syncTransport();
  evalNote.value = `recipe loaded · ${recipe.name}`;
}
async function onRecipeFile(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  const r = parseRecipe(await f.text());
  if (!r.ok) { evalNote.value = `recipe refused: ${r.error}`; return; }
  loadRecipe(r.recipe);
}
function exportRecipe() {
  const r = selected.value;
  if (!r) { evalNote.value = "recipe: nothing selected"; return; }
  const rec = recordToRecipe(r, rig.value?.joints ?? [], stage.exportKeys());
  const url = URL.createObjectURL(new Blob([JSON.stringify(rec, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `recipe-${(r.name || r.id).replace(/[^a-z0-9-]+/gi, "_")}.json`;
  a.click();
  URL.revokeObjectURL(url);
  evalNote.value = `recipe exported · ${rec.keys.length} keys`;
}
// UI recipes: a chain of named commands over the same functions the buttons
// call. window.bfUi exposes the runner; the Modeler Run button and tests run
// the exact same bindings, so a recipe is the proof, not a click.
const builtinUiRecipes = (Object.values(import.meta.glob("../ui-recipes/*.json", { eager: true, query: "?raw", import: "default" })) as string[])
  .map((text) => parseUiRecipeText(text))
  .flatMap((r) => (r.ok ? [r.recipe] : []));
const uiRecipeName = ref(builtinUiRecipes[0]?.name ?? "");
const uiRecipeNote = ref("");
const uiBindings: UiBindings = {
  goView: (a) => {
    const v = String(a.view ?? "");
    if (!v) throw new Error("goView needs view");
    goView(v);
    return { view: view.value };
  },
  openRecord: async (a) => {
    const q = String(a.id ?? a.name ?? "");
    if (!q) throw new Error("openRecord needs id or name");
    let rec = records.value.find((r) => r.id === q) ?? records.value.find((r) => (r.name || "").toLowerCase().includes(q.toLowerCase()));
    if (!rec && q.startsWith("bboy-")) rec = (await ensureBboyRecord(q)) ?? undefined;
    if (!rec) throw new Error(`record not found: ${q}`);
    openRecord(rec, (typeof a.view === "string" ? a.view : view.value) as View);
    syncTransport();
    return { id: rec.id };
  },
  newBlank: () => { newModelerMove(); return { id: selectedId.value }; },
  play: () => { if (!stage.isPlaying()) playPause(); return { playing: stage.isPlaying() }; },
  pause: () => { if (stage.isPlaying()) playPause(); return { playing: stage.isPlaying() }; },
  playPause: () => { playPause(); return { playing: stage.isPlaying() }; },
  seek: (a) => {
    const f = Number(a.frame);
    if (!Number.isFinite(f)) throw new Error("seek needs a numeric frame");
    seek(f);
    return { frame: stage.getFrame() };
  },
  step: (a) => { step(Number(a.dir ?? 1)); return { frame: stage.getFrame() }; },
  setLoop: (a) => { setLoop(Boolean(a.on)); return { loop: loop.value }; },
  setTween: (a) => { setTween(Boolean(a.on)); return { tween: tween.value }; },
  setView: (a) => { const v = String(a.view ?? "track") as ViewName; setView(v); return { cameraView: v }; },
  setSpeed: (a) => {
    const s = Number(a.speed);
    if (!Number.isFinite(s) || s <= 0) throw new Error("setSpeed needs speed > 0");
    setSpeed(s);
    return { speed: speed.value };
  },
  setExportFormat: (a) => {
    const f = String(a.format ?? "");
    if (!EXPORT_FORMATS.some((x) => x.value === f)) throw new Error("setExportFormat format must be keys, motion, record or video");
    exportFormat.value = f as ExportFormat;
    return { exportFormat: exportFormat.value };
  },
  setExportAspect: (a) => {
    const v = String(a.aspect ?? "");
    if (!ASPECT_OPTIONS.some((x) => x.value === v)) throw new Error("setExportAspect aspect must be free, 16:9, 9:16 or 1:1");
    setAspect(v as AspectId);
    return { aspect: aspect.value };
  },
  setExportStyle: (a) => {
    const s = String(a.style ?? "what you see");
    if (!EXPORT_STYLES.some((x) => x.value === s)) throw new Error("setExportStyle style must be what you see or computer vision");
    exportStyle.value = s as ExportStyle;
    return { exportStyle: exportStyle.value };
  },
  addKey: () => { addKey(); return { keys: stage.keyframes().length }; },
  undo: () => { undo(); return { keys: stage.keyframes().length }; },
  redo: () => { redo(); return { keys: stage.keyframes().length }; },
  setPhysics: (a) => { physicsOn.value = Boolean(a.on); return { physics: physicsOn.value }; },
  setHaptics: (a) => { hapticsOn.value = Boolean(a.on); return { haptics: hapticsOn.value }; },
  setBones: (a) => { skeletonOn.value = Boolean(a.on); return { bones: skeletonOn.value }; },
  copyMotionToKeys: (a) => {
    if (a.step !== undefined) {
      const s = Number(a.step);
      if (!Number.isFinite(s) || s < 1 || s > 60) throw new Error("copyMotionToKeys step must be 1..60");
      bakeStep.value = Math.round(s);
    }
    copyMotionToKeys();
    return { keys: stage.keyframes().length };
  },
  loadRecipe: (a) => {
    const q = String(a.name ?? "").toLowerCase();
    const r = builtinRecipes.find((x) => x.name.toLowerCase() === q) ?? builtinRecipes.find((x) => x.name.toLowerCase().includes(q));
    if (!r) throw new Error(`builtin recipe not found: ${String(a.name ?? "")}`);
    loadRecipe(r);
    return { id: selectedId.value };
  },
  openMotionAsKeys: async (a) => {
    const q = String(a.id ?? a.name ?? "");
    if (!q) throw new Error("openMotionAsKeys needs id");
    let rec = records.value.find((r) => r.id === q) ?? records.value.find((r) => (r.name || "").toLowerCase().includes(q.toLowerCase()));
    if (!rec && q.startsWith("bboy-")) rec = (await ensureBboyRecord(q)) ?? undefined;
    if (!rec) throw new Error(`record not found: ${q}`);
    if (a.step !== undefined) {
      const s = Number(a.step);
      if (!Number.isFinite(s) || s < 1 || s > 60) throw new Error("step must be 1..60");
      bakeStep.value = Math.round(s);
    }
    openMotionInModeler(rec);
    return { id: rec.id, keys: stage.keyframes().length };
  },
  appendClip: async (a) => {
    const q = String(a.id ?? a.name ?? "");
    if (!q) throw new Error("appendClip needs id");
    let rec = records.value.find((r) => r.id === q) ?? records.value.find((r) => (r.name || "").toLowerCase().includes(q.toLowerCase()));
    if (!rec && q.startsWith("bboy-")) rec = (await ensureBboyRecord(q)) ?? undefined;
    if (!rec) throw new Error(`record not found: ${q}`);
    if (a.step !== undefined) {
      const s = Number(a.step);
      if (!Number.isFinite(s) || s < 1 || s > 60) throw new Error("step must be 1..60");
      bakeStep.value = Math.round(s);
    }
    if (!appendRecordToMove(rec)) throw new Error(evalNote.value || "append refused");
    return { total: stage.getTotal(), keys: stage.keyframes().length };
  },
  selectKeys: (a) => {
    const all = stage.keyframes();
    let pick: number[] = [];
    if (a.all) pick = all;
    else if (Array.isArray(a.frames)) pick = a.frames.map(Number).filter((n) => Number.isFinite(n));
    else if (a.from !== undefined || a.to !== undefined) {
      const lo = Number(a.from ?? a.to), hi = Number(a.to ?? a.from);
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) throw new Error("selectKeys from/to must be numbers");
      pick = all.filter((f) => f >= Math.min(lo, hi) && f <= Math.max(lo, hi));
    } else throw new Error("selectKeys needs all, frames or from/to");
    selectKeyFrames(pick);
    return { keysSelected: keysSel.value.length, frames: keysSel.value };
  },
  clearKeySelection: () => { clearKeySel(); return { keysSelected: keysSel.value.length }; },
  copyKeys: () => { const n = copySelectedKeys(); return { copied: n, keyClipboard: stage.keyClipboardCount() }; },
  cutKeys: () => { const n = cutSelectedKeys(); return { cut: n, keys: stage.keyframes().length }; },
  deleteKeys: () => { const n = deleteSelectedKeys(); return { deleted: n, keys: stage.keyframes().length }; },
  pasteKeys: (a) => {
    let at = stage.getFrame();
    if (a.frame !== undefined) {
      const f = Number(a.frame);
      if (!Number.isFinite(f)) throw new Error("pasteKeys frame must be a number");
      at = Math.max(0, Math.round(f));
    }
    const n = pasteKeysAtFrame(at);
    return { pasted: n, keys: stage.keyframes().length, total: stage.getTotal() };
  },
  newMoveFromKeys: () => {
    const n = newMoveFromKeys();
    return { pasted: n, id: selectedId.value, keys: stage.keyframes().length, total: stage.getTotal() };
  },
  setSnapSubdivision: (a) => {
    const s = Number(a.sub);
    if (!SUBDIVISIONS.includes(s as Subdivision)) throw new Error("setSnapSubdivision sub must be 1, 2, 4 or 8");
    snapSub.value = s as Subdivision;
    return { snapSub: snapSub.value, beatPoints: beatGridPoints.value?.length ?? 0 };
  },
  snapKeysToBeat: () => { snapKeysToBeat(); return { note: beatNote.value, keys: stage.keyframes().length, total: stage.getTotal() } },
  fitToBeats: (a) => {
    if (a.beats !== undefined) {
      const n = Number(a.beats);
      if (!Number.isFinite(n) || n < 1 || n > 64) throw new Error("fitToBeats beats must be 1..64");
      fitBeats.value = Math.round(n);
    }
    fitToBeats();
    return { note: beatNote.value, keys: stage.keyframes().length, total: stage.getTotal() };
  },
  loadPowermove: async (a) => {
    const name = String(a.name ?? a.slug ?? "").toLowerCase();
    if (!name) throw new Error("loadPowermove needs name");
    const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const rec = builtinRecipes.find((r) => slug(r.name) === slug(name));
    if (rec) {
      loadRecipe(rec, "modeler");
      setTween(true);
      return { kind: "recipe", id: selectedId.value, keys: stage.keyframes().length };
    }
    const mech = mechanisms.value.find((m) => slug(m.slug) === slug(name) || slug(m.name) === slug(name));
    if (!mech) throw new Error(`powermove not found: ${name}`);
    await openPowermoveMechanism(mech.slug);
    return { kind: "mechanism", id: selectedId.value, keys: stage.keyframes().length, tween: tween.value, note: mechNote.value };
  },
  setBboyCategory: (a) => {
    const id = String(a.category ?? "all");
    bboyCat.value = id === "all" || bboyCatCounts.value.has(id) || (BBOY_CATEGORY_ORDER as readonly string[]).includes(id) ? id : "all";
    return { bboyCategory: bboyCat.value, bboyClips: bboyClips.value.length };
  },
  setBboyChar: (a) => {
    const id = String(a.char ?? "all");
    if (id !== "all" && !bboyChars.value.some((c) => c.char === id)) throw new Error(`setBboyChar char not found: ${id}`);
    bboyChar.value = id;
    return { bboyChar: bboyChar.value, bboyClips: bboyClips.value.length };
  },
  selectClip: (a) => {
    const uid = String(a.uid ?? "");
    selectClipByUid(uid || null);
    return { selectedClipUid: selectedClipUid.value };
  },
  selectGap: (a) => {
    const id = String(a.id ?? "");
    selectGapById(id || null);
    return { selectedGapId: selectedGapId.value, gapFrames: selectedGap.value?.frames ?? null };
  },
  resizeGap: (a) => {
    const id = String(a.id ?? selectedGapId.value ?? "");
    if (id) selectGapById(id);
    resizeSelectedGap(Number(a.frames ?? gapFramesInput.value));
    return { selectedGapId: selectedGapId.value, gapFrames: selectedGap.value?.frames ?? null, total: stage.getTotal() };
  },
  closeGap: (a) => {
    const id = String(a.id ?? selectedGapId.value ?? "");
    if (id) selectGapById(id);
    closeSelectedGap();
    return { selectedGapId: selectedGapId.value, total: stage.getTotal(), clips: stage.clips().length };
  },
  insertGap: (a) => {
    const uid = String(a.afterClipUid ?? a.uid ?? selectedClipUid.value ?? "");
    insertGapAfterClip(uid, Number(a.frames ?? 12));
    return { selectedGapId: selectedGapId.value, total: stage.getTotal(), gaps: seqGaps.value.length };
  },
  deleteClip: (a) => {
    const uid = String(a.uid ?? selectedClipUid.value ?? "");
    if (uid) deleteClipByUid(uid);
    return { clips: stage.clips().length, total: stage.getTotal() };
  },
  openPalette: () => { ui.setVisible("overlay.palette", true, "recipe"); return { palette: ui.visible("overlay.palette") }; },
  closePalette: () => { closePalette(); return { palette: ui.visible("overlay.palette") }; },
  toggleConsole: () => { toggleConsole(); return { console: ui.visible("overlay.console") }; },
};
const uiSnapshot = () => ({
  view: view.value,
  id: selectedId.value,
  frame: stage.getFrame(),
  total: stage.getTotal(),
  playing: stage.isPlaying(),
  loop: loop.value,
  tween: tween.value,
  speed: speed.value,
  aspect: aspect.value,
  exportFormat: exportFormat.value,
  exportStyle: exportStyle.value,
  exportPreview: !!exportPreview.value,
  exportNote: exportNote.value,
  keys: stage.keyframes().length,
  pickSource: pickSource.value,
  openAsKeys: openAsKeys.value,
  bboyCategory: bboyCat.value,
  bboyClips: bboyClips.value.length,
  bboyChar: bboyChar.value,
  bones: skeletonOn.value,
  physics: physicsOn.value,
  haptics: hapticsOn.value,
  historyUndo: historyDepth.value[0],
  historyRedo: historyDepth.value[1],
  keysSelected: keysSel.value.length,
  selectedKeyFrames: keysSel.value,
  keyClipboard: keyClipCount.value,
  keyLabel: keyLabelMap.value[stage.getFrame()] ?? "",
  keyLabels: keyLabelMap.value,
  segments: segments.value.length,
  clips: seqClipsState.value.length,
  gaps: seqGaps.value.length,
  selectedClipUid: selectedClipUid.value,
  selectedGapId: selectedGapId.value,
  snapSub: snapSub.value,
  beatPoints: beatGridPoints.value?.length ?? 0,
  beatOn: beatEval.value?.on ?? 0,
  beatTotal: beatEval.value?.keys ?? 0,
  beatNote: beatNote.value,
  records: records.value.length,
  clip: shownClip.value?.source?.file ?? null,
  palette: ui.visible("overlay.palette"),
  console: ui.visible("overlay.console"),
});
const automation = createAutomation(uiBindings, { snapshot: uiSnapshot });
function recordUiRun(run: UiRun): UiRun {
  const failed = run.steps.find((s) => !s.ok);
  uiRecipeNote.value = run.ok
    ? `recipe ${run.recipe} · ${run.steps.length} steps · ok`
    : `recipe ${run.recipe} · ${failed ? `step ${failed.index + 1} ${failed.cmd}` : "invalid"} · ${run.error ?? "failed"}`;
  window.dispatchEvent(new CustomEvent("bf:recipe", { detail: run }));
  return run;
}
async function runUiRecipe(r: UiRecipe): Promise<UiRun> {
  return recordUiRun(await automation.run(r));
}
function runSelectedUiRecipe() {
  const r = builtinUiRecipes.find((x) => x.name === uiRecipeName.value);
  if (!r) { uiRecipeNote.value = "recipe not found"; return; }
  void runUiRecipe(r);
}
async function runNamedUiRecipe(name: string): Promise<UiRun> {
  const r = builtinUiRecipes.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!r) return recordUiRun({ recipe: name, ok: false, error: `recipe not found: ${name}`, steps: [], events: [] });
  return runUiRecipe(r);
}
(window as unknown as { bfUi: unknown }).bfUi = {
  commands: automation.commands,
  recipes: builtinUiRecipes,
  run: async (raw: unknown) => recordUiRun(await automation.run(raw)),
  runText: async (text: string) => recordUiRun(await automation.runText(text)),
  runNamed: runNamedUiRecipe,
};
function takeGhost() {
  const p = stage.ghostPose();
  const base = stage.pose();
  const joints = rig.value?.joints;
  if (!p || !base || !joints) { evalNote.value = "no ghost move chosen"; return; }
  const r = poseDeltas(base, { name: "ghost", joints, pose: p }, joints);
  if (!r.ok) { evalNote.value = `take refused: ${r.reason}`; return; }
  const n = stage.applyPose(r.deltas);
  syncTransport();
  evalNote.value = `took ghost · ${n} joint${n === 1 ? "" : "s"}`;
}
// Versions are per record: a named snapshot of the base keypoints plus the
// authored keys and curves, restorable while the stage is still the same length.
const versions = ref<Version[]>([]);
const versionNameInput = ref("");
function refreshVersions() {
  versions.value = selected.value ? loadVersions(selected.value.id) : [];
}
function snapshotVersion() {
  const r = selected.value;
  if (!r) return;
  const snap: Version = {
    name: versionName(versionNameInput.value, versions.value.length),
    at: new Date().toISOString(),
    frames: stage.getTotal(),
    keypoints: ((r.keypoints as number[][][] | undefined) ?? []).map((row) => row.map((p) => p.slice())),
    keys: stage.exportKeys(),
    curves: stage.exportCurves(),
  };
  const kept = pushVersion(r.id, snap);
  if (!kept) { evalNote.value = "version store full"; return; }
  versions.value = kept;
  versionNameInput.value = "";
  evalNote.value = `version saved · ${snap.name} · ${kept.length} kept`;
}
function restoreVersion(i: number) {
  const r = selected.value, snap = versions.value[i], b = bundle.value;
  if (!r || !snap || !b) return;
  const total = stage.getTotal();
  if (snap.frames !== total) { evalNote.value = `version is ${snap.frames} frames, stage is ${total} · resize first`; return; }
  if (!window.confirm(`Restore "${snap.name}"? This replaces the pose and clears undo.`)) return;
  (r as { keypoints?: number[][][] }).keypoints = snap.keypoints.map((row) => row.map((p) => p.slice()));
  stage.load(b, r.id);
  stage.importKeys(snap.keys, snap.curves);
  stage.clearHistory();
  // The restored state is the record's new authored state: persist it and
  // drop the old undo trail so a reload cannot walk back past the restore.
  const joints = rig.value?.joints ?? [];
  saveStageEdits(r.id, joints, stage.exportKeys(), stage.exportCurves(), []);
  saveHistory(r.id, joints, []);
  syncTransport();
  evalNote.value = `restored ${snap.name} · undo cleared`;
}
function removeVersion(i: number) {
  const r = selected.value;
  if (!r) return;
  versions.value = deleteVersion(r.id, i);
}
// Legacy poseClip: copy the working pose, paste it back as one grouped edit.
const clip = ref<PoseClip | null>(null);
const clipNote = ref("");
function copyPoseToClip() {
  const p = stage.pose();
  const joints = rig.value?.joints;
  if (!p || !joints) { clipNote.value = "copy needs a rig and a pose"; return; }
  clip.value = copyPose(joints, p);
  clipNote.value = `pose copied · ${p.length} joints`;
}
function pastePoseFromClip() {
  const r = pastePose(clip.value, stage.pose(), rig.value?.joints);
  if (!r.ok) { clipNote.value = `paste refused: ${r.reason}`; return; }
  const n = stage.applyPose(r.deltas);
  syncTransport();
  clipNote.value = `pasted · ${n} joint${n === 1 ? "" : "s"}`;
}
function smoothPose() { evalNote.value = stage.smoothSelected(); keyframes.value = stage.keyframes(); syncTransport(); }
function plantPose() { evalNote.value = stage.plantSelected(); keyframes.value = stage.keyframes(); syncTransport(); }
function undo() { const l = stage.undo(); if (l) { evalNote.value = `undo: ${l}`; noteAction("undo", l); buzz("medium"); keyframes.value = stage.keyframes(); syncTransport(); } }
function redo() { const l = stage.redo(); if (l) { evalNote.value = `redo: ${l}`; noteAction("redo", l); buzz("medium"); keyframes.value = stage.keyframes(); syncTransport(); } }
function clearKeys() { if (stage.clearKeys()) syncTransport(); }
// Timeline edits change the stage length, so the transport is re-synced after.
function insertFrame() { evalNote.value = stage.insertFrame(); syncTransport(); }
function cutFrame() { evalNote.value = stage.cutFrame(); syncTransport(); }
function repeatSpan() { evalNote.value = stage.repeatSpan(); syncTransport(); }
// Legacy region: two handles set on the scrub, normalized by the stage.
const regionA = ref<number | null>(null);
const regionB = ref<number | null>(null);
// Sequence clips and gaps: first-class clip instances, derived gaps.
const seqClipsState = ref<SequenceClip[]>([]);
const seqGapEases = ref<GapEaseEntry[]>([]);
const selectedGapId = ref<string | null>(null);
const selectedClipUid = ref<string | null>(null);
const appendGapFrames = ref(0);
const continueXY = ref(true);
const gapFramesInput = ref(0);
const clipSpanNote = ref("no clips");
const seqGaps = computed<SequenceGap[]>(() => sequenceGaps(seqClipsState.value, total.value, seqGapEases.value));
const selectedGap = computed<SequenceGap | null>(() => seqGaps.value.find((g) => g.id === selectedGapId.value) ?? null);
const selectedClip = computed<SequenceClip | null>(() => seqClipsState.value.find((c) => c.uid === selectedClipUid.value) ?? null);
const selectedClipInfo = computed(() => {
  const c = selectedClip.value;
  if (!c) return null;
  return { clip: c, index: Math.max(0, seqClipsState.value.findIndex((x) => x.uid === c.uid)) };
});
// Legacy timeline-clips panel compat (3D viewer): expose start/name shape.
const clips = computed(() => seqClipsState.value.map((c, i) => ({ start: c.start, name: displayClipName(c, i), end: c.end, uid: c.uid })));
function syncSequenceFromStage() {
  seqClipsState.value = stage.clips();
  seqGapEases.value = stage.gapEases();
  if (selectedGapId.value && !seqGaps.value.some((g) => g.id === selectedGapId.value)) selectedGapId.value = null;
  if (selectedClipUid.value && !seqClipsState.value.some((c) => c.uid === selectedClipUid.value)) selectedClipUid.value = null;
}
function persistSequence() {
  const id = selectedId.value;
  if (!id) return;
  saveSequence(id, rig.value?.joints ?? [], { clips: seqClipsState.value, gapEases: seqGapEases.value, total: stage.getTotal() });
}
function selectGapById(id: string | null) {
  selectedGapId.value = id;
  selectedClipUid.value = null;
  const g = seqGaps.value.find((x) => x.id === id);
  if (g) { gapFramesInput.value = g.frames; seek(g.from); clipSpanNote.value = `gap · ${g.from}–${g.to} · ${g.frames} f`; }
}
function selectClipByUid(uid: string | null) {
  selectedClipUid.value = uid;
  selectedGapId.value = null;
  const c = seqClipsState.value.find((x) => x.uid === uid);
  if (c) { seek(c.start); clipSpanNote.value = `clip · ${c.name} · ${c.start}–${c.end}`; }
}
function seekClipEdge(dir: -1 | 1) {
  const edges = [...new Set(seqClipsState.value.flatMap((c) => [c.start, c.end]))].sort((a, b) => a - b);
  if (!edges.length) return;
  const f = frame.value;
  const next = dir === 1 ? edges.find((e) => e > f) : [...edges].reverse().find((e) => e < f);
  if (next !== undefined) seek(next);
}
function applySeqState(next: { total: number; clips: SequenceClip[]; gapEases: GapEaseEntry[] }, label: string) {
  // Rebuild keys/labels by rippling positions using a full replace from stage snapshot.
  // Simpler: recompute from current keys by shifting frames.
  const oldClips = stage.clips();
  const oldTotal = stage.getTotal();
  // Compute delta map by applying to stage via replaceSequence with shifted keys.
  const keys = stage.exportKeys();
  const labels = stageKeyLabels();
  const keyMap = new Map(keys.map((k) => [k.frame, k.pose]));
  // Build frame remap by clip uid.
  const oldByUid = new Map(oldClips.map((c) => [c.uid, c]));
  const newByUid = new Map(next.clips.map((c) => [c.uid, c]));
  const moves: { from: number; to: number; pose: number[][] }[] = [];
  const used = new Set<number>();
  // move keys that belong to clips; drop keys from removed clips
  for (const [uid, oc] of oldByUid) {
    const nc = newByUid.get(uid);
    if (!nc) {
      for (const [f] of keyMap) if (f >= oc.start && f <= oc.end) used.add(f);
      continue;
    }
    const delta = nc.start - oc.start;
    for (const [f, pose] of keyMap) {
      if (f >= oc.start && f <= oc.end) { moves.push({ from: f, to: f + delta, pose }); used.add(f); }
    }
  }
  // keep keys not inside any old clip (gaps / manual keys) by best-effort: shift if after moved regions
  for (const [f, pose] of keyMap) {
    if (used.has(f)) continue;
    // find if key falls inside a gap in old state and map into same gap in new state
    let placed = false;
    const oldGaps = sequenceGaps(oldClips, oldTotal, seqGapEases.value);
    const newGaps = sequenceGaps(next.clips, next.total, next.gapEases);
    for (const og of oldGaps) {
      if (f >= og.from && f <= og.to) {
        const ng = newGaps.find((g) => g.id === og.id);
        if (ng) {
          const rel = og.frames > 1 ? (f - og.from) / (og.frames - 1) : 0;
          const to = ng.frames > 1 ? ng.from + Math.round(rel * (ng.frames - 1)) : ng.from;
          moves.push({ from: f, to, pose }); placed = true; break;
        }
      }
    }
    if (!placed) moves.push({ from: f, to: Math.min(next.total - 1, f), pose });
  }
  // de-dup by target frame, last wins
  const byTo = new Map<number, number[][]>();
  for (const m of moves) if (m.to >= 0 && m.to < next.total) byTo.set(m.to, m.pose);
  const nextKeys = [...byTo.entries()].sort((a,b)=>a[0]-b[0]).map(([frame, pose]) => ({ frame, pose: pose.map((q) => q.slice()) }));
  // shift labels
  const nextLabels: [number, string][] = [];
  for (const [f, l] of labels) {
    let nf = f;
    for (const [uid, oc] of oldByUid) { const nc = newByUid.get(uid); if (nc && f >= oc.start && f <= oc.end) { nf = f + (nc.start - oc.start); break; } }
    if (nf >= 0 && nf < next.total) nextLabels.push([nf, l]);
  }
  stage.replaceSequence({ keys: nextKeys, labels: nextLabels, clips: next.clips, gapEases: next.gapEases, total: next.total }, label);
  syncSequenceFromStage();
  syncTransport();
  persistSequence();
}
function closeSelectedGap() {
  const g = selectedGap.value; if (!g) return;
  const r = closeGapInSequence({ total: stage.getTotal(), clips: stage.clips(), gapEases: stage.gapEases() }, g);
  if (!r.ok) { evalNote.value = r.reason; buzz("warn"); return; }
  applySeqState(r.state, "close gap");
  clipSpanNote.value = `gap closed · ${g.frames} f`;
  buzz("success");
}
function removeAllGaps() {
  let guard = 0;
  while (guard++ < 200) {
    const gaps = sequenceGaps(stage.clips(), stage.getTotal(), stage.gapEases());
    if (!gaps.length) break;
    const r = closeGapInSequence({ total: stage.getTotal(), clips: stage.clips(), gapEases: stage.gapEases() }, gaps[0]);
    if (!r.ok) { evalNote.value = r.reason; buzz("warn"); return; }
    applySeqState(r.state, "remove gaps");
  }
  selectedGapId.value = null;
  clipSpanNote.value = "gaps removed";
  buzz("success");
}
function resizeSelectedGap(frames = gapFramesInput.value) {
  const g = selectedGap.value; if (!g) return;
  const r = resizeGapInSequence({ total: stage.getTotal(), clips: stage.clips(), gapEases: stage.gapEases() }, g, frames);
  if (!r.ok) { evalNote.value = r.reason; buzz("warn"); return; }
  applySeqState(r.state, "resize gap");
  const ng = sequenceGaps(r.state.clips, r.state.total, r.state.gapEases).find((x) => x.prevClipUid === g.prevClipUid && x.nextClipUid === g.nextClipUid) ?? null;
  selectedGapId.value = ng?.id ?? null;
  clipSpanNote.value = ng ? `gap ${ng.frames} f` : "gap resized";
  buzz("success");
}
function insertGapAfterClip(uid: string, frames = 12) {
  const r = insertGapInSequence({ total: stage.getTotal(), clips: stage.clips(), gapEases: stage.gapEases() }, uid, frames);
  if (!r.ok) { evalNote.value = r.reason; buzz("warn"); return; }
  applySeqState(r.state, "insert gap");
  if (r.gap) { selectedGapId.value = r.gap.id; gapFramesInput.value = r.gap.frames; }
  clipSpanNote.value = r.gap ? `gap inserted · ${r.gap.frames} f` : "gap inserted";
  buzz("success");
}
function deleteClipByUid(uid: string) {
  const r = removeClipFromSequence({ total: stage.getTotal(), clips: stage.clips(), gapEases: stage.gapEases() }, uid, { closeGap: true });
  if (!r.ok) { evalNote.value = r.reason; buzz("warn"); return; }
  applySeqState(r.state, "delete clip");
  if (selectedClipUid.value === uid) selectedClipUid.value = null;
  clipSpanNote.value = "clip removed";
  buzz("success");
}
function setSelectedGapEase(ease: GapEase) {
  const g = selectedGap.value; if (!g) return;
  const next = setGapEasePure({ total: stage.getTotal(), clips: stage.clips(), gapEases: stage.gapEases() }, g.id, ease);
  seqGapEases.value = next.gapEases;
  stage.setSequence(stage.clips(), next.gapEases, stage.getTotal());
  persistSequence();
  clipSpanNote.value = `gap ease · ${ease}`;
}
function bridgeSelectedGap() {
  const g = selectedGap.value; if (!g) return;
  const mid = Math.round((g.from + g.to) / 2);
  seek(mid);
  addKey();
  clipSpanNote.value = `bridge key · frame ${mid}`;
}
function previewSelectedGap() {
  const g = selectedGap.value; if (!g) return;
  const from = Math.max(0, g.from - 6);
  const to = Math.min(Math.max(0, stage.getTotal() - 1), g.to + 6);
  seek(from);
  void stage.playOnce(from, to);
}
function addClip() {
  // legacy button: create a clip instance at playhead spanning to next clip/end
  const start = frame.value;
  const end = Math.min(stage.getTotal() - 1, start + 29);
  const uid = `manual-${Date.now()}`;
  const clip: SequenceClip = { uid, sourceId: uid, name: `clip ${seqClipsState.value.length + 1}`, start, end: Math.max(start, end) };
  seqClipsState.value = [...seqClipsState.value, clip].sort((a,b)=>a.start-b.start);
  stage.setSequence(seqClipsState.value, seqGapEases.value, stage.getTotal());
  persistSequence();
  clipSpanNote.value = `clip at ${start}`;
}
function appendSpanClip() {
  if (!seqClipsState.value.length) { addClip(); return; }
  const last = seqClipsState.value[seqClipsState.value.length - 1];
  const start = Math.min(stage.getTotal() - 1, last.end + 1);
  const end = Math.min(stage.getTotal() - 1, start + Math.max(1, last.end - last.start));
  const uid = `manual-${Date.now()}`;
  const clip: SequenceClip = { uid, sourceId: uid, name: `clip ${seqClipsState.value.length + 1}`, start, end: Math.max(start, end) };
  seqClipsState.value = [...seqClipsState.value, clip].sort((a,b)=>a.start-b.start);
  stage.setSequence(seqClipsState.value, seqGapEases.value, stage.getTotal());
  persistSequence();
  clipSpanNote.value = `clip at ${start} (after ${last.end})`;
  seek(start);
}
function clipSpanEnd(i: number): number { return clips.value[i]?.end ?? Math.max(0, total.value - 1); }
function clipEndLabel(i: number): string { const c = clips.value[i]; if (!c) return ""; const end = c.end; return end > c.start ? `${c.start}–${end}` : `${c.start}`; }
function renameClip(i: number, name: string) {
  const c = seqClipsState.value[i]; if (!c) return;
  seqClipsState.value = seqClipsState.value.map((x, k) => (k === i ? { ...x, name } : x));
  stage.setSequence(seqClipsState.value, seqGapEases.value, stage.getTotal());
  persistSequence();
  clipSpanNote.value = `renamed to ${name}`;
}
function deleteClip(i: number) {
  const c = seqClipsState.value[i]; if (!c) return;
  deleteClipByUid(c.uid);
}

const regionNote = ref("no region");
function setRegion(which: "a" | "b", at: number = frame.value) {
  if (which === "a") regionA.value = at;
  else regionB.value = at;
  regionNote.value = regionA.value === null || regionB.value === null
    ? `region · ${regionA.value ?? "–"}–${regionB.value ?? "–"} (set both handles)`
    : stage.setRegion(regionA.value, regionB.value);
}
function clearRegion() {
  regionA.value = regionB.value = null;
  stage.clearRegion();
  regionNote.value = "no region";
}
function retime() { evalNote.value = stage.retime(retimeFactor.value); syncTransport(); }
function resizeStage() { evalNote.value = stage.setLength(frameCount.value); syncTransport(); }
function onSketchFile(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  f.text().then((text) => {
    const r = parseSketch(text);
    if (!r.ok) { evalNote.value = `sketch: ${r.error}`; return; }
    const rigErrMsg = sketchRigError(r.sketch, rig.value?.joints);
    if (rigErrMsg) { evalNote.value = `sketch: ${rigErrMsg}`; return; }
    const n = stage.importKeys(r.sketch.keys);
    keyframes.value = stage.keyframes();
    evalNote.value = `sketch: ${n} keys from ${r.sketch.name ?? r.sketch.record ?? "file"}`;
    syncTransport();
  });
}
function sketchPayload(): Sketch {
  return {
    kind: "breakfloor.sketch",
    version: 1,
    record: selected.value?.id ?? null,
    name: selected.value?.name ?? null,
    fps: selected.value?.fps ?? null,
    joints: rig.value?.joints,
    keys: stage.exportKeys(),
    labels: stageKeyLabels(),
    note: "Authored keyframes only; no physics solve. Joint order matches `joints`.",
  };
}
// Autosave is driven by the 100 ms poll: exportKeys() is the signature, so every
// mutation (drag, nudge, slider, paste, import, add/delete) lands without hooks.
let lastSaved = "";
function autosaveTick() {
  if (savedSketch.value) return; // a pending restore owns the slot; never overwrite it
  const payload = sketchPayload();
  const text = JSON.stringify(payload);
  if (text === lastSaved) return;
  lastSaved = text;
  autosaveSketch(payload);
}
function restoreSaved() {
  const saved = savedSketch.value;
  if (!saved) return;
  const n = stage.importKeys(saved.keys);
  stage.importKeyLabels(saved.labels ?? []);
  keyframes.value = stage.keyframes();
  savedSketch.value = null;
  syncTransport();
  evalNote.value = `restored ${n} keys from autosave`;
}
function discardSaved() {
  clearAutosave();
  savedSketch.value = null;
  lastSaved = "";
}
function exportSketch() {
  const payload = sketchPayload();
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `sketch-${(selected.value?.id ?? "untitled").replace(/[^a-z0-9-]+/gi, "_")}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
function backupWorkspace() {
  const url = URL.createObjectURL(new Blob([exportWorkspace()], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `breakfloor-workspace-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
// The backup is applied only after the whole envelope validates; the current
// record then re-reads what was just written instead of waiting for a reload.
function onWorkspaceFile(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  f.text().then((text) => {
    const r = parseWorkspace(text);
    if (!r.ok) { evalNote.value = `workspace: ${r.error}`; return; }
    const n = restoreWorkspace(r.workspace);
    poseShelf.value = loadPoses();
    if (selectedId.value) restoreEdits(selectedId.value);
    evalNote.value = `workspace: ${n.edits} records · ${n.history} histories · ${n.versions} version sets · ${n.poses} poses${n.sketch ? " · sketch" : ""}`;
    syncTransport();
  });
}
function setJoint(axis: 0|1|2, value: number) {
  actor.send({ type: "EDIT_KEYFRAME" });
  stage.setJoint(joint.value, axis, value);
  actor.send({ type: "COMMIT_KEYFRAME" });
  syncTransport();
}
// Legacy japply: the x/y/z inputs set one joint at once, as one undo step.
const jointWant = ref<number[]>([0, 0, 0]);
const jointNote = ref("");
watch([joint, frame], () => {
  const p = poseNow.value?.[joint.value];
  jointWant.value = [p?.[0] ?? 0, p?.[1] ?? 0, p?.[2] ?? 0];
});
function applyJoint() {
  const d = jointDelta(stage.pose()?.[joint.value], jointWant.value);
  if (!d) { jointNote.value = "nothing to apply · same value or not a number"; return; }
  actor.send({ type: "EDIT_KEYFRAME" });
  stage.applyPose([[joint.value, d]]);
  actor.send({ type: "COMMIT_KEYFRAME" });
  syncTransport();
  jointNote.value = `applied Δ ${d.map((v) => v.toFixed(1)).join(", ")}`;
}
function nudge(axis: 0|1|2, delta: number) {
  actor.send({ type: "EDIT_KEYFRAME" });
  stage.nudgeJoint(joint.value, axis, delta);
  actor.send({ type: "COMMIT_KEYFRAME" });
  syncTransport();
}
// Legacy toggleLock: locks every selected joint, or unlocks them when all are.
function toggleLock() {
  lockNote.value = stage.toggleLocks();
  locked.value = stage.lockedJoints();
}
function lockTorso() {
  const names = joints.value;
  const want = ["pelvis", "spine", "chest", "neck", "head", "l_clavicle", "r_clavicle"];
  const ids = want.map((n) => names.indexOf(n)).filter((i) => i >= 0);
  stage.lockJoints(ids);
  locked.value = stage.lockedJoints();
  lockNote.value = ids.length ? `locked torso (${ids.length})` : "no torso joints";
}
function clearLocks() {
  stage.clearLocks();
  locked.value = stage.lockedJoints();
  lockNote.value = "locks cleared";
}
// Legacy setCurve: the selected joints' tween curve; smooth is the default.
const CURVES = ["smooth", "linear", "in", "out", "auto"] as const;
const curveNote = ref("");
function setCurve(c: (typeof CURVES)[number]) {
  curveNote.value = stage.setCurve(c);
}

// Legacy curvePanel, honestly sparse: only authored keys are plotted, on one
// shared scale across the three axes (stroke/opacity are legacy's own).
const AXIS_STROKE = ["var(--acc)", "var(--run)", "var(--ink)"];
const AXIS_OPACITY = [0.95, 0.9, 0.5];
const plot = computed(() => {
  void keyframes.value; // the stage is not reactive; keys are the signal
  const keys = [...stage.exportKeys()].sort((a, b) => a.frame - b.frame);
  const j = joint.value;
  if (!keys.length || j < 0) return null;
  const at = (k: { pose: number[][] }, a: number) => k.pose[j]?.[a] ?? 0;
  const scale = plotScale(keys.flatMap((k) => [0, 1, 2].map((a) => at(k, a))));
  const n = Math.max(total.value, 1);
  return {
    scale,
    lines: [0, 1, 2].map((a) => keyPath(keys.map((k) => ({ frame: k.frame, value: at(k, a) })), n, scale)),
    ticks: keys.map((k) => plotX(k.frame, n)),
  };
});

let poll = 0;
onMounted(async () => {
  document.documentElement.dataset.theme = theme.value;
  // The theme starts light; a palette saved from a dark session is re-solved.
  const owned = findPreset(palette.value);
  if (owned && owned.bg !== stageBg.value) palette.value = { ...solvePreset(owned.preset, stageBg.value) };
  if (stageEl.value) {
    stage.mount(stageEl.value);
    stage.setAnalytics(ana.value);
    stage.setLaserDensity(laserId.value);
    stage.setColors(palette.value);
    stage.setBodyRig(bodyRig.value);
    stage.setSkeleton(skeletonOn.value);
    stage.setSkeletonColor(skeletonHex.value);
    stage.setPoseMode(poseMode.value);
    stage.setSnapMm(snapOn.value ? snapMm.value : 0);
    stage.setSnapAxes(snapAxes.value);
    stage.setShadowVisible(shadowOn.value);
    tileOn.value.forEach((on, i) => stage.setTileVisible(i, on));
    camAngles.value = stage.cameraAngles();
    window.addEventListener("bf:camera", onCam);
  }
  // A deep link wins over the default view before anything renders.
  applyHash();
  window.addEventListener("hashchange", applyHash);
  jobs.set("bundle", "loading", "reading records");
  await Effect.runPromise(
    Effect.match(loadBundle(), {
      onFailure: (e) => { err.value = e.message; jobs.set("bundle", "error", e.message); },
      onSuccess: (b) => { applyBundle(b); jobs.set("bundle", "done", `${b.records.length} moves`); },
    }),
  );
  jobs.set("rig", "loading", "reading skeleton");
  await Effect.runPromise(
    Effect.match(loadRig(), {
      onFailure: (e) => { rigErr.value = e.message; jobs.set("rig", "error", e.message); },
      onSuccess: (r) => { rig.value = r; rigErr.value = ""; stage.setRig(r); jobs.set("rig", "done", `${r.joints.length} joints`); },
    }),
  );
  // The B-Boy picker reads only its manifest; clips arrive on demand.
  void ensureBboyCatalog();
  // Real 3D captures (CMU breaking) open the Studio: they animate the same
  // skeleton, and a missing file only drops that clip, never the session.
  jobs.set("motion", "loading", "reading captures");
  const motion = await loadMotion();
  jobs.set(
    "motion",
    motion.failed.length ? "error" : "done",
    motion.failed.length ? `${motion.records.length} loaded · ${motion.failed.length} missing` : `${motion.records.length} clips`,
  );
  if (motion.records.length && bundle.value) {
    bundle.value.records = [...motion.records, ...bundle.value.records.filter((r) => !motion.records.some((m) => m.id === r.id))];
    // A record handed over by the web library (?record=) wins over bundle
    // order; a miss keeps the default and says so, never a silent wrong clip.
    const want = recordFromQuery(location.search);
    const hit = want ? bundle.value.records.find((r) => r.id === want) : undefined;
    const target = hit ?? motion.records[0];
    if (target) {
      openRecord(target, view.value);
      if (want && !hit) routeNote.value = `no record “${want}” · opened ${target.id}`;
      // ?frame=: clamp to the opened record and say so; a bad value is a note, not a failure.
      const wantFrame = frameFromQuery(location.search);
      if (wantFrame != null) {
        const f = Math.min(wantFrame, Math.max(0, (target.frames ?? 0) - 1));
        seek(f);
        if (f !== wantFrame) routeNote.value = `frame ${wantFrame} clamped to ${f}`;
      }
    }
    jobs.set("bundle", "done", `${bundle.value.records.length} moves`);
  }
  poll = window.setInterval(() => {
    frame.value = stage.getFrame();
    total.value = stage.getTotal();
    playing.value = stage.isPlaying();
    poseNow.value = stage.pose()?.map((q) => q.slice()) ?? null;
    locked.value = stage.lockedJoints();
    musicSync();
    videoFollow();
    autosaveTick();
  }, 100);
  const saved = restoreSketch();
  if (saved && saved.keys.length && (!saved.record || saved.record === selectedId.value)) {
    savedSketch.value = saved;
  }
  window.addEventListener("keydown", onKey);
  // The saved layout returns before the first change can overwrite it: every
  // ⌘⇧P hide survives a reload. Restore first, then start autosaving.
  restoreLayout(ui);
  watchLayout(ui);
  // Re-sync stage + mirrors from the restored layout (fresh install = defaults).
  stage.setDeckVisible(ui.visible("stage.deck"));
  stage.setGrid(ui.visible("stage.grid"));
  stage.setGhosts(ui.visible("stage.ghostPrev"), ui.visible("stage.ghostNext"));
  stage.setOverlay2d(ui.visible("stage.overlay2d"));
  trail.value = ui.visible("stage.trail");
  stage.setTrail(trail.value);
  showOrig.value = ui.visible("stage.orig");
  stage.setShowOrig(showOrig.value);
  peels.value = ui.visible("stage.peels") ? Math.max(1, peels.value) : 0;
  stage.setPeels(peels.value);
});

// Legacy Home/End: jump to the region bounds when a region is set, else the ends.
function goEdge(edge: "first" | "last") {
  const has = regionA.value !== null && regionB.value !== null;
  const lo = has ? Math.min(regionA.value!, regionB.value!) : 0;
  const hi = has ? Math.max(regionA.value!, regionB.value!) : stage.getTotal() - 1;
  stage.pause();
  stage.setFrame(edge === "first" ? lo : hi);
  syncTransport();
}
function onKey(e: KeyboardEvent) {
  // Global overlay shortcuts fire even from a text field, like an editor's.
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "p") {
    e.preventDefault();
    ui.setVisible("overlay.palette", !ui.visible("overlay.palette"), "shortcut");
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "u") {
    e.preventDefault();
    toggleConsole();
    return;
  }
  const t = e.target as HTMLElement | null;
  if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
  if (e.key === "Escape" && consoleOpen.value) {
    ui.setVisible("overlay.console", false, "escape");
    return;
  }
  const it = shortcutFor(e.key, { meta: e.metaKey, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey });
  if (!it) return;
  if (it.type === "undo") { e.preventDefault(); undo(); }
  else if (it.type === "redo") { e.preventDefault(); redo(); }
  else if (it.type === "play") { e.preventDefault(); playPause(); }
  else if (it.type === "frame") { e.preventDefault(); step(it.dir * it.step); }
  else if (it.type === "bound") { e.preventDefault(); goEdge(it.edge); }
  else if (it.type === "region") setRegion(it.handle);
  else if (it.type === "clearRegion") clearRegion();
  else if (it.type === "stepKey") stepToKey(it.dir);
  else if (it.type === "nudge") { e.preventDefault(); if (stage.selectedJoints().length) nudge(it.axis, it.delta * 10); }
  else if (it.type === "key") addKey();
  else if (it.type === "mirror") mirrorPose();
  else if (it.type === "sym") toggleSym();
  else if (it.type === "lock") toggleLock();
  else if (it.type === "trail") toggleTrail();
}

// One WebGL stage, moved between view containers; never reloaded, so keyframes survive navigation.
const VIEWER_IDS = ["studio", "studio-2d", "studio-3d", "ground-force"] as const;
const isViewer = computed(() => (VIEWER_IDS as readonly string[]).includes(view.value));
const sidePanels = computed(() => panelsFor(isViewer.value));
watch(
  sidePanels,
  (list) => {
    if (!list.some((p) => p.id === activePanel.value)) activePanel.value = list[0].id;
  },
  { immediate: true },
);
watch(view, async (v) => {
  // A sheet from the previous view must not cover the next one.
  sheet.value = "closed";
  // Legacy showView: the hash follows the view and the deck enters in plan.
  if (location.hash !== "#" + v) location.hash = "#" + v;
  const preset = viewPreset(v);
  if (preset) stage.setView(preset);
  // A route sets the honest projection on entry; the switch stays usable after.
  if (v === "studio-2d") setSpaceMode("2d");
  else if (v === "studio-3d") setSpaceMode("3d");
  else if (v === "ground-force") {
    stage.setView("force");
    setSpaceMode("3d");
    if (hasForce.value && !shown("stage.deck")) toggleDeck();
    activePanel.value = "stage";
  }
  await nextTick();
  const el = isViewer.value ? stageEl.value : v === "deck" ? deckEl.value : v === "modeler" ? modelerEl.value : null;
  if (!el) return;
  stage.mount(el);
  stage.setFrame(frame.value);
  stage.resize();
});
// The plate follows the channel, not the route label: a record that loads
// without one never shows an empty deck pretending to be a sensor.
watch(hasForce, (on) => {
  if (view.value !== "ground-force") return;
  if (on !== shown("stage.deck")) toggleDeck();
});
// Back/forward and hand-edited hashes navigate like the nav buttons; an
// unknown hash keeps its note until a real navigation replaces it.
function applyHash() {
  const route = routeFromHash(location.hash);
  view.value = route.view;
  routeNote.value = route.note ?? "";
}

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  window.removeEventListener("hashchange", applyHash);
  window.removeEventListener("bf:camera", onCam);
  window.clearInterval(poll);
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value);
  stage.destroy();
  actor.stop();
});
</script>

<template>
  <div class="app" :style="dotVars">
    <header class="top">
      <div class="brand">
        <div class="name">BREAKFLOOR</div>
        <!-- <div class="sub">Move Workbench</div> -->
      </div>
      <nav v-if="shown('rail.views')" class="nav" aria-label="Views">
        <Button
          v-for="v in NAV_VIEWS.filter((x) => shown(`view.${x.id}`))"
          :key="v.id"
          class="navbtn"
          :aria-current="view === v.id"
          @click="goView(v.id)"
        >
          <span class="nav-icon" aria-hidden="true">{{ v.icon }}</span>{{ v.label }}
        </Button>
      </nav>
      <div class="meta">
        <span v-if="routeNote" class="pill muted" role="status">{{ routeNote }}</span>
        <!-- <span v-if="shown('hud.record')" class="pill">{{ selected?.id ?? "no record" }}</span>
        <span v-if="shown('hud.provenance')" class="pill muted">{{ provenance(selected) }}</span>
        <span v-if="shown('hud.license') && selected" class="pill muted" :title="licenseOf(selected)">{{ licenseLabel(selected) }}</span> -->
        <!-- <JobStrip v-if="shown('hud.jobs')" /> -->
        <Button size="small" severity="secondary" class="theme-toggle" title="Windows console (⌘/Ctrl+Shift+U)" :aria-expanded="consoleOpen" @click="toggleConsole">Windows</Button>
        <Button size="small" severity="secondary" v-if="shown('hud.theme')" class="theme-toggle" @click="toggleTheme">{{ theme === 'light' ? 'dark' : 'light' }}</Button>
      </div>
    </header>

    <main v-show="isViewer" class="studio">
      <section class="stage block">
        <div class="block-head">
          <!-- <Segmented :model-value="flatView ? '2d' : '3d'" label="Viewport projection" name="space-mode" :options="SPACE_OPTIONS" @update:model-value="setSpaceMode" /> -->
          <!-- <span class="pill mode" :class="flatView ? 'mode-2d' : 'mode-3d'" :title="flatView ? 'Flat orthographic drawing · drag pans, wheel zooms, double-click resets' : 'Orbit perspective · drag orbits, shift/right-drag pans, wheel zooms'">
            {{ flatView ? "2D · flat" : "3D · orbit" }}
          </span> -->
          <!-- <span class="muted">record: {{ selected ? spaceNote(selected) : "no record" }}</span> -->
          <!-- <span v-if="!videoUrl" class="pill muted">no footage</span> -->
          <span v-if="view === 'ground-force'" class="pill" :class="hasForce ? 'mode-3d' : 'muted'">{{ hasForce ? "force channel" : "no force channel" }}</span>
          <label v-if="is2d" class="muted" title="Draw the 2D keypoints, COCO bones, detector box and floor line"><Checkbox :model-value="shown('stage.overlay2d')" :binary="true" @update:model-value="(v: boolean) => ui.setVisible('stage.overlay2d', v, '2D overlay checkbox')" /> 2D overlay</label>
          <label v-if="flatView && videoUrl" class="muted" title="Show the reference video beside the flat drawing"><Checkbox :model-value="videoOn" :binary="true" @update:model-value="(v: boolean) => { videoOn = v }" /> Reference video</label>
          <!-- <h2>Studio · Upward-Facing Groove / Keyframe Authoring</h2>
          <span class="muted">human-proportioned figure · onion-skin ghost · 3x3 force deck</span> -->
        </div>
        <div v-if="is2d && !flatView" class="err" role="alert">
          2D record · no depth to orbit
          <Button size="small" severity="secondary" class="cmd" @click="goView('studio-2d')">Open 2D viewer</Button>
        </div>
        <div class="stage-row" :class="{ 'has-video': videoUrl && videoOn }">
          <div class="stage-wrap">
            <div ref="stageEl" class="stage-box" :style="is2d && !flatView ? 'visibility:hidden' : undefined"></div>
            <svg v-if="shown('stage.compass') && !flatView" class="compass" viewBox="-38 -38 76 76" width="76" height="76" role="img" aria-label="View compass: world axes as the camera sees them">
              <circle r="34" fill="none" stroke="var(--hair)" />
              <g v-for="ax in compassAxes" :key="ax.k" :opacity="ax.o">
                <line x1="0" y1="0" :x2="ax.x" :y2="ax.y" :stroke="ax.c" stroke-width="1.5" />
                <circle :cx="ax.x" :cy="ax.y" r="2.2" :fill="ax.c" />
                <text :x="ax.x * 1.3" :y="ax.y * 1.3 + 2.6" :fill="ax.c" font-size="8" text-anchor="middle">{{ ax.k }}</text>
              </g>
            </svg>
            <Button size="small" severity="secondary" class="stage-sheet-chip" :aria-expanded="sheet !== 'closed'" @click="sheet = sheet === 'closed' ? 'half' : 'closed'">
              {{ panelEl(activePanel)?.label ?? 'Stage' }} {{ sheet === 'closed' ? '▲' : '▼' }}
            </Button>
            <SpeedDial :model="[{label:'Fit', command:() => stage.fit()},{label:'Play', command:() => playPause()},{label:'Step', command:() => step(1)},{label:'New', command:() => newModelerMove()}]" direction="up" class="stage-dial" :button-props="{ severity: 'secondary', rounded: true }" aria-label="Stage actions" show-icon="+" hide-icon="×" />
          </div>
          <div v-if="videoUrl && videoOn" class="video-box">
            <div class="video-head">
              <span class="name muted" :title="videoName">{{ videoName }}</span>
              <Button size="small" severity="secondary" class="cmd" aria-label="close the source video" @click="clearVideo">×</Button>
            </div>
            <video data-footage :src="videoUrl" controls muted playsinline preload="metadata" />
          </div>
        </div>
        <div v-if="rigErr" class="err">Rig contract unavailable: {{ rigErr }} (figure draws joints without bones)</div>
        <div class="transport">
          <template v-if="shown('timeline.transport')">
            <Button size="small" severity="secondary" v-if="shown('timeline.stepback')" class="cmd" @click="step(-1)">◀</Button>
            <Button size="small" severity="secondary" v-if="shown('timeline.play')" class="cmd" @click="playPause">{{ playing ? 'Pause' : 'Play' }}</Button>
            <!-- <button v-if="shown('timeline.record')" class="cmd" :aria-pressed="recording" title="Record the region as WebM" @click="recordStage">{{ recording ? 'Stop' : 'Record' }}</button> -->
            <Button size="small" severity="secondary" v-if="shown('timeline.step')" class="cmd" @click="step(1)">▶</Button>
            <label class="muted" title="Playback rate multiplier; the record's fps never changes">Speed
              <Select input-id="play-speed" :model-value="speed" :options="[{label:'0.25×',value:0.25},{label:'0.5×',value:0.5},{label:'1×',value:1},{label:'1.5×',value:1.5},{label:'2×',value:2}]" option-label="label" option-value="value" size="small" @update:model-value="(v:number) => setSpeed(Number(v))" />
            </label>
            <label class="muted" title="Stage frame shape: Free fills the pane; 16:9 or 9:16 letterbox the canvas so a recording exports at that aspect">Aspect
              <Select input-id="play-aspect" :model-value="aspect" :options="ASPECT_OPTIONS" option-label="label" option-value="value" size="small" @update:model-value="(v: AspectId) => setAspect(v)" />
            </label>
            <label v-if="!is2d" class="muted" title="Generate a powermove from its mechanism source and play it">Powermove
              <Select input-id="viewer-mechanism" :model-value="mechSlug" :options="(mechanisms.length ? mechanisms : [{ slug: 'windmill', name: 'Windmill' }]).map((m: {slug:string;name:string}) => ({ label: m.name, value: m.slug }))" option-label="label" option-value="value" size="small" aria-label="Powermove mechanism" @update:model-value="(v: string) => viewerPickMechanism(v)" />
            </label>
            <span v-if="!is2d && mechNote" class="muted">{{ mechNote }}</span>
            <!-- Clip load/replay strip -->
            <div v-if="shownClip" class="clip-strip muted">
              <span>Source: {{ shownClip?.source?.file || shownClip?.source?.game || '—' }}</span>
              <span>SHA256: {{ shownClip?.source?.hash ? shownClip.source.hash.slice(0, 8) + '...' : '—' }}</span>
              <span>Category: {{ shownClip?.category || '—' }}</span>
              <span>Frames/FPS: {{ shownClip?.frames || 0 }} / {{ shownClip?.fps || 0 }}</span>
              <span class="muted">Fidelity: replay (not physics)</span>
            </div>
          </template>
          <Timeline v-if="shown('timeline.timeline')" :frame="frame" :total="total" :keys="keyframes" :marks="timelineMarks" :beats="beatGrid() ?? []" :region-a="regionA" :region-b="regionB" :clips="clips" @seek="scrubSeek" @movekey="moveKey" @region="setRegion" />
          <span class="muted tabular">frame {{ frame }} / {{ Math.max(0, total - 1) }}</span>
        </div>
        <div v-if="shown('timeline.clips')" class="filters" style="margin:0">
          <Button size="small" severity="secondary" class="cmd" @click="addClip">Add clip</Button>
          <Button size="small" severity="secondary" class="cmd" @click="appendSpanClip">Append clip</Button>
          <span v-for="(c, i) in clips" :key="`${c.start}-${i}`" class="chip" style="display:inline-flex;gap:4px;align-items:center">
            <Inplace>
              <template #display><span :title="c.name">{{ c.name }}</span></template>
              <template #content>
                <InputText :model-value="c.name" aria-label="Clip name" size="small" style="width:10ch" @update:model-value="(v: string | undefined) => renameClip(i, v ?? '')" @keydown.enter="($event.target as HTMLInputElement)?.blur()" />
              </template>
            </Inplace>
            <span class="muted tabular" @click="seek(c.start)" :title="`seek to frame ${c.start}`">{{ clipEndLabel(i) }}</span>
            <Button size="small" severity="secondary" class="cmd" :aria-label="`delete ${c.name}`" @click="deleteClip(i)">×</Button>
          </span>
          <span class="muted">{{ clipSpanNote }}</span>
        </div>
        <div v-if="recordNote" class="muted">{{ recordNote }}</div>
        <Waveform v-if="music && shown('timeline.waveform')" :peaks="music.peaks" :dur="music.dur" :frames="total" :fps="selected?.fps ?? 30" />
        <!-- <Contacts v-if="shown('timeline.contacts')" :keypoints="(selected?.keypoints as number[][][] | undefined) ?? null" :joints="joints" :radius="JOINT_R" /> -->
      </section>

      <div v-if="sheet !== 'closed'" class="sheet-scrim" @click="sheet = 'closed'" />
      <aside class="inspector" :class="{ 'sheet-half': sheet === 'half', 'sheet-full': sheet === 'full' }">
        <div class="sheet-handle">
          <span class="sheet-grip" aria-hidden="true" />
          <span class="sheet-title">{{ panelEl(activePanel)?.label ?? 'Panel' }}</span>
          <Tag v-if="selected" :value="selected.id" severity="secondary" class="sheet-tag" />
          <Button size="small" severity="secondary" class="cmd sheet-btn" :aria-expanded="sheet === 'full'" @click="cycleSheet">{{ sheet === 'full' ? 'Half' : 'Expand' }}</Button>
          <Button size="small" severity="secondary" class="cmd sheet-btn" aria-label="close panel" @click="sheet = 'closed'">×</Button>
        </div>
        <Divider class="sheet-divider" />
        <Tabs v-if="shown('sidebar.rail')" :value="activePanel" aria-label="Sidebar panels" @update:value="(v: string | number) => { activePanel = v as SidebarPanelId }">
          <TabList class="panel-rail">
            <Tab
              v-for="(p, i) in sidePanels"
              :id="`panel-tab-${p.id}`"
              :key="p.id"
              :value="p.id"
              class="panel-tab"
              @keydown.left.prevent="swapPanel(i, -1)"
              @keydown.right.prevent="swapPanel(i, 1)"
            >
              <span class="nav-icon" aria-hidden="true">{{ p.icon }}</span>{{ p.label }}
            </Tab>
          </TabList>
        </Tabs>
        <div v-if="!shown(panelEl(activePanel)?.element ?? '')" class="block muted">{{ panelEl(activePanel)?.label }} panel hidden · Windows console (⌘/Ctrl+Shift+U)</div>
        <div v-if="savedSketch && !isViewer" class="block restore" role="status">
          <span class="muted">Autosaved: <span class="tabular">{{ savedSketch.keys.length }}</span> keys ({{ savedSketch.name || savedSketch.record || 'untitled' }}) · autosave paused</span>
          <Button size="small" severity="secondary" class="cmd" @click="restoreSaved">Restore</Button>
          <Button size="small" severity="secondary" class="cmd" @click="discardSaved">Discard</Button>
        </div>
        <FigurineEditor v-if="panelActive('body') && shown('sidebar.figurine')" class="block" />
        <div v-if="panelShown('body')" class="block">
          <h2>Pose controls</h2>
          <div class="kv">
            <span>Record</span><span>{{ selected?.name || selected?.id || "—" }}</span>
            <span>Catalog</span><span>{{ selected ? catalogOf(selected, bundle?.source) : "—" }}</span>
            <span>Footage</span><span>{{ selected ? settingLabel(selected, bundle?.source) : "—" }}</span>
            <span>Licence</span><span :title="licences.get(selected?.id ?? '')?.title">{{ licences.get(selected?.id ?? '')?.text ?? "—" }}</span>
            <span>Regime</span><span>{{ selected ? regimes.get(selected.id) ?? "—" : "—" }}</span>
            <span>Frames</span><span class="tabular">{{ selected?.frames ?? "—" }}</span>
            <span>FPS</span><span class="tabular">{{ selected?.fps ?? "—" }}</span>
            <span>Space</span><span>{{ selected ? spaceNote(selected) : "—" }}</span>
          </div>
          <div v-if="!is2d" style="margin-top:10px;display:grid;gap:8px">
            <label class="muted">Joint
              <Select input-id="joint-pick" :model-value="joint" :options="joints.map((j: string, i: number) => ({ label: `${i} ${j}`, value: i }))" option-label="label" option-value="value" size="small" style="margin-left:8px" @update:model-value="(v: number) => { joint = v; stage.selectJoint(v); }" />
            </label>
            <div style="display:flex;gap:6px;align-items:center">
              <Button size="small" severity="secondary" class="cmd" :aria-pressed="locked.includes(joint)" @click="toggleLock">{{ locked.includes(joint) ? 'Unlock' : 'Lock' }}</Button>
              <span class="muted">{{ lockNote || (locked.length ? `locked: ${locked.join(', ')}` : 'no locks') }}</span>
            </div>
            <template v-if="!isViewer">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <span class="muted">Ease</span>
              <Button size="small" severity="secondary" v-for="c in CURVES" :key="c" class="cmd" :aria-pressed="(stage.curveOf(joint) ?? 'smooth') === c" @click="setCurve(c)">{{ c }}</Button>
              <span class="muted">{{ curveNote }}</span>
            </div>
            <svg v-if="plot" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Authored keys of the selected joint" style="width:100%;height:120px;display:block;background:var(--surface);border:1px solid var(--hair)">
              <line v-if="plot.scale.zero" x1="0" x2="100" :y1="plotY(0, plot.scale)" :y2="plotY(0, plot.scale)" stroke="var(--hair)" stroke-width="1" vector-effect="non-scaling-stroke" />
              <line v-for="(x, i) in plot.ticks" :key="'t' + i" :x1="x" :x2="x" y1="0" y2="100" stroke="var(--line)" stroke-width="1" stroke-dasharray="2 3" opacity="0.5" vector-effect="non-scaling-stroke" />
              <polyline v-for="(d, a) in plot.lines" :key="'l' + a" :points="d" fill="none" :stroke="AXIS_STROKE[a]" stroke-width="1.2" :opacity="AXIS_OPACITY[a]" vector-effect="non-scaling-stroke" />
            </svg>
            <span v-else class="muted">curves · no authored keys</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <Button size="small" severity="secondary" class="cmd" @click="nudge(0,-10)">X-</Button><Button size="small" severity="secondary" class="cmd" @click="nudge(0,10)">X+</Button>
              <Button size="small" severity="secondary" class="cmd" @click="nudge(1,-10)">Y-</Button><Button size="small" severity="secondary" class="cmd" @click="nudge(1,10)">Y+</Button>
              <Button size="small" severity="secondary" class="cmd" @click="nudge(2,-10)">Z-</Button><Button size="small" severity="secondary" class="cmd" @click="nudge(2,10)">Z+</Button>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <span class="muted">{{ clipNote }}</span>
            </div>
            <div v-for="(ax, ai) in ['X','Y','Z']" :key="ax" style="display:flex;align-items:center;gap:8px">
              <span class="muted tabular" style="width:14px">{{ ax }}</span>
              <Slider :input-id="`joint-range-${ax}`" :name="`joint-range-${ax}`" :min="-1200" :max="1200" :step="1" :model-value="poseNow?.[joint]?.[ai] ?? 0" style="flex:1" @update:model-value="(v: number | number[]) => setJoint(ai as 0|1|2, Number(Array.isArray(v) ? v[0] : v))" />
              <span class="tabular" style="width:56px;text-align:right">{{ Math.round(poseNow?.[joint]?.[ai] ?? 0) }} mm</span>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <InputNumber v-for="(ax, ai) in ['X','Y','Z']" :key="'n'+ax" :input-id="`joint-target-${ax}`" :name="`joint-target-${ax}`" v-model="jointWant[ai]" :step="1" :use-grouping="false" :aria-label="`${ax} target`" :input-style="{ width: '72px' }" size="small" />
              <Button size="small" severity="secondary" class="cmd" @click="applyJoint">Apply</Button>
              <span class="muted">{{ jointNote }}</span>
            </div>
            <!-- <div class="muted">Nudge joint 10mm (local edit, XState edit/commit). No solver run.</div> -->
            <div style="display:flex;gap:6px;align-items:center">
              <span class="muted">Brush</span>
              <InputNumber input-id="brush-falloff" v-model="brush" :min="0" :max="30" :step="1" :use-grouping="false" aria-label="Brush falloff in frames" :input-style="{ width: '56px' }" size="small" @update:model-value="(v: number | null) => stage.setBrush(v ?? 0)" />
              <span class="muted">frames of falloff on neighbouring keys</span>
            </div>
            </template>
          </div>
          <div v-else class="muted" style="margin-top:10px;display:grid;gap:6px">
            <span>2D record · COCO-17 keypoints · no rig pose to edit</span>
            <span>Gate coverage: <span class="tabular">{{ gate2d ? `${gate2d.ok.filter(Boolean).length} / ${gate2d.ok.length} = ${gate2d.coverage.toFixed(4)}` : "computing" }}</span></span>
            <span>Torso scale: <span class="tabular">{{ torsoMedianPx ?? "—" }} px</span> (median)</span>
            <span>Gate 2 / Gate 3: UNRUN · needs 3D pose</span>
            <span>Every 2D metric stays 2D (unverified)</span>
          </div>
        </div>
        <!-- <div v-if="panelActive('stage') && shown('sidebar.tiles')" class="block">
          <h2>Tile load · N (3x3, current frame)</h2>
          <div class="tiles">
            <div v-for="(v, t) in frameTiles" :key="t" class="tile">
              <div class="k">T0{{ t }}</div>
              <div class="v tabular">{{ v == null ? '—' : v + ' N' }}</div>
            </div>
          </div>
          <div class="muted" style="margin-top:8px">{{ hasContact ? 'Per-frame channel-sum from record force grid (real). No invented forces.' : 'No contact at this frame · plate unloaded.' }}</div>
        </div> -->
        <div v-if="panelShown('key')" class="block">
          <h2>Keyframe authoring</h2>
          <div v-if="is2d" class="muted">2D record · keyframe authoring is 3D-only · UNRUN</div>
          <template v-else>
          <div class="muted">Pose joints → Add key → scrub/play. Onion-skin shows reference pose.</div>
          <ul class="keylist muted" aria-label="Stage shortcuts">
            <li v-for="h in SHORTCUT_HELP" :key="h.keys"><kbd>{{ h.keys }}</kbd> {{ h.what }}</li>
          </ul>
          <div class="muted" style="margin-top:8px">State: <span class="tabular">{{ playing ? 'playing' : (evalState==='running' ? 'evaluatingPhysics' : 'idle/scrub') }}</span> (XState)</div>
          <div class="muted" style="margin-top:4px">Evaluate: <span class="tabular">{{ evalState }}</span> <span v-if="evalNote">· {{ evalNote }}</span></div>
          <div class="muted" style="margin-top:8px">Keys:</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center">
            <span v-for="k in keyframes" :key="k" class="keychip" :data-current="k === frame">
              <Button size="small" severity="secondary" class="cmd" @click="seek(k)">{{ k }}</Button>
              <Button size="small" severity="secondary" class="cmd keydel" :aria-label="`Delete key ${k}`" @click="deleteKey(k)">×</Button>
            </span>
            <Button size="small" severity="secondary" class="cmd" @click="stepToKey(-1)">◀ key</Button>
            <Button size="small" severity="secondary" class="cmd" @click="stepToKey(1)">key ▶</Button>
            <Button v-if="keyframes.length > 1" class="cmd" @click="clearKeys">Clear keys</Button>
          </div>
          <div style="display:flex;gap:12px;align-items:center;margin-top:10px;flex-wrap:wrap">
            <label class="muted"><Checkbox input-id="tween-keys" :model-value="tween" :binary="true" @update:model-value="(v: boolean) => setTween(v)" /> Tween between keys</label>
            <label class="muted"><Checkbox input-id="loop-keys" :model-value="loop" :binary="true" @update:model-value="(v: boolean) => setLoop(v)" /> Loop keys</label>
            <Button size="small" severity="secondary" class="cmd" @click="resetPose">Reset pose</Button>
            <Button size="small" severity="secondary" class="cmd" @click="mirrorPose">Mirror</Button>
            <Button size="small" severity="secondary" class="cmd" title="Mirror every key: l/r swap by name, x negated" @click="mirrorAll">Mirror all keys</Button>
            <Button size="small" severity="secondary" class="cmd" :aria-pressed="sym" title="A drag also solves the mirrored joint in the same gesture" @click="toggleSym">Sym {{ sym ? 'on' : 'off' }}</Button>
            <Button size="small" severity="secondary" class="cmd" title="Savitzky–Golay over the key range, bone lengths kept" @click="smoothPose">Smooth</Button>
            <Button size="small" severity="secondary" class="cmd" title="Snap each sliding contact run to its mean position" @click="plantPose">Plant</Button>
            <Button size="small" severity="secondary" class="cmd" @click="undo">Undo</Button>
            <Button size="small" severity="secondary" class="cmd" @click="redo">Redo</Button>
            <Button size="small" severity="secondary" class="cmd" @click="exportSketch">Export sketch</Button>
            <Button size="small" severity="secondary" class="cmd" title="This move as a portable recipe (named joints, authored keys), loadable on any rig" @click="exportRecipe">Export recipe</Button>
            <Button size="small" severity="secondary" class="cmd" title="The served record with the authored keys baked in, as an Import-compatible JSON" @click="exportRecord">Export record</Button>
            <label class="cmd" style="cursor:pointer">Import sketch<input type="file" accept="application/json,.json" style="display:none" @change="onSketchFile" /></label>
            <Button size="small" severity="secondary" class="cmd" title="Shift every key at or after this frame one frame right" @click="insertFrame">Insert frame</Button>
            <Button size="small" severity="secondary" class="cmd" title="Drop this frame's key and shift later keys left" @click="cutFrame">Cut frame</Button>
            <Button size="small" severity="secondary" class="cmd" title="Copy the loop region (or the whole key range) right after itself" @click="repeatSpan">Repeat</Button>
            <Button size="small" severity="secondary" class="cmd" title="Region A at the current frame" @click="setRegion('a')">A=frame</Button>
            <Button size="small" severity="secondary" class="cmd" title="Region B at the current frame" @click="setRegion('b')">B=frame</Button>
            <Button size="small" severity="secondary" class="cmd" title="Drop the region; Repeat falls back to the loop or key range" @click="clearRegion">Clear region</Button>
            <span class="muted tabular">{{ regionNote }}</span>
            <InputNumber input-id="retime-factor" v-model="retimeFactor" :min="0.1" :max="10" :step="0.05" :min-fraction-digits="1" :max-fraction-digits="2" aria-label="Retime factor" :input-style="{ width: '72px' }" size="small" />
            <Button size="small" severity="secondary" class="cmd" title="Rescale the authored timing by the factor" @click="retime">Retime</Button>
            <InputNumber input-id="stage-frames" v-model="frameCount" :min="2" :max="600" :step="1" :use-grouping="false" aria-label="Stage length in frames" :input-style="{ width: '72px' }" size="small" />
            <Button size="small" severity="secondary" class="cmd" title="Extend or trim the stage; a trim below a key is refused" @click="resizeStage">Set frames</Button>
            <Button size="small" severity="secondary" class="cmd" title="Every record's edits, undo history, poses and autosaved sketch as one JSON file" @click="backupWorkspace">Backup</Button>
            <label class="cmd" style="cursor:pointer">Restore backup<input type="file" accept="application/json,.json" style="display:none" @change="onWorkspaceFile" /></label>
          </div>
          <div style="margin-top:12px; max-width:340px">
            <div class="muted" style="margin-bottom:6px">Saved poses · insert at the current frame as one undoable edit</div>
            <PoseShelf :poses="poseShelf" @save="savePose" @insert="insertPose" @remove="removePose" />
          </div>
          <div style="margin-top:12px; max-width:340px">
            <div class="muted" style="margin-bottom:6px">Versions · snapshot this move's keys, restore one later</div>
            <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
              <InputText id="version-name" name="version-name" v-model="versionNameInput" placeholder="version name" aria-label="Version name" fluid @keydown.enter="snapshotVersion" />
              <Button size="small" severity="secondary" class="cmd" @click="snapshotVersion">Save version</Button>
            </div>
            <div v-if="!versions.length" class="muted">no versions saved</div>
            <div v-for="(v, i) in versions" :key="i" class="versrow" style="display:flex;gap:6px;align-items:center;margin-top:4px">
              <span style="flex:1" :title="v.at">{{ v.name }}</span>
              <span class="muted tabular">{{ v.frames }}f</span>
              <Button size="small" severity="secondary" class="cmd" @click="restoreVersion(i)">Restore</Button>
              <Button size="small" severity="secondary" class="cmd" :aria-label="`delete ${v.name}`" @click="removeVersion(i)">×</Button>
            </div>
          </div>
          </template>
        </div>
        <div v-if="panelShown('ghost')" class="block">
          <h2>Ghost · onion skin</h2>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <Select input-id="ghost-move" :model-value="ghostId" :options="[{ label: 'none', value: '' }, ...(bundle?.records ?? []).filter((x) => x.id !== selectedId).map((r) => ({ label: r.name || r.id, value: r.id }))]" option-label="label" option-value="value" size="small" aria-label="Reference ghost move" @update:model-value="(v: string) => setGhostMove(v)" />
            <Button size="small" severity="secondary" class="cmd" @click="takeGhost">Take pose</Button>
            <Button size="small" severity="secondary" class="cmd" :aria-pressed="showOrig" title="Show this record's pose before the edits" @click="toggleOrig">Orig {{ showOrig ? 'on' : 'off' }}</Button>
            <label class="muted">Peels
              <Slider input-id="peels" :min="0" :max="8" :step="1" :model-value="peels" style="width:90px;display:inline-block;vertical-align:middle" @update:model-value="(v: number | number[]) => setPeels(Number(Array.isArray(v) ? v[0] : v))" />
              <span class="tabular">{{ peels }}</span>
            </label>
          </div>
          <!-- <div class="muted" style="margin-top:8px">Reference pose under the edits · peels follow the start/end ghosts</div> -->
        </div>
        <div v-if="panelShown('stage')" class="block">
          <h2>Stage display</h2>
          <div v-if="is2d" class="muted" style="margin-bottom:8px">2D record · 3D stage layers stay hidden in flat view · the projection switch sits above the viewport</div>
          <div class="stage-toggles">
            <label class="muted" title="Dancer surface: joint points, the anatomical skeleton, the muscular rigify rig, or a SMPL-X template">Body
              <Select input-id="body-rig" :model-value="bodyRig" :options="BODY_RIGS.map((m) => ({ label: m.label, value: m.id }))" option-label="label" option-value="value" size="small" @update:model-value="(v: BodyRigId) => { bodyRig = v }" />
            </label>
            <label class="muted" title="Skeleton overlay on the other body rigs: bones in front of the mesh"><Checkbox :model-value="skeletonOn" :binary="true" @update:model-value="(v: boolean) => { skeletonOn = v }" /> Skeleton</label>
            <label class="muted" title="Skeleton colour: the drawing's own colour, or one custom colour"><Select input-id="skeleton-mode" :model-value="skeletonMode" :options="[{ label: 'Rig colors', value: 'original' }, { label: 'Custom color', value: 'custom' }]" option-label="label" option-value="value" size="small" @update:model-value="(v: 'original' | 'custom') => { skeletonMode = v }" /></label>
            <label v-if="skeletonMode === 'custom'" class="muted" title="Custom skeleton colour, saved on this machine"><input type="color" :value="skeletonColor" style="width:26px;height:18px;padding:0;border:1px solid var(--line);background:none" @input="skeletonColor = ($event.target as HTMLInputElement).value" @change="skeletonColor = ($event.target as HTMLInputElement).value" /> Skeleton color</label>
            <label class="muted" title="Body surface colour of the human mesh, saved on this machine"><input type="color" :value="palette.skin" style="width:26px;height:18px;padding:0;border:1px solid var(--line);background:none" @input="setColor('skin', ($event.target as HTMLInputElement).value)" @change="setColor('skin', ($event.target as HTMLInputElement).value)" /> Body color</label>
            <span v-if="bodyRig === 'rigify' && activationText" class="muted" style="flex-basis:100%" title="Each loaded plate tile is attributed to the nearest contacting limb and normalised into a share: a proximity heuristic, not a measured per-muscle force">Muscle activation · {{ activationText }} · attributed by tile proximity, not measured per muscle</span>
            <label class="muted" title="Dots of the interpolated path between neighbouring keys; a drag snaps onto them (t)"><Checkbox :model-value="trail" :binary="true" @update:model-value="() => toggleTrail()" /> Trail dots</label>
            <label class="muted" title="Blue ghost of the previous key pose and the peels behind the playhead"><Checkbox :model-value="shown('stage.ghostPrev')" :binary="true" @update:model-value="() => toggleGhost('prev')" /> Ghost · start</label>
            <label class="muted" title="Blue ghost of the next key pose and the peels ahead of the playhead"><Checkbox :model-value="shown('stage.ghostNext')" :binary="true" @update:model-value="() => toggleGhost('next')" /> Ghost · end</label>
            <label class="muted" title="Four projections at once; each pane drags, zooms and can be reassigned"><Checkbox :model-value="shown('stage.grid')" :binary="true" @update:model-value="() => toggleGrid()" /> CCTV grid</label>
            <label class="muted" title="Show the 3x3 force deck under the figure"><Checkbox :model-value="shown('stage.deck')" :binary="true" @update:model-value="() => toggleDeck()" /> Floor plates</label>
            <div class="muted" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap" title="Show or hide each floor plate tile">
              <span>Plates</span>
              <label v-for="t in 9" :key="`tile-${t - 1}`" style="display:inline-flex;gap:2px;align-items:center">
                <Checkbox :model-value="tileOn[t - 1]" :binary="true" @update:model-value="() => toggleTile(t - 1)" />
                <span class="tabular">{{ t }}</span>
              </label>
            </div>
            <label class="muted" title="Project the dancing figure onto the floor as a shadow"><Checkbox :model-value="shadowOn" :binary="true" @update:model-value="() => toggleShadow()" /> Figurine shadow</label>
            <label class="muted" title="Corner compass: world axes as the camera sees them"><Checkbox :model-value="shown('stage.compass')" :binary="true" @update:model-value="() => toggleCompass()" /> Compass</label>
            <label class="muted" title="Draw the moldable figurine points on the stage; drag a point to mold it (mirror-aware)"><Checkbox input-id="stage-figurine" :model-value="figInStage" :binary="true" @update:model-value="() => toggleFigurineStage()" /> Figurine points</label>
            <label class="muted" style="cursor:pointer" title="Load a local source video; it stays on this machine and is never exported">
              <Checkbox :model-value="!!videoUrl" :binary="true" @update:model-value="(v: boolean) => onLoadVideoToggle(v)" /> Load video
              <input ref="videoInput" type="file" accept="video/*" style="display:none" @change="onVideoInput" />
            </label>
            <template v-if="videoUrl">
              <label class="muted" title="Show the source video beside the stage"><Checkbox :model-value="videoOn" :binary="true" @update:model-value="(v: boolean) => videoOn = v" /> Source video</label>
              <label class="muted" title="The stage is the master clock; the video follows the playhead"><Checkbox :model-value="videoSyncOn" :binary="true" @update:model-value="(v: boolean) => videoSyncOn = v" /> Sync video</label>
            </template>
          </div>
          <div v-if="shown('stage.grid')" style="margin-top:8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:6px 12px">
            <div v-for="(v, i) in cctvViews" :key="i" class="muted" style="display:flex;gap:6px;align-items:center">
              <span class="tabular" style="min-width:46px">Pane {{ i + 1 }}</span>
              <Select :model-value="v" :options="CCTV_VIEWS.map((p) => ({ label: p, value: p }))" option-label="label" option-value="value" size="small" :aria-label="`CCTV pane ${i + 1} view`" @update:model-value="(val: ViewName) => setPaneView(i, val)" />
              <Button size="small" severity="secondary" class="cmd" :aria-pressed="cctvFocus === i" @click="togglePaneFocus(i)">{{ cctvFocus === i ? 'Unfocus' : 'Focus' }}</Button>
              <Button size="small" severity="secondary" class="cmd" @click="resetPane(i)">Reset</Button>
            </div>
          </div>
          <details style="margin-top:10px">
            <summary class="muted">Stage and status colors · per element, saved on this machine</summary>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
              <Button size="small" severity="secondary" v-for="p in presetSwatches" :key="p.preset.id" class="cmd" :title="p.preset.hint" :aria-pressed="activePreset === p.preset.id" style="display:flex;align-items:center;gap:6px;padding:4px 8px" @click="applyPreset(p.preset)">
                <span style="display:inline-flex;border-radius:2px;overflow:hidden" aria-hidden="true">
                  <span v-for="(c, i) in p.colors" :key="i" :style="{ width: '7px', height: '10px', background: c }" />
                </span>
                {{ p.preset.name }}
              </Button>
            </div>
            <div class="muted" style="margin-top:6px">Presets re-solve for the current theme · palettes that clear WCAG contrast on both backgrounds</div>
            <div v-for="g in PALETTE_GROUPS" :key="g.label" style="margin-top:6px">
              <div class="muted">{{ g.label }}</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:2px 10px">
                <label v-for="item in g.items" :key="item.id" class="muted" style="display:flex;gap:6px;align-items:center">
                  <input type="color" :value="palette[item.id]" :aria-label="item.label" style="width:26px;height:18px;padding:0;border:1px solid var(--line);background:none" @input="setColor(item.id, ($event.target as HTMLInputElement).value)" @change="setColor(item.id, ($event.target as HTMLInputElement).value)" />
                  <span>{{ item.label }}</span>
                  <span class="tabular" style="font-size:10px;opacity:.65">{{ palette[item.id] }}</span>
                </label>
              </div>
            </div>
            <Button size="small" severity="secondary" class="cmd" style="margin-top:8px" @click="resetColors">Reset colors</Button>
          </details>
          <div class="muted" style="margin-top:10px">Analytics layers · read-only views of the record's motion</div>
          <div class="ana-grid">
            <div v-for="a in ANA_ITEMS" :key="a.id" class="muted" :title="a.hint" style="display:flex;gap:6px;align-items:center">
              <Checkbox :input-id="`ana-${a.id}`" :model-value="ana[a.id]" :binary="true" @update:model-value="(v: boolean) => setAna(a.id, v)" />
              <span style="display:inline-flex;flex:none;border-radius:2px;overflow:hidden">
                <label v-for="c in a.colors" :key="c" :title="`${PALETTE_LABELS[c] ?? c} · ${palette[c]}`" style="display:inline-flex;position:relative;cursor:pointer">
                  <input class="chip-color" type="color" :value="palette[c]" :aria-label="PALETTE_LABELS[c] ?? c" @input="setColor(c, ($event.target as HTMLInputElement).value)" @change="setColor(c, ($event.target as HTMLInputElement).value)" />
                  <span :style="{ width: '8px', height: '11px', background: palette[c], pointerEvents: 'none' }" />
                </label>
              </span>
              <label :for="`ana-${a.id}`" style="cursor:pointer">{{ a.label }}</label>
            </div>
          </div>
          <label v-if="ana.grid" class="muted" style="display:flex;gap:6px;align-items:center;margin-top:4px">
            <span>Lattice spacing</span>
            <Select :model-value="laserId" :options="LASER_DENSITIES.map((d) => ({ label: d.label, value: d.id }))" option-label="label" option-value="value" size="small" aria-label="Laser lattice spacing" @update:model-value="(v: LaserDensityId) => { laserId = v }" />
          </label>
          <div class="muted" style="margin-top:6px">Lead sequence · <span class="tabular">{{ leadSummary }}</span></div>
          <div v-if="reading" style="display:flex;gap:14px;align-items:center;margin-top:8px">
            <svg width="68" height="68" viewBox="-34 -34 68 68" role="img" aria-label="Spirit level over the support base">
              <circle r="30" fill="none" stroke="currentColor" opacity=".35" />
              <circle r="15" fill="none" stroke="currentColor" opacity=".18" />
              <path d="M-32 0H32M0 -32V32" stroke="currentColor" opacity=".16" />
              <circle v-if="reading.bubble" :cx="reading.bubble.x * 26" :cy="-reading.bubble.y * 26" r="6.5" :fill="bubbleColor" />
            </svg>
            <div class="muted" style="display:grid;gap:2px">
              <span>Torso lean <b class="tabular">{{ deg(reading.tilt?.lean) }}</b> · roll <b class="tabular">{{ deg(reading.tilt?.roll) }}</b> · pitch <b class="tabular">{{ deg(reading.tilt?.pitch) }}</b></span>
              <span>Hips <b class="tabular">{{ deg(reading.hipRoll) }}</b> · shoulders <b class="tabular">{{ deg(reading.shoulderRoll) }}</b> · COM height <b class="tabular">{{ Math.round(reading.com[2]) }}</b> mm</span>
              <span>Margin <b class="tabular">{{ reading.bubble ? Math.round(reading.bubble.margin) : "–" }}</b> mm · {{ reading.bubble?.state ?? "no contact" }}</span>
              <span v-if="rot">Rotation <b class="tabular">{{ (rot.omega / (2 * Math.PI)).toFixed(2) }}</b> rev/s · tangential <b class="tabular">{{ Math.round(rot.tangential) }}</b> · radial <b class="tabular">{{ Math.round(rot.radial) }}</b> · axial <b class="tabular">{{ Math.round(rot.axial) }}</b> mm/s · hip share <b class="tabular">{{ Math.round(rot.hipShare * 100) }}</b>%</span>
            </div>
          </div>
          <!-- <div class="muted" style="margin-top:8px">What the stage draws around the figure · all are read-only views, the pose is unchanged</div> -->
        </div>
        <div v-if="panelShown('music')" class="block">
          <h2>Music · rehearsal</h2>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <label class="cmd" style="cursor:pointer" title="Load a local track for rehearsal; it is never part of the export">Load track<input type="file" accept="audio/*" style="display:none" @change="onMusicFile" /></label>
            <span class="muted" :title="music?.name ?? ''">{{ musicLabel }}</span>
            <Button size="small" severity="secondary" v-if="music" class="cmd" aria-label="clear the music track" @click="clearMusic">×</Button>
            <Button size="small" severity="secondary" class="cmd" :aria-pressed="snapToBeat" title="Scrubbing lands on the track's beat grid" @click="snapToBeat = !snapToBeat">Snap</Button>
          </div>
          <!-- <div class="muted" style="margin-top:8px">Never part of the export · the waveform stays on the timeline</div> -->
        </div>
      </aside>
    </main>

    <main v-if="view === 'library'" class="page">
      <div class="block">
        <div class="block-head">
          <div>
            <h2>Library</h2>
            <div class="muted" style="margin-top:4px">Moves, sources, tags, and status. Pick filters, then open a move in Studio.</div>
          </div>
          <div style="display:grid;gap:4px;justify-items:end">
            <span class="muted tabular">{{ filtered.length }} of {{ records.length }} moves</span>
            <div class="filter-row" aria-label="Status legend">
              <span class="fact"><span class="dot pass"></span><span class="fact-k">Pass</span></span>
              <span class="fact"><span class="dot fail"></span><span class="fact-k">Fail</span></span>
              <span class="fact"><span class="dot motion"></span><span class="fact-k">Motion only</span></span>
            </div>
          </div>
        </div>

        <div class="lib-filters" aria-label="Library filters">
          <div class="filter-group">
            <div class="filter-label">Source</div>
            <div class="filter-row">
              <label class="filter-control">
                <span>Source</span>
                <Select input-id="lib-family" :model-value="libFamily" :options="[{ label: `All sources · ${records.length}`, value: 'all' }, ...familyCounts.map((f) => ({ label: `${f.family} · ${f.count}`, value: f.family }))]" option-label="label" option-value="value" size="small" @update:model-value="(v: string) => setFamily(v)" />
              </label>
              <label class="filter-control">
                <span>Genre</span>
                <Select input-id="lib-genre" :model-value="libGenre" :options="[{ label: 'All genres', value: 'all' }, ...visibleGenres.map((g) => ({ label: `${g.family} · ${g.label} · ${g.count}`, value: g.code }))]" option-label="label" option-value="value" size="small" @update:model-value="(v: string) => { libGenre = v }" />
              </label>
            </div>
          </div>

          <div class="filter-group">
            <div class="filter-label">Motion</div>
            <div class="filter-row">
              <label class="filter-control">
                <span>Regime</span>
                <Select input-id="lib-regime" :model-value="libFilter" :options="[{ label: 'All regimes', value: 'all' }, { label: 'Upward groove', value: 'up' }, { label: 'Downward / inverted', value: 'down' }]" option-label="label" option-value="value" size="small" @update:model-value="(v: 'all' | 'up' | 'down') => { libFilter = v }" />
              </label>
              <label class="filter-control">
                <span>Footage</span>
                <Select input-id="lib-setting" :model-value="libSetting" :options="[{ label: 'All footage', value: 'all' }, ...settingCounts.map((s) => ({ label: `${s.label} · ${s.count}`, value: s.setting }))]" option-label="label" option-value="value" size="small" @update:model-value="(v: 'all' | Setting) => { libSetting = v }" />
              </label>
            </div>
          </div>

          <div class="filter-group">
            <div class="filter-label">People &amp; take</div>
            <div class="filter-row">
              <label class="filter-control">
                <span>Dancer</span>
                <Select input-id="lib-dancer" :model-value="libDancer" :options="[{ label: 'All dancers', value: 'all' }, ...dancerOptions.map((d) => ({ label: `${d.value} · ${d.count}`, value: d.value }))]" option-label="label" option-value="value" size="small" @update:model-value="(v: string) => { libDancer = v }" />
              </label>
              <label class="filter-control">
                <span>Round</span>
                <Select input-id="lib-round" :model-value="libRound" :options="[{ label: 'All rounds', value: 'all' }, ...roundOptions.map((x) => ({ label: `${x.value} · ${x.count}`, value: x.value }))]" option-label="label" option-value="value" size="small" @update:model-value="(v: string) => { libRound = v }" />
              </label>
              <label class="filter-control">
                <span>Sex</span>
                <Select input-id="lib-sex" :model-value="libSex" :options="[{ label: 'All sexes', value: 'all' }, ...sexOptions.map((s) => ({ label: `${s.value} · ${s.count}`, value: s.value }))]" option-label="label" option-value="value" size="small" @update:model-value="(v: string) => { libSex = v }" />
              </label>
            </div>
          </div>

          <div class="filter-group">
            <div class="filter-label">Find</div>
            <div class="filter-row">
              <label class="filter-control">
                <span>Tag</span>
                <Select input-id="lib-tag" :model-value="libTag" :options="[{ label: 'All tags', value: 'all' }, ...tagOptions.map((t) => ({ label: `${t.tag} · ${t.count}`, value: t.tag }))]" option-label="label" option-value="value" size="small" @update:model-value="(v: string) => { libTag = v }" />
              </label>
              <label class="filter-control filter-wide">
                <span>Search</span>
                <InputText id="lib-search" name="lib-search" v-model="libQuery" placeholder="id, name, or tag" size="small" fluid />
              </label>
              <label class="filter-control">
                <span>Group by</span>
                <Button size="small" severity="secondary" class="cmd" :aria-pressed="libGroup === 'battle'" style="min-height:32px" @click="libGroup = libGroup === 'battle' ? 'catalog' : 'battle'">{{ libGroup === "battle" ? "Battles" : "Catalog" }}</Button>
              </label>
            </div>
          </div>
        </div>

        <div class="lib-actions">
          <span class="lib-action-label">Moves</span>
          <Button size="small" severity="secondary" class="cmd" @click="newMove">New</Button>
          <Button size="small" severity="secondary" class="cmd" @click="duplicateMove">Duplicate</Button>
          <Button size="small" severity="secondary" class="cmd" @click="mirrorMove">Mirror</Button>
          <span class="muted">authored moves stay on this machine</span>
        </div>
        <div class="lib-actions">
          <span class="lib-action-label">Combo</span>
          <Button size="small" severity="secondary" class="cmd" @click="buildComboAction">Build</Button>
          <Button size="small" severity="secondary" class="cmd" @click="clearCombo">Clear</Button>
          <span v-for="(id, i) in combo" :key="i" class="chip" style="display:inline-flex;gap:4px;align-items:center">
            {{ i + 1 }}. {{ id }}
            <Button size="small" severity="secondary" class="cmd" :aria-label="`move ${id} up`" :disabled="i === 0" @click="reorderCombo(i, -1)">↑</Button>
            <Button size="small" severity="secondary" class="cmd" :aria-label="`move ${id} down`" :disabled="i === combo.length - 1" @click="reorderCombo(i, 1)">↓</Button>
            <Button size="small" severity="secondary" class="cmd" :aria-label="`duplicate ${id}`" @click="duplicateCombo(i)">⧉</Button>
            <Button size="small" severity="secondary" class="cmd" :aria-label="`remove ${id}`" @click="removeCombo(i)">×</Button>
          </span>
          <span class="muted">{{ comboNote }}</span>
        </div>
        <div class="lib-actions">
          <span class="lib-action-label">Recipes</span>
          <Button size="small" severity="secondary" v-for="rec in builtinRecipes" :key="rec.name" class="cmd" :title="rec.notes ?? ''" @click="loadRecipe(rec)">{{ rec.name }}</Button>
          <label class="cmd" style="cursor:pointer">Load recipe file<input type="file" accept="application/json,.json" style="display:none" @change="onRecipeFile" /></label>
        </div>
        <div class="lib-actions">
          <span class="lib-action-label">Powermoves</span>
          <Button size="small" severity="secondary" v-for="m in mechanisms" :key="'mech' + m.slug" class="cmd" :title="m.summary ?? ''" @click="openPowermoveMechanism(m.slug)">{{ m.name }}</Button>
          <span class="muted">{{ mechanisms.length ? `${mechanisms.length} generated rigs from mechanism files` : 'powermove rig server offline' }}</span>
        </div>
        <div class="block bboy-lib">
          <div class="block-head">
            <h2>B-Boy game clips</h2>
            <span class="muted tabular">{{ bboyChars.length }} movesets · {{ bboyChars.reduce((n, c) => n + c.clips.length, 0) }} clips · full length</span>
          </div>
          <div class="filters">
            <label class="muted" for="lib-bboy-char">Character
              <Select input-id="lib-bboy-char" :model-value="bboyChar" :options="bboyCharOptions" option-label="label" option-value="value" size="small" aria-label="B-Boy character in library" @update:model-value="(v: string) => { bboyChar = v }" />
            </label>
            <label class="muted" for="lib-bboy-clip">Move
              <Select input-id="lib-bboy-clip" :model-value="bboyClipId" :options="bboyClipOptions" option-label="label" option-value="value" size="small" filter :disabled="!bboyClipOptions.length" :placeholder="bboyClipOptions.length ? 'Pick a move' : 'No clips'" aria-label="B-Boy move in library" @update:model-value="(v: string) => { bboyClipId = v }" />
            </label>
            <label class="muted" for="lib-bboy-cat" title="Creator category names: TopRock, Footwork, PowerMove, Freeze, Diss, assigned from the pose">Category
              <Select input-id="lib-bboy-cat" :model-value="bboyCat" :options="bboyCatOptions" option-label="label" option-value="value" size="small" aria-label="Move category in library" @update:model-value="(v: string) => { bboyCat = v }" />
            </label>
            <Button size="small" severity="secondary" class="cmd" :disabled="!bboyClipId" @click="openBboyClipIn(bboyClipId, 'studio')">Open in Studio</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!bboyClipId" @click="openBboyClipIn(bboyClipId, 'modeler')">Open as keys in Modeler</Button>
            <span class="muted">{{ bboyClips.length }} {{ bboyCat === 'all' ? 'clips' : `${bboyCat} clips` }} · category from pose · {{ bboyChar === 'all' ? 'all characters' : bboyChar }}</span>
          </div>
        </div>
        <details v-if="movebook" class="block bboy-lib movebook">
          <summary><strong>Creator movebook</strong> · {{ movebook.moves.length }} moves · categories from the game XML</summary>
          <div v-for="(ids, cat) in movebook.categories" :key="cat" class="movebook-row">
            <strong>{{ cat }} · {{ ids.length }}</strong>
            <span class="muted">{{ ids.map(movebookLabel).join(' · ') }}</span>
          </div>
          <p class="muted">GLOBAL.DFF &lt;Moves&gt; XML names these categories; CHARS/*.DFF lists each character's moves and input slots. The MOVESETS/*.SET clip chunks carry no move ids, so clip categories above are pose-derived.</p>
        </details>

        <div v-if="err" class="err">Load error: {{ err }} (run <code>make dev</code> / <code>bf serve</code>)</div>
        <div class="rows">
          <template v-for="grp in grouped" :key="grp.head">
            <div class="lib-group">
              <span>{{ grp.head }}</span>
              <span class="n">{{ grp.recs.length }}</span>
            </div>
            <div v-for="r in grp.recs" :key="r.id" class="row">
              <div class="row-main">
                <div class="row-lead">
                  <Button class="thumb-btn" :class="{ playing: playId === r.id }" :aria-pressed="playId === r.id" :aria-label="playId === r.id ? 'Pause preview' : 'Play preview'" :title="playId === r.id ? 'Pause preview' : 'Play preview'" @click="togglePlay(r)">
                    <svg class="row-thumb" viewBox="0 0 64 48" aria-hidden="true">
                      <g v-if="thumbOf(r)">
                        <line v-for="(s, i) in thumbOf(r)!.segs" :key="`s${i}`" :x1="s[0][0]" :y1="s[0][1]" :x2="s[1][0]" :y2="s[1][1]" />
                        <circle v-for="(p, i) in thumbOf(r)!.dots" :key="`p${i}`" :cx="p[0]" :cy="p[1]" r="1.2" />
                      </g>
                      <text v-else x="32" y="27" text-anchor="middle">no pose</text>
                    </svg>
                    <span class="thumb-glyph" aria-hidden="true">{{ playId === r.id ? "❚❚" : "▶" }}</span>
                  </Button>
                  <span class="dot" :class="statusOf(r).toLowerCase()" role="img" :aria-label="`Status ${statusOf(r)}`" :title="`Status: ${statusOf(r)}`"></span>
                </div>
                <div class="row-title">
                  <span class="rname">{{ titleOf(r) }}</span>
                  <span v-if="detailIdOf(r)" class="row-id" :title="detailIdOf(r)!">{{ detailIdOf(r) }}</span>
                </div>
                <div class="row-tree">
                  <div class="row-facts">
                    <span class="pill">{{ familyOf(r, bundle?.source) }}</span>
                    <span class="pill">{{ spaceOf(r) === '2d' ? '2D · no depth' : '3D' }}</span>
                    <span v-if="danceMetaOf(r)" class="pill">{{ SEX_LABEL[danceMetaOf(r)!.sex] }}</span>
                    <span class="pill">{{ regimes.get(r.id) }}</span>
                    <span v-if="licences.get(r.id)" class="pill" :title="licences.get(r.id)?.title">{{ licences.get(r.id)?.text }}</span>
                    <span v-if="isAuthored(r)" class="pill">authored</span>
                  </div>
                  <div class="tree-group tree-tags">
                    <span class="tree-head">Tags</span>
                    <div class="row-tags" aria-label="Tags">
                      <span v-for="t in shownTags(r)" :key="t" class="pill tag">
                        {{ t }}
                        <Button v-if="tagsOf(customTags, r.id).includes(t)" class="tag-x" :aria-label="`remove tag ${t}`" @click="dropTag(r.id, t)">×</Button>
                      </span>
                      <span v-if="restTags(r).length" class="pill tag tag-rest" :title="restTags(r).join(', ')">+{{ restTags(r).length }}</span>
                      <span v-if="!rowTags(r).length" class="tag-empty">no tags</span>
                      <input v-if="tagEditId === r.id" ref="tagInput" v-model="tagDraft" class="tag-input" aria-label="New tag" placeholder="new tag" @keydown.enter.prevent="commitTag(r.id)" @keydown.esc="cancelTag()" @blur="blurTag(r.id)" />
                      <Button size="small" severity="secondary" v-else class="cmd" @click="startTag(r.id)">+ tag</Button>
                    </div>
                  </div>
                </div>
              </div>
              <div class="row-actions">
                <Button size="small" severity="secondary" class="cmd primary" @click="openRecord(r,'studio')">Studio</Button>
                <Button size="small" severity="secondary" class="cmd" title="Open in Modeler; mocap becomes keys when Open as keys is on" @click="openMotionInModeler(r)">Modeler</Button>
                <Button size="small" severity="secondary" class="cmd" @click="addToCombo(r)">+ Combo</Button>
                <Button size="small" severity="secondary" class="cmd" @click="openRecord(r,'diagnostics')">Diagnostics</Button>
                <Button size="small" severity="secondary" class="cmd" @click="deleteMove(r)">Delete</Button>
              </div>
            </div>
          </template>
          <div v-if="!filtered.length" class="muted">no moves match these filters</div>
        </div>
      </div>
    </main>

    <main v-else-if="view === 'deck'" class="page">
      <div class="block">
        <h2>Force Floor &amp; Rig · Hardware &amp; Anthropometrics</h2>
        <div class="kv">
          <template v-for="[k, v] in deckFacts(bundle)" :key="k">
            <span>{{ k }}</span><span class="tabular">{{ v }}</span>
          </template>
          <template v-for="[k, v] in plateFacts(bundle, selected)" :key="k">
            <span>{{ k }}</span><span class="tabular">{{ v }}</span>
          </template>
          <template v-for="[k, v] in subjectFacts(selected)" :key="k">
            <span>{{ k }}</span><span class="tabular">{{ v }}</span>
          </template>
          <span>CoP/dcop</span><span>{{ hasDcop ? 'present (' + ((selected as any)?.dcop?.length || 0) + ' frames)' : 'not in record' }}</span>
          <span>Force grid</span><span>{{ hasForce ? 'present (' + ((selected as any)?.force?.length || 0) + ' frames)' : 'not in record' }}</span>
        </div>
      </div>
      <div class="block">
        <h2>Deck views · 3D + top-down orthographic</h2>
        <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start">
          <div style="flex:1;min-width:280px">
            <div class="muted" style="margin-bottom:6px">3D deck · same stage as Studio · drag a joint to pose</div>
            <div ref="deckEl" class="stage-box" style="height:320px;min-height:320px"></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
              <Button size="small" severity="secondary" class="cmd" @click="playPause">{{ playing ? 'Pause' : 'Play' }}</Button>
              <Button size="small" severity="secondary" class="cmd" @click="step(-1)">←</Button>
              <Button size="small" severity="secondary" class="cmd" @click="step(1)">→</Button>
              <span class="muted tabular" style="align-self:center">{{ frameIndex }} / {{ Math.max(0, total - 1) }}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
              <Button size="small" severity="secondary" v-for="n in viewNames" :key="n" class="cmd" @click="setView(n)">{{ n }}</Button>
            </div>
          </div>
          <CopCanvas :dcop="(selected as any)?.dcop" :deckMm="bundle?.deck_mm" />
          <SupportPolygon :keypoints="(selected?.keypoints as number[][][] | undefined)" :frame="frameIndex" :joints="rig?.joints" :jointR="JOINT_R" :massFraction="rig?.mass_fraction" :deckMm="bundle?.deck_mm" />
        </div>
      </div>
      <div v-if="shown('deck.status')" class="block">
        <h2>Current frame · <span class="tabular">{{ frameIndex }}</span> / {{ Math.max(0, total - 1) }}</h2>
        <StatusStrip :force="(selected as any)?.force" :muReq="(selected as any)?.mu_req" :dcop="(selected as any)?.dcop" :frame="frameIndex" :massKg="selected?.mass_kg" :friction="frictionLimit" :gate="selected?.gates?.gate1?.status" :contact="hasContact" />
        <Slider input-id="frame-scrub" :min="0" :max="Math.max(0, total - 1)" :step="1" :model-value="frame" style="width:100%;margin-top:8px" @update:model-value="(v: number | number[]) => scrubTo(Number(Array.isArray(v) ? v[0] : v))" />
      </div>
      <div class="block">
        <ForceGrid :force="hasContact ? (selected as any)?.force : undefined" :frame="frameIndex" label="3x3 tile load at frame (N, real record)" />
      </div>
    </main>

    <main v-else-if="view === 'diagnostics'" class="page">
      <div class="block">
        <h2>Diagnostics · Physics &amp; Solver Verification</h2>
        <div class="kv">
          <template v-for="[k, v] in recordIdentity(selected)" :key="k">
            <span>{{ k }}</span><span class="tabular">{{ v }}</span>
          </template>
          <span>Catalog</span><span>{{ selected ? catalogOf(selected, bundle?.source) : "—" }}</span>
          <span>Footage</span><span>{{ selected ? settingLabel(selected, bundle?.source) : "—" }}</span>
          <span>Provenance</span><span>{{ provenance(selected) }}</span>
          <template v-for="[k, v] in loadFacts(selected)" :key="k">
            <span>{{ k }}</span><span class="tabular">{{ v }}</span>
          </template>
          <span>Gate 1</span><span>{{ selected?.gates?.gate1?.status ?? 'not recorded' }}</span>
          <span>Gate 1 reason</span><span>{{ selected?.gates?.gate1?.reason ?? '—' }}</span>
          <span>Gate 2</span><span>{{ selected?.gates?.gate2?.status ?? 'not recorded' }}</span>
          <span>Gate 3</span><span>{{ selected?.gates?.gate3?.status ?? 'not recorded' }}</span>
          <span>MuJoCo/cross-check residual_pct</span><span class="tabular">{{ (selected?.gates?.gate1?.numbers as any)?.residual_pct ?? '—' }}</span>
          <span>dcop_err_mm</span><span class="tabular">{{ (selected?.gates?.gate1?.numbers as any)?.dcop_err_mm ?? '—' }}</span>
          <span>ROM violations</span><span class="tabular">{{ (selected?.gates?.gate1?.numbers as any)?.rom_violations ?? '—' }}</span>
          <span>Unsupported frames (count)</span><span class="tabular">{{ (selected?.gates?.gate1?.numbers as any)?.unsupported_frames ?? '—' }}</span>
          <span>Cross-check</span><span>{{ (selected?.gates?.gate1?.numbers as any)?.cross_check ?? '—' }}</span>
        </div>
        <div class="muted" style="margin-top:10px">Honest: per-frame support flags and world-force vector mapping are not stored in record.</div>
      </div>
      <div class="block">
        <ForceGrid :force="(selected as any)?.force" label="Contact load · 3x3 peak tile grid (real)" />
        <div class="muted" style="margin-top:8px">Channel-space magnitude (Q0-Q3 per tile). World-force direction mapping not declared in record.</div>
      </div>
      <div class="block">
        <h2>Frame series · dcop / μ_req</h2>
        <MuReqChart :muReq="(selected as any)?.mu_req" :dcop="(selected as any)?.dcop" :friction="frictionLimit" />
      </div>
      <div class="block">
        <h2>Frame markers · support / friction</h2>
        <FrameMarkers :force="(selected as any)?.force" :muReq="(selected as any)?.mu_req" :friction="frictionLimit" />
      </div>
      <div class="block">
        <CopCanvas :dcop="(selected as any)?.dcop" :deckMm="bundle?.deck_mm" />
      </div>
    </main>

    <main v-else-if="view === 'import'" class="page">
      <div class="block">
        <h2>2D → 3D import</h2>
        <div class="muted" style="margin-bottom:10px">Real file intake only. No fake lift. 2D sources stay labeled 2D lift (unverified) until solved/validated.</div>
        <div class="dropzone" :data-active="dropActive" @dragover.prevent="dropActive = true" @dragleave="dropActive = false" @drop.prevent="onDrop">
          <input type="file" accept="video/*,.json,.csv,.npz,.bvh" @change="onImportFile" />
          <span class="muted">or drop a file here</span>
        </div>
        <div class="kv" style="margin-top:10px">
          <template v-for="[k, v] in importMeta" :key="k">
            <span>{{ k }}</span><span class="tabular">{{ v }}</span>
          </template>
        </div>
        <div class="muted" style="margin-top:8px">{{ importNote }}</div>
        <div v-if="importedBundle" style="display:flex;gap:6px;margin-top:10px">
          <Button size="small" severity="secondary" class="cmd" @click="view = 'studio'">Open in Studio</Button>
          <Button size="small" severity="secondary" class="cmd" @click="restoreLibrary">Restore session library</Button>
        </div>
      </div>
    </main>

    <main v-else-if="view === 'rig'" class="page">
      <div class="block">
        <h2>Rig · joint contract from the solver</h2>
        <div v-if="rigErr" class="err">Rig load error: {{ rigErr }}</div>
        <div class="kv">
          <span>Joints</span><span class="tabular">{{ rig?.joints?.length ?? '—' }}</span>
          <span>Bones</span><span class="tabular">{{ rig?.bones?.length ?? '—' }}</span>
          <span>Base height</span><span class="tabular">{{ rig?.base_height_mm ?? '—' }} mm</span>
          <span>Mass fractions</span><span class="tabular">{{ rig?.mass_fraction?.length ?? '—' }}</span>
          <template v-for="[k, v] in cameraFacts(selected)" :key="k">
            <span>{{ k }}</span><span class="tabular">{{ v }}</span>
          </template>
        </div>
        <div class="muted" style="margin-top:8px">Joint order (index = keypoint row) · served mass vs declared render radius:</div>
        <div class="rigtable">
          <span class="muted">#</span><span class="muted">joint</span><span class="muted">mass</span><span class="muted">radius</span>
          <template v-for="row in rigAudit?.rows || []" :key="row.i">
            <span class="tabular">{{ row.i }}</span>
            <span>{{ row.name }}</span>
            <span class="tabular">{{ row.mass == null ? '—' : (row.mass * 100).toFixed(1) + '%' }}</span>
            <span class="tabular">{{ row.radius == null ? 'fallback 16' : row.radius + ' mm' }}</span>
          </template>
        </div>
        <div class="muted" style="margin-top:8px">Σ mass {{ rigAudit?.massSum == null ? '—' : (rigAudit.massSum * 100).toFixed(1) + '%' }}</div>
        <div v-if="rigAudit?.missingRadius.length" class="muted" style="margin-top:4px">No declared radius: {{ rigAudit.missingRadius.join(', ') }}</div>
        <div v-if="rigAudit?.staleRadius.length" class="muted" style="margin-top:4px">Declared radius for joints the rig no longer serves: {{ rigAudit.staleRadius.join(', ') }}</div>
      </div>
      <div class="block">
        <h2>CAD / hardware rig inspection</h2>
        <div class="muted">No CAD/mesh/photo assets bundled. Shows declared deck/camera constants only (honest).</div>
      </div>
    </main>
    <main v-else-if="view === 'kit'" class="page">
      <UiKit />
    </main>
    <main v-else-if="view === 'modeler'" class="page modeler-page">
      <!-- <div v-show="shown('modeler.header')" class="block">
        <h2>Modeler · 3D keyframe desk</h2>
        <div class="muted">Drag a joint on the stage to pose, scrub, then Add key. Every edit lands on the same record and the same undo history as the Studio.</div>
        <div class="kv" style="margin-top:10px">
          <span>Record</span><span class="tabular">{{ selected?.id ?? '—' }}</span>
          <span>Frames</span><span class="tabular">{{ total || '—' }}</span>
          <span>Keyframes</span><span class="tabular">{{ keyframes.length }}</span>
          <span>Joints</span><span class="tabular">{{ joints.length || '—' }}</span>
        </div>
        <div v-if="loadNote" class="muted" style="margin-top:6px">{{ loadNote }}</div>
      </div> -->
      <section class="modeler-guide" aria-label="How to make a move">
        <ol class="guide-steps">
          <li><b>1</b> <span>Pick a move</span></li>
          <li><b>2</b> <span>Move it, then press <kbd>+ Add key</kbd></span></li>
          <li><b>3</b> <span>Press Export to save it</span></li>
        </ol>
        <div class="guide-settings">
          <label class="muted" title="Small vibration on touch devices">
            <Checkbox :model-value="hapticsOn" :binary="true" @update:model-value="(v: boolean) => { hapticsOn = v; if (v) buzz('light') }" /> Haptics
          </label>
          <span class="muted guide-status" role="status" aria-live="polite">{{ statusLine }}</span>
        </div>
      </section>
      <div class="modeler-grid" :class="{ 'is-dragging': dragId !== null }">
      <div id="modeler-col-1" class="modeler-col" :class="{ 'drop-col': overCol === 1 }" @dragover.prevent="onColumnOver(1)" @drop.prevent="onColumnDrop(1)"></div>
      <aside id="modeler-col-2" class="modeler-col" :class="{ 'drop-col': overCol === 2 }" @dragover.prevent="onColumnOver(2)" @drop.prevent="onColumnDrop(2)"></aside>
      <Teleport defer :to="colTarget('stage')">
        <details v-show="shown('modeler.stage')" class="block" :class="{ dragging: dragId === 'stage', 'drop-before': overId === 'stage' && !overAfter, 'drop-after': overId === 'stage' && overAfter }" :style="{ order: orderOf('stage') }" @dragover.prevent.stop="onPanelOver('stage', $event)" @drop.prevent.stop="onPanelDrop('stage')" :open="foldOpen('stage')" @toggle="onFold('stage', $event)">
          <summary draggable="true" @dragstart="onDragStart('stage', $event)" @dragend="onDragEnd">
            Stage
            <!-- <span class="pill" :class="flatView ? 'mode-2d' : 'mode-3d'">{{ flatView ? '2D · flat' : '3D · orbit' }}</span>
            <span class="muted">{{ selected ? spaceNote(selected) : 'no record' }}</span> -->
          </summary>
          <div ref="modelerEl" class="stage-box"></div>
          <div class="filters" style="margin-top:8px">
            <Button size="small" severity="secondary" v-for="v in viewNames" :key="v" class="cmd" @click="setView(v)">{{ v }}</Button>
            <Button size="small" severity="secondary" class="cmd" @click="stage.fit()">Fit</Button>
            <Button size="small" severity="secondary" class="cmd" @click="newModelerMove()">New blank</Button>
          </div>
          <div class="filters" style="margin-top:8px">
            <label class="muted" title="Pose mode: drag moves joints, orbit locked"><Checkbox :model-value="poseMode" :binary="true" @update:model-value="(v: boolean) => { poseMode = v; buzz('light') }" /> Pose mode</label>
            <label class="muted" title="Bone lines that show the limb directions; turn off for a clean body"><Checkbox :model-value="skeletonOn" :binary="true" @update:model-value="(v: boolean) => { skeletonOn = v; buzz('light') }" /> Limb bones</label>
            <label class="muted" title="Snap joint positions to the lattice grid"><Checkbox :model-value="snapOn" :binary="true" @update:model-value="(v: boolean) => { snapOn = v }" /> Snap</label>
            <label v-if="snapOn" class="muted">Step
              <Select :model-value="snapMm" :options="[{ label: '10 mm', value: 10 }, { label: '25 mm', value: 25 }, { label: '50 mm', value: 50 }, { label: '100 mm', value: 100 }, { label: '200 mm (lattice)', value: 200 }, { label: '500 mm (lattice)', value: 500 }]" option-label="label" option-value="value" size="small" aria-label="Snap step" @update:model-value="(v: number) => { snapMm = Number(v) }" />
            </label>
            <label v-if="snapOn" class="muted" title="Snap on horizontal X lines"><Checkbox :model-value="snapAxes.x" :binary="true" @update:model-value="(v: boolean) => { snapAxes = { ...snapAxes, x: v } }" /> X</label>
            <label v-if="snapOn" class="muted" title="Snap on horizontal Y lines"><Checkbox :model-value="snapAxes.y" :binary="true" @update:model-value="(v: boolean) => { snapAxes = { ...snapAxes, y: v } }" /> Y</label>
            <label v-if="snapOn" class="muted" title="Snap on vertical Z lines"><Checkbox :model-value="snapAxes.z" :binary="true" @update:model-value="(v: boolean) => { snapAxes = { ...snapAxes, z: v } }" /> Z</label>
            <Button size="small" severity="secondary" v-if="snapOn" class="cmd" @click="snapMm = (LASER_DENSITIES.find(d => d.id === laserId)?.floor ?? 200)">Use lattice</Button>
            <span class="muted">{{ poseMode ? 'drag = move joint · right-drag = orbit' : 'drag = orbit' }}</span>
          </div>
          <div v-if="false" class="filters" style="margin-top:8px">
            <label class="cmd" style="cursor:pointer">Load footage<input type="file" accept="video/*" style="display:none" @change="onVideoInput" /></label>
            <template v-if="videoUrl">
              <span class="muted" :title="videoName">{{ videoName }}</span>
              <Button size="small" severity="secondary" class="cmd" aria-label="close the source video" @click="clearVideo">×</Button>
              <label class="muted"><Checkbox :model-value="videoOn" :binary="true" @update:model-value="(v: boolean) => { videoOn = v }" /> Show</label>
              <label class="muted"><Checkbox :model-value="videoSyncOn" :binary="true" @update:model-value="(v: boolean) => { videoSyncOn = v }" /> Sync</label>
            </template>
            <span v-else class="muted">no footage · session-only reference take</span>
          </div>
          <div v-if="false && videoUrl && videoOn" class="video-box">
            <video data-footage :src="videoUrl" controls muted playsinline preload="metadata" />
          </div>
        </details>
      </Teleport>
      <Teleport defer :to="colTarget('transport')">
        <details v-show="shown('modeler.transport')" class="block" :class="{ dragging: dragId === 'transport', 'drop-before': overId === 'transport' && !overAfter, 'drop-after': overId === 'transport' && overAfter }" :style="{ order: orderOf('transport') }" @dragover.prevent.stop="onPanelOver('transport', $event)" @drop.prevent.stop="onPanelDrop('transport')" :open="foldOpen('transport')" @toggle="onFold('transport', $event)">
          <summary draggable="true" @dragstart="onDragStart('transport', $event)" @dragend="onDragEnd">Transport</summary>
          <div class="transport transport-main" role="group" aria-label="Playback and edit">
            <Button size="small" severity="secondary" class="cmd big" aria-label="Step back one frame" title="Back one frame (←)" @click="step(-1)">◀</Button>
            <Button size="small" severity="secondary" class="cmd big play" :aria-label="playing ? 'Pause' : 'Play'" :aria-pressed="playing" @click="playPause">{{ playing ? '⏸ Pause' : '▶ Play' }}</Button>
            <Button size="small" severity="secondary" class="cmd big" aria-label="Step forward one frame" title="Forward one frame (→)" @click="step(1)">▶</Button>
            <Button size="small" severity="secondary" class="cmd big key" :aria-pressed="keyframes.includes(frame)" :title="keyframes.includes(frame) ? 'This frame has a key · press to remove' : 'Add a key at this frame (K)'" @click="addKey">{{ keyframes.includes(frame) ? '◆ Key here' : '+ Add key' }}</Button>
            <span class="transport-actions" role="group" aria-label="Undo and redo">
              <Button size="small" severity="secondary" class="cmd" :disabled="historyDepth[0] === 0" :aria-label="`Undo (${historyDepth[0]} steps left)`" title="Undo (⌘/Ctrl+Z)" @click="undo">↶ Undo <span class="count tabular">{{ historyDepth[0] }}</span></Button>
              <Button size="small" severity="secondary" class="cmd" :disabled="historyDepth[1] === 0" :aria-label="`Redo (${historyDepth[1]} steps left)`" title="Redo (⌘/Ctrl+Shift+Z)" @click="redo">↷ Redo <span class="count tabular">{{ historyDepth[1] }}</span></Button>
            </span>
            <span class="pill frame-pill tabular">{{ frame }} / {{ Math.max(0, total - 1) }}</span>
          </div>
          <div class="pick-group game-row" role="group" aria-label="Load a motion from the B-Boy game">
            <strong class="game-title">B-Boy game</strong>
            <Select input-id="transport-game-char" :model-value="bboyChar" :options="bboyCharOptions" option-label="label" option-value="value" size="small" filter aria-label="B-Boy character" @update:model-value="(v: string) => { bboyChar = v }" />
            <Select input-id="transport-game-move" :model-value="bboyClipId" :options="bboyClipOptions" option-label="label" option-value="value" size="small" filter :disabled="!bboyClipOptions.length" :placeholder="bboyClipOptions.length ? 'Pick a game move' : 'No clips'" aria-label="B-Boy game move" @update:model-value="(v: string) => { bboyClipId = v }" />
            <Button size="small" severity="secondary" class="cmd primary" :disabled="!bboyClipId" title="Load this game clip as keyframes on the timeline" @click="openBboyClip(bboyClipId)">Load</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!bboyClipId" title="Append this game clip after the open move as keyframes" @click="appendBboyClip(bboyClipId)">＋ Append clip</Button>
            <label class="muted" for="transport-game-cat" title="Creator category names: TopRock, Footwork, PowerMove, Freeze, Diss, assigned from the pose">Category
              <Select input-id="transport-game-cat" :model-value="bboyCat" :options="bboyCatOptions" option-label="label" option-value="value" size="small" aria-label="Move category" @update:model-value="(v: string) => { bboyCat = v }" />
            </label>
            <span class="muted" title="The game's clip chunks carry no move names, so categories come from the pose">category from pose · {{ bboyClips.length }} of {{ bboyClipsAll.length }} clips</span>
          </div>
          <div class="transport-options filters" aria-label="Playback options">
            <label class="muted"><Checkbox :model-value="tween" :binary="true" @update:model-value="(v: boolean) => setTween(v)" /> Tween keys</label>
            <label class="muted"><Checkbox :model-value="loop" :binary="true" @update:model-value="(v: boolean) => setLoop(v)" /> Loop</label>
            <label class="muted"><Checkbox :model-value="snapToBeat" :binary="true" @update:model-value="(v: boolean) => { snapToBeat = v }" /> Snap to beat</label>
            <label class="muted">Speed
              <Select :model-value="speed" :options="[{label:'0.25×',value:0.25},{label:'0.5×',value:0.5},{label:'1×',value:1},{label:'1.5×',value:1.5},{label:'2×',value:2}]" option-label="label" option-value="value" size="small" aria-label="Playback speed" @update:model-value="(v:number) => setSpeed(Number(v))" />
            </label>
            <Button size="small" severity="secondary" class="cmd" @click="copyKey">Copy key</Button>
            <Button size="small" severity="secondary" class="cmd" @click="pasteKey">Paste key</Button>
          </div>
          <div v-if="evalNote" class="muted eval-note" role="status" aria-live="polite">{{ evalNote }}</div>
          <div class="physics-box" :class="{ on: physicsOn }">
            <div class="physics-head">
              <label class="physics-toggle">
                <Checkbox :model-value="physicsOn" :binary="true" @update:model-value="(v: boolean) => { physicsOn = v; buzz('light') }" />
                <strong>Physics</strong>
                <span class="pill" :class="physicsOn ? 'mode-3d' : 'muted'">{{ physicsOn ? 'on' : 'off' }}</span>
              </label>
              <span v-if="physicsOn && is2d" class="pill">motion-only — needs a 3D pose</span>
              <span v-else-if="physicsOn" class="pill" :class="physicsGate1?.status === 'PASS' ? 'mode-3d' : (physicsGate1?.status === 'FAIL' ? 'mode-2d' : '')">{{ physicsGate1?.status ?? 'UNRUN' }}</span>
              <span v-if="physicsOn && physicsPendingHash && evalState==='running'" class="muted">solving…</span>
              <span v-if="physicsError" class="err">{{ physicsError }}</span>
            </div>
            <p v-if="!physicsOn" class="muted" style="margin:4px 0 0">Off by default. The figure moves exactly as you key it. Tick the box to check balance and contact forces.</p>
            <template v-else-if="!is2d">
              <div class="filters" style="gap:8px;margin-top:6px">
                <label class="muted">mass <input class="num" type="number" min="30" max="160" step="1" v-model.number="physicsMass" @change="schedulePhysicsSolve(0)" style="width:64px" /> kg</label>
                <label class="muted">height <input class="num" type="number" min="130" max="220" step="1" v-model.number="physicsHeight" @change="schedulePhysicsSolve(0)" style="width:64px" /> cm</label>
                <label class="muted">μ <input class="num" type="number" min="0.2" max="2" step="0.05" v-model.number="physicsFloor" @change="schedulePhysicsSolve(0)" style="width:64px" /></label>
                <label class="muted">speed <input class="num" type="number" min="0.25" max="3" step="0.05" v-model.number="physicsSpeed" @change="schedulePhysicsSolve(0)" style="width:64px" />×</label>
                <Button size="small" severity="secondary" class="cmd" data-testid="modeler-evaluate" @click="evaluatePhysics">Check physics</Button>
              </div>
              <div v-if="physicsAuthoring" class="kv" style="font-size:12px;margin-top:6px">
                <span>COM</span><span class="tabular">{{ (() => { const c = physicsAuthoring.frames.com_mm[Math.min(frame, physicsAuthoring.frames.com_mm.length-1)]; return c ? `${c[0].toFixed(0)}, ${c[1].toFixed(0)}, ${c[2].toFixed(0)} mm` : '—'; })() }}</span>
                <span>support</span><span class="tabular">{{ (() => { const j = physicsAuthoring.frames.support.active_joints[Math.min(frame, physicsAuthoring.frames.support.active_joints.length-1)]||[]; const p = physicsAuthoring.frames.support.pivot_mm[Math.min(frame, physicsAuthoring.frames.support.pivot_mm.length-1)]; return j.length ? `${j.join('+')} · pivot ${p ? p.map((n:number)=>n.toFixed(0)).join(',')+' mm' : 'null'}` : 'none'; })() }}</span>
                <span>weight share</span><span class="tabular">{{ (() => { const v = physicsAuthoring.frames.weight_share[Math.min(frame, physicsAuthoring.frames.weight_share.length-1)]; return v==null ? 'null' : (v*100).toFixed(1)+' %BW'; })() }}</span>
                <span>friction</span><span class="tabular">{{ (() => { const i=Math.min(frame, physicsAuthoring.frames.mu_req.length-1); const r=physicsAuthoring.frames.mu_req[i]; const l=physicsAuthoring.frames.mu_limit[i]; return `${r?.toFixed?.(3) ?? '—'} / μ ${l?.toFixed?.(2) ?? '—'}`; })() }}</span>
                <span>air/ballistic</span><span class="tabular">{{ (() => { const i=Math.min(frame, physicsAuthoring.frames.airborne.length-1); const a=physicsAuthoring.frames.airborne[i]; const res=physicsAuthoring.frames.residual_n[i]; return a ? `airborne · residual ${res?.toFixed?.(1)} N` : `contact · residual ${res?.toFixed?.(1)} N`; })() }}</span>
                <span>limb roles</span><span class="tabular">{{ physicsAuthoring.limb_roles ? physicsAuthoring.limb_roles.map((r:any)=>`${r.limb}:${r.role}`).join(' · ') : (physicsAuthoring.attribution_unavailable || 'UNRUN') }}</span>
              </div>
              <div v-else class="muted" style="margin-top:4px">UNRUN · {{ physicsGate1?.reason || 'no result yet' }}</div>
            </template>
          </div>
          <div class="modeler-pick" aria-label="Choose a move">
            <div class="pick-tabs" role="group" aria-label="Move source">
              <Button v-for="s in PICK_SOURCES" :key="s.id" size="small" severity="secondary" class="cmd" :aria-pressed="pickSource === s.id" @click="pickSource = s.id">{{ s.label }}</Button>
              <label class="muted pick-keys" title="Opened mocap lands on the keyframe timeline as pose keys, every N frames">
                <Checkbox :model-value="openAsKeys" :binary="true" @update:model-value="(v: boolean) => { openAsKeys = v }" /> Open as keys
              </label>
            </div>
            <div v-if="pickSource === 'mine'" class="pick-group">
              <label class="muted" for="modeler-my-moves">My moves</label>
              <Select input-id="modeler-my-moves" :model-value="isAuthored(selected) ? selectedId : ''" :options="modelerMoves.map((r: RecordItem) => ({ label: r.name || r.id, value: r.id }))" option-label="label" option-value="value" size="small" placeholder="No moves yet" aria-label="My moves" @update:model-value="(v: string) => openModelerMove(v)" />
              <Button size="small" severity="secondary" class="cmd" @click="newModelerMove()">＋ New move</Button>
            </div>
            <div v-else-if="pickSource === 'mocap'" class="pick-group">
              <label class="muted" for="modeler-mocap-family">Mocap</label>
              <Select input-id="modeler-mocap-family" :model-value="mocapFamily" :options="mocapFamilyOptions" option-label="label" option-value="value" size="small" :disabled="!mocapFamilyOptions.length" aria-label="Mocap source" @update:model-value="(v: MocapFamily) => { mocapFamily = v }" />
              <Select :model-value="mocapId" :options="mocapOptions" option-label="label" option-value="value" size="small" filter :disabled="!mocapOptions.length" :placeholder="mocapOptions.length ? 'Pick a mocap move' : 'No mocap loaded'" aria-label="Mocap move" @update:model-value="(v: string) => openMocapMove(v)" />
              <Button size="small" severity="secondary" class="cmd" :disabled="!mocapId" title="Append this mocap after the open move as keyframes" @click="appendMocapMove(mocapId)">＋ Append clip</Button>
            </div>
            <div v-else class="pick-group">
              <label class="muted" for="modeler-power">Powermoves</label>
              <Select input-id="modeler-power" :model-value="''" :options="powermoveOptions" option-label="label" option-value="value" size="small" :disabled="!powermoveOptions.length" placeholder="Pick a powermove" aria-label="Powermove" @update:model-value="(v: string) => { void pickPowermove(v) }" />
              <span class="muted" title="Generated rigs come from the mechanism solver on the server (data/mechanisms); keyed recipes are stored clips"><template v-if="mechanisms.length">{{ mechanisms.length }} generated rigs · {{ builtinRecipes.length }} keyed recipes</template><template v-else>{{ builtinRecipes.length }} keyed recipes · rig server offline</template></span>
            </div>
            <div class="pick-group pick-tools">
              <label class="cmd" style="cursor:pointer" title="Load clip-1 or motion-1 JSON; raw .bvh/.npz/.set refuse with the exact bf command">Load file<input type="file" accept=".json,.motion,.set,.bvh,.npz" style="display:none" @change="onMotionClipFile" /></label>
              <label class="cmd" style="cursor:pointer" title="Local rehearsal track; never part of the export">Load music<input type="file" accept="audio/*" style="display:none" @change="onMusicFile" /></label>
              <span class="muted">{{ music ? musicLabel : 'No music loaded' }}</span>
            </div>
          </div>
          <div v-if="shownClip" class="clip-strip muted" style="margin:0 0 8px">
            <span>clip-1 · {{ shownClip.source?.file || shownClip.source?.game || '—' }}</span>
            <span>{{ shownClip.provenance.method }}</span>
            <span>{{ shownClip.events?.length ?? 0 }} events · {{ shownClip.transitions?.length ?? 0 }} transitions · {{ shownClip.markers?.length ?? 0 }} markers</span>
            <span>replay fidelity (not physics)</span>
          </div>
          <ModelerTimelines
            :frame="frame"
            :total="total"
            :keys="keyframes"
            :beats="beatGrid() ?? []"
            :zoom="timelineZoom"
            :music-name="music?.name"
            :music-detail="music ? musicLabel : 'Load a track to see its beat'"
            :motion-name="selected ? (selected.name || selected.id) : ''"
            :motion-detail="motionDetailLine"
            :history-marks="actionMarks"
            :selection="keysSel"
            :key-labels="keyLabelMap"
            :clips="seqClipsState.map((c,i)=>({ uid:c.uid, start:c.start, end:c.end, name: displayClipName(c,i), index:i }))"
            :gaps="seqGaps.map((g)=>({ id:g.id, from:g.from, to:g.to, frames:g.frames }))"
            :selected-clip-uid="selectedClipUid"
            :selected-gap-id="selectedGapId"
            @seek="scrubSeek"
            @movekey="moveKey"
            @select="onTimelineSelect"
            @deletekeys="deleteSelectedKeys"
            @selectclip="selectClipByUid"
            @selectgap="selectGapById"
          />
          <div class="filters segment-tools" role="group" aria-label="Clips and gaps">
            <strong class="beat-title">Clips &amp; Gaps</strong>
            <label class="muted">Gap
              <input class="num" type="number" min="0" max="60" step="1" v-model.number="appendGapFrames" aria-label="Append gap frames" style="width:56px" /> f
            </label>
            <label class="muted"><Checkbox :model-value="continueXY" :binary="true" @update:model-value="(v:boolean)=>{continueXY=v}" /> Continue XY</label>
            <Button v-if="seqGaps.length" size="small" severity="secondary" class="cmd" title="Close every gap so clips play one after another" @click="removeAllGaps">Remove all gaps</Button>
            <span v-if="!seqClipsState.length && !seqGaps.length" class="muted">No clips yet</span>
            <Button v-for="(c,i) in seqClipsState" :key="'clip'+c.uid" size="small" severity="secondary" class="cmd seg-chip" :class="{ current: selectedClipUid===c.uid || (frame >= c.start && frame <= c.end) }" :aria-pressed="selectedClipUid===c.uid" :title="`${displayClipName(c,i)} · frames ${c.start}–${c.end}`" @click="selectClipByUid(c.uid)">{{ displayClipName(c,i) }} · {{ c.start }}–{{ c.end }}</Button>
            <Button v-for="g in seqGaps" :key="g.id" size="small" severity="secondary" class="cmd seg-chip gap-chip" :class="{ current: selectedGapId===g.id }" :aria-pressed="selectedGapId===g.id" :title="`Gap ${g.from}–${g.to} · ${g.frames} frames`" @click="selectGapById(g.id)">gap · {{ g.from }}–{{ g.to }} · {{ g.frames }} f</Button>
          </div>
          <div v-if="selectedClipInfo" class="filters gap-tools" role="group" aria-label="Clip">
            <strong class="beat-title">Clip</strong>
            <span class="muted">{{ displayClipName(selectedClipInfo.clip, selectedClipInfo.index) }}</span>
            <span class="muted tabular">{{ selectedClipInfo.clip.start }}–{{ selectedClipInfo.clip.end }} · {{ selectedClipInfo.clip.end - selectedClipInfo.clip.start + 1 }} f</span>
            <Button size="small" severity="secondary" class="cmd" title="Jump to clip start" @click="seek(selectedClipInfo.clip.start)">Start</Button>
            <Button size="small" severity="secondary" class="cmd" title="Jump to clip end" @click="seek(selectedClipInfo.clip.end)">End</Button>
            <Button size="small" severity="secondary" class="cmd" title="Previous clip edge" @click="seekClipEdge(-1)">Prev edge</Button>
            <Button size="small" severity="secondary" class="cmd" title="Next clip edge" @click="seekClipEdge(1)">Next edge</Button>
            <Button size="small" severity="secondary" class="cmd" @click="deleteClipByUid(selectedClipInfo.clip.uid)">Remove clip</Button>
          </div>
          <div v-if="selectedGap" class="filters gap-tools" role="group" aria-label="Gap transition">
            <strong class="beat-title">Gap</strong>
            <span class="muted tabular">{{ selectedGap.from }}–{{ selectedGap.to }} · {{ selectedGap.frames }} f</span>
            <label class="muted">Frames
              <input class="num" type="number" min="0" max="120" step="1" v-model.number="gapFramesInput" aria-label="Gap frames" style="width:56px" />
            </label>
            <Button size="small" severity="secondary" class="cmd" @click="resizeSelectedGap(gapFramesInput)">Resize gap</Button>
            <Button size="small" severity="secondary" class="cmd" @click="closeSelectedGap()">Remove gap</Button>
            <label class="muted">Ease
              <Select :model-value="selectedGap.ease" :options="[{label:'Auto',value:'auto'},{label:'Smooth',value:'smooth'},{label:'Linear',value:'linear'},{label:'Hold',value:'hold'}]" option-label="label" option-value="value" size="small" aria-label="Gap ease" @update:model-value="(v: GapEase) => setSelectedGapEase(v)" />
            </label>
            <Button size="small" severity="secondary" class="cmd" @click="bridgeSelectedGap()">Bridge key</Button>
            <Button size="small" severity="secondary" class="cmd" @click="previewSelectedGap()">Preview</Button>
          </div>
          <div class="filters beat-tools" role="group" aria-label="Beat match">
            <strong class="beat-title">Beat</strong>
            <span class="muted">{{ beatHeadline }}</span>
            <label class="muted">Snap to
              <Select :model-value="snapSub" :options="subOptions" option-label="label" option-value="value" size="small" aria-label="Snap subdivision" @update:model-value="(v: number) => { snapSub = Number(v) as Subdivision }" />
            </label>
            <Button size="small" severity="secondary" class="cmd" data-testid="modeler-snap-keys" :disabled="!beatGridPoints?.length || !keyframes.length" title="Move the selected keys (or all keys) to the nearest beat grid point inside the tolerance" @click="snapKeysToBeat">Snap keys</Button>
            <label class="muted">Fit
              <input class="num" type="number" min="1" max="64" step="1" v-model.number="fitBeats" aria-label="Fit to beats" style="width:52px" /> beats
            </label>
            <Button size="small" severity="secondary" class="cmd" data-testid="modeler-fit-beats" :disabled="!beatGridPoints?.length || keyframes.length < 2" title="Stretch the keys so first to last key covers this many beats, starting at the beat nearest the first key" @click="fitToBeats">Fit keys</Button>
            <span v-if="beatEval" class="tabular beat-eval" data-testid="modeler-beat-eval" :title="beatEvalOff">{{ beatEvalText }}</span>
            <span v-if="beatEval" class="muted beat-off">{{ beatEvalOff }}</span>
            <span v-if="beatNote" class="muted" role="status">{{ beatNote }}</span>
          </div>
          <div class="filters timeline-tools" role="group" aria-label="Timeline tools">
            <span class="muted tabular" aria-live="polite">{{ keysSel.length ? `${keysSel.length} ${keysSel.length === 1 ? "key" : "keys"} selected` : "Timeline tools" }}</span>
            <Button size="small" severity="secondary" class="cmd" :disabled="!seqClipsState.length" title="Jump to previous clip edge" @click="seekClipEdge(-1)">Prev edge</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!seqClipsState.length" title="Jump to next clip edge" @click="seekClipEdge(1)">Next edge</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!keyframes.length" title="Select every key on the Keyframes timeline (Ctrl/Cmd+A)" @click="selectAllKeys">Select all</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!keysSel.length" @click="clearKeySel">Clear selection</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!keyframes.length" title="Copy the selected keys, or the key at the playhead" @click="copySelectedKeys">Copy keys</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!keysSel.length" title="Copy and remove the selected keys" @click="cutSelectedKeys">Cut keys</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!keysSel.length" title="Remove the selected keys (Delete)" @click="deleteSelectedKeys">Delete keys</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!keyClipCount" :title="`Paste copied keys starting at frame ${frame} · the copied keys stay on the clipboard when you open another move`" @click="pasteKeysAtFrame(frame)">Paste at {{ frame }}</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!keyframes.length" title="Start a new move from the selected keys, or all keys" @click="newMoveFromKeys">New move from keys</Button>
          </div>
          <div class="filters transport-tools" style="margin-top:8px">
            <Button size="small" severity="secondary" class="cmd" :disabled="is2d" title="Turn this motion into keyframes you can edit" @click="copyMotionToKeys">Copy motion → keys</Button>
            <label class="muted">Every
              <input class="num" type="number" min="1" max="60" step="1" v-model.number="bakeStep" aria-label="Key every N frames" style="width:56px" />
              frames
            </label>
            <label class="muted">Zoom
              <Slider :min="1" :max="8" :step="0.5" :model-value="timelineZoom" aria-label="Timeline zoom" style="width:110px;display:inline-block;vertical-align:middle" @update:model-value="(v: number | number[]) => { timelineZoom = Number(Array.isArray(v) ? v[0] : v) }" />
              <span class="tabular">{{ timelineZoom.toFixed(1) }}×</span>
            </label>
          </div>
          <details class="recipe-row">
            <summary class="muted">Automation recipe (for tests)</summary>
            <div class="filters" style="margin-top:6px">
              <label class="muted">Recipe
                <Select :model-value="uiRecipeName" :options="builtinUiRecipes.map((r: UiRecipe) => ({ label: r.name, value: r.name }))" option-label="label" option-value="value" size="small" aria-label="UI recipe" @update:model-value="(v: string) => { uiRecipeName = v }" />
              </label>
              <Button size="small" severity="secondary" class="cmd" @click="runSelectedUiRecipe">Run</Button>
              <span v-if="uiRecipeNote" class="muted">{{ uiRecipeNote }}</span>
            </div>
          </details>
        </details>
      </Teleport>
      <!-- <Teleport defer :to="colTarget('keys')">
        <details v-show="shown('modeler.keys')" class="block" :class="{ dragging: dragId === 'keys', 'drop-before': overId === 'keys' && !overAfter, 'drop-after': overId === 'keys' && overAfter }" :style="{ order: orderOf('keys') }" @dragover.prevent.stop="onPanelOver('keys', $event)" @drop.prevent.stop="onPanelDrop('keys')" :open="foldOpen('keys')" @toggle="onFold('keys', $event)">
          <summary draggable="true" @dragstart="onDragStart('keys', $event)" @dragend="onDragEnd">Keys</summary>
          <div v-if="!keyframes.length" class="muted">No keys yet: pose the record, then Add key.</div>
          <div v-else class="filters" style="max-height:160px;overflow:auto">
            <span v-for="k in keyframes" :key="k" style="display:inline-flex;gap:4px;align-items:center;margin:0 8px 6px 0">
              <Button size="small" severity="secondary" class="cmd" :aria-pressed="frame === k" @click="scrubSeek(k)">{{ k }}</Button>
              <Button size="small" severity="secondary" class="cmd" :aria-label="`delete the key at frame ${k}`" @click="deleteKey(k)">×</Button>
            </span>
          </div>
        </details>
      </Teleport> -->
      <!-- <Teleport defer :to="colTarget('pose')">
        <details v-show="shown('modeler.pose')" class="block" :class="{ dragging: dragId === 'pose', 'drop-before': overId === 'pose' && !overAfter, 'drop-after': overId === 'pose' && overAfter }" :style="{ order: orderOf('pose') }" @dragover.prevent.stop="onPanelOver('pose', $event)" @drop.prevent.stop="onPanelDrop('pose')" :open="foldOpen('pose')" @toggle="onFold('pose', $event)">
          <summary draggable="true" @dragstart="onDragStart('pose', $event)" @dragend="onDragEnd">Pose</summary>
          <template v-if="!is2d">
            <div class="filters">
              <label class="muted">Joint
                <Select input-id="modeler-joint-pick" :model-value="joint" :options="joints.map((j: string, i: number) => ({ label: `${i} ${j}`, value: i }))" option-label="label" option-value="value" size="small" style="margin-left:6px" @update:model-value="(v: number) => { joint = v; stage.selectJoint(v); }" />
              </label>
              <Button size="small" severity="secondary" class="cmd" :aria-pressed="locked.includes(joint)" @click="toggleLock">{{ locked.includes(joint) ? 'Unlock' : 'Lock' }}</Button>
              <Button size="small" severity="secondary" class="cmd" @click="lockTorso">Lock torso</Button>
              <Button size="small" severity="secondary" class="cmd" @click="clearLocks">Unlock all</Button>
              <Button size="small" severity="secondary" class="cmd" @click="mirrorPose">Mirror pose</Button>
              <Button size="small" severity="secondary" class="cmd" :aria-pressed="sym" @click="toggleSym">Sym</Button>
              <span class="muted">{{ lockNote || (locked.length ? `locked: ${locked.join(', ')}` : '') }}</span>
              <span class="muted">{{ clipNote }}</span>
            </div>
            <div v-for="(ax, ai) in ['X','Y','Z']" :key="ax" style="display:flex;align-items:center;gap:8px;margin-top:6px">
              <span class="muted tabular" style="width:14px">{{ ax }}</span>
              <Slider :input-id="`modeler-joint-${ax}`" :name="`modeler-joint-${ax}`" :aria-label="`Joint ${joint} ${ax} offset in millimetres`" :min="-1200" :max="1200" :step="1" :model-value="poseNow?.[joint]?.[ai] ?? 0" style="flex:1" @update:model-value="(v: number | number[]) => setJoint(ai as 0|1|2, Number(Array.isArray(v) ? v[0] : v))" />
              <span class="tabular" style="width:56px;text-align:right">{{ Math.round(poseNow?.[joint]?.[ai] ?? 0) }} mm</span>
            </div>
            <div class="filters" style="margin-top:8px">
              <Button size="small" severity="secondary" class="cmd" @click="nudge(0,-10)">X−</Button><Button size="small" severity="secondary" class="cmd" @click="nudge(0,10)">X+</Button>
              <Button size="small" severity="secondary" class="cmd" @click="nudge(1,-10)">Y−</Button><Button size="small" severity="secondary" class="cmd" @click="nudge(1,10)">Y+</Button>
              <Button size="small" severity="secondary" class="cmd" @click="nudge(2,-10)">Z−</Button><Button size="small" severity="secondary" class="cmd" @click="nudge(2,10)">Z+</Button>
            </div>
            <fieldset class="moving-parts">
              <legend class="muted">Moving parts on the stage</legend>
              <label v-for="a in ANA_ITEMS" :key="'mv' + a.id" class="muted" :title="a.hint">
                <Checkbox :model-value="ana[a.id]" :binary="true" @update:model-value="(v: boolean) => setAna(a.id, v)" /> {{ a.label }}
              </label>
            </fieldset>
          </template>
          <div v-else class="muted">2D record · no 25-joint pose to edit; the flat drawing is the surface.</div>
        </details>
      </Teleport> -->
      <Teleport v-if="false" defer :to="colTarget('reference')">
        <details v-if="!is2d" v-show="shown('modeler.reference')" class="block" :class="{ dragging: dragId === 'reference', 'drop-before': overId === 'reference' && !overAfter, 'drop-after': overId === 'reference' && overAfter }" :style="{ order: orderOf('reference') }" @dragover.prevent.stop="onPanelOver('reference', $event)" @drop.prevent.stop="onPanelDrop('reference')" :open="foldOpen('reference')" @toggle="onFold('reference', $event)">
          <summary draggable="true" @dragstart="onDragStart('reference', $event)" @dragend="onDragEnd">Powermove reference · 3D</summary>
          <div class="muted">Ghost another capture in amber, then key its pose or bake its whole motion into keys. Both are undo steps.</div>
          <div class="filters" style="margin-top:8px">
            <Select input-id="modeler-reference" :model-value="ghostId" :options="[{ label: 'none', value: '' }, ...referenceOptions.map((r) => ({ label: `${r.name || r.id} · ${regimes.get(r.id) ?? ''}`, value: r.id }))]" option-label="label" option-value="value" size="small" aria-label="Powermove reference" @update:model-value="(v: string) => setGhostMove(v)" />
            <label class="muted">Every
              <InputNumber input-id="modeler-bake-step" v-model="bakeStep" :min="1" :max="60" :step="1" :use-grouping="false" :input-style="{ width: '64px' }" size="small" />
              frames
            </label>
            <Button size="small" severity="secondary" class="cmd" :disabled="!ghostId" @click="keyReferencePose">Key reference pose</Button>
            <Button size="small" severity="secondary" class="cmd" :disabled="!ghostId" @click="keyMotion('reference')">Bake reference</Button>
            <Button size="small" severity="secondary" class="cmd" @click="keyMotion('record')">Key this motion</Button>
          </div>
          <div class="muted" style="margin-top:6px">{{ referenceNote || 'No reference keyed yet.' }}</div>
        </details>
      </Teleport>
      <Teleport v-if="false" defer :to="colTarget('generator')">
        <details v-if="!is2d" v-show="shown('modeler.generator')" class="block" :class="{ dragging: dragId === 'generator', 'drop-before': overId === 'generator' && !overAfter, 'drop-after': overId === 'generator' && overAfter }" :style="{ order: orderOf('generator') }" @dragover.prevent.stop="onPanelOver('generator', $event)" @drop.prevent.stop="onPanelDrop('generator')" :open="foldOpen('generator')" @toggle="onFold('generator', $event)">
          <summary draggable="true" @dragstart="onDragStart('generator', $event)" @dragend="onDragEnd">Powermove mechanism</summary>
          <div class="muted">Generate a powermove from its mechanism source on this record: revolutions, tempo, plant side. Then tweak keys by hand and Evaluate.</div>
          <div class="filters" style="margin-top:8px">
            <label class="muted">Mechanism
              <Select input-id="modeler-gen-source" :model-value="mechSlug" :options="(mechanisms.length ? mechanisms : [{ slug: 'windmill', name: 'Windmill', revolutions: 1, seconds_per_rev: 1 }]).map((m: {slug:string;name:string;revolutions?:number;seconds_per_rev?:number}) => ({ label: m.revolutions ? `${m.name} · ${m.revolutions}×${m.seconds_per_rev}s` : m.name, value: m.slug }))" option-label="label" option-value="value" size="small" aria-label="Powermove mechanism" @update:model-value="(v: string) => onMechSlug(v)" />
            </label>
            <label class="muted">Revolutions
              <InputNumber input-id="modeler-gen-revs" v-model="mechRevs" :min="1" :max="16" :step="1" :use-grouping="false" :input-style="{ width: '60px' }" size="small" @update:model-value="() => scheduleMechanism()" />
            </label>
            <label class="muted">Sec / rev
              <InputNumber input-id="modeler-gen-sec" v-model="mechSec" :min="0.3" :max="5" :step="0.01" :min-fraction-digits="1" :max-fraction-digits="2" :input-style="{ width: '72px' }" size="small" @update:model-value="() => scheduleMechanism()" />
            </label>
            <label class="muted">Plant
              <Select input-id="modeler-gen-plant" :model-value="mechPlant" :options="[{ label: 'Left', value: 'left' }, { label: 'Right', value: 'right' }]" option-label="label" option-value="value" size="small" aria-label="Powermove plant side" @update:model-value="(v: PlantSide) => { mechPlant = v; scheduleMechanism(); }" />
            </label>
            <label class="muted">Key every
              <InputNumber input-id="modeler-gen-step" v-model="mechStep" :min="1" :max="30" :step="1" :use-grouping="false" :input-style="{ width: '60px' }" size="small" @update:model-value="() => scheduleMechanism()" />
              frames
            </label>
            <Button size="small" severity="secondary" class="cmd" @click="runMechanism(false)">Generate</Button>
            <Button size="small" severity="secondary" class="cmd" @click="analyzeCurrent">Analyze</Button>
          </div>
          <div class="muted" style="margin-top:6px">{{ mechNote || 'Not generated yet.' }}</div>
          <div v-if="mechMetrics" class="muted tabular" style="margin-top:4px">seam {{ mechMetrics?.seam_pose_mm }}mm · vel {{ mechMetrics?.seam_vel_mm_s }}mm/s · step {{ mechMetrics?.joint_step_mm }}mm · bone {{ mechMetrics?.bone_dev_mm }}mm · floor {{ mechMetrics?.surface_min_mm }}mm</div>
          <div v-if="mechAnalysis" class="muted" style="margin-top:4px">initiating {{ mechAnalysis?.initiating_limbs.join(', ') || '—' }} · offsetting {{ mechAnalysis?.offsetting_limbs.join(', ') || '—' }} · Hz peak {{ mechAnalysis?.hz_peak_kg_m2_s }} kg·m²/s · ω {{ mechAnalysis?.mean_omega_rad_s }} rad/s</div>
        </details>
      </Teleport>
      <Teleport v-if="false" defer :to="colTarget('structure')">
        <details v-show="shown('modeler.structure')" class="block" :class="{ dragging: dragId === 'structure', 'drop-before': overId === 'structure' && !overAfter, 'drop-after': overId === 'structure' && overAfter }" :style="{ order: orderOf('structure') }" @dragover.prevent.stop="onPanelOver('structure', $event)" @drop.prevent.stop="onPanelDrop('structure')" :open="foldOpen('structure')" @toggle="onFold('structure', $event)">
          <summary draggable="true" @dragstart="onDragStart('structure', $event)" @dragend="onDragEnd">Structure</summary>
          <div class="filters">
            <Button size="small" severity="secondary" class="cmd" @click="insertFrame">Insert frame</Button>
            <Button size="small" severity="secondary" class="cmd" @click="cutFrame">Cut frame</Button>
            <Button size="small" severity="secondary" class="cmd" @click="repeatSpan">Repeat span</Button>
            <label class="muted">Retime ×
              <input type="number" min="0.1" max="4" step="0.1" :value="retimeFactor" style="width:64px;background:var(--bg);color:var(--ink);border:1px solid var(--line);padding:2px 4px" @input="retimeFactor = Number(($event.target as HTMLInputElement).value)" />
              <Button size="small" severity="secondary" class="cmd" @click="retime">Apply</Button>
            </label>
            <Button size="small" severity="secondary" class="cmd" @click="mirrorAll">Mirror all</Button>
            <Button size="small" severity="secondary" class="cmd" @click="clearKeys">Clear keys</Button>
          </div>
          <div class="filters" style="margin-top:8px">
            <span class="muted tabular">Region {{ regionA ?? '—' }} – {{ regionB ?? '—' }}</span>
            <Button size="small" severity="secondary" class="cmd" @click="setRegion('a')">Region A</Button>
            <Button size="small" severity="secondary" class="cmd" @click="setRegion('b')">Region B</Button>
            <Button size="small" severity="secondary" class="cmd" @click="clearRegion">Clear region</Button>
          </div>
        </details>
      </Teleport>
      <Teleport defer :to="colTarget('keysfile')">
        <details v-show="shown('modeler.keysfile')" class="block" :class="{ dragging: dragId === 'keysfile', 'drop-before': overId === 'keysfile' && !overAfter, 'drop-after': overId === 'keysfile' && overAfter }" :style="{ order: orderOf('keysfile') }" @dragover.prevent.stop="onPanelOver('keysfile', $event)" @drop.prevent.stop="onPanelDrop('keysfile')" :open="foldOpen('keysfile')" @toggle="onFold('keysfile', $event)">
          <summary draggable="true" @dragstart="onDragStart('keysfile', $event)" @dragend="onDragEnd">Export</summary>
          <div class="filters export-controls" style="margin-top:8px">
            <label class="muted" for="export-format">Format
              <Select input-id="export-format" :model-value="exportFormat" :options="EXPORT_FORMATS" option-label="label" option-value="value" size="small" aria-label="Export format" @update:model-value="(v: ExportFormat) => { exportFormat = v }" />
            </label>
            <label class="muted" for="export-aspect">Aspect
              <Select input-id="export-aspect" :model-value="aspect" :options="ASPECT_OPTIONS" option-label="label" option-value="value" size="small" aria-label="Export aspect ratio" @update:model-value="(v: AspectId) => setAspect(v)" />
            </label>
            <label class="muted" for="export-style">Style
              <Select input-id="export-style" :model-value="exportStyle" :options="EXPORT_STYLES" option-label="label" option-value="value" size="small" aria-label="Export style" @update:model-value="(v: ExportStyle) => { exportStyle = v }" />
            </label>
          </div>
          <div class="export-preview" data-testid="modeler-export-preview">
            <img v-if="exportPreview" :src="exportPreview" alt="Export preview at the current frame" />
            <span v-else class="muted">No frame to preview</span>
          </div>
          <div class="muted" role="status" aria-live="polite" data-testid="modeler-export-summary">{{ exportSummary }}</div>
          <div class="filters" style="margin-top:6px">
            <Button size="small" severity="secondary" class="cmd export-main" data-testid="modeler-export-preview-btn" @click="previewExport">▶ Preview</Button>
            <Button size="small" severity="secondary" class="cmd primary export-main" data-testid="modeler-export" :aria-pressed="exportFormat === 'video' ? recording : undefined" @click="runExport">{{ exportFormat === 'video' && recording ? "■ Stop video" : `⬇ Export ${exportFormatLabel}` }}</Button>
          </div>
          <div class="muted" style="margin:6px 0 0">{{ EXPORT_HINTS[exportFormat] }}</div>
          <div class="muted" role="status" aria-live="polite" data-testid="modeler-export-note">{{ exportNote || recordNote || "Preview shows the frame that will be exported" }}</div>
          <div class="filters" style="margin-top:8px">
            <label class="cmd" style="cursor:pointer">⬆ Load keys<input type="file" accept="application/json" style="display:none" @change="onKeysFile" /></label>
            <span class="muted">or</span>
            <Button size="small" severity="secondary" class="cmd" @click="exportSketch">Save sketch</Button>
            <Button size="small" severity="secondary" class="cmd" @click="backupWorkspace">Save workspace</Button>
            <label class="cmd" style="cursor:pointer">Load workspace<input type="file" accept="application/json" style="display:none" @change="onWorkspaceFile" /></label>
          </div>
          <div class="muted" style="margin-top:6px">units: mm · space: 3d · joints: {{ joints.length || '—' }} · fps: {{ selected?.fps ?? '—' }} · frames: {{ total || '—' }} · music: local only, never in JSON</div>
        </details>
      </Teleport>
      <Teleport defer :to="colTarget('analytics')">
        <details v-show="shown('modeler.analytics')" class="block" :class="{ dragging: dragId === 'analytics', 'drop-before': overId === 'analytics' && !overAfter, 'drop-after': overId === 'analytics' && overAfter }" :style="{ order: orderOf('analytics') }" @dragover.prevent.stop="onPanelOver('analytics', $event)" @drop.prevent.stop="onPanelDrop('analytics')" :open="foldOpen('analytics')" @toggle="onFold('analytics', $event)">
          <summary draggable="true" @dragstart="onDragStart('analytics', $event)" @dragend="onDragEnd">Analytics overlay</summary>
          <div class="muted">Read-only views of this record's motion · the same toggles as the Studio sidebar</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:4px 12px;margin-top:6px">
            <label v-for="a in ANA_ITEMS" :key="a.id" class="muted" :title="a.hint" style="display:flex;gap:6px;align-items:center">
              <Checkbox :input-id="`modeler-ana-${a.id}`" :model-value="ana[a.id]" :binary="true" @update:model-value="(v: boolean) => setAna(a.id, v)" />
              {{ a.label }}
            </label>
          </div>
          <label v-if="ana.grid" class="muted" style="display:flex;gap:6px;align-items:center;margin-top:6px">
            <span>Lattice spacing</span>
            <Select :model-value="laserId" :options="LASER_DENSITIES.map((d) => ({ label: d.label, value: d.id }))" option-label="label" option-value="value" size="small" aria-label="Laser lattice spacing" @update:model-value="(v: LaserDensityId) => { laserId = v }" />
          </label>
          <div class="muted" style="margin-top:6px">Lead sequence · <span class="tabular">{{ leadSummary }}</span></div>
          <div v-if="reading" style="display:flex;gap:14px;align-items:center;margin-top:8px">
            <svg width="54" height="54" viewBox="-34 -34 68 68" role="img" aria-label="Spirit level over the support base">
              <circle r="30" fill="none" stroke="currentColor" opacity=".35" />
              <circle r="15" fill="none" stroke="currentColor" opacity=".18" />
              <path d="M-32 0H32M0 -32V32" stroke="currentColor" opacity=".16" />
              <circle v-if="reading.bubble" :cx="reading.bubble.x * 26" :cy="-reading.bubble.y * 26" r="6.5" :fill="bubbleColor" />
            </svg>
            <div class="muted" style="display:grid;gap:2px">
              <span>COM <b class="tabular">{{ Math.round(reading.com[0]) }}, {{ Math.round(reading.com[1]) }}, {{ Math.round(reading.com[2]) }}</b> mm</span>
              <span>Lean <b class="tabular">{{ deg(reading.tilt?.lean) }}</b> · margin <b class="tabular">{{ reading.bubble ? Math.round(reading.bubble.margin) : "–" }}</b> mm</span>
            </div>
          </div>
        </details>
      </Teleport>
      </div>
    </main>
    <main v-else-if="view === 'multiview'" class="page">
      <MultiviewStage />
    </main>
    <UiConsole v-if="consoleOpen" />
    <CommandPalette v-if="paletteOpen" @view="goView" @close="closePalette" />
  </div>
</template>
