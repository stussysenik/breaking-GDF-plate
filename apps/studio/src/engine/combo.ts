// Combo building, legacy's buildCombo: the picked moves concatenated in order
// into one record. Keys rebase onto the joined timeline; curves are per joint
// name, so the last pick wins. Pure: each pick arrives with its stored edits.
import type { RecordItem } from "../../../../packages/contracts/src/index";
import { zeroForce, type MetaRecord } from "./authored";
import type { CurveEdit, KeyEdit } from "./edits";
import { browserStore, readPref, writePref } from "./storage";

export const COMBO_TAG = "combo";

// The queue survives a reload: it is only ids, so a stored value is trusted
// exactly as far as it reads back as a list of non-empty strings.
export const COMBO_KEY = "bf.combo";

export function parseCombo(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
}

export function loadCombo(s: Storage | null = browserStore()): string[] {
  try {
    const raw = readPref(COMBO_KEY, s);
    return raw ? parseCombo(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function saveCombo(ids: string[], s: Storage | null = browserStore()): boolean {
  return writePref(COMBO_KEY, JSON.stringify(ids), s);
}

export function comboLabel(ids: string[]): string {
  return `Combo · ${ids.join(" → ")}`;
}

export type ComboPick = { rec: RecordItem; keys: KeyEdit[]; curves: CurveEdit[] };

export type Combo = {
  id: string;
  rec: RecordItem;
  keys: KeyEdit[];
  curves: CurveEdit[];
  frames: number;
  seconds: number;
};

export type ComboResult = Combo | { error: string };

// Queue edits are pure list moves: an end move is a no-op (never wraps), a
// duplicate lands directly after its source. The queue is ids only.
export function movePick(ids: string[], i: number, delta: number): string[] {
  const j = i + delta;
  if (i < 0 || i >= ids.length || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function duplicatePick(ids: string[], i: number): string[] {
  if (ids[i] === undefined) return ids;
  const next = [...ids];
  next.splice(i + 1, 0, ids[i]);
  return next;
}

// Two moves minimum: a one-move combo is a copy with a worse name. The joined
// record claims no physics: its gate says the motion was concatenated.
export function buildCombo(picks: ComboPick[]): ComboResult {
  if (picks.length < 2) return { error: "pick at least two moves" };
  const ids = picks.map((p) => p.rec.id);
  const kp = picks.flatMap((p) =>
    ((p.rec.keypoints as number[][][] | undefined) ?? []).map((row) => row.map((q) => q.slice())),
  );
  if (!kp.length) return { error: "the picks have no keypoints" };
  const base = picks[0].rec;
  const force = picks.flatMap((p) => {
    const f = p.rec.force as number[][][] | undefined;
    const n = ((p.rec.keypoints as unknown[]) ?? []).length;
    return f?.length ? f : Array.from({ length: n }, () => zeroForce(p.rec));
  });
  const keys: KeyEdit[] = [];
  const curves = new Map<number, CurveEdit[1]>();
  let off = 0;
  for (const p of picks) {
    for (const k of p.keys) {
      if (kp[k.frame + off]) keys.push({ frame: k.frame + off, pose: k.pose.map((q) => q.slice()) });
    }
    for (const [j, c] of p.curves) curves.set(j, c);
    off += ((p.rec.keypoints as unknown[]) ?? []).length;
  }
  const id = comboLabel(ids);
  const license = picks.map((p) => (p.rec as MetaRecord).meta?.license).find((x): x is string => typeof x === "string" && !!x);
  const fps = base.fps || 30;
  const rec: MetaRecord = {
    id,
    name: id,
    tags: [...(base.tags ?? []), COMBO_TAG],
    fps,
    frames: kp.length,
    height_mm: base.height_mm,
    mass_kg: base.mass_kg,
    keypoints: kp,
    force,
    mu_req: kp.map(() => 0),
    gates: { gate1: { status: "MOTION", reason: "combo · concatenated motion", numbers: {} } },
    meta: {
      source: "studio",
      authored: true,
      created: new Date().toISOString(),
      moves: ids.slice(),
      ...(license ? { license } : {}),
    },
  };
  return { id, rec, keys, curves: [...curves], frames: kp.length, seconds: kp.length / fps };
}
