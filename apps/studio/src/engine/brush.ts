// Legacy brush: a posed frame eases into its neighbours instead of popping.
// Weight falls from 1 at the playhead to 0 just outside the brush,
// smoothstepped, so brush 0 is an exact edit. Pure: the radius is clamped to
// the legacy 0..30 and floored to an integer frame count.
export function brushWeights(brush: number): number[] {
  const b = Math.max(0, Math.min(30, Math.floor(brush) || 0));
  const w: number[] = [];
  for (let k = -b; k <= b; k++) {
    const t = 1 - Math.abs(k) / (b + 1);
    w.push(t * t * (3 - 2 * t));
  }
  return w;
}

// Frames the brush touches, clamped to the record, paired with their weight.
export function brushSpan(frame: number, last: number, brush: number): { f: number; w: number }[] {
  const ws = brushWeights(brush);
  const b = (ws.length - 1) / 2;
  const out: { f: number; w: number }[] = [];
  for (let k = -b; k <= b; k++) {
    const f = frame + k;
    if (f < 0 || f > last) continue;
    out.push({ f, w: ws[k + b] });
  }
  return out;
}
