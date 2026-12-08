// Movement recipes: a small, human-readable JSON that names joints instead of
// indices, so one movement can be written by hand, shared, and loaded onto any
// rig. A recipe is a movement layer, not a whole record: keys may name only the
// joints they move; the rest carry forward (from the loaded figure, then from
// key to key), and frames between keys interpolate linearly.
import type { RecordItem, Rig } from "../../../../packages/contracts/src/index";
import { buildNeutral, nextId, zeroForce, type MetaRecord } from "./authored";

export const RECIPE_FORMAT = "breakfloor.recipe";
export const RECIPE_VERSION = 1;

export type RecipeKey = { frame: number; pose: Record<string, number[]> };
export type Recipe = {
  format: typeof RECIPE_FORMAT;
  version: number;
  name: string;
  fps?: number;
  frames?: number;
  height_mm?: number;
  license?: string;
  tags?: string[];
  notes?: string;
  keys: RecipeKey[];
};

export type RecipeParse = { ok: true; recipe: Recipe } | { ok: false; error: string };
export type RecipeRecord = { ok: true; record: RecordItem } | { ok: false; error: string };

const triple = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((n) => typeof n === "number" && Number.isFinite(n));

const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;

// Unknown fields are dropped, never trusted: the recipe is rebuilt from what
// validated, so a typo cannot smuggle a half-parsed pose into the stage.
export function parseRecipe(text: string): RecipeParse {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: `JSON did not parse (${(e as Error).message})` };
  }
  const o = raw as Partial<Recipe> | null;
  if (!o || typeof o !== "object") return { ok: false, error: "recipe must be a JSON object" };
  if (o.format !== RECIPE_FORMAT) return { ok: false, error: `not a recipe: format is ${JSON.stringify(o.format)}, expected "${RECIPE_FORMAT}"` };
  if (o.version !== RECIPE_VERSION) return { ok: false, error: `unsupported recipe version ${JSON.stringify(o.version)} (this studio reads ${RECIPE_VERSION})` };
  if (!str(o.name)) return { ok: false, error: "recipe needs a name" };
  if (!Array.isArray(o.keys) || !o.keys.length) return { ok: false, error: "recipe needs at least one key" };
  if (o.keys.length > 10000) return { ok: false, error: "recipe has too many keys" };
  const keys: RecipeKey[] = [];
  for (const [i, k] of o.keys.entries()) {
    if (!k || typeof k !== "object") return { ok: false, error: `keys[${i}] is not an object` };
    if (!Number.isInteger(k.frame) || k.frame < 0) return { ok: false, error: `keys[${i}].frame must be a whole frame number` };
    if (!k.pose || typeof k.pose !== "object" || Array.isArray(k.pose)) return { ok: false, error: `keys[${i}].pose must be an object of joint -> [x, y, z]` };
    const pose: Record<string, number[]> = {};
    for (const [j, p] of Object.entries(k.pose)) {
      if (!triple(p)) return { ok: false, error: `keys[${i}].pose["${j}"] must be three finite numbers` };
      pose[j] = p.slice(0, 3);
    }
    keys.push({ frame: k.frame, pose });
  }
  keys.sort((a, b) => a.frame - b.frame);
  for (let i = 1; i < keys.length; i++) {
    if (keys[i].frame === keys[i - 1].frame) return { ok: false, error: `two keys share frame ${keys[i].frame}` };
  }
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0;
  return {
    ok: true,
    recipe: {
      format: RECIPE_FORMAT,
      version: RECIPE_VERSION,
      name: o.name,
      keys,
      ...(num(o.fps) ? { fps: o.fps } : {}),
      ...(num(o.frames) ? { frames: Math.round(o.frames as number) } : {}),
      ...(num(o.height_mm) ? { height_mm: o.height_mm } : {}),
      ...(str(o.license) ? { license: o.license } : {}),
      ...(Array.isArray(o.tags) ? { tags: o.tags.filter(str) } : {}),
      ...(str(o.notes) ? { notes: o.notes } : {}),
    },
  };
}

