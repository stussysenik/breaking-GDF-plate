export type Mark = { i: number; kind: "mu" | "zero" };

// The friction limit bf reports when a record carries none; the same fallback the
// legacy workbench used, kept in one place so timeline and deck never disagree.
export const DEFAULT_FRICTION = 1.2;

// Derived from the record's real series only: a μ mark means mu_req strictly
// exceeded the friction limit at that frame, a zero mark means the summed tile
// forces were exactly 0 N. No per-frame support-failure flag is stored, so none
// is invented here.
export function deriveMarks(opts: { muReq?: number[]; force?: number[][][]; friction?: number }): Mark[] {
  const out: Mark[] = [];
  const mu = opts.friction ?? DEFAULT_FRICTION;
  (opts.muReq || []).forEach((v, i) => { if ((+v || 0) > mu) out.push({ i, kind: "mu" }); });
  (opts.force || []).forEach((fr, i) => {
    let sum = 0;
    for (const tile of fr) for (const cell of tile || []) sum += +cell || 0;
    if (sum === 0) out.push({ i, kind: "zero" });
  });
  return out;
}
