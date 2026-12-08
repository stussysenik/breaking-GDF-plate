// Plant: a contact run that slides is snapped to the run's mean position, so
// the limb stops skating without being frozen to the first frame. Detection
// needs the whole run, so it works on evaluated frames; only key poses are
// editable, so each key inside a run gets that run's delta.
const CONTACT_Z = 12; // mm above the deck
const SKATE = 2; // mm of xy drift between consecutive frames

export type PlantDelta = { frame: number; delta: number[] };
export type PlantResult = { runs: number; keyDeltas: PlantDelta[] };

export function plantRuns(opts: {
  range: [number, number];
  z: (f: number) => number;
  pos: (f: number) => number[];
  keys: number[];
  contactZ?: number;
  skate?: number;
}): PlantResult {
  const [lo, hi] = opts.range;
  const { z, pos } = opts;
  const contactZ = opts.contactZ ?? CONTACT_Z;
  const skate = opts.skate ?? SKATE;
  const keySet = new Set(opts.keys.filter((k) => k >= lo && k <= hi));
  const keyDeltas: PlantDelta[] = [];
  let runs = 0;
  let f = lo;
  while (f <= hi) {
    if (!(z(f) <= contactZ)) { f++; continue; }
    let b = f;
    while (b + 1 <= hi && z(b + 1) <= contactZ) b++;
    let sliding = false;
    for (let k = f; k < b && !sliding; k++) {
      const p = pos(k);
      const q = pos(k + 1);
      sliding = Math.hypot(q[0] - p[0], q[1] - p[1]) > skate;
    }
    if (sliding) {
      const mean = [0, 1, 2].map((a) => {
        let s = 0;
        for (let k = f; k <= b; k++) s += pos(k)[a];
        return s / (b - f + 1);
      });
      for (let k = f; k <= b; k++) {
        if (!keySet.has(k)) continue;
        const p = pos(k);
        const delta = [0, 1, 2].map((a) => mean[a] - p[a]);
        if (delta.some((v) => Math.abs(v) > 1e-6)) keyDeltas.push({ frame: k, delta });
      }
      runs++;
    }
    f = b + 1;
  }
  return { runs, keyDeltas };
}
