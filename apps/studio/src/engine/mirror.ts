// Left/right mirror, pure: joints pair by name (l_ ↔ r_), the paired rows
// swap and every x is negated. Unpaired joints keep their row and still flip x.
export type Frames = Map<number, number[][]>;

// The mirror partner of every joint index: l/r by name, itself when unpaired.
// Exported so keys and easing can travel with a mirrored move.
export function mirrorPartners(names: string[]): number[] {
  const idx = new Map(names.map((n, i) => [n, i]));
  const pair = (n: string) => (n.startsWith("l_") ? "r_" + n.slice(2) : n.startsWith("r_") ? "l_" + n.slice(2) : n);
  return names.map((n, i) => idx.get(pair(n)) ?? i);
}

export function mirrorPose(pose: number[][], names: string[]): number[][] {
  const out = pose.map((q) => q.slice());
  const partners = mirrorPartners(names);
  for (let i = 0; i < out.length; i++) {
    const j = partners[i];
    if (j > i) { const t = out[i]; out[i] = out[j]; out[j] = t; }
  }
  for (const q of out) q[0] = -(q[0] || 0);
  return out;
}

export function mirrorKeys(keys: Frames, names: string[]): Frames {
  return new Map([...keys].sort((a, b) => a[0] - b[0]).map(([f, p]) => [f, mirrorPose(p, names)]));
}
