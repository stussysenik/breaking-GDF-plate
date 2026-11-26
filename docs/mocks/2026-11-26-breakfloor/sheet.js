'use strict';
/* ============================================================================
   BF-A-01 — BREAKFLOOR 3×3 — GENERAL ARRANGEMENT
   A1 sheet, 841 × 594 mm, drawn in millimetres.
   Every view derives from the constants in §1. Edit there, re-render, verify.
   ========================================================================== */

const NS = 'http://www.w3.org/2000/svg';
const svg = document.getElementById('sheet');
svg.setAttribute('viewBox', '0 0 841 594');

const INK = '#17181a', MUT = '#6f6f68', ACC = '#a6402c', PAPER = '#fbfaf7';
const FONT = '"Helvetica Neue",Helvetica,Arial,sans-serif';

/* ---------- primitives ---------------------------------------------------- */
function mk(n, a) {
  const e = document.createElementNS(NS, n);
  for (const k in a) e.setAttribute(k, a[k]);
  svg.appendChild(e);
  return e;
}
const line = (x1, y1, x2, y2, cls = 'thin') => mk('line', { x1, y1, x2, y2, class: cls });
const rect = (x, y, w, h, cls = 'thin', fill = 'none') => mk('rect', { x, y, width: w, height: h, class: cls, fill });
const poly = (pts, cls = 'thin', fill = 'none') =>
  mk('polygon', { points: pts.map(p => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' '), class: cls, fill });
const path = (d, cls = 'thin', fill = 'none') => mk('path', { d, class: cls, fill });
const circ = (cx, cy, r, cls = 'thin', fill = 'none') => mk('circle', { cx, cy, r, class: cls, fill });

function cadView(name, cx, cy, o = {}) {
  const g = mk('g', { class: 'cadview', transform: `translate(${cx} ${cy})` });
  g.innerHTML = CAD[name];
  return g;
}

function text(x, y, s, o = {}) {
  const e = mk('text', { x, y, 'font-size': o.size || 2.7, 'text-anchor': o.anchor || 'start', fill: o.fill || INK });
  if (o.weight) e.setAttribute('font-weight', o.weight);
  if (o.ls) e.setAttribute('letter-spacing', o.ls);
  if (o.rot) e.setAttribute('transform', `rotate(${o.rot} ${x} ${y})`);
  if (o.cls) e.setAttribute('class', o.cls);
  if (o.style) e.setAttribute('style', o.style);
  e.textContent = s;
  return e;
}

function arrow(x, y, ang, sc = 1) {
  const l = 2.3 * sc, w = .62 * sc, r = ang * Math.PI / 180;
  poly([[x, y],
        [x - l * Math.cos(r) - w * Math.sin(r), y - l * Math.sin(r) + w * Math.cos(r)],
        [x - l * Math.cos(r) + w * Math.sin(r), y - l * Math.sin(r) - w * Math.cos(r)]], '', INK);
}

function dimH(x1, x2, y, label, o = {}) {
  const { from, size = 2.7, ext = 1.8, gap = 1.2 } = o;
  if (from !== undefined) {
    const d = y > from ? 1 : -1;
    line(x1, from + d * gap, x1, y + d * ext, 'thin');
    line(x2, from + d * gap, x2, y + d * ext, 'thin');
  }
  line(x1, y, x2, y, 'thin');
  arrow(x1, y, 180); arrow(x2, y, 0);
  text((x1 + x2) / 2, y - 1.05, label, { size, anchor: 'middle', cls: 'lbl' });
}

function dimV(y1, y2, x, label, o = {}) {
  const { from, size = 2.7, ext = 1.8, gap = 1.2 } = o;
  if (from !== undefined) {
    const d = x > from ? 1 : -1;
    line(from + d * gap, y1, x + d * ext, y1, 'thin');
    line(from + d * gap, y2, x + d * ext, y2, 'thin');
  }
  line(x, y1, x, y2, 'thin');
  arrow(x, y1, 270); arrow(x, y2, 90);
  text(x - 1.05, (y1 + y2) / 2, label, { size, anchor: 'middle', rot: -90, cls: 'lbl' });
}

