'use strict';
/* BREAKFLOOR — 15 Story frames, 1080 × 1920 each.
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
  grp.setAttribute('style', `--lw:${Math.max(1.2, 0.45 * k).toFixed(2)}px`);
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
  cadView('Isometric', 540, 855, 3.3);
  const panels = [
    { x: 72,  view: 'Plan',        k: 3,   name: 'SENSORS', dots: true },
    { x: 390, view: 'Section_A_A', k: 1.5, name: 'SECTION' },
    { x: 708, view: 'Detail_C',    k: 2,   name: 'CELL' }
  ];
  panels.forEach(p => {
    rect(p.x, 1170, 300, 330, 'hair', PAPER);
    if (p.dots) {
      sCadGroup(STRUCTURE, p.x + 150, 1335, p.k);
      sensorDots(p.x + 150, 1335, p.k, 2.6);
    } else {
      cadView(p.view, p.x + 150, 1335, p.k);
    }
    txt(p.x + 150, 1542, p.name, { size: 21, anchor: 'middle', fill: MUT, ls: .06 });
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
    grp.setAttribute('style', `--lw:${Math.max(1.2, 0.45 * k).toFixed(2)}px`);
    L.paths.forEach(d => mk('path', { d }, grp));
    const s = side[L.label], lx = s === 'L' ? 96 : 984;
    const ex = cx + (s === 'L' ? -L.bbox.x1 * k : L.bbox.x1 * k);
    const tx = ex + (s === 'L' ? -18 : 18);
    line(lx + (s === 'L' ? 8 : -8), cy, tx, cy, 'hair');
    circ(tx, cy, 3, '', ACC);
    txt(lx, cy - 12, L.label, { size: 22, anchor: s === 'L' ? 'start' : 'end', weight: 500, cls: 'lbl' });
  });
}

/* 15 — assembly hologram. The same eight real B-rep layers, staged as a
   reticle-tracked build sequence. Small parts are enlarged for legibility;
   the ghost at the foot is the real isometric of the seated floor. */
