// Export the served record with the authored keys baked into its keypoints.
// The envelope is the same shape Import accepts ({ records: [...] }), so an
// export always round-trips. Frames outside the record or poses authored on a
// different rig are skipped by number, never remapped.
import type { RecordItem } from "../../../../packages/contracts/src/index";

export type BakeResult = { text: string; baked: number; skipped: number[] };

function asPoseRows(v: unknown): number[][][] | null {
  if (!Array.isArray(v) || v.length === 0) return null;
  for (const row of v) {
    if (!Array.isArray(row) || row.length === 0) return null;
    for (const q of row) {
      if (!Array.isArray(q) || q.length < 3 || q.slice(0, 3).some((n) => typeof n !== "number" || !Number.isFinite(n))) return null;
    }
  }
  return v as number[][][];
}

export function bakeKeys(record: RecordItem, keys: Map<number, number[][]>): BakeResult {
  const src = asPoseRows(record.keypoints);
  if (!src || !keys.size) return { text: JSON.stringify({ records: [record] }), baked: 0, skipped: [] };
  const out = src.map((row) => row.map((q) => q.slice()));
  let baked = 0;
  const skipped: number[] = [];
  for (const [f, pose] of [...keys].sort((a, b) => a[0] - b[0])) {
    if (!Number.isInteger(f) || f < 0 || f >= out.length || pose.length !== out[f].length) { skipped.push(f); continue; }
    out[f] = pose.map((q) => q.slice());
    baked++;
  }
  return { text: JSON.stringify({ records: [{ ...record, keypoints: out }] }), baked, skipped };
}