function leader(pts, tx, ty, label, o = {}) {
  path('M' + pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L'), 'thin');
  circ(pts[0][0], pts[0][1], .45, '', INK);
  text(tx, ty, label, { size: o.size || 2.4, anchor: o.anchor || 'start', cls: 'lbl', weight: o.weight });
}

function balloon(n, x, y, tx, ty) {
  line(x, y + 3.2, tx, ty, 'thin');
  circ(tx, ty, .55, '', INK);
  circ(x, y, 3.3, 'thin', PAPER);
  text(x, y + 1.05, String(n), { size: 2.8, anchor: 'middle', weight: 500 });
}

function datum(bx, by, letter, tx, ty, ang) {
  rect(bx, by, 5, 5, 'thin', PAPER);
  text(bx + 2.5, by + 3.55, letter, { size: 2.9, anchor: 'middle', weight: 500 });
  line(bx + 2.5, by + (by < ty ? 5 : 0), tx, ty, 'thin');
  const r = ang * Math.PI / 180;
  poly([[tx, ty],
        [tx - 2.1 * Math.cos(r) - 1.0 * Math.sin(r), ty - 2.1 * Math.sin(r) + 1.0 * Math.cos(r)],
        [tx - 2.1 * Math.cos(r) + 1.0 * Math.sin(r), ty - 2.1 * Math.sin(r) - 1.0 * Math.cos(r)]], '', INK);
}

function breakLine(x, y1, y2, amp = 1.3) {
  let d = `M${x} ${y1}`;
  const n = Math.round((y2 - y1) / 4);
  for (let i = 1; i <= n; i++) {
    const y = y1 + i * (y2 - y1) / n;
    d += `L${x + (i % 2 ? amp : -amp)} ${y}`;
  }
  d += `L${x} ${y2}`;
  path(d, 'thin');
}

/* ---------- §1 model ------------------------------------------------------ */
const M = {
  tile: 300, gap: 2, deck: 904,
  cellL: 130, cellW: 32, cellH: 32,
  cellY: 85, loadX: 125, footX: 135, footY: 85,
  plateT: 10, gripT: 2, buttonH: 8, baseT: 8, footH: 24, rail: 40, railW: 60,
  z: { floor: 0, railTop: 40, footTop: 64, baseTop: 72, cellTop: 104, buttonTop: 112, plateTop: 122, deckTop: 124 }
};

/* ============================================================================
   0. SHEET FRAME, ZONES, TITLE BLOCK
   ========================================================================== */
function sheetFrame() {
  rect(20, 10, 811, 574, 'frame');

  const x0 = 20, x1 = 831, y0 = 10, y1 = 584;
  const cols = 8, rows = 6;

  for (let i = 0; i <= cols; i++) {
    const x = x0 + i * (x1 - x0) / cols;
    line(x, y0, x, y0 - 3, 'hair');
    line(x, y1, x, y1 + 3, 'hair');
    if (i < cols) {
      text(x + (x1 - x0) / cols / 2, y0 - 1.4, String(i + 1), { size: 2.1, anchor: 'middle', fill: MUT });
      text(x + (x1 - x0) / cols / 2, y1 + 5.4, String(i + 1), { size: 2.1, anchor: 'middle', fill: MUT });
    }
  }
  for (let i = 0; i <= rows; i++) {
    const y = y0 + i * (y1 - y0) / rows;
    line(x0, y, x0 - 3, y, 'hair');
    line(x1, y, x1 + 3, y, 'hair');
    if (i < rows) {
      const L = String.fromCharCode(65 + i);
      text(x0 - 1.8, y + (y1 - y0) / rows / 2 + 1, L, { size: 2.1, anchor: 'middle', fill: MUT });
      text(x1 + 1.8, y + (y1 - y0) / rows / 2 + 1, L, { size: 2.1, anchor: 'middle', fill: MUT });
    }
  }

  // centring marks
  line(420.5, 0, 420.5, 6, 'thick');
  line(420.5, 588, 420.5, 594, 'thick');
  line(0, 297, 6, 297, 'thick');
  line(835, 297, 841, 297, 'thick');
}

function header() {
  text(24, 26.5, 'BREAKFLOOR 3×3', { size: 7.4, weight: 500, ls: .04 });
  text(24, 32.6, 'INSTRUMENTED FORCE FLOOR — GENERAL ARRANGEMENT', { size: 2.7, fill: MUT, ls: .16 });
  text(831, 21.5, 'BF-A-01', { size: 3.4, weight: 600, anchor: 'end' });
  text(831, 27, 'REV A  ·  SHEET 1/1', { size: 2.3, fill: MUT, anchor: 'end', ls: .12 });

  text(24, 38.5, 'SCOPE', { size: 2.1, fill: MUT, ls: .18, weight: 500 });
  text(42, 38.5, 'nine 300 mm force tiles · 36 channels at 1 kHz · three LiDAR iPhones at 60 Hz', { size: 2.55 });
  text(24, 44, 'PURPOSE', { size: 2.1, fill: MUT, ls: .18, weight: 500 });
  text(42, 44, 'measure ground reaction force and centre of pressure of breaking (bboy/bgirl) movement;', { size: 2.55 });
  text(42, 47.5, 'build the first normative breaking force dataset', { size: 2.55 });
  line(20, 50, 831, 50, 'hair');
}

function titleBlock() {
  const x = 651, y = 504, w = 180, h = 80;

  rect(x, y, w, h, 'frame');
  line(x, y + 20, x + w, y + 20, 'thin');
  line(x, y + 38, x + w, y + 38, 'thin');
  line(x, y + 56, x + w, y + 56, 'thin');
  line(x, y + 68, x + w, y + 68, 'thin');

  // company
  rect(x + 4, y + 4, 12, 12, 'thin', INK);
  text(x + 10, y + 11.6, 'BF', { size: 4.2, anchor: 'middle', weight: 600, fill: PAPER });
  text(x + 19, y + 8.4, 'BREAKFLOOR', { size: 2.9, weight: 600, ls: .12 });
  text(x + 19, y + 13, 'OPEN INSTRUMENTATION', { size: 1.85, fill: MUT, ls: .12 });

  text(x + w - 4, y + 5.6, 'DRAWING No.', { size: 1.75, anchor: 'end', fill: MUT, ls: .12 });
  text(x + w - 4, y + 14.6, 'BF-A-01', { size: 5.2, anchor: 'end', weight: 600, ls: .02 });
  text(x + w - 4, y + 18.2, 'REV  A', { size: 2.2, anchor: 'end', fill: MUT, ls: .12 });

  // title
  text(x + 4, y + 24.6, 'TITLE', { size: 1.75, fill: MUT, ls: .14 });
  text(x + 4, y + 31.4, '3×3 FORCE FLOOR', { size: 4.3, weight: 500, ls: .02 });
  text(x + 4, y + 36.2, 'MECHANICAL, SENSOR & SYSTEM LAYOUT', { size: 2.05, fill: MUT, ls: .08 });

  // drawn / date / checked
  line(x + 62, y + 38, x + 62, y + 56, 'thin');
  line(x + 122, y + 38, x + 122, y + 56, 'thin');
  const lab = (lx, ly, s) => text(lx, ly, s, { size: 1.7, fill: MUT, ls: .12 });
  lab(x + 4, y + 42.4, 'DRAWN');
  text(x + 4, y + 48.2, 'S. SENIK', { size: 2.5 });
  lab(x + 66, y + 42.4, 'DATE');
  text(x + 66, y + 48.2, '2026-11-26', { size: 2.5 });
  lab(x + 126, y + 42.4, 'CHECKED');
  text(x + 126, y + 48.2, '—', { size: 2.5 });

  // scale / units / mass / sheet
  line(x + 44, y + 56, x + 44, y + 68, 'thin');
  line(x + 74, y + 56, x + 74, y + 68, 'thin');
  line(x + 122, y + 56, x + 122, y + 68, 'thin');
  lab(x + 4, y + 60.2, 'SCALE');
  text(x + 4, y + 65.6, 'AS NOTED', { size: 2.4 });
  lab(x + 48, y + 60.2, 'UNITS');
  text(x + 48, y + 65.6, 'mm', { size: 2.4 });
  lab(x + 78, y + 60.2, 'MASS');
  text(x + 78, y + 65.6, '83.4 kg', { size: 2.4 });
  lab(x + 126, y + 60.2, 'SHEET');
  text(x + 126, y + 65.6, '1 OF 1', { size: 2.4 });

  // material / finish / rev + projection
  lab(x + 4, y + 72.2, 'MATERIAL');
  text(x + 4, y + 77.2, 'SEE PARTS LIST', { size: 2.2 });
  lab(x + 60, y + 72.2, 'FINISH');
  text(x + 60, y + 77.2, 'SEE NOTES', { size: 2.2 });
  lab(x + 104, y + 72.2, 'REV');
  text(x + 104, y + 78.2, 'A', { size: 4.4, weight: 600 });

  // first-angle projection symbol
  const sx = x + 128, sy = y + 75;
  poly([[sx, sy - 1.6], [sx + 6, sy - 3.4], [sx + 6, sy + 3.4], [sx, sy + 1.6]], 'thin');
  circ(sx + 13, sy, 4.2, 'thin');
  circ(sx + 13, sy, 1.8, 'thin');
  text(x + w - 2, y + 72.2, 'FIRST ANGLE', { size: 1.5, anchor: 'end', fill: MUT, ls: .08 });
}

function revisionBlock() {
  const x = 651, y = 486, w = 180;
  rect(x, y, w, 18, 'thin');
  line(x, y + 6, x + w, y + 6, 'thin');
  line(x + 12, y, x + 12, y + 18, 'thin');
  line(x + 38, y, x + 38, y + 18, 'thin');
  line(x + 148, y, x + 148, y + 18, 'thin');
  text(x + 4, y + 4.2, 'REV', { size: 1.7, fill: MUT, ls: .1 });
  text(x + 16, y + 4.2, 'DATE', { size: 1.7, fill: MUT, ls: .1 });
  text(x + 42, y + 4.2, 'DESCRIPTION', { size: 1.7, fill: MUT, ls: .1 });
  text(x + 152, y + 4.2, 'BY', { size: 1.7, fill: MUT, ls: .1 });
  text(x + 4, y + 14.4, 'A', { size: 2.6, weight: 600 });
  text(x + 16, y + 14.4, '2026-11-26', { size: 2.2 });
  text(x + 42, y + 14.4, 'INITIAL ISSUE', { size: 2.2 });
  text(x + 152, y + 14.4, 'SS', { size: 2.2 });
}

/* ============================================================================
   1. PLAN 1:10
   ========================================================================== */
const PL = { cx: 95, cy: 110, s: .1 };
const px = x => PL.cx + x * PL.s;
const py = y => PL.cy - y * PL.s;

function plan() {
  text(24, 58, 'PLAN', { size: 3.6, weight: 500, ls: .14 });
  text(24, 62.4, 'SCALE 1:10', { size: 2.1, fill: MUT, ls: .1 });

  cadView('Plan', PL.cx, PL.cy);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const cx = px(i * 302), cy = py(j * 302);
      text(cx - 13.2, cy - 11.4, `T${i + 2}${j + 2}`, { size: 2.0, fill: MUT, ls: .06 });
    }
  }

  // section A-A
  const yy = py(85);
  line(px(-452), yy, px(452), yy, 'chain');
  line(px(-452), yy - 3, px(-452), yy + 3, 'thick');
  line(px(452), yy - 3, px(452), yy + 3, 'thick');
  arrow(px(-452), yy, -90); arrow(px(452), yy, -90);
  text(px(-452) - 3, yy + 1, 'A', { size: 3.2, anchor: 'end' });
  text(px(452) + 3, yy + 1, 'A', { size: 3.2 });

  // dimensions
  dimH(px(-452), px(452), 166, '904', { from: py(-452), size: 2.8 });

  // datums
  datum(126, 50.5, 'A', px(302), py(452), 90);
  datum(36, 96, 'B', px(-452), py(0), 0);
  datum(141, 168, 'C', px(452), py(-452), -90);

  // legend
  const lx = 150, ly = 76;
  text(lx, ly, 'DECK', { size: 2.2, weight: 500 });
  text(lx + 26, ly, '904 × 904', { size: 2.2 });
  text(lx, ly + 7, 'TILE', { size: 2.2, weight: 500 });
  text(lx + 26, ly + 7, '300 × 300 · 9 OFF', { size: 2.2 });
  text(lx, ly + 14, 'GAP', { size: 2.2, weight: 500 });
  text(lx + 26, ly + 14, '2 (TYP)', { size: 2.2 });
  text(lx, ly + 21, 'CELLS', { size: 2.2, weight: 500 });
  text(lx + 26, ly + 21, '4 PER TILE', { size: 2.2 });
  text(lx, ly + 28, 'LOAD PT', { size: 2.2, weight: 500 });
  text(lx + 26, ly + 28, '±125, ±85', { size: 2.2 });
  text(lx, ly + 35, 'MASS', { size: 2.2, weight: 500 });
  text(lx + 26, ly + 35, '83.4 kg', { size: 2.2 });
  line(lx, ly + 40, lx + 55, ly + 40, 'hair');
  text(lx, ly + 45, 'DATUM A', { size: 2.0, fill: MUT });
  text(lx, ly + 50, 'WALKING SURFACE', { size: 2.0, fill: MUT });
  text(lx, ly + 57, 'DATUM B / C', { size: 2.0, fill: MUT });
  text(lx, ly + 62, 'TILE EDGES', { size: 2.0, fill: MUT });
}

