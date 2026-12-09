// The plate is sized from the neutral stance, never from a motion extreme: the
// stance's orthogonal projection onto the deck plane (z = 0) gives min/max in x
// and y, and a stated margin turns that into the side of the square plate.
// Frame 0 is today's neutral pose; a declared rest pose wins when a record
// carries one. Pure, so the stage and the facts panel read the same numbers.

export const FOOTPRINT_MARGIN_MM = 50;

export type Footprint = {
  source: "rest" | "frame0";
  min: [number, number];
  max: [number, number];
  spanMm: [number, number];
  centerMm: [number, number];
  sideMm: number;
};

export function neutralFootprint(
  keypoints: number[][][] | undefined,
  opts: { rest?: number[][] } = {},
): Footprint | null {
  const pose = opts.rest ?? keypoints?.[0];
  if (!pose?.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const j of pose) {
    const x = j?.[0], y = j?.[1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (minX === Infinity) return null;
  const spanX = maxX - minX, spanY = maxY - minY;
  return {
    source: opts.rest ? "rest" : "frame0",
    min: [minX, minY],
    max: [maxX, maxY],
    spanMm: [spanX, spanY],
    centerMm: [(minX + maxX) / 2, (minY + maxY) / 2],
    sideMm: Math.max(spanX, spanY) + 2 * FOOTPRINT_MARGIN_MM,
  };
}
