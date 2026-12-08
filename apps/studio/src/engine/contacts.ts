// Contacts in time: which limb is on the floor, frame by frame. A limb is a
// contact when its lowest target point is within the deck band, the same band
// the balance base and the deck guard use. Legacy draws one row per limb and
// fades the cell with the lift, so a hair above the floor reads lighter than a
// plant. A contact that slides is the tell of a fake plant: it is flagged
// once the contact point travels more than the skate threshold in a frame.

export type ContactLimb = { tips: string[] };
export const CONTACT_LIMBS: ContactLimb[] = [
  { tips: ["l_hand"] },
  { tips: ["r_hand"] },
  { tips: ["l_heel", "l_toe"] },
  { tips: ["r_heel", "r_toe"] },
];

export type ContactCell = { f: number; row: number; alpha: number; skate: boolean };

export function contactCells(
  keypoints: number[][][],
  joints: string[],
  opts: { deckZ?: number; skateMm?: number; fadeMm?: number } = {},
): ContactCell[] {
  const deckZ = opts.deckZ ?? 12;
  const skateMm = opts.skateMm ?? 2;
  const fadeMm = opts.fadeMm ?? 24;
  const idx = new Map(joints.map((n, i) => [n, i]));
  const rows = CONTACT_LIMBS.map((l) => l.tips.map((t) => idx.get(t)).filter((i): i is number => i !== undefined));
  const out: ContactCell[] = [];
  const n = keypoints.length;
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
  for (let f = 0; f < n; f++) {
    for (let k = 0; k < rows.length; k++) {
      const row = rows[k];
      if (!row.length) continue;
      const z = Math.min(...row.map((i) => keypoints[f]?.[i]?.[2] ?? Infinity));
      if (!(z <= deckZ)) continue;
      let skate = false;
      if (f + 1 < n && Math.min(...row.map((i) => keypoints[f + 1]?.[i]?.[2] ?? Infinity)) <= deckZ) {
        const p = mid(row, f);
        const q = mid(row, f + 1);
        skate = Math.hypot(q[0] - p[0], q[1] - p[1]) > skateMm;
      }
      out.push({ f, row: k, alpha: 1 - Math.max(z, 0) / fadeMm, skate });
    }
  }
  return out;
}
