'use strict';
/* BREAKFLOOR — ten Instagram Story frames, 1080 × 1920 each.
   Every line comes from cad_views.js (TechDraw projection of cad/BF-A-01.FCStd)
   except the three camera glyphs in frame 07, which are schematic symbols. */

const P = Number(new URLSearchParams(location.search).get('p') || 1);
init(1080, 1920, 'story');

/* ---------- primitives tuned for a phone screen --------------------------- */
function sArrow(x, y, ang, len = 24, half = 9, fill = INK) {
  const r = ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  poly([[x, y],
    [x - len * c - half * s, y - len * s + half * c],
    [x - len * c + half * s, y - len * s - half * c]], '', fill);
}
function sRule(y1, y2, x, label) {
  line(x, y1, x, y2, 'thin');
  sArrow(x, y1, 270, 22, 8); sArrow(x, y2, 90, 22, 8);
  txt(x - 14, (y1 + y2) / 2, label, { size: 26, anchor: 'middle', rot: -90, cls: 'lbl', weight: 500 });
}
function shell(n, word, value, caption) {
  rect(72, 276, 10, 10, '', ACC);
  txt(96, 290, String(n).padStart(2, '0') + ' / 10', { size: 20, fill: MUT, ls: .17 });
  txt(1008, 290, 'BREAKFLOOR', { size: 20, fill: MUT, ls: .17, anchor: 'end' });
  txt(72, 392, word, { size: 92, weight: 500, ls: -.025 });
  line(72, 424, 1008, 424, 'thin');
  txt(540, 1496, value, { size: 124, anchor: 'middle', weight: 500, ls: -.035 });
  txt(540, 1560, caption, { size: 22, anchor: 'middle', fill: MUT, ls: .12 });
}

/* ---------- real TechDraw geometry, regrouped ----------------------------- */
function cadPaths(name) {
  return Array.from(CAD[name].matchAll(/<path[^>]*\bd="([^"]+)"/g), m => m[1]);
}
function bbox(d) {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n.length; i += 2) {
    x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]);
    y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]);
  }
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}
function sCadGroup(ds, cx, cy, k, dx = 0, dy = 0) {
  const grp = g({ transform: `translate(${cx + dx} ${cy + dy}) scale(${k})`, class: 'cadview' });
  ds.forEach(d => mk('path', { d }, grp));
  return grp;
}

/* 01 — the whole floor ----------------------------------------------------- */
function p1() {
  shell(1, 'FLOOR', '3 × 3', 'NINE TILES · ONE SURFACE');
  cadView('Isometric', 540, 960, 4);
  circ(540, 1412, 5, '', ACC);
}

/* 02 — the plan ------------------------------------------------------------ */
function p2() {
  shell(2, 'PLAN', '904', 'MILLIMETRES ACROSS');
  const k = 9, cx = 540, cy = 955;
  /* Structural lines only: the full projection carries 1336 paths, most of them
     tiny cell details that turn to noise at story scale. */
  const structure = cadPaths('Plan').map(d => ({ d, b: bbox(d) }))
    .filter(o => o.b.w >= 25 || o.b.h >= 25).map(o => o.d);
  rect(cx - 15 * k, cy - 15 * k, 30 * k, 30 * k, '', '#f0eee8');
  sCadGroup(structure, cx, cy, k);
  for (const gx of [-30, 0, 30]) for (const gy of [-30, 0, 30])
    circ(cx + gx * k, cy + gy * k, gx === 0 && gy === 0 ? 8 : 5, '', ACC);
  line(133, 1379, 947, 1379, 'thin');
  sArrow(133, 1379, 180, 22, 8); sArrow(947, 1379, 0, 22, 8);
  txt(540, 1360, '904', { size: 25, anchor: 'middle', cls: 'lbl', weight: 500 });
}

/* 03 — one tile ------------------------------------------------------------ */
function p3() {
  shell(3, 'TILE', '4', 'CELLS READ EVERY STEP');
  const k = 5.5, cx = 540, cy = 950;
  cadView('Tile_Open', cx, cy, k);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = cx + sx * 62.5 * k, y = cy - sy * 42.5 * k;
    circ(x, y, 14, '', PAPER); circ(x, y, 10, '', ACC); circ(x, y, 4, '', ACC);
  }
  line(128, 1372, 952, 1372, 'thin');
  sArrow(128, 1372, 180, 22, 8); sArrow(952, 1372, 0, 22, 8);
  txt(540, 1353, '300', { size: 25, anchor: 'middle', cls: 'lbl', weight: 500 });
}

/* 04 — the stack ----------------------------------------------------------- */
function p4() {
  shell(4, 'STACK', '124', 'MILLIMETRES FLOOR TO GRIP');
  const cy = 960, k = 5;
  cadView('Section_A_A', 540, cy, k);
  sRule(cy - 31 * k, cy + 31 * k, 132, '124 mm');
  /* proportional layer scale — seven real thicknesses, drawn once */
  const layers = [['RAIL', 40], ['FOOT', 24], ['BASE', 8], ['CELL', 32],
                  ['BUTTON', 8], ['TOP', 10], ['GRIP', 2]];
  const total = layers.reduce((a, r) => a + r[1], 0);
  let y = 500;
  layers.forEach((r, i) => {
    const h = 900 * r[1] / total;
    rect(986, y, 12, h, 'hair', i % 2 ? PAPER : '#e8e5de');
    txt(970, y + h / 2 + 7, String(i + 1), { size: 18, anchor: 'end', fill: MUT });
    y += h;
  });
  line(986, 500, 986, 1400, 'thin');
}

