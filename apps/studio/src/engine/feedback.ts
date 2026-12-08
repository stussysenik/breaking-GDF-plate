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

export type FrameIndicators = {
  loadN: number;
  bw: number | null;
  muReq: number | null;
  mu: number;
  overMu: boolean;
  copMm: number | null;
  airborne: boolean;
};

// One frame, only recorded channels: summed normal load, body-weight ratio,
// friction demand against the limit, and the CoP vector magnitude. Missing
// channels stay null; nothing is interpolated or invented.
export function frameIndicators(opts: {
  force?: number[][][]; muReq?: number[]; dcop?: [number, number][]; frame: number; massKg?: number; friction?: number;
}): FrameIndicators | null {
  const f = Math.max(0, Math.floor(opts.frame));
  const fr = opts.force?.[f];
  const muRaw = opts.muReq?.[f];
  const cop = opts.dcop?.[f];
  if (!fr && muRaw == null && !cop) return null;
  let loadN = 0;
  for (const tile of fr || []) for (const cell of tile || []) loadN += +cell || 0;
  const mu = opts.friction ?? DEFAULT_FRICTION;
  const muReq = muRaw != null && Number.isFinite(+muRaw) ? +muRaw : null;
  const copMm = cop && cop.length >= 2 ? Math.hypot(+cop[0] || 0, +cop[1] || 0) : null;
  return {
    loadN: Math.round(loadN),
    bw: opts.massKg ? loadN / (opts.massKg * 9.81) : null,
    muReq,
    mu,
    overMu: muReq != null && muReq > mu,
    copMm: copMm != null ? Math.round(copMm * 10) / 10 : null,
    airborne: loadN === 0,
  };
}