// Named poses -> dense indexed frames. A name the rig does not have is a
// refusal that lists it, never a silent zero.
export function recipeFrames(recipe: Recipe, joints: string[], start: number[][]): { ok: true; frames: number[][][] } | { ok: false; error: string } {
  const idx = new Map(joints.map((n, i) => [n, i]));
  const unknown = new Set<string>();
  for (const k of recipe.keys) for (const j of Object.keys(k.pose)) if (!idx.has(j)) unknown.add(j);
  if (unknown.size) return { ok: false, error: `unknown joint${unknown.size > 1 ? "s" : ""} ${[...unknown].map((j) => `"${j}"`).join(", ")} (rig has ${joints.length}: ${joints.join(", ")})` };
  if (!joints.length) return { ok: false, error: "no rig joints to map onto" };

  // Carry-forward merge: each key is the previous key with its own entries
  // replaced, so a key that moves one arm leaves the rest of the body alone.
  let cur = start.map((p) => p.slice(0, 3));
  const merged = recipe.keys.map((k) => {
    cur = cur.map((p) => p.slice());
    for (const [j, p] of Object.entries(k.pose)) cur[idx.get(j)!] = p.slice();
    return { frame: k.frame, pose: cur };
  });

  const last = merged[merged.length - 1].frame;
  const n = Math.max(recipe.frames ?? 0, last + 1);
  if (n > 100000) return { ok: false, error: `recipe asks for ${n} frames; the studio caps a recipe at 100000` };
  const frames: number[][][] = [];
  let seg = 0;
  for (let f = 0; f < n; f++) {
    while (seg < merged.length - 1 && merged[seg + 1].frame <= f) seg++;
    const a = merged[seg];
    const b = merged[Math.min(seg + 1, merged.length - 1)];
    const u = b.frame > a.frame ? Math.max(0, Math.min(1, (f - a.frame) / (b.frame - a.frame))) : 0;
    frames.push(a.pose.map((p, i) => p.map((v, k) => v + ((b.pose[i]?.[k] ?? v) - v) * u)));
  }
  return { ok: true, frames };
}

// The recipe as a real record: identity, licence and fps from the recipe where
// it says, everything else from the record it was loaded on. Keys-only, no
// physics claim: the gate says MOTION and the force is honestly zero.
export function recipeRecord(recipe: Recipe, rig: Rig, base: RecordItem, records: RecordItem[]): RecipeRecord {
  const basePose = (base.keypoints as number[][][] | undefined)?.[0] ?? rig.joints.map(() => [0, 0, 0]);
  const start = buildNeutral(rig.joints, rig.bones, basePose);
  const res = recipeFrames(recipe, rig.joints, start);
  if (!res.ok) return res;
  const frames = res.frames;
  const id = nextId(records, recipe.name.trim() || "Recipe");
  const force = zeroForce(base);
  const rec: MetaRecord = {
    id,
    name: id,
    tags: [...(recipe.tags ?? []), "authored"],
    fps: recipe.fps ?? base.fps ?? 30,
    frames: frames.length,
    height_mm: recipe.height_mm ?? base.height_mm,
    mass_kg: base.mass_kg,
    keypoints: frames,
    force: frames.map(() => force.map((f) => f.slice())),
    mu_req: frames.map(() => 0),
    gates: { gate1: { status: "MOTION", reason: "recipe · no physics for this move", numbers: {} } },
    meta: {
      source: "studio",
      authored: true,
      created: new Date().toISOString(),
      moves: [id],
      ...(recipe.license ? { license: recipe.license } : {}),
    },
  };
  return { ok: true, record: rec };
}

// The record back out as a recipe: authored keys when the studio has them
// (the real movement), else the record's first frame as one key. Every key is
// written whole, so the file stands alone.
export function recordToRecipe(r: RecordItem, joints: string[], keys: { frame: number; pose: number[][] }[] = []): Recipe {
  const kp = r.keypoints as number[][][] | undefined;
  const src = keys.length ? keys : kp?.length ? [{ frame: 0, pose: kp[0] }] : [];
  const named = src.map((k) => ({
    frame: k.frame,
    pose: Object.fromEntries(joints.map((n, i) => [n, (k.pose[i] ?? [0, 0, 0]).slice(0, 3)])),
  }));
  const lic = (r as MetaRecord).meta?.license;
  return {
    format: RECIPE_FORMAT,
    version: RECIPE_VERSION,
    name: r.name || r.id,
    keys: named,
    ...(r.fps ? { fps: r.fps } : {}),
    ...(r.height_mm ? { height_mm: r.height_mm } : {}),
    ...(typeof lic === "string" && lic ? { license: lic } : {}),
    tags: [...(r.tags ?? [])],
    notes: keys.length ? "Exported from authored keys; easing curves stay in the studio workspace." : "Single-frame recipe exported from the record's first frame.",
  };
}