/* 05 — the cell ------------------------------------------------------------ */
function p5() {
  shell(5, 'CELL', '500', 'KILOGRAM SHEAR BEAM');
  cadView('Detail_C', 540, 950, 6.2);
  sArrow(540, 500, 90, 60, 18, ACC);
  line(540, 500, 540, 570, 'acc');
  txt(566, 536, 'F', { size: 34, fill: ACC, weight: 500 });
}

/* 06 — the joint ----------------------------------------------------------- */
function p6() {
  shell(6, 'JOINT', '2', 'MILLIMETRES · ONE-SIDE BOND');
  const k = 6.5, cx = 540, cy = 950;
  cadView('Detail_B', cx, cy, k);
  const a = cx - 12.5 * k, b = cx - 2.5 * k, y = 1380;
  line(a, 1290, a, y + 14, 'hair'); line(b, 1290, b, y + 14, 'hair');
  line(a, y, b, y, 'acc');
  sArrow(a, y, 180, 20, 8, ACC); sArrow(b, y, 0, 20, 8, ACC);
}

/* 07 — the eyes ------------------------------------------------------------ */
function p7() {
  shell(7, 'VISION', '3', 'LiDAR iPHONES · NO GENLOCK');
  cadView('Isometric', 540, 1130, 2.3);
  const eyes = [[236, 620], [844, 620], [540, 512]];
  const corners = [[290, 970], [790, 970], [790, 1290], [290, 1290]];
  for (const [x, y] of eyes) {
    rect(x - 34, y - 62, 68, 124, 'thin', PAPER);
    circ(x + 12, y - 36, 11, 'thin'); circ(x + 12, y - 36, 6, '', ACC);
    circ(x, y + 12, 16, 'hair');
  }
  for (const [i, [ex, ey]] of eyes.entries()) {
    const targets = i === 0 ? [corners[0], corners[3]]
      : i === 1 ? [corners[1], corners[2]]
      : [corners[0], corners[1]];
    targets.forEach(t => line(ex, ey + 62, t[0], t[1], 'dash'));
  }
  circ(540, 1130, 7, '', ACC);
}

/* 08 — exploded stack, grouped by real layer band -------------------------- */
function p8() {
  shell(8, 'OPENED', '7', 'LAYERS · IN ASSEMBLY ORDER');
  const bands = [[11, 31], [-1, 11], [-5, -1], [-21, -5],
                 [-25, -21], [-30, -25], [-31, -30]];
  const paths = cadPaths('Section_A_A').map(d => ({ d, b: bbox(d) }))
    .filter(o => o.b.h <= 22);
  const cy = 1220, k = 5, gap = 95;
  bands.forEach(([lo, hi], i) => {
    const ds = paths.filter(o => o.b.cy >= lo - .01 && o.b.cy <= hi + .01).map(o => o.d);
    sCadGroup(ds, 540, cy, k, 0, -i * gap);
    txt(1002, cy + ((lo + hi) / 2) * k - i * gap + 8, String(i + 1),
      { size: 22, anchor: 'end', fill: ACC, weight: 500 });
  });
  line(540, 560, 540, 1420, 'hair');
}

/* 09 — exploded floor, grouped by real tile -------------------------------- */
function p9() {
  shell(9, 'APART', '9', 'INDEPENDENT FORCE TILES');
  const k = 5.3, cx = 540, cy = 960;
  rect(cx - 45.2 * k, cy - 45.2 * k, 90.4 * k, 90.4 * k, 'dash');
  const paths = cadPaths('Plan').map(d => ({ d, b: bbox(d) }))
    .filter(o => o.b.w <= 32 && o.b.h <= 32);
  /* CAD paths already sit at their native tile centres (±30 units), so the
     extra separation is 40 − 30 = 10 units, not the full target pitch. */
  for (const o of paths) {
    const col = o.b.cx < -15 ? 0 : o.b.cx > 15 ? 2 : 1;
    const row = o.b.cy < -15 ? 0 : o.b.cy > 15 ? 2 : 1;
    sCadGroup([o.d], cx, cy, k, (col - 1) * 10 * k, -(row - 1) * 10 * k);
  }
}

/* 10 — the whole set, composed --------------------------------------------- */
function p10() {
  shell(10, 'TOGETHER', '3 × 3', 'NINE · THIRTY-SIX · THREE');
  cadView('Isometric', 540, 830, 3.2);
  line(72, 1110, 140, 1110, 'acc');
  const panels = [
    { x: 72, view: 'Plan', k: 1.45, n: '01' },
    { x: 406, view: 'Section_A_A', k: 1.35, n: '02' },
    { x: 740, view: 'Detail_C', k: 1.1, n: '03' }
  ];
  panels.forEach(p => {
    rect(p.x, 1130, 268, 260, 'hair', PAPER);
    cadView(p.view, p.x + 134, 1250, p.k);
    txt(p.x + 134, 1370, p.n, { size: 18, anchor: 'middle', fill: MUT, ls: .1 });
  });
}

[p1, p2, p3, p4, p5, p6, p7, p8, p9, p10][P - 1]();
