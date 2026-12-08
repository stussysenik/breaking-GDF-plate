// Legacy japply: the x/y/z inputs set one joint at once, as a single edit.
// Pure so the refusal rules run headless: non-finite input refuses the whole
// apply, and a delta that is already zero is a no-op (no empty undo step).
export function jointDelta(current: number[] | null | undefined, want: number[]): number[] | null {
  if (!current || want.length < 3) return null;
  const w = want.slice(0, 3);
  if (w.some((v) => !Number.isFinite(v))) return null;
  const d = w.map((v, i) => v - (current[i] || 0));
  return d.some((v) => Math.abs(v) > 1e-9) ? d : null;
}
