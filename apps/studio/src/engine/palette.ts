// Stage palette: every colour the stage draws with, kept as CSS hex so the
// same string feeds <input type="color">, localStorage and three.js. The
// stage owns the drawing; this module owns the names and their defaults.
import { browserStore, readPref, writePref } from "./storage";

export type StagePalette = {
  body: string;
  skin: string;
  select: string;
  ghost: string;
  refGhost: string;
  orig: string;
  trail: string;
  overlay: string;
  deckGrid: string;
  deckCell: string;
  deckBorder: string;
  deckPlate: string;
  force: string;
  cop: string;
  dcop: string;
  com: string;
  lead: string;
  flowArmL: string;
  flowArmR: string;
  flowLegL: string;
  flowLegR: string;
  flowOther: string;
  laser: string;
  axisX: string;
  axisY: string;
  axisZ: string;
  levelOk: string;
  levelNear: string;
  levelOut: string;
  figurine: string;
  dotPass: string;
  dotFail: string;
  dotMotion: string;
};

export const DEFAULT_PALETTE: StagePalette = {
  body: "#1b1c1e",
  // The surface tone every other preset uses; the skeleton is the dark mark
  // over it, so the two defaults must not collapse to the same near-black.
  skin: "#D9C7B4",
  select: "#f1c21b",
  ghost: "#0f62fe",
  refGhost: "#d97706",
  orig: "#6b7280",
  trail: "#0f62fe",
  overlay: "#0f62fe",
  deckGrid: "#9a9a9a",
  deckCell: "#c8c8c8",
  deckBorder: "#777777",
  deckPlate: "#dedede",
  force: "#da1e28",
  cop: "#0a7f5a",
  dcop: "#a6402c",
  com: "#0f62fe",
  lead: "#da1e28",
  flowArmL: "#0f62fe",
  flowArmR: "#da1e28",
  flowLegL: "#0a7f5a",
  flowLegR: "#d97706",
  flowOther: "#777777",
  laser: "#39ff14",
  axisX: "#da1e28",
  axisY: "#0a7f5a",
  axisZ: "#0f62fe",
  levelOk: "#0a7f5a",
  levelNear: "#d97706",
  levelOut: "#da1e28",
  figurine: "#8a5cf6",
  dotPass: "#24a148",
  dotFail: "#da1e28",
  dotMotion: "#8d8d8d",
};

// A preset is a hue scheme, not a fixed palette: it is solved against the
// stage background before use (see solvePreset), so the same art stays
// legible on white and on black. Order is the order shown in the panel.
export type PalettePreset = { id: string; name: string; hint: string; scheme: StagePalette };

