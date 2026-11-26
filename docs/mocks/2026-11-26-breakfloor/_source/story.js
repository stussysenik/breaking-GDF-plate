'use strict';
/* BREAKFLOOR — 13 Story frames, 1080 × 1920 each.
   Every line comes from cad_views.js (TechDraw projection of cad/BF-A-01.FCStd)
   except the three camera glyphs in frame 07 and the sensor dots, which are
   placed at the load-cell offsets from docs/blueprint/DESIGN.md.
   One noun per frame. No counter, no brand, no stat, no caption. */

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
  txt(x - 14, (y1 + y2) / 2, label, { size: 24, anchor: 'middle', rot: -90, cls: 'lbl', weight: 500 });
}
function shell(word) {
  txt(72, 332, word, { size: 92, weight: 500, ls: -.025 });
  line(72, 366, 1008, 366, 'thin');
}
function note(text, y = 1490) {
  txt(540, y, text, { size: 24, anchor: 'middle', fill: MUT, ls: .1 });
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
/* Structural lines only: the full Plan projection carries 1336 paths, most of
   them tiny cell details that turn to noise at story scale. */
const STRUCTURE = cadPaths('Plan').map(d => ({ d, b: bbox(d) }))
  .filter(o => o.b.w >= 25 || o.b.h >= 25).map(o => o.d);
/* Load-cell centres in Plan units: tile pitch 30, seat offset ±8.5 (±85 mm). */
function sensorDots(cx, cy, k, r = 6) {
  for (const tx of [-30, 0, 30]) for (const ty of [-30, 0, 30])
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const x = cx + (tx + sx * 8.5) * k, y = cy - (ty + sy * 8.5) * k;
      circ(x, y, r + 4, '', PAPER);
      circ(x, y, r, '', ACC);
    }
}

/* 01 — the whole floor ----------------------------------------------------- */
function p1() {
  shell('FLOOR');
  cadView('Isometric', 540, 1050, 4);
}

/* 02 — the plan ------------------------------------------------------------ */
function p2() {
  shell('PLAN');
  const k = 9, cx = 540, cy = 1020;
  rect(cx - 15 * k, cy - 15 * k, 30 * k, 30 * k, '', '#f0eee8');
  sCadGroup(STRUCTURE, cx, cy, k);
  line(133, 1460, 947, 1460, 'thin');
  sArrow(133, 1460, 180, 22, 8); sArrow(947, 1460, 0, 22, 8);
  txt(540, 1442, '904', { size: 26, anchor: 'middle', cls: 'lbl', weight: 500 });
}

/* 03 — one tile ------------------------------------------------------------ */
function p3() {
  shell('TILE');
  const k = 5.8, cx = 540, cy = 1010;
  cadView('Tile_Open', cx, cy, k);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = cx + sx * 62.5 * k, y = cy - sy * 42.5 * k;
    circ(x, y, 14, '', PAPER); circ(x, y, 10, '', ACC); circ(x, y, 4, '', ACC);
  }
  line(128, 1460, 952, 1460, 'thin');
  sArrow(128, 1460, 180, 22, 8); sArrow(952, 1460, 0, 22, 8);
  txt(540, 1442, '300', { size: 26, anchor: 'middle', cls: 'lbl', weight: 500 });
}

/* 04 — the stack ----------------------------------------------------------- */
function p4() {
  shell('STACK');
  const cy = 1040, k = 4.4, cx = 480;
  cadView('Section_A_A', cx, cy, k);
  sRule(cy - 31 * k, cy + 31 * k, 110, '124 mm');
  /* seven real thicknesses, drawn once at their proportional heights */
  const layers = [['RAIL', 40], ['FOOT', 24], ['BASE', 8], ['CELL', 32],
                  ['BUTTON', 8], ['TOP', 10], ['GRIP', 2]];
  const total = layers.reduce((a, r) => a + r[1], 0);
  let y = 600;
  layers.forEach((r, i) => {
    const h = 880 * r[1] / total;
    rect(940, y, 14, h, 'hair', i % 2 ? PAPER : '#e8e5de');
    txt(926, y + h / 2 + 7, String(i + 1), { size: 18, anchor: 'end', fill: MUT });
    y += h;
  });
  line(940, 600, 940, 1480, 'thin');
}