/* ============================================================================
   2. SECTION A-A 1:2
   ========================================================================== */
const SC = { ox: 590, oy: 196, s: .5 };
const SX = x => SC.ox + x * SC.s;
const SZ = z => SC.oy - z * SC.s;

function section() {
  text(480, 92, 'SECTION A-A', { size: 3.6, weight: 500, ls: .14 });
  text(480, 96.4, 'SCALE 1:2  ·  TILE JOINT AT y = +85', { size: 2.1, fill: MUT, ls: .08 });

  const y = z => SZ(z);

  // hatch fills sit behind the CAD line work
  rect(SX(-181), y(40), 362 * SC.s, 40 * SC.s, '', 'url(#hAl)');
  for (const [a, b] of [[-181, -152], [-150, 150], [152, 181]]) {
    rect(SX(a), y(72), (b - a) * SC.s, 8 * SC.s, '', 'url(#hAl2)');
    rect(SX(a), y(122), (b - a) * SC.s, 10 * SC.s, '', 'url(#hAl)');
    rect(SX(a), y(124), (b - a) * SC.s, 2 * SC.s, '', 'url(#hPU)');
  }
  for (const [a, b] of [[-150, -20], [20, 150]])
    rect(SX(a), y(104), (b - a) * SC.s, 32 * SC.s, '', 'url(#hSteel)');
  for (const x of [-125, 125])
    rect(SX(x - 10), y(112), 20 * SC.s, 8 * SC.s, '', 'url(#hSteel)');
  for (const x of [-151, 151])
    rect(SX(x - 1), y(124), 2 * SC.s, 12 * SC.s, '', 'url(#hRub)');

  cadView('Section_A_A', SC.ox, 165);

  // tile dimension
  dimH(SX(-150), SX(150), 130, '300', { from: y(124), size: 2.8 });

  // overall height
  dimV(y(124), y(0), 690, '124', { from: SX(181), size: 2.8 });

  // balloons (right column)
  balloon(1, 697, 132, SX(181) - 1, y(118));
  balloon(5, 697, 140, SX(125) + 3, y(108));
  balloon(3, 697, 148, SX(150) - 1, y(88));
  balloon(2, 697, 156, SX(181) - 1, y(68));
  balloon(6, 697, 166, SX(167) + 2, y(55));
  balloon(8, 697, 176, SX(181) - 1, y(20));

  // gap note
  leader([[SX(151), y(126)], [SX(151) + 6, 126], [SX(151) + 6, 120]], SX(151) + 7.5, 119.4, '2 GAP');

  // load path
  text(480, 214, 'LOAD PATH', { size: 2.0, fill: MUT, ls: .16, weight: 500 });
  text(480, 219.4, 'GRIP → TOP PLATE → BUTTON → CELL → BASE PLATE → FOOT → BEARER → RAIL → FLOOR', { size: 2.25 });
  text(480, 225.6, 'FOUR FEET PER TILE AT ±135, ±85, ON 60 × 40 BEARERS. CELLS AT ±125, ±85.', { size: 2.25, fill: MUT });

  stackTable();
}

