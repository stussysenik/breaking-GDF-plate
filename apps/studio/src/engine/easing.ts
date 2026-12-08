// Easing math, legacy parity with apps/web's EASES / hermiteAt / slope.
// Pure so the curves are checkable without WebGL.
export type EaseName = "smooth" | "linear" | "in" | "out";

// The default is smoothstep; the others sharpen or soften the arrival.
export const EASES: Record<EaseName, (t: number) => number> = {
  smooth: (t) => t * t * (3 - 2 * t),
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
};

export type CurveName = EaseName | "auto";
export type CurveMap = ReadonlyMap<number, CurveName>;

export function easeAt(name: EaseName | undefined, t: number): number {
  return (EASES[name ?? "smooth"] ?? EASES.smooth)(t);
}

// One in-between frame between keys a@fa and b@fb, joint by joint, the way the
// workbench tweens: a joint's own curve decides, "auto" is a C1 Hermite whose
// tangents come from the neighbouring keys, and everything else is its ease.
export function tweenPose(
  a: number[][],
  b: number[][],
  prev: number[][] | null,
  next: number[][] | null,
  fa: number,
  fb: number,
  prevFrame: number,
  nextFrame: number,
  frame: number,
  curves?: CurveMap,
): number[][] {
  const t = (frame - fa) / (fb - fa);
  const h = fb - fa;
  return a.map((pa, j) => {
    const pb = b[j] ?? pa;
    if (curves?.get(j) === "auto") {
      const ma = prev ? slope(prev[j] ?? pa, pb, prevFrame, fb) : slope(pa, pb, fa, fb);
      const mb = next ? slope(pa, next[j] ?? pb, fa, nextFrame) : slope(pa, pb, fa, fb);
      return hermiteAt(pa, pb, ma, mb, h, t);
    }
    const e = easeAt(curves?.get(j) as EaseName | undefined, t);
    return pa.map((v, ax) => v + (pb[ax] - v) * e);
  });
}

// Cubic Hermite basis: positions pa/pb with tangents ma/mb over span h at t.
export function hermiteAt(pa: number[], pb: number[], ma: number[], mb: number[], h: number, t: number): number[] {
  const t2 = t * t, t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  return [0, 1, 2].map((ax) => h00 * pa[ax] + h10 * h * ma[ax] + h01 * pb[ax] + h11 * h * mb[ax]);
}

// Non-uniform Catmull-Rom tangent between two keys.
export const slope = (a: number[], b: number[], ca: number, cb: number): number[] =>
  [0, 1, 2].map((ax) => (b[ax] - a[ax]) / (cb - ca));