/* 05 — the cell ------------------------------------------------------------ */
function p5() {
  shell('CELL');
  cadView('Detail_C', 540, 1000, 7);
  sArrow(540, 480, 90, 60, 18, ACC);
  line(540, 480, 540, 560, 'acc');
  txt(566, 520, 'F', { size: 34, fill: ACC, weight: 500 });
  note('M03 · DYX-301');
}

/* 06 — the joint ----------------------------------------------------------- */
function p6() {
  shell('JOINT');
  const k = 6.5, cx = 540, cy = 1030;
  cadView('Detail_B', cx, cy, k);
  const a = cx - 12.5 * k, b = cx - 2.5 * k, y = 1460;
  line(a, 1360, a, y + 14, 'hair'); line(b, 1360, b, y + 14, 'hair');
  line(a, y, b, y, 'acc');
  sArrow(a, y, 180, 20, 8, ACC); sArrow(b, y, 0, 20, 8, ACC);
}

/* 07 — the eyes ------------------------------------------------------------ */
function p7() {
  shell('VISION');
  cadView('Isometric', 540, 1200, 2.6);
  const eyes = [[236, 640], [844, 640], [540, 532]];
  const corners = [[290, 1000], [790, 1000], [790, 1300], [290, 1300]];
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
  circ(540, 1200, 7, '', ACC);
  note('3 LiDAR iPHONES');
}

/* 08 — exploded stack, grouped by real layer band ------------------------- */
function p8() {
  shell('OPENED');
  const bands = [[11, 31], [-1, 11], [-5, -1], [-21, -5],
                 [-25, -21], [-30, -25], [-31, -30]];
  const labels = ['M08 RAIL', 'M06 FOOT', 'M02 BASE', 'M03 CELL',
                  'M03 BUTTON', 'M01 TOP', 'M07 GRIP'];
  const paths = cadPaths('Section_A_A').map(d => ({ d, b: bbox(d) }))
    .filter(o => o.b.h <= 22);
  const cy = 1410, k = 5, gap = 108;
  bands.forEach(([lo, hi], i) => {
    const ds = paths.filter(o => o.b.cy >= lo - .01 && o.b.cy <= hi + .01).map(o => o.d);
    sCadGroup(ds, 560, cy, k, 0, -i * gap);
    /* Paths keep their native y offset inside the group, so anchor the label
       to the band's own top edge rather than the group origin. */
    const top = Math.min(...ds.map(d => bbox(d).y0));
    txt(116, cy - i * gap + top * k - 14, labels[i], { size: 20, fill: MUT, weight: 500 });
  });
  line(560, 560, 560, 1470, 'hair');
}

/* 09 — exploded floor, grouped by real tile -------------------------------- */
function p9() {
  shell('APART');
  const k = 5.8, cx = 540, cy = 1030;
  rect(cx - 45.2 * k, cy - 45.2 * k, 90.4 * k, 90.4 * k, 'dash');
  const paths = cadPaths('Plan').map(d => ({ d, b: bbox(d) }))
    .filter(o => o.b.w <= 32 && o.b.h <= 32);
  /* CAD paths already sit at ±30 units; the extra separation is 10 units. */
  for (const o of paths) {
    const col = o.b.cx < -15 ? 0 : o.b.cx > 15 ? 2 : 1;
    const row = o.b.cy < -15 ? 0 : o.b.cy > 15 ? 2 : 1;
    sCadGroup([o.d], cx, cy, k, (col - 1) * 10 * k, -(row - 1) * 10 * k);
  }
}

/* 10 — the whole set, composed --------------------------------------------- */
function p10() {
  shell('TOGETHER');
  cadView('Isometric', 540, 800, 3.4);
  line(72, 1060, 140, 1060, 'acc');
  const panels = [
    { x: 72, view: 'Plan', k: 1.45, name: 'PLAN' },
    { x: 406, view: 'Section_A_A', k: 1.35, name: 'SECTION' },
    { x: 740, view: 'Detail_C', k: 1.1, name: 'CELL' }
  ];
  panels.forEach(p => {
    rect(p.x, 1110, 268, 260, 'hair', PAPER);
    cadView(p.view, p.x + 134, 1230, p.k);
    txt(p.x + 134, 1404, p.name, { size: 20, anchor: 'middle', fill: MUT, ls: .1 });
  });
}