const okabeIto: StagePalette = {
  body: "#000000", skin: "#D9C7B4", select: "#F0E442", ghost: "#56B4E9", refGhost: "#CC79A7", orig: "#999999", trail: "#56B4E9", overlay: "#56B4E9",
  deckGrid: "#999999", deckCell: "#BBBBBB", deckBorder: "#666666", deckPlate: "#DDDDDD",
  force: "#D55E00", cop: "#009E73", dcop: "#CC79A7", com: "#0072B2", lead: "#D55E00",
  flowArmL: "#56B4E9", flowArmR: "#D55E00", flowLegL: "#009E73", flowLegR: "#E69F00", flowOther: "#999999",
  laser: "#F0E442", axisX: "#D55E00", axisY: "#009E73", axisZ: "#0072B2", levelOk: "#009E73", levelNear: "#F0E442", levelOut: "#D55E00", dotPass: "#009E73", dotFail: "#D55E00", dotMotion: "#999999", figurine: "#CC79A7",
};
const ember: StagePalette = {
  body: "#2B1A12", skin: "#D9C7B4", select: "#FFB000", ghost: "#FF8A5C", refGhost: "#FFD166", orig: "#A1846F", trail: "#FF8A5C", overlay: "#FF8A5C",
  deckGrid: "#B08968", deckCell: "#DDC4AC", deckBorder: "#8A6A4F", deckPlate: "#EADBC8",
  force: "#E63946", cop: "#F4A261", dcop: "#B23A48", com: "#FFB000", lead: "#E63946",
  flowArmL: "#F4A261", flowArmR: "#E63946", flowLegL: "#C1121F", flowLegR: "#FFB000", flowOther: "#8A6A4F",
  laser: "#FFD166", axisX: "#E63946", axisY: "#F4A261", axisZ: "#FFB000", levelOk: "#2A9D8F", levelNear: "#FFB000", levelOut: "#E63946", dotPass: "#2A9D8F", dotFail: "#E63946", dotMotion: "#A1846F", figurine: "#D4A373",
};
const tide: StagePalette = {
  body: "#16232B", skin: "#D9C7B4", select: "#7CFFCB", ghost: "#5AD1E6", refGhost: "#B39DDB", orig: "#7A8C99", trail: "#5AD1E6", overlay: "#5AD1E6",
  deckGrid: "#8FA6B3", deckCell: "#C5D5DD", deckBorder: "#68808C", deckPlate: "#DDE9EE",
  force: "#FF6B6B", cop: "#2A9D8F", dcop: "#D65DB1", com: "#3A86FF", lead: "#FF6B6B",
  flowArmL: "#5AD1E6", flowArmR: "#FF8FA3", flowLegL: "#2EC4B6", flowLegR: "#B39DDB", flowOther: "#7A8C99",
  laser: "#7CFFCB", axisX: "#FF6B6B", axisY: "#2EC4B6", axisZ: "#4EA8DE", levelOk: "#2EC4B6", levelNear: "#F4A261", levelOut: "#FF6B6B", dotPass: "#2EC4B6", dotFail: "#FF6B6B", dotMotion: "#7A8C99", figurine: "#B39DDB",
};
const blueprint: StagePalette = {
  body: "#0B2E59", skin: "#D9C7B4", select: "#FFB703", ghost: "#6A9BC7", refGhost: "#D0DCE3", orig: "#2F6690", trail: "#6A9BC7", overlay: "#6A9BC7",
  deckGrid: "#9DB4C0", deckCell: "#C9D6DF", deckBorder: "#5D7E99", deckPlate: "#E3EBF0",
  force: "#E63946", cop: "#2A9D8F", dcop: "#9D4EDD", com: "#1D6FB8", lead: "#E63946",
  flowArmL: "#6A9BC7", flowArmR: "#E63946", flowLegL: "#2A9D8F", flowLegR: "#9D4EDD", flowOther: "#5D7E99",
  laser: "#00B4D8", axisX: "#E63946", axisY: "#2A9D8F", axisZ: "#1D6FB8", levelOk: "#2A9D8F", levelNear: "#FFB703", levelOut: "#E63946", dotPass: "#2A9D8F", dotFail: "#E63946", dotMotion: "#5D7E99", figurine: "#9D4EDD",
};
const synth: StagePalette = {
  body: "#231542", skin: "#D9C7B4", select: "#FF2A6D", ghost: "#05D9E8", refGhost: "#F4B6FF", orig: "#7A6A99", trail: "#05D9E8", overlay: "#05D9E8",
  deckGrid: "#6B5B95", deckCell: "#B8A9D9", deckBorder: "#4A3F6B", deckPlate: "#D6CCEB",
  force: "#FF2A6D", cop: "#39FF14", dcop: "#FF9E00", com: "#05D9E8", lead: "#FF2A6D",
  flowArmL: "#05D9E8", flowArmR: "#FF2A6D", flowLegL: "#39FF14", flowLegR: "#FF9E00", flowOther: "#7A6A99",
  laser: "#F4B6FF", axisX: "#FF2A6D", axisY: "#39FF14", axisZ: "#05D9E8", levelOk: "#39FF14", levelNear: "#FF9E00", levelOut: "#FF2A6D", dotPass: "#39FF14", dotFail: "#FF2A6D", dotMotion: "#7A6A99", figurine: "#F4B6FF",
};

export const PALETTE_PRESETS: PalettePreset[] = [
  { id: "floor", name: "Floor", hint: "House default · Carbon accents", scheme: DEFAULT_PALETTE },
  { id: "okabe-ito", name: "Okabe–Ito", hint: "Colour-blind safe · the classic 8-hue set", scheme: okabeIto },
  { id: "ember", name: "Ember", hint: "Warm analogous · amber, vermilion, rose", scheme: ember },
  { id: "tide", name: "Tide", hint: "Cool analogous · cyan, teal, violet", scheme: tide },
  { id: "blueprint", name: "Blueprint", hint: "Ink monochrome · one signal red", scheme: blueprint },
  { id: "synth", name: "Synth", hint: "Neon triad · magenta, cyan, lime", scheme: synth },
];