function stackTable() {
  const x = 480, y = 240;
  text(x, y, 'STACK-UP', { size: 2.0, fill: MUT, ls: .16, weight: 500 });
  text(x, y + 4.4, 'LYR', { size: 1.6, fill: MUT, ls: .06 });
  text(x + 60, y, 't', { size: 1.8, fill: MUT, anchor: 'middle' });
  text(x + 96, y, 'z', { size: 1.8, fill: MUT, anchor: 'middle' });
  line(x, y + 1.6, x + 220, y + 1.6, 'hair');

  const rows = [
    ['7', 'GRIP', '2', '122–124'],
    ['6', 'TOP PLATE', '10', '112–122'],
    ['5', 'LOAD BUTTON', '8', '104–112'],
    ['4', 'LOAD CELL', '32', '72–104'],
    ['3', 'BASE PLATE', '8', '64–72'],
    ['2', 'FOOT', '24', '40–64'],
    ['1', 'FRAME RAIL', '40', '0–40']
  ];
  rows.forEach((r, i) => {
    const yy = y + 7 + i * 5.6;
    text(x, yy, r[0], { size: 2.1, fill: MUT });
    text(x + 6, yy, r[1], { size: 2.3 });
    text(x + 60, yy, r[2], { size: 2.3, anchor: 'middle' });
    text(x + 96, yy, r[3], { size: 2.1, fill: MUT, anchor: 'middle' });
  });
  const yy = y + 7 + 7 * 5.6;
  line(x, yy - 3.6, x + 120, yy - 3.6, 'hair');
  text(x + 6, yy, 'TOTAL', { size: 2.3, weight: 500 });
  text(x + 60, yy, '124', { size: 2.5, anchor: 'middle', weight: 500 });
}

/* ============================================================================
   3. TILE PLAN 1:2
   ========================================================================== */
const TP = { cx: 105, cy: 282, s: .5 };
const tx = x => TP.cx + x * TP.s;
const ty = y => TP.cy - y * TP.s;

