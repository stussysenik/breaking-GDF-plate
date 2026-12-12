// The figurine: an editable point skeleton (a joint tree you can mold) kept in
// meters and Z-up, matching the Blender export. The stage works in mm, so the
// conversion happens at that seam, never here. Every operation is pure and
// returns a new figurine, so edits are undoable by keeping the old value.
import rigifyHuman from "../assets/rigify-human.json";
import { browserStore, readPref, removePref, writePref } from "./storage";

export type Vec3 = [number, number, number];
export type FigurinePoint = { name: string; parent: string | null; pos: Vec3 };
export type Figurine = { version: 1; source: string; points: FigurinePoint[] };

export type FigurineReport = {
  ok: boolean;
  errors: string[];
  facts: { points: number; roots: number; height: number; pairs: number; worstMirror: number };
};

// The core landmarks every figurine must keep (Rigify DEF names): the spine
// chain, head, both arms and legs. Fingers and face points are optional detail.
export const LANDMARKS = [
  "spine", "spine.003", "spine.006",
  "shoulder.L", "upper_arm.L", "forearm.L", "hand.L",
  "shoulder.R", "upper_arm.R", "forearm.R", "hand.R",
  "thigh.L", "shin.L", "foot.L", "toe.L",
  "thigh.R", "shin.R", "foot.R", "toe.R",
] as const;

export const MIN_HEIGHT = 1.4; // meters; a figurine outside this is not a human
export const MAX_HEIGHT = 2.1;
export const MIRROR_TOLERANCE = 0.001;

const STORE_KEY = "bf.figurine";

const isVec3 = (v: unknown): v is Vec3 =>
  Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === "number" && Number.isFinite(x));

export function parseFigurine(raw: unknown): { ok: true; figurine: Figurine } | { ok: false; reason: string } {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "figurine is not an object" };
  const r = raw as { version?: unknown; source?: unknown; points?: unknown; joints?: unknown };
  // A raw Blender export has no version and names the array "joints"; both
  // shapes parse so an export pastes in unchanged.
  if (r.version !== undefined && r.version !== 1) return { ok: false, reason: `unknown figurine version: ${String(r.version)}` };
  const rawPoints = Array.isArray(r.points) ? r.points : r.joints;
  if (!Array.isArray(rawPoints)) return { ok: false, reason: "figurine has no points" };
  const points: FigurinePoint[] = [];
  for (const p of rawPoints as unknown[]) {
    const q = p as { name?: unknown; parent?: unknown; pos?: unknown };
    if (typeof q.name !== "string" || !q.name) return { ok: false, reason: "point without a name" };
    if (q.parent !== null && typeof q.parent !== "string") return { ok: false, reason: `point ${q.name}: bad parent` };
    // Accept the Blender "head" field too, so an export pastes in unchanged.
    const pos = q.pos ?? (q as { head?: unknown }).head;
    if (!isVec3(pos)) return { ok: false, reason: `point ${q.name}: bad position` };
    points.push({ name: q.name, parent: q.parent, pos: [pos[0], pos[1], pos[2]] });
  }
  return { ok: true, figurine: { version: 1, source: typeof r.source === "string" ? r.source : "unknown", points } };
}

// The bundled Rigify human, parsed once. It is the default figurine until the
// owner saves an edited one.
let bundled: Figurine | null = null;
export function defaultFigurine(): Figurine {
  if (!bundled) {
    const parsed = parseFigurine(rigifyHuman);
    if (!parsed.ok) throw new Error(`bundled figurine is broken: ${parsed.reason}`);
    bundled = parsed.figurine;
  }
  return { ...bundled, points: bundled.points.map((p) => ({ ...p, pos: [...p.pos] as Vec3 })) };
}

export function validate(fig: Figurine): FigurineReport {
  const errors: string[] = [];
  const by = new Map(fig.points.map((p) => [p.name, p]));
  if (by.size !== fig.points.length) errors.push("duplicate point names");

  // 1. Tree validity: one root, no cycles, every parent resolves.
  const roots = fig.points.filter((p) => p.parent === null);
  if (roots.length !== 1) errors.push(`expected one root, found ${roots.length}`);
  for (const p of fig.points) {
    if (p.parent !== null && !by.has(p.parent)) errors.push(`point ${p.name}: parent ${p.parent} missing`);
    const seen = new Set<string>();
    let n: string | null = p.name;
    while (n) {
      if (seen.has(n)) { errors.push(`point ${p.name} is in a cycle`); break; }
      seen.add(n);
      n = by.get(n)?.parent ?? null;
    }
  }

  // 2. Landmark completeness.
  for (const name of LANDMARKS) if (!by.has(name)) errors.push(`landmark missing: ${name}`);

  // 3. Symmetry across X, on every L/R pair; the worst pair is reported.
  let pairs = 0;
  let worstMirror = 0;
  for (const p of fig.points) {
    if (!p.name.endsWith(".L")) continue;
    const other = by.get(`${p.name.slice(0, -2)}.R`);
    if (!other) continue;
    pairs++;
    const d = Math.hypot(p.pos[0] + other.pos[0], p.pos[1] - other.pos[1], p.pos[2] - other.pos[2]);
    worstMirror = Math.max(worstMirror, d);
  }
  if (worstMirror > MIRROR_TOLERANCE) errors.push(`asymmetric pair: worst mirror error ${worstMirror.toFixed(4)} m`);

  // 4. Proportion sanity: real bone lengths, human stature.
  const zs = fig.points.map((p) => p.pos[2]);
  const height = Math.max(...zs) - Math.min(...zs);
  if (height < MIN_HEIGHT || height > MAX_HEIGHT) errors.push(`height ${height.toFixed(2)} m outside [${MIN_HEIGHT}, ${MAX_HEIGHT}]`);
  for (const p of fig.points) {
    const parent = p.parent ? by.get(p.parent) : null;
    if (parent && Math.hypot(...p.pos.map((v, i) => v - parent.pos[i])) < 1e-6) errors.push(`zero-length bone: ${p.name}`);
  }

  return { ok: errors.length === 0, errors, facts: { points: fig.points.length, roots: roots.length, height, pairs, worstMirror } };
}