// The controls are generated from this table, so a palette key cannot exist
// without a label and a group to sit in.
export type PaletteItem = { id: keyof StagePalette; label: string };
export const PALETTE_GROUPS: { label: string; items: PaletteItem[] }[] = [
  {
    label: "Figure",
    items: [
      { id: "body", label: "Body" },
      { id: "skin", label: "Body skin" },
      { id: "select", label: "Selected joint" },
      { id: "ghost", label: "Key ghost" },
      { id: "refGhost", label: "Reference ghost" },
      { id: "orig", label: "Original pose" },
      { id: "trail", label: "Trail dots" },
    ],
  },
  {
    label: "Deck & force plate",
    items: [
      { id: "deckGrid", label: "Deck grid" },
      { id: "deckCell", label: "Deck cells" },
      { id: "deckBorder", label: "Deck border" },
      { id: "deckPlate", label: "Deck plate" },
      { id: "force", label: "Force arrows" },
      { id: "cop", label: "CoP cross" },
      { id: "dcop", label: "Dynamic CoP" },
    ],
  },
  {
    label: "Analytics",
    items: [
      { id: "com", label: "COM track" },
      { id: "lead", label: "Lead limb" },
      { id: "flowArmL", label: "Flow · arm L" },
      { id: "flowArmR", label: "Flow · arm R" },
      { id: "flowLegL", label: "Flow · leg L" },
      { id: "flowLegR", label: "Flow · leg R" },
      { id: "flowOther", label: "Flow · torso/head" },
      { id: "axisX", label: "Gimbal X" },
      { id: "axisY", label: "Gimbal Y" },
      { id: "axisZ", label: "Gimbal Z" },
      { id: "laser", label: "Laser lattice" },
      { id: "levelOk", label: "Level · inside" },
      { id: "levelNear", label: "Level · near edge" },
      { id: "levelOut", label: "Level · outside" },
    ],
  },
  {
    label: "Overlays",
    items: [
      { id: "overlay", label: "Motion skeleton" },
      { id: "figurine", label: "Figurine points" },
    ],
  },
  {
    label: "Status dots",
    items: [
      { id: "dotPass", label: "Pass" },
      { id: "dotFail", label: "Fail" },
      { id: "dotMotion", label: "Motion only" },
    ],
  },
];

// ── Contrast solving ─────────────────────────────────────────────────────────
// The stage canvas is transparent over the page, so the background a colour
// must read against is --color-bg (packages/ui-tokens/src/tokens.css): white
// in light, black in dark. STAGE_BG mirrors those tokens for headless use.
export const STAGE_BG = { light: "#ffffff", dark: "#000000" } as const;

type Rgb = [number, number, number];
type Hsl = { h: number; s: number; l: number };