function tilePlan() {
  text(24, 192, 'TILE PLAN', { size: 3.6, weight: 500, ls: .14 });
  text(24, 196.4, 'SCALE 1:2  ·  TOP PLATE REMOVED', { size: 2.1, fill: MUT, ls: .08 });

  cadView('Tile_Open', TP.cx, TP.cy);
  line(tx(-150), ty(0), tx(150), ty(0), 'chain');
  line(tx(0), ty(-150), tx(0), ty(150), 'chain');
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const lx = tx(sx * M.loadX), ly = ty(sy * M.cellY);
    circ(lx, ly, .7, '', INK);
  }

  // dimensions
  dimH(tx(-150), tx(150), 200, '300', { from: ty(150), size: 2.8 });
  dimH(tx(-125), tx(125), 368, '250', { from: ty(-150), size: 2.6 });
  dimH(tx(-135), tx(135), 376, '270', { from: ty(-150), size: 2.6 });
  dimV(ty(85), ty(-85), 20, '170', { from: tx(-150), size: 2.6 });
  dimV(ty(16), ty(-16), 192, '32', { from: tx(150), size: 2.6 });
  text(tx(-85), ty(-85) - 4, '130', { size: 2.5, anchor: 'middle' });

  // datum
  datum(30, 360, 'A', tx(-150), ty(-150), -90);

  // CoP
  text(24, 392, 'CENTRE OF PRESSURE', { size: 2.0, fill: MUT, ls: .14, weight: 500 });
  text(24, 397.6, 'CoPx = Σ Fi xi / Σ Fi', { size: 2.3 });
  text(24, 402.4, 'CoPy = Σ Fi yi / Σ Fi', { size: 2.3 });
  text(24, 407.2, 'Fz = Σ Fi   Mx = Σ Fi yi   My = Σ Fi xi', { size: 2.1, fill: MUT });

  // cell schedule
  const sx0 = 122, sy0 = 392;
  text(sx0, sy0, 'CELL SCHEDULE', { size: 2.0, fill: MUT, ls: .14, weight: 500 });
  const head = ['ID', 'x', 'y', 'CH'];
  head.forEach((h, i) => text(sx0 + i * 17, sy0 + 5.6, h, { size: 1.9, fill: MUT }));
  line(sx0, sy0 + 6.6, sx0 + 62, sy0 + 6.6, 'hair');
  const rows = [['C1', '+125', '+85', '1'], ['C2', '−125', '+85', '2'], ['C3', '−125', '−85', '3'], ['C4', '+125', '−85', '4']];
  rows.forEach((r, i) => {
    const yy = sy0 + 11.4 + i * 5.2;
    r.forEach((c, j) => text(sx0 + j * 17, yy, c, { size: 2.1, fill: j === 0 ? INK : MUT }));
  });

  // GD&T
  fcf(24, 418, ['flat', '0.10']);
  text(50, 422.2, 'BASE PLATE FLATNESS', { size: 1.9, fill: MUT });
}

function fcf(x, y, cells) {
  const h = 5, widths = [6, 14, 6];
  let cx = x;
  cells.forEach((c, i) => {
    const w = i === 0 ? 6 : (i === 1 ? 14 : 6);
    rect(cx, y, w, h, 'thin');
    if (i === 0) {
      if (c === 'flat') {
        line(cx + 1.6, y + 3.8, cx + 4.4, y + 1.2, 'thin');
        line(cx + 2.4, y + 4.4, cx + 5.2, y + 1.8, 'thin');
      }
      if (c === 'perp') {
        line(cx + 1.5, y + 3.8, cx + 4.5, y + 3.8, 'thin');
        line(cx + 3, y + 1.2, cx + 3, y + 3.8, 'thin');
      }
    } else {
      text(cx + w / 2, y + 3.7, c, { size: 2.2, anchor: 'middle' });
    }
    cx += w;
  });
}

/* ============================================================================
   4. DETAIL B 5:1 — EDGE JOINT
   ========================================================================== */
function detailB() {
  text(215, 306, 'DETAIL B', { size: 3.6, weight: 500, ls: .14 });
  text(215, 310.4, 'SCALE 5:1  ·  TILE EDGE JOINT', { size: 2.1, fill: MUT, ls: .08 });

  const X = x => 285 + (x - 152.5) * 5;
  const Y = z => 365 - (z - 115) * 5;

  rect(X(138), Y(122), 12 * 5, 10 * 5, '', 'url(#hAl)');
  rect(X(152), Y(122), 10 * 5, 10 * 5, '', 'url(#hAl)');
  rect(X(138), Y(124), 12 * 5, 2 * 5, '', 'url(#hPU)');
  rect(X(152), Y(124), 10 * 5, 2 * 5, '', 'url(#hPU)');
  rect(X(150), Y(124), 2 * 5, 12 * 5, '', 'url(#hRub)');

  cadView('Detail_B', 285, 365);
  rect(215, 385, 137, 50, '', PAPER);

  // gap dimension
  dimH(X(150), X(152), 322, '2', { from: Y(124), size: 2.5 });

  // plate + grip
  dimV(Y(122), Y(112), 216, '10', { from: X(138), size: 2.5 });
  dimV(Y(124), Y(122), 216, '2', { from: X(138), size: 2.5 });

  // strip depth
  dimV(Y(124), Y(112), 352, '12', { from: X(162), size: 2.5 });

  // leaders
  leader([[X(151), Y(116)], [X(151) + 14, 356], [X(151) + 24, 356]], 322, 355, 'EPDM 2 × 12');
  text(322, 359.4, 'BONDED ONE SIDE', { size: 2.0, fill: MUT });

  leader([[X(150.4), Y(121.7)], [X(150.4) - 12, 336], [X(150.4) - 22, 336]], 258, 335, '0.5 × 45°');

  text(215, 430, 'NOTES', { size: 2.0, fill: MUT, ls: .14, weight: 500 });
  text(215, 435.4, 'GAP 2 ±0.2 (TYP). PLATES MAY DEFLECT', { size: 2.1 });
  text(215, 440.2, 'INDEPENDENTLY; STRIP BONDS ONE SIDE.', { size: 2.1 });
  text(215, 445, 'SURFACE Ra 1.6 ON WALKING FACES.', { size: 2.1 });

  // surface finish
  finish(330, 330, 'Ra 1.6');
}

