export type Pt = [number, number];

// Andrew's monotone chain: convex hull, collinear points dropped.
export function hull2(pts: Pt[]): Pt[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Pt[] = [], up: Pt[] = [];
  for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop();
  return lo.concat(up).length ? lo.concat(up) : [p[0]];
}

export function closestOnSeg(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
  return [a[0] + t * dx, a[1] + t * dy];
}

// Mass-weighted centre of the joints, from the solver's Dempster fractions.
export function comOf(kp: number[][], massFraction?: number[]): number[] {
  const n = kp.length;
  let x = 0, y = 0, z = 0, wsum = 0;
  for (let i = 0; i < n; i++) {
    const w = massFraction?.[i] ?? 1 / n;
    x += (kp[i]?.[0] ?? 0) * w;
    y += (kp[i]?.[1] ?? 0) * w;
    z += (kp[i]?.[2] ?? 0) * w;
    wsum += w;
  }
  return [x / (wsum || 1), y / (wsum || 1), z / (wsum || 1)];
}

export type Support = { hull: Pt[]; edges: [Pt, Pt][]; margin: number; near: Pt };

// Balance is a 2D question: project contacts and COM onto the deck. A joint is a
// contact when its centre is within its own radius of the deck. Margin is the
// distance from the COM to the hull, negative once outside. Radii in mm.
export function support(com: number[], kp: number[][], joints: string[], jointR: Record<string, number>): Support | null {
  const pts: Pt[] = [];
  for (let i = 0; i < kp.length; i++) {
    const rad = jointR[joints[i] ?? ""] ?? 30;
    if ((kp[i]?.[2] ?? 0) < rad + 15) pts.push([kp[i][0], kp[i][1]]);
  }
  if (!pts.length) return null;
  const hull = hull2(pts);
  const c: Pt = [com[0], com[1]];
  const edges: [Pt, Pt][] = hull.length > 2 ? hull.map((p, i) => [p, hull[(i + 1) % hull.length]] as [Pt, Pt])
    : hull.length === 2 ? [[hull[0], hull[1]]] : [];
  let near = hull[0], margin = Math.hypot(c[0] - hull[0][0], c[1] - hull[0][1]);
  if (edges.length) {
    margin = Infinity;
    for (const [a, b] of edges) {
      const q = closestOnSeg(c, a, b), d = Math.hypot(c[0] - q[0], c[1] - q[1]);
      if (d < margin) { margin = d; near = q; }
    }
    const inside = hull.length > 2 && hull.every((a, i) => {
      const b = hull[(i + 1) % hull.length];
      return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0;
    });
    if (!inside) margin = -margin;
  } else margin = -margin;
  return { hull, edges, margin, near };
}