function p15() {
  shell('ASSEMBLY');
  txt(540, 402, 'ASSEMBLE 01 → 08', { size: 18, anchor: 'middle', fill: MUT, ls: .14 });
  txt(72, 432, '157 SOLIDS', { size: 15, fill: MUT, ls: .12 });
  txt(1008, 432, '904 × 904 × 124', { size: 15, anchor: 'end', fill: MUT, ls: .12 });

  /* viewfinder corners */
  const corner = (x, y, sx, sy) => {
    line(x, y, x + 28 * sx, y, 'acc');
    line(x, y, x, y + 28 * sy, 'acc');
  };
  corner(72, 248, 1, 1); corner(1008, 248, -1, 1);
  corner(72, 1580, 1, -1); corner(1008, 1580, -1, -1);

  /* reticle — dashed rings, radial ticks, four oxide-red acquisition arcs */
  const R = g({ opacity: .6 });
  circ(540, 975, 350, 'hair', 'none', R).setAttribute('stroke-dasharray', '2 9');
  circ(540, 975, 150, 'hair', 'none', R).setAttribute('stroke-dasharray', '2 8');
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24, long = i % 4 === 0;
    const r0 = 352, r1 = long ? 368 : 360;
    line(540 + r0 * Math.cos(a), 975 + r0 * Math.sin(a),
         540 + r1 * Math.cos(a), 975 + r1 * Math.sin(a), 'hair', R);
  }
  for (const [a0, a1] of [[-102, -64], [-12, 26], [78, 116], [168, 206]]) {
    const pt = a => [540 + 350 * Math.cos(a * Math.PI / 180),
                     975 + 350 * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
    path(`M ${x0.toFixed(1)} ${y0.toFixed(1)} A 350 350 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`, 'acc', 'none', R);
  }

  /* build axis: one datum through every layer, arrowed in the build direction */
  const axis = line(540, 452, 540, 1436, 'hair');
  axis.setAttribute('stroke', MUT);
  axis.setAttribute('stroke-width', '1.6');
  axis.setAttribute('stroke-dasharray', '13 6 2 6');
  sArrow(540, 1436, 90, 18, 7, MUT);

  const stages = [
    { n: 8, id: 'M07', noun: 'GRIP',        spec: 'PU 60A · ×9',       y: 500,  side: 'L', k: 1.15 },
    { n: 7, id: 'M01', noun: 'TOP',         spec: '6061-T6 · ×9',      y: 620,  side: 'R', k: 1.12 },
    { n: 6, id: 'M03', noun: 'BUTTON',      spec: 'STAINLESS · ×36',   y: 740,  side: 'L', k: 4.6  },
    { n: 5, id: 'M03', noun: 'CELL',        spec: 'DYX-301 · ×36',     y: 860,  side: 'R', k: 2.2  },
    { n: 4, id: 'M02', noun: 'BASE',        spec: '6061-T6 · ×9',      y: 980,  side: 'L', k: 1.12 },
    { n: 3, id: 'M06', noun: 'FOOT',        spec: 'M10 · ×36',         y: 1100, side: 'R', k: 4.0  },
    { n: 2, id: 'M08', noun: 'BEARER',      spec: '60×40×2 · 6 OFF',   y: 1220, side: 'L', k: 2.0  },
    { n: 1, id: 'M08', noun: 'RAIL',        spec: '60×40×2 · 4 OFF',   y: 1340, side: 'R', k: 2.0  }
  ];
  /* explicit pairing keeps every callout on its own measured geometry */
  const order = ['M07 GRIP', 'M01 TOP', 'M03 BUTTON', 'M03 CELL',
                 'M02 BASE', 'M06 FOOT', 'M08 BEARER', 'M08 RAIL'];
  stages.forEach((st, i) => {
    const L = EXPLODED.find(x => x.label === order[i]);
    const cy = st.y, cx = 540;
    const w = (L.bbox.x1 - L.bbox.x0) * st.k;
    const h = (L.bbox.y1 - L.bbox.y0) * st.k;

    /* ground shadow gives the floating part depth */
    mk('ellipse', { cx, cy: cy + h / 2 + 7, rx: w * .42, ry: 5,
                    fill: '#e8e5de', opacity: .75 });

    /* targeting brackets around the part's measured envelope */
    const T = g({ opacity: .5 });
    const bx = cx - w / 2 - 10, by = cy - h / 2 - 10, t = 12;
    [[bx, by, 1, 1], [bx + w + 20, by, -1, 1],
     [bx, by + h + 20, 1, -1], [bx + w + 20, by + h + 20, -1, -1]]
      .forEach(([x, y, sx, sy]) => {
        line(x, y, x + t * sx, y, 'acc', T);
        line(x, y, x, y + t * sy, 'acc', T);
      });

    /* the real projected solid, bolder for the hero frame */
    const grp = g({ transform: `translate(${cx} ${cy}) scale(${st.k})`, class: 'cadview' });
    grp.setAttribute('style', `--lw:${Math.max(1.2, 0.85 * st.k).toFixed(2)}px`);
    L.paths.forEach(d => mk('path', { d }, grp));

    /* datum tick at the part's centre */
    line(cx - 8, cy, cx + 8, cy, 'hair', T);

    /* leader, numbered node, two-line callout */
    const left = st.side === 'L';
    const edge = cx + (left ? -w / 2 - 8 : w / 2 + 8);
    const bxN = left ? 328 : 752, tx = bxN + (left ? 18 : -18);
    line(tx, cy, edge, cy, 'hair');
    line(left ? 232 : 770, cy, left ? 310 : 874, cy, 'hair');
    circ(edge, cy, 3.4, '', ACC);
    circ(bxN, cy, 18, '', ACC);
    txt(bxN, cy + 6, String(st.n).padStart(2, '0'),
        { size: 17, anchor: 'middle', fill: PAPER, weight: 600 });
    const lx = left ? 84 : 996, an = left ? 'start' : 'end';
    txt(lx, cy - 4, st.id + ' ' + st.noun,
        { size: 21, anchor: an, weight: 500, cls: 'lbl' });
    txt(lx, cy + 20, st.spec,
        { size: 16, anchor: an, fill: MUT, ls: .08, cls: 'lbl' });
  });

  /* ghost of the seated floor — where all eight layers end up */
  const ghost = g({ opacity: .34 });
  const gi = g({ transform: 'translate(540 1480) scale(.62)', style: 'stroke-width:.55' }, ghost);
  gi.innerHTML = CAD['Isometric'];
  const gr = circ(540, 1480, 90, 'hair', 'none', ghost);
  gr.setAttribute('stroke-dasharray', '3 7');
  txt(660, 1474, 'SEATED', { size: 20, weight: 500 });
  txt(660, 1500, '904 × 904 · 124 mm', { size: 16, fill: MUT, ls: .08 });
}

const frames = [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15];
frames[P - 1]();