function finish(x, y, label) {
  path(`M${x} ${y}L${x + 2.4} ${y + 3.6}L${x + 6.4} ${y - 4.4}`, 'thin');
  line(x + 2.4, y + 3.6, x + 8, y + 3.6, 'thin');
  text(x + 9.5, y + 4.4, label, { size: 1.9, fill: MUT });
}

/* ============================================================================
   5. DETAIL C 2:1 — CELL INTERFACE
   ========================================================================== */
function detailC() {
  text(360, 306, 'DETAIL C', { size: 3.6, weight: 500, ls: .14 });
  text(360, 310.4, 'SCALE 2:1  ·  CELL LOAD INTERFACE', { size: 2.1, fill: MUT, ls: .08 });

  const X = x => 425 + (x - 125) * 2;
  const Y = z => 385 - (z - 95) * 2;

  rect(X(95), Y(72), 60 * 2, 8 * 2, '', 'url(#hAl2)');
  rect(X(95), Y(104), 55 * 2, 32 * 2, '', 'url(#hSteel)');
  rect(X(95), Y(122), 60 * 2, 10 * 2, '', 'url(#hAl)');
  rect(X(95), Y(124), 60 * 2, 2 * 2, '', 'url(#hPU)');

  cadView('Detail_C', 425, 385);

  // dims
  dimV(Y(104), Y(72), 364, '32', { from: X(95), size: 2.5 });
  dimV(Y(112), Y(104), 486, '8', { from: X(155), size: 2.5 });
  dimV(Y(122), Y(112), 486, '10', { from: X(155), size: 2.5 });

  // leaders
  leader([[X(125), Y(108)], [X(125) + 18, 400], [X(125) + 28, 400]], 438, 399, 'Ø24 SPHERICAL', { anchor: 'end' });
  leader([[X(125), Y(118)], [X(125) + 14, 384], [X(125) + 24, 384]], 438, 383, 'M12 × 1.75', { anchor: 'end' });
  // GD&T
  fcf(360, 458, ['perp', '0.10', 'A']);
  text(392, 462.2, 'STUD TO DATUM A', { size: 1.9, fill: MUT });

  text(360, 472, 'M12 TORQUE PER DATASHEET — VERIFY · LOCTITE 243', { size: 1.9, fill: MUT });
}

/* ============================================================================
   6. ISOMETRIC
   ========================================================================== */
const IS = { s: .163, ox: 342.6, oy: 149.9 };
const ip = (x, y, z) => [IS.ox + (x - y) * .866 * IS.s, IS.oy + ((x + y) * .5 - z) * IS.s];

const F = { top: '#f4f2ed', right: '#e7e4dd', left: '#dbd7cf', steel: '#d6d2c9', steelR: '#c6c1b7', steelL: '#b8b3a9' };

function ibox(x0, y0, z0, x1, y1, z1, ft, fr, fl) {
  const a = ip(x0, y0, z1), b = ip(x1, y0, z1), c = ip(x1, y1, z1), d = ip(x0, y1, z1);
  const e = ip(x1, y0, z0), f = ip(x1, y1, z0), g = ip(x0, y1, z0);
  poly([a, b, c, d], 'thin', ft);
  poly([b, e, f, c], 'thin', fr);
  poly([d, c, f, g], 'thin', fl);
}

function iso() {
  text(215, 54, 'ISOMETRIC', { size: 3.6, weight: 500, ls: .14 });
  text(215, 58.4, 'NOT TO SCALE  ·  B-REP PROJECTION FROM BF-A-01.FCSTD', { size: 2.1, fill: MUT, ls: .08 });

  cadView('Isometric', IS.ox, IS.oy);
  text(232, 228, '9 × 300 mm TILES · 36 CELLS · 36 FEET', { size: 2.1, fill: MUT });

  // north / axes
  const ox = 232, oy = 214;
  line(ox, oy, ox + 12, oy, 'thin');
  line(ox, oy, ox - 6, oy + 10, 'thin');
  line(ox, oy, ox, oy - 10, 'thin');
  text(ox + 13, oy + .9, 'X', { size: 2.1, fill: MUT });
  text(ox - 8, oy + 11.6, 'Y', { size: 2.1, fill: MUT, anchor: 'end' });
  text(ox - 1.2, oy - 11.4, 'Z', { size: 2.1, fill: MUT, anchor: 'end' });
}

/* ============================================================================
   7. VISION RIG 1:50
   ========================================================================== */
const RP = { cx: 765, cy: 120, s: .02 };
const rx = x => RP.cx + x * RP.s;
const ry = y => RP.cy - y * RP.s;

