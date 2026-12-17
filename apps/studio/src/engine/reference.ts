// Which clips may share one drawn pose. A pose is keyed by row index, so a
// reference is usable only when both sides describe the same joints in the
// same order: names decide when both declare them, row counts otherwise.

import type { RecordItem } from "../../../../packages/contracts/src/index";

type Clip = Pick<RecordItem, "joints" | "keypoints"> | null | undefined;

export function sameJointRows(a: Clip, b: Clip): boolean {
  const ja = a?.joints, jb = b?.joints;
  if (ja && jb && (ja.length !== jb.length || ja.some((n, i) => n !== jb[i]))) return false;
  const ra = (a?.keypoints as number[][][] | undefined)?.[0]?.length;
  const rb = (b?.keypoints as number[][][] | undefined)?.[0]?.length;
  return !ra || !rb || ra === rb;
}