/* 11 — where the sensors are ------------------------------------------------ */
function p11() {
  shell('SENSORS');
  const k = 8.4, cx = 540, cy = 990;
  sCadGroup(STRUCTURE, cx, cy, k);
  sensorDots(cx, cy, k, 6);
  note('36 DYX-301 · 4 PER TILE');
}

/* 12 — exploded parts, laid out with their BOM identities ------------------ */
function p12() {
  shell('PARTS');
  cadView('Isometric', 540, 700, 2.6);
  line(72, 980, 1008, 980, 'hair');
  const parts = [
    { x: 210, view: 'Tile_Open', k: 1.55, id: 'M01 / M02', name: 'TILE' },
    { x: 540, view: 'Detail_C', k: 1.5, id: 'M03', name: 'LOAD CELL' },
    { x: 870, view: 'Detail_B', k: 1.4, id: 'M07', name: 'JOINT' }
  ];
  parts.forEach(p => {
    rect(p.x - 152, 1050, 304, 300, 'hair', PAPER);
    cadView(p.view, p.x, 1190, p.k);
    txt(p.x, 1384, p.name, { size: 24, anchor: 'middle', weight: 500 });
    txt(p.x, 1420, p.id, { size: 20, anchor: 'middle', fill: MUT, ls: .08 });
  });
}

/* 13 — all four views with the sensor map, on one frame -------------------- */
function p13() {
  shell('ASSEMBLED');
  cadView('Isometric', 540, 820, 3);
  const panels = [
    { x: 72, view: 'Plan', k: 1.4, name: 'SENSORS', dots: true },
    { x: 406, view: 'Section_A_A', k: 1.35, name: 'SECTION' },
    { x: 740, view: 'Detail_C', k: 1.1, name: 'CELL' }
  ];
  panels.forEach(p => {
    rect(p.x, 1130, 268, 268, 'hair', PAPER);
    if (p.dots) {
      sCadGroup(STRUCTURE, p.x + 134, 1250, .95);
      sensorDots(p.x + 134, 1250, .95, 2.2);
    } else {
      cadView(p.view, p.x + 134, 1250, p.k);
    }
    txt(p.x + 134, 1428, p.name, { size: 19, anchor: 'middle', fill: MUT, ls: .06 });
  });
}

/* 14 — exploded assembly, one representative part per layer, leader callouts.
   Each layer is a real TechDraw projection of a solid from BF-A-01.FCStd;
   only the on-screen spacing is composed. */
function p14() {
  shell('EXPLODED');
  const k = 2;
  const place = {
    'M01 TOP': [540, 735], 'M02 BASE': [520, 1175],
    'M03 BUTTON': [560, 880], 'M03 CELL': [575, 975],
    'M06 FOOT': [540, 1315], 'M07 GRIP': [540, 500],
    'M08 BEARER': [540, 1395], 'M08 RAIL': [540, 1500]
  };
  const side = {
    'M01 TOP': 'R', 'M02 BASE': 'R', 'M03 BUTTON': 'R', 'M03 CELL': 'L',
    'M06 FOOT': 'L', 'M07 GRIP': 'L', 'M08 BEARER': 'R', 'M08 RAIL': 'L'
  };
  EXPLODED.forEach(L => {
    const [cx, cy] = place[L.label];
    const grp = g({ transform: `translate(${cx} ${cy}) scale(${k})`, class: 'cadview' });
    L.paths.forEach(d => mk('path', { d }, grp));
    const s = side[L.label], lx = s === 'L' ? 96 : 984;
    const ex = cx + (s === 'L' ? -L.bbox.x1 * k : L.bbox.x1 * k);
    const tx = ex + (s === 'L' ? -18 : 18);
    line(lx + (s === 'L' ? 8 : -8), cy, tx, cy, 'hair');
    circ(tx, cy, 3, '', ACC);
    txt(lx, cy - 12, L.label, { size: 22, anchor: s === 'L' ? 'start' : 'end', weight: 500, cls: 'lbl' });
  });
}

const frames = [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14];
frames[P - 1]();