function rig() {
  text(710, 54, 'VISION RIG', { size: 3.6, weight: 500, ls: .14 });
  text(710, 58.4, 'SCALE 1:50  ·  PLAN', { size: 2.1, fill: MUT, ls: .08 });

  rect(rx(-452), ry(452), 904 * RP.s, 904 * RP.s, 'thin');
  line(rx(-452), ry(0), rx(452), ry(0), 'chain');
  line(rx(0), ry(-452), rx(0), ry(452), 'chain');
  circ(rx(0), ry(0), .8, '', INK);

  const cams = [
    { n: 'C1', x: 1556, y: -1556, r: 2200, h: 1500 },
    { n: 'C2', x: 1556, y: 1556, r: 2200, h: 1500 },
    { n: 'C3', x: 2600, y: 0, r: 2600, h: 2300 }
  ];

  for (const c of cams) {
    const cx = rx(c.x), cy = ry(c.y);
    line(cx, cy, rx(0), ry(0), 'dash');
    // frustum edges
    line(cx, cy, rx(-452), ry(-452), 'hair');
    line(cx, cy, rx(452), ry(-452), 'hair');
    line(cx, cy, rx(-452), ry(452), 'hair');
    line(cx, cy, rx(452), ry(452), 'hair');
    // camera glyph
    const ang = Math.atan2(ry(0) - cy, rx(0) - cx);
    const s = 3.6;
    poly([[cx + Math.cos(ang) * s, cy + Math.sin(ang) * s],
          [cx + Math.cos(ang + 2.5) * s, cy + Math.sin(ang + 2.5) * s],
          [cx + Math.cos(ang - 2.5) * s, cy + Math.sin(ang - 2.5) * s]], 'thin', INK);
    text(cx, cy - 3.4, c.n, { size: 2.2, anchor: 'middle', weight: 500 });
  }

  text(710, 168, 'C1   −45°   2.2 m   1.5 m', { size: 2.15 });
  text(710, 173, 'C2   +45°   2.2 m   1.5 m', { size: 2.15 });
  text(710, 178, 'C3     0°   2.6 m   2.3 m', { size: 2.15 });
  text(710, 184, 'LiDAR 60 Hz · depth 30 Hz', { size: 2.0, fill: MUT });
  text(710, 189, 'aim at (0, 0, 600)', { size: 2.0, fill: MUT });

  text(710, 206, 'SYNC', { size: 2.0, fill: MUT, ls: .16, weight: 500 });
  text(710, 211.4, 'MCU drives an LED cue inside all', { size: 2.1 });
  text(710, 216.2, 'three frustums; video aligns to the', { size: 2.1 });
  text(710, 221, 'force clock by cue frame + keypoint', { size: 2.1 });
  text(710, 225.8, 'cross-correlation. No genlock claim.', { size: 2.1 });
}

/* ============================================================================
   8. CAPABILITY
   ========================================================================== */
function capability() {
  const x = 215, y = 236;
  text(x, y, 'CAPABILITY', { size: 2.0, fill: MUT, ls: .16, weight: 500 });
  line(x, y + 2, x + 255, y + 2, 'hair');

  const rows = [
    ['CHANNELS', '36', '9 tiles × 4 cells'],
    ['RESOLUTION', '24 bit', 'ΔΣ, simultaneous'],
    ['SAMPLE RATE', '1 kHz', '2 kSPS oversampled'],
    ['FULL SCALE', '500 kg', 'per cell · 2 500 N design'],
    ['VISION', '3 × LiDAR', '60 Hz RGB-D · 320 × 240 depth'],
    ['SYNC', 'LED cue', 'keypoint cross-correlation'],
    ['OUTPUT', 'Fz · CoP', 'contact · 3D joints · GRF']
  ];
  rows.forEach((r, i) => {
    const yy = y + 9 + i * 7.1;
    text(x, yy, r[0], { size: 2.0, fill: MUT, ls: .08 });
    text(x + 52, yy, r[1], { size: 2.5, weight: 500 });
    text(x + 96, yy, r[2], { size: 2.1, fill: MUT });
  });
}

/* ============================================================================
   9. PARTS — PHOTO CARDS
   ========================================================================== */
const PARTS = [
  { n: 3,  id: 'M03', name: 'LOAD CELL', spec: 'DYX-301 · 500 kg', qty: '36 OFF · $16.00', img: 'parts/dyx_use.jpg' },
  { n: 10, id: 'E01', name: 'ADC CARRIER', spec: 'ADS131M04 · 4 ch', qty: '9 OFF · $21.40', img: 'parts/adc_use.png' },
  { n: 11, id: 'E03', name: 'ACQUISITION MCU', spec: 'Teensy 4.1 · 600 MHz', qty: '1 OFF · $32.00', img: 'parts/teensy_crop.jpg' },
  { n: 12, id: 'E04', name: 'HOST LOGGER', spec: 'Raspberry Pi 5 · 8 GB', qty: '1 OFF · $180.00', img: 'parts/rpi_use.jpg' },
  { n: 13, id: 'C01', name: 'LiDAR CAMERA', spec: 'iPhone 16 Pro · ARKit', qty: '3 OFF · $750.00', img: 'parts/iphone_crop.png' },
  { n: 7,  id: 'M08', name: 'FRAME RAIL', spec: '60 × 40 · 6061-T6', qty: '1 SET · $120.00', img: 'parts/extrusion_use.jpg' }
];

function photoCards() {
  text(505, 302, 'PARTS — MANUFACTURER IMAGES, NOT TO SCALE', { size: 1.9, fill: MUT, ls: .12 });

  PARTS.forEach((p, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 505 + col * 109, y = 306 + row * 84;

    rect(x, y, 104, 78, 'hair');
    // image
    const clip = `clip${i}`;
    mk('clipPath', { id: clip }).appendChild(mk('rect', { x, y, width: 50, height: 50 }));
    mk('image', {
      href: p.img, x, y, width: 50, height: 50,
      preserveAspectRatio: 'xMidYMid slice',
      'clip-path': `url(#${clip})`,
      style: 'filter:grayscale(1) contrast(1.02)'
    });
    rect(x, y, 50, 50, 'hair');

    text(x + 56, y + 6, String(p.n).padStart(2, '0'), { size: 1.9, fill: MUT, ls: .1 });
    text(x + 56, y + 12.4, p.name, { size: 2.35, weight: 500 });
    text(x + 56, y + 19.6, p.spec, { size: 1.95, fill: MUT });
    text(x + 56, y + 26.8, p.qty, { size: 1.95 });
    text(x + 56, y + 34, p.id, { size: 1.8, fill: MUT, ls: .1 });
  });
}

/* ============================================================================
   10. BOM
   ========================================================================== */
