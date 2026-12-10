// Muscle activation attribution: the record's force tiles are plate loads, not
// per-muscle forces, so each loaded tile is attributed to the nearest
// contacting limb and normalised into a share per limb. A proximity heuristic,
// never a measurement.
import { CONTACT_LIMBS, jointContacts } from "./contacts";
import { tileCentre } from "./deck";

export type LimbKey = "l_hand" | "r_hand" | "l_leg" | "r_leg";
export const LIMB_KEYS: LimbKey[] = ["l_hand", "r_hand", "l_leg", "r_leg"];
export type Activation = Record<LimbKey, number>;

// One key per CONTACT_LIMBS row, in row order.
const ROW_KEYS: LimbKey[] = ["l_hand", "r_hand", "l_leg", "r_leg"];

export function limbActivation(
  force: number[][] | undefined,
  keypoints: number[][],
  joints: string[],
  opts: { deckZ?: number; radius?: Record<string, number>; pitch?: number } = {},
): Activation {
  const out: Activation = { l_hand: 0, r_hand: 0, l_leg: 0, r_leg: 0 };
  if (!force?.length || !keypoints.length) return out;
  const touching = jointContacts([keypoints], joints, opts)[0] ?? new Set<number>();
  const idx = new Map(joints.map((n, i) => [n, i]));
  // A limb is a candidate only while one of its tips is on the deck; its
  // position is the mean of the touching tips.
  const limbs: { key: LimbKey; x: number; y: number }[] = [];
  CONTACT_LIMBS.forEach((limb, r) => {
    const tips = limb.tips.map((t) => idx.get(t)).filter((i): i is number => i !== undefined && touching.has(i));
    if (!tips.length) return;
    let x = 0, y = 0;
    for (const i of tips) { x += keypoints[i][0] / tips.length; y += keypoints[i][1] / tips.length; }
    limbs.push({ key: ROW_KEYS[r], x, y });
  });
  if (!limbs.length) return out;
  const acc: Activation = { l_hand: 0, r_hand: 0, l_leg: 0, r_leg: 0 };
  let total = 0;
  for (let t = 0; t < Math.min(9, force.length); t++) {
    const load = (force[t] as number[] | undefined)?.reduce((s, v) => s + (+v || 0), 0) ?? 0;
    if (!(load > 0)) continue;
    const [tx, ty] = tileCentre(t, opts.pitch);
    let best = limbs[0], bestD = Infinity;
    for (const l of limbs) {
      const d = (l.x - tx) ** 2 + (l.y - ty) ** 2;
      if (d < bestD) { bestD = d; best = l; }
    }
    acc[best.key] += load;
    total += load;
  }
  if (!(total > 0)) return out;
  for (const k of LIMB_KEYS) out[k] = acc[k] / total;
  return out;
}
