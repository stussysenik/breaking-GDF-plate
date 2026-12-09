// Contacts in time: which limb is on the floor, frame by frame. One definition
// decides contact - a joint's surface, its centre raised by its radius, within
// the deck band the balance base and the deck guard use - over the whole
// skeleton; the four limb rows are a view over that set. Legacy draws one row
// per limb and fades the cell with the lift, so a hair above the floor reads
// lighter than a plant. A contact that slides is the tell of a fake plant: it
// is flagged once the contact point travels more than the skate threshold in a
// frame.

export type ContactLimb = { tips: string[] };
export const CONTACT_LIMBS: ContactLimb[] = [
  { tips: ["l_hand"] },
  { tips: ["r_hand"] },
  { tips: ["l_heel", "l_toe"] },
  { tips: ["r_heel", "r_toe"] },
];

export type ContactCell = { f: number; row: number; alpha: number; skate: boolean };
export type ContactOptions = {
  deckZ?: number;
  skateMm?: number;
  fadeMm?: number;
  radius?: Record<string, number>;
};

// Every joint touching the deck, frame by frame. A knee, a hip or the head is a
// contact here even though no limb row names it; the rows below are a summary
// of this set, never a second test.
export function jointContacts(
  keypoints: number[][][],
  joints: string[],
  opts: ContactOptions = {},
): Set<number>[] {
  const deckZ = opts.deckZ ?? 12;
  const radius = opts.radius ?? {};
  const out: Set<number>[] = [];
  for (let f = 0; f < keypoints.length; f++) {
    const touching = new Set<number>();
    for (let i = 0; i < joints.length; i++) {
      const z = keypoints[f]?.[i]?.[2];
      if (z !== undefined && z - (radius[joints[i]] ?? 0) <= deckZ) touching.add(i);
    }
    out.push(touching);
  }
  return out;
}

export function contactCells(
  keypoints: number[][][],
  joints: string[],
  opts: ContactOptions = {},
): ContactCell[] {
  const skateMm = opts.skateMm ?? 2;
  const fadeMm = opts.fadeMm ?? 24;
  const radius = opts.radius ?? {};
  const idx = new Map(joints.map((n, i) => [n, i]));
  const rows = CONTACT_LIMBS.map((l) => l.tips.map((t) => idx.get(t)).filter((i): i is number => i !== undefined));
  // The ground-plane midpoint of a row: a sliding plant moves it sideways,
  // where a height-only test would see nothing.
  const mid = (row: number[], f: number): [number, number] => {
    let x = 0;
    let y = 0;
    for (const i of row) {
      x += keypoints[f][i][0] / row.length;
      y += keypoints[f][i][1] / row.length;
    }
    return [x, y];
  };
  // Height of the row's contact surface above the deck, mm.
  const surface = (row: number[], f: number): number =>
    Math.min(...row.map((i) => (keypoints[f]?.[i]?.[2] ?? Infinity) - (radius[joints[i]] ?? 0)));
  const touching = jointContacts(keypoints, joints, opts);
  const out: ContactCell[] = [];
  const n = keypoints.length;
  for (let f = 0; f < n; f++) {
    for (let k = 0; k < rows.length; k++) {
      const row = rows[k];
      if (!row.length) continue;
      if (!row.some((i) => touching[f].has(i))) continue;
      let skate = false;
      if (f + 1 < n && row.some((i) => touching[f + 1].has(i))) {
        const p = mid(row, f);
        const q = mid(row, f + 1);
        skate = Math.hypot(q[0] - p[0], q[1] - p[1]) > skateMm;
      }
      out.push({ f, row: k, alpha: 1 - Math.max(surface(row, f), 0) / fadeMm, skate });
    }
  }
  return out;
}