// Item IDs and quantities follow docs/blueprint/BOM.md exactly; this is an abridged list.
const BOM = [
  ['1', 'M01', 'TOP PLATE + GRIP 300×300×10+2', '9', '6061-T6, PU 60A'],
  ['2', 'M02', 'BASE PLATE 300×300×8', '9', '6061-T6'],
  ['3', 'M03', 'SHEAR-BEAM CELL DYX-301', '36', '500 kg, 2 mV/V, button'],
  ['4', 'M04', 'CELL MOUNT BRACKET', '36', '6 mm steel'],
  ['5', 'M05', 'M12 CELL BOLT + WASHER', '36', 'A2-70, threadlock'],
  ['6', 'M06', 'LEVELLING FOOT M10', '36', '±10 mm, locknut'],
  ['7', 'M07', 'GAP BRIDGE STRIP EPDM', '12', '2×12×300'],
  ['8', 'M08', 'SUBFRAME RAIL 60×40×2', '1 set', '4 × 904 + 6 × 824'],
  ['9', 'M09', 'CORNER GUSSET + M8', '24', '90° aluminium'],
  ['10', 'M10', 'CABLE TRAY', '1 set', '60 mm, 9 dropouts'],
  ['11', 'E01/E02', 'ADC CARRIER + INPUT', '9', '4 ch, 24 bit'],
  ['12', 'E03', 'TEENSY 4.1', '1', 'SPI master'],
  ['13', 'E04', 'RASPBERRY PI 5', '1', '8 GB, NVMe'],
  ['14', 'C01', 'LiDAR iPHONE PRO', '3', 'matched, locked iOS'],
  ['15', 'C02/C03', 'TRIPOD + CLAMP', '3', '1.5–2.3 m']
];

function bom() {
  const x = 410, y = 472, w = 235;
  text(x, y + 5, 'PARTS LIST', { size: 2.0, fill: MUT, ls: .16, weight: 500 });
  text(x + w, y + 5, 'REV A', { size: 1.9, fill: MUT, anchor: 'end', ls: .1 });
  line(x, y + 7, x + w, y + 7, 'thin');

  const cols = [0, 12, 44, 150, 166];
  const heads = ['ITEM', 'PART No.', 'DESCRIPTION', 'QTY', 'SPECIFICATION'];
  heads.forEach((h, i) => text(x + cols[i], y + 12, h, { size: 1.75, fill: MUT, ls: .08 }));

  BOM.forEach((r, i) => {
    const yy = y + 19 + i * 6.1;
    text(x + cols[0], yy, r[0], { size: 2.1, fill: MUT });
    text(x + cols[1], yy, r[1], { size: 2.1 });
    text(x + cols[2], yy, r[2], { size: 2.15 });
    text(x + cols[3], yy, r[3], { size: 2.15, anchor: 'middle' });
    text(x + cols[4], yy, r[4], { size: 1.95, fill: MUT });
    if (i % 2 === 1) line(x, yy + 2.2, x + w, yy + 2.2, 'hair');
  });
}

/* ============================================================================
   11. NOTES
   ========================================================================== */
const NOTES_L = [
  ['1', 'INTERPRET PER ASME Y14.5-2018.', 'DIMENSIONS IN MILLIMETRES.'],
  ['2', 'GENERAL TOLERANCES ISO 2768-m.'],
  ['3', 'REMOVE BURRS; BREAK SHARP EDGES 0.2–0.5.'],
  ['4', 'DATUM A = WALKING SURFACE. B, C = TILE EDGES.'],
  ['5', 'TOP PLATE FLATNESS 0.10. DECK COPLANARITY', '0.30 ACROSS ALL NINE TILES.'],
  ['6', 'CELL PRELOAD 20 % FS. M12 TORQUE PER DYX-301', 'DATASHEET — VERIFY BEFORE RELEASE.'],
  ['7', 'CALIBRATE EACH TILE IN SITU PER ASTM E74;', 'VERIFY 50 kg AT EACH CORNER.']
];
const NOTES_R = [
  ['8', 'CHANNEL MAP: Tij → ADC i. CH 1–4 =', '+X+Y, −X+Y, −X−Y, +X−Y.'],
  ['9', 'STAR GROUND AT EACH ADC. SHIELD BONDED', 'AT THE ADC END ONLY.'],
  ['10', 'DESIGN LOAD 2 500 N PER TILE.', 'CLOSED-FORM SF 12.99 — FEM PENDING.'],
  ['11', 'DECK f_n TARGET ≥ 40 Hz. MODAL TEST PENDING.'],
  ['12', 'QUALIFICATION: FEM, MODAL, ASTM E74 AND', 'REFERENCE-PLATE VALIDATION NOT YET RUN.'],
  ['13', 'BOND GRIP WITH 3M VHB 5952. NO FASTENERS', 'THROUGH THE WALKING SURFACE.'],
  ['14', 'MASS 83.4 kg BOM; SOLID-MODEL UPPER BOUND', '94.9 kg. $3 086.60 PARTS;', '$5 336.60 WITH THREE PHONES.']
];

function notes() {
  text(24, 484, 'NOTES', { size: 2.0, fill: MUT, ls: .16, weight: 500 });

  const draw = (list, x) => {
    let yy = 492;
    for (const [n, ...lines] of list) {
      text(x, yy, n, { size: 2.1, weight: 600 });
      lines.forEach((l, i) => text(x + 5, yy + i * 4.4, l, { size: 2.15 }));
      yy += lines.length * 4.4 + 4.2;
    }
  };
  draw(NOTES_L, 24);
  draw(NOTES_R, 214);
}

/* ============================================================================
   BUILD
   ========================================================================== */
sheetFrame();
header();
plan();
section();
tilePlan();
detailB();
detailC();
iso();
rig();
capability();
photoCards();
bom();
notes();
revisionBlock();
titleBlock();
