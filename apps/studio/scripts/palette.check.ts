// Headless checks for the stage palette presets: every preset is complete,
// legible on both stage backgrounds, and keeps its simultaneously-read marks
// apart. Run: bun apps/studio/scripts/palette.check.ts
//
// Dichromacy is deliberately not gated: measured on this set, even Okabe–Ito's
// five flow colours fall to 0.017 OKLab under deuteranopia on white, so a
// universal gate would be one no palette can pass. Separation under CVD is a
// per-preset design property (a lightness ladder), not a machine invariant.
import { DEFAULT_PALETTE, PALETTE_PRESETS, STAGE_BG, contrast, contrastFloor, findPreset, hasPalette, loadPalette, savePalette, solvePreset, type StagePalette } from "../src/engine/palette";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

const keys = Object.keys(DEFAULT_PALETTE) as (keyof StagePalette)[];
const bgs = [STAGE_BG.light, STAGE_BG.dark];

// OKLab perceptual distance: ~0.02 is a just-noticeable step.
function lin(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
}
function lab(hex: string): [number, number, number] {
  const [r, g, b] = lin(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const s = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const t = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * s - 0.0040720468 * t,
    1.9779984951 * l - 2.428592205 * s + 0.4505937099 * t,
    0.0259040371 * l + 0.7827717662 * s - 0.808675766 * t,
  ];
}
function minGap(colors: string[]): number {
  const ls = colors.map(lab);
  let min = Infinity;
  for (let i = 0; i < ls.length; i++)
    for (let j = i + 1; j < ls.length; j++) min = Math.min(min, Math.hypot(ls[i][0] - ls[j][0], ls[i][1] - ls[j][1], ls[i][2] - ls[j][2]));
  return min;
}

// Roles that share one hex are an intentional alias (force = lead, ghost =
// trail): only distinct colours owe each other a gap. Floors differ by how the
// group reads: readings carry numbers, flow arrows are 10%-opacity texture,
// pose overlays are subdued context around the live body.
const groups: [string, (keyof StagePalette)[], number][] = [
  ["flow limbs", ["flowArmL", "flowArmR", "flowLegL", "flowLegR", "flowOther"], 0.03],
  ["readings", ["force", "cop", "dcop", "com", "lead"], 0.05],
  ["level states", ["levelOk", "levelNear", "levelOut"], 0.04],
  ["pose overlays", ["ghost", "refGhost", "orig", "trail"], 0.02],
];

// A storage stub that holds one serialized palette.
function stored(p: Partial<StagePalette>) {
  return { getItem: () => JSON.stringify({ ...DEFAULT_PALETTE, ...p }) } as unknown as Storage;
}
check("a saved palette split from the old default keeps skin distinct", loadPalette(stored({ skin: DEFAULT_PALETTE.body })).skin === DEFAULT_PALETTE.skin);
check("a saved palette with its own skin keeps it", loadPalette(stored({ skin: "#123456" })).skin === "#123456");

// Fault tolerance: storage can be blocked (reads throw) or full (writes
// throw). A colour choice must never crash the studio, and a save must say
// whether it landed instead of throwing mid-render.
const blocked = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("quota"); },
  removeItem: () => { throw new Error("blocked"); },
} as unknown as Storage;
check("blocked storage loads the defaults", keys.every((k) => loadPalette(blocked)[k] === DEFAULT_PALETTE[k]));
check("blocked storage holds no palette", hasPalette(blocked) === false);
check("a refused save reports false", savePalette(DEFAULT_PALETTE, blocked) === false);

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as unknown as Storage;
};
const roundtrip = mem();
check("a palette save round-trips", savePalette({ ...DEFAULT_PALETTE, com: "#123456" }, roundtrip) && loadPalette(roundtrip).com === "#123456");
// A deliberate skin equal to the body colour used to be read as the old
// collapsed default and silently reset on every reload.
check("a deliberate skin = body survives", savePalette({ ...DEFAULT_PALETTE, skin: DEFAULT_PALETTE.body }, roundtrip) && loadPalette(roundtrip).skin === DEFAULT_PALETTE.body);
roundtrip.setItem("bf.stageColors", "{not json");
check("corrupt storage loads the defaults", keys.every((k) => loadPalette(roundtrip)[k] === DEFAULT_PALETTE[k]));

check("preset ids unique", new Set(PALETTE_PRESETS.map((p) => p.id)).size === PALETTE_PRESETS.length);
check("presets are named and hinted", PALETTE_PRESETS.every((p) => p.name.length > 0 && p.hint.length > 0));
check("floor preset is the default", PALETTE_PRESETS[0]?.scheme === DEFAULT_PALETTE);
check("raw schemes are owned as unsolved", PALETTE_PRESETS.every((p) => findPreset(p.scheme)?.preset.id === p.id));

for (const bg of bgs) {
  const solved = PALETTE_PRESETS.map((p) => solvePreset(p, bg));
  check(`@ ${bg}: presets solve to distinct palettes`, new Set(solved.map((s) => JSON.stringify(s))).size === solved.length);
}

for (const p of PALETTE_PRESETS) {
  for (const bg of bgs) {
    const s = solvePreset(p, bg);
    check(`${p.id} @ ${bg}: every role clears its floor`, keys.every((k) => contrast(s[k], bg) >= contrastFloor(k)));
    check(`${p.id} @ ${bg}: solved colours are valid hex`, keys.every((k) => /^#[0-9a-f]{6}$/i.test(s[k])));
    check(`${p.id} @ ${bg}: findPreset owns it`, findPreset(s)?.preset.id === p.id);
    for (const [label, ks, gap] of groups) {
      const g = minGap([...new Set(ks.map((k) => s[k]))]);
      check(`${p.id} @ ${bg}: ${label} stay apart (${g.toFixed(3)} >= ${gap})`, g >= gap);
    }
  }
}

console.log(`${checks}/${checks} checks passed`);