function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]: Rgb): string {
  return "#" + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
}
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function rgbToHsl(hex: string): Hsl {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}
function hslToHex({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}

// WCAG 2.2: 4.5 for the marks that carry the reading, 3 for non-text and
// secondary overlays; the body silhouette is the anchor and gets 7.
const PRIMARY_MARKS = new Set<keyof StagePalette>(["select", "force", "cop", "dcop", "com", "lead", "trail", "ghost", "refGhost", "orig", "flowArmL", "flowArmR", "flowLegL", "flowLegR", "flowOther", "axisX", "axisY", "axisZ"]);
export function contrastFloor(id: keyof StagePalette): number {
  if (id === "body") return 7;
  // Skin is a surface, not a mark: it must read as a body tone, not clear 4.5.
  if (id === "skin") return 1.5;
  return PRIMARY_MARKS.has(id) ? 4.5 : 3;
}

// Keep the hue, move lightness only: darken on a light background, lighten on
// a dark one. Luminance is monotonic in HSL lightness, so bisection finds the
// nearest value that clears the floor while staying as vivid as possible.
function solveColor(seed: string, bg: string, floor: number): string {
  if (contrast(seed, bg) >= floor) return seed;
  const hsl = rgbToHsl(seed);
  let bad = hsl.l;
  let good = luminance(bg) > 0.5 ? 0 : 1;
  for (let i = 0; i < 20; i++) {
    const mid = (bad + good) / 2;
    if (contrast(hslToHex({ ...hsl, l: mid }), bg) >= floor) good = mid;
    else bad = mid;
  }
  return hslToHex({ ...hsl, l: good });
}

export function solvePalette(scheme: StagePalette, bg: string): StagePalette {
  const out = {} as StagePalette;
  for (const k of Object.keys(scheme) as (keyof StagePalette)[]) out[k] = solveColor(scheme[k], bg, contrastFloor(k));
  return out;
}
// Solved presets are memoised: findPreset probes 12 combinations on every
// palette change and a theme toggle re-solves the active one.
const solvedCache = new Map<string, StagePalette>();
export function solvePreset(preset: PalettePreset, bg: string): StagePalette {
  const k = `${preset.id}:${bg}`;
  let s = solvedCache.get(k);
  if (!s) solvedCache.set(k, (s = solvePalette(preset.scheme, bg)));
  return s;
}
export function samePalette(a: StagePalette, b: StagePalette): boolean {
  return (Object.keys(a) as (keyof StagePalette)[]).every((k) => a[k] === b[k]);
}

// A preset owns a palette only while it is untouched: an exact match against
// one of its solved variants. Any hand edit frees the palette from the theme.
export function findPreset(p: StagePalette): { preset: PalettePreset; bg: string | null } | null {
  for (const preset of PALETTE_PRESETS)
    for (const bg of [STAGE_BG.light, STAGE_BG.dark]) if (samePalette(p, solvePreset(preset, bg))) return { preset, bg };
  // A raw scheme is a preset picked before it was solved: bg null says no
  // theme owns it yet, so the caller solves it for the current one.
  for (const preset of PALETTE_PRESETS) if (samePalette(p, preset.scheme)) return { preset, bg: null };
  return null;
}

const PALETTE_KEY = "bf.stageColors";
// Versioned saves keep the legacy skin split (below) from re-running forever.
export const PALETTE_VERSION = 2;
const HEX = /^#[0-9a-f]{6}$/i;

export function hexToNum(h: string): number {
  return HEX.test(h) ? parseInt(h.slice(1), 16) : 0x777777;
}

// A saved palette is a set of choices, not a schema: unknown keys are dropped
// and missing ones keep their default, so an old save survives a new element.
export function parsePalette(text: string | null): StagePalette {
  const out = { ...DEFAULT_PALETTE };
  if (!text) return out;
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    for (const k of Object.keys(out) as (keyof StagePalette)[]) {
      const v = raw[k];
      if (typeof v === "string" && HEX.test(v)) out[k] = v;
    }
  } catch {
    // A corrupt entry is no entry: fall back to the defaults.
  }
  return out;
}

export function loadPalette(s: Storage | null = browserStore()): StagePalette {
  const raw = readPref(PALETTE_KEY, s);
  const p = parsePalette(raw);
  // Saves from before the version marker collapsed skin onto the skeleton
  // colour, which hides the bones inside a mesh body; split them once. A
  // versioned save keeps a deliberate skin = body choice.
  return versionOf(raw) < PALETTE_VERSION && p.skin === p.body ? { ...p, skin: DEFAULT_PALETTE.skin } : p;
}
export function hasPalette(s: Storage | null = browserStore()): boolean {
  return !!readPref(PALETTE_KEY, s);
}

// A refused write keeps the previous palette: the caller learns it did not
// land instead of finding defaults after a reload.
export function savePalette(p: StagePalette, s: Storage | null = browserStore()): boolean {
  return writePref(PALETTE_KEY, JSON.stringify({ v: PALETTE_VERSION, ...p }), s);
}

function versionOf(text: string | null): number {
  try {
    const v = (JSON.parse(text ?? "null") as { v?: unknown } | null)?.v;
    return typeof v === "number" ? v : 0;
  } catch {
    return 0;
  }
}