// --- edits: pure, refuse instead of producing a broken tree -----------------

function replace(fig: Figurine, name: string, next: FigurinePoint): Figurine | null {
  if (!fig.points.some((p) => p.name === name)) return null;
  return { ...fig, points: fig.points.map((p) => (p.name === name ? next : p)) };
}

export function nudge(fig: Figurine, name: string, axis: 0 | 1 | 2, delta: number): Figurine | null {
  const p = fig.points.find((q) => q.name === name);
  if (!p || !Number.isFinite(delta)) return null;
  const pos = [...p.pos] as Vec3;
  pos[axis] += delta;
  return replace(fig, name, { ...p, pos });
}

export function moveTo(fig: Figurine, name: string, pos: Vec3): Figurine | null {
  const p = fig.points.find((q) => q.name === name);
  if (!p || !isVec3(pos)) return null;
  return replace(fig, name, { ...p, pos: [pos[0], pos[1], pos[2]] });
}

// The L/R twin of a point, when one exists: `upper_arm.L` <-> `upper_arm.R`,
// and Rigify's `thigh.L.001` <-> `thigh.R.001` where the side sits mid-name.
export function mirrorName(fig: Figurine, name: string): string | null {
  const parts = name.split(".");
  const side = parts.findIndex((s) => s === "L" || s === "R");
  if (side < 0) return null;
  parts[side] = parts[side] === "L" ? "R" : "L";
  const twin = parts.join(".");
  return twin !== name && fig.points.some((p) => p.name === twin) ? twin : null;
}

// Mold with symmetry kept: the twin lands at the mirrored spot, so a single
// drag never trips the symmetry gate. Unpaired points just move.
export function moldTo(fig: Figurine, name: string, pos: Vec3, mirror = true): Figurine | null {
  const next = moveTo(fig, name, pos);
  if (!next || !mirror) return next;
  const twin = mirrorName(next, name);
  if (!twin) return next;
  const p = next.points.find((q) => q.name === name)!;
  return moveTo(next, twin, [-p.pos[0], p.pos[1], p.pos[2]]);
}

export function addPoint(fig: Figurine, name: string, parent: string | null, pos: Vec3): Figurine | null {
  if (!name || fig.points.some((p) => p.name === name) || !isVec3(pos)) return null;
  if (parent !== null && !fig.points.some((p) => p.name === parent)) return null;
  return { ...fig, points: [...fig.points, { name, parent, pos: [pos[0], pos[1], pos[2]] }] };
}

export function removePoint(fig: Figurine, name: string): Figurine | null {
  const p = fig.points.find((q) => q.name === name);
  if (!p || p.parent === null) return null; // the root is the anchor of the tree
  return {
    ...fig,
    points: fig.points.filter((q) => q.name !== name).map((q) => (q.parent === name ? { ...q, parent: p.parent } : q)),
  };
}

export function reparent(fig: Figurine, name: string, parent: string | null): Figurine | null {
  const p = fig.points.find((q) => q.name === name);
  if (!p || name === parent) return null;
  if (parent !== null && !fig.points.some((q) => q.name === parent)) return null;
  if (parent !== null) {
    const seen = new Set<string>();
    let n: string | null = parent;
    while (n) {
      if (n === name) return null; // would close a cycle
      if (seen.has(n)) return null;
      seen.add(n);
      n = fig.points.find((q) => q.name === n)?.parent ?? null;
    }
  }
  return replace(fig, name, { ...p, parent });
}

// --- persistence: the last saved figurine survives a reload ----------------

export function saveFigurine(fig: Figurine, s: Storage | null = browserStore()): boolean {
  const ok = writePref(STORE_KEY, JSON.stringify(fig), s);
  // Same-tab localStorage writes fire no storage event; the stage overlay
  // listens for this one so both surfaces always show the same figurine,
  // persisted or not.
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("bf:figurine", { detail: fig }));
  return ok;
}

export function loadFigurine(s: Storage | null = browserStore()): Figurine {
  const raw = readPref(STORE_KEY, s);
  if (raw) {
    try {
      const parsed = parseFigurine(JSON.parse(raw));
      if (parsed.ok && validate(parsed.figurine).ok) return parsed.figurine;
    } catch {
      // fall through to the bundled one; a broken save must not brick the studio
    }
  }
  return defaultFigurine();
}

export function resetFigurine(s: Storage | null = browserStore()): Figurine {
  removePref(STORE_KEY, s);
  return defaultFigurine();
}
