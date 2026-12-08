// Legacy curve panel projection (apps/web/index.html `curvePanel`): one
// shared scale across the three axes, 8% padding (at least 1 mm), y mapped
// into 2..98 of a 100-unit viewBox so the stroke never clips, x over the
// frame span, and the zero line only when the padded range straddles zero.
// The studio's poses are sparse, so only authored keys are plotted: no dense
// curve is claimed.
export type PlotScale = { lo: number; hi: number; zero: boolean };
export type PlotPoint = { frame: number; value: number };

export function plotScale(values: number[]): PlotScale {
  // No samples: an honest unit range, no padding to apply.
  if (!values.length) return { lo: -1, hi: 1, zero: true };
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = Math.max((hi - lo) * 0.08, 1);
  lo -= pad;
  hi += pad;
  return { lo, hi, zero: lo < 0 && hi > 0 };
}

export function plotX(frame: number, total: number): number {
  return (frame / Math.max(total - 1, 1)) * 100;
}

export function plotY(v: number, s: PlotScale): number {
  return 98 - ((v - s.lo) / (s.hi - s.lo)) * 96;
}

export function keyPath(points: PlotPoint[], total: number, s: PlotScale): string {
  return points
    .map((p) => `${plotX(p.frame, total).toFixed(3)},${plotY(p.value, s).toFixed(2)}`)
    .join(" ");
}
