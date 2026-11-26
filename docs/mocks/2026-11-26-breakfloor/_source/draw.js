'use strict';
/* BREAKFLOOR — shared drawing primitives.  One source of truth for line weight,
   type scale and sheet furniture across the four A1 sheets and the deck. */

const NS = 'http://www.w3.org/2000/svg';
/* Three palettes, one drawing. Paper is the default; blueprint is sampled from
   the high-contrast reference at 00419f; klein is International Klein Blue at
   002fa7, the screen value most sources give for Yves Klein's pigment. Both
   blue fields use white linework. ?theme=<name> swaps colour roles only —
   geometry, type scale and spacing stay identical. */
const THEME = new URLSearchParams(location.search).get('theme') || 'paper';
const PALETTES = {
  paper:     { ink: '#17181a', mut: '#6f6f68', acc: '#a6402c', paper: '#fbfaf7', bg: null },
  blueprint: { ink: '#ffffff', mut: '#cfe0f5', acc: '#ffffff', paper: '#00419f', bg: '#002d70' },
  klein:     { ink: '#ffffff', mut: '#dbe4ff', acc: '#ffffff', paper: '#002fa7', bg: '#001a63' }
};
const PAL = PALETTES[THEME] || PALETTES.paper;
if (PAL.bg) {
  const root = document.documentElement.style;
  root.setProperty('--paper', PAL.paper);
  root.setProperty('--ink', PAL.ink);
  root.setProperty('--mut', PAL.mut);
  root.setProperty('--acc', PAL.acc);
  document.body.style.background = PAL.bg;
}
const INK = PAL.ink, MUT = PAL.mut, ACC = PAL.acc, PAPER = PAL.paper;
const FONT = '"Helvetica Neue",Helvetica,Arial,sans-serif';
const T = { display: 15, h1: 7.2, h2: 4.8, lead: 3.8, body: 3.2, label: 2.8, micro: 2.4 };
const SVG = document.getElementById('sheet');

function init(w, h, cls) {
  SVG.setAttribute('viewBox', `0 0 ${w} ${h}`);
  SVG.setAttribute('class', cls);
  const d = mk('defs');
  d.innerHTML = `
    <pattern id="hAl" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="4" stroke="${INK}" stroke-width=".22"/></pattern>
    <pattern id="hAl2" width="3.6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line y2="3.6" stroke="${INK}" stroke-width=".2"/></pattern>
    <pattern id="hSteel" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line y2="3" stroke="${INK}" stroke-width=".2"/></pattern>
    <pattern id="hPU" width="2.6" height="2.6" patternUnits="userSpaceOnUse"><path d="M0 0L2.6 2.6M2.6 0L0 2.6" stroke="${INK}" stroke-width=".16" fill="none"/></pattern>
    <pattern id="hRub" width="2.2" height="2.2" patternUnits="userSpaceOnUse"><path d="M0 0L2.2 2.2M2.2 0L0 2.2" stroke="${INK}" stroke-width=".14" fill="none"/></pattern>`;
}

function mk(n, a, parent = SVG) {
  const e = document.createElementNS(NS, n);
  for (const k in a || {}) e.setAttribute(k, a[k]);
  parent.appendChild(e);
  return e;
}
function g(a, parent) { return mk('g', a, parent); }
const line = (x1, y1, x2, y2, cls = 'thin', p) => mk('line', { x1, y1, x2, y2, class: cls }, p);
const rect = (x, y, w, h, cls = 'thin', fill = 'none', p) => mk('rect', { x, y, width: w, height: h, class: cls, fill }, p);
const poly = (pts, cls = 'thin', fill = 'none', p) => mk('polygon', { points: pts.map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(' '), class: cls, fill }, p);
const circ = (cx, cy, r, cls = 'thin', fill = 'none', p) => mk('circle', { cx, cy, r, class: cls, fill }, p);
const path = (d, cls = 'thin', fill = 'none', p) => mk('path', { d, class: cls, fill }, p);

function txt(x, y, s, o = {}, p) {
  const e = mk('text', {
    x, y, 'font-size': o.size || T.body,
    'text-anchor': o.anchor || 'start',
    fill: o.fill || INK
  }, p);
  if (o.weight) e.setAttribute('font-weight', o.weight);
  if (o.ls) e.setAttribute('letter-spacing', o.ls);
  if (o.rot) e.setAttribute('transform', `rotate(${o.rot} ${x} ${y})`);
  if (o.cls) e.setAttribute('class', o.cls);
  e.textContent = s;
  return e;
}

function cadView(name, cx, cy, k = 1, cls = '') {
  const holder = g({ class: 'cadview-holder ' + cls });
  const inner = g({ transform: `translate(${cx} ${cy}) scale(${k})`, class: 'cadview' }, holder);
  inner.setAttribute('style', `--lw:${Math.max(1.2, 0.45 * k).toFixed(2)}px`);
  inner.innerHTML = CAD[name];
  return holder;
}

function arrow(x, y, ang, sc = 1) {
  const l = 2.6 * sc, w = .7 * sc, r = ang * Math.PI / 180;
  poly([[x, y],
    [x - l * Math.cos(r) - w * Math.sin(r), y - l * Math.sin(r) + w * Math.cos(r)],
    [x - l * Math.cos(r) + w * Math.sin(r), y - l * Math.sin(r) - w * Math.cos(r)]], '', INK);
}
function dimH(x1, x2, y, label, o = {}) {
  const { from, size = T.body, ext = 2, gap = 1.4 } = o;
  if (from !== undefined) {
    const d = y > from ? 1 : -1;
    line(x1, from + d * gap, x1, y + d * ext, 'hair');
    line(x2, from + d * gap, x2, y + d * ext, 'hair');
  }
  line(x1, y, x2, y, 'thin');
  arrow(x1, y, 180); arrow(x2, y, 0);
  txt((x1 + x2) / 2, y - 1.25, label, { size, anchor: 'middle', cls: 'lbl' });
}
function dimV(y1, y2, x, label, o = {}) {
  const { from, size = T.body, ext = 2, gap = 1.4 } = o;
  if (from !== undefined) {
    const d = x > from ? 1 : -1;
    line(from + d * gap, y1, x + d * ext, y1, 'hair');
    line(from + d * gap, y2, x + d * ext, y2, 'hair');
  }
  line(x, y1, x, y2, 'thin');
  arrow(x, y1, 270); arrow(x, y2, 90);
  txt(x - 1.3, (y1 + y2) / 2, label, { size, anchor: 'middle', rot: -90, cls: 'lbl' });
}
function leader(pts, tx, ty, label, o = {}) {
  path('M' + pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L'), 'thin');
  circ(pts[0][0], pts[0][1], .55, '', INK);
  txt(tx, ty, label, { size: o.size || T.label, anchor: o.anchor || 'start', cls: 'lbl', weight: o.weight });
}
function balloon(n, x, y, tx, ty) {
  line(x, y + 3.6, tx, ty, 'hair');
  circ(tx, ty, 2.4, 'thin', PAPER);
  txt(tx, ty + 1.05, String(n), { size: 3.1, anchor: 'middle', cls: 'lbl' });
}
function datum(bx, by, L, tx, ty, ang) {
  rect(bx, by, 5.4, 5.4, 'thin', PAPER);
  txt(bx + 2.7, by + 3.8, L, { size: 3.2, anchor: 'middle' });
  line(bx + 2.7, by + (by < ty ? 5.4 : 0), tx, ty, 'thin');
  const r = ang * Math.PI / 180;
  poly([[tx, ty],
    [tx - 2.3 * Math.cos(r) - 1.1 * Math.sin(r), ty - 2.3 * Math.sin(r) + 1.1 * Math.cos(r)],
    [tx - 2.3 * Math.cos(r) + 1.1 * Math.sin(r), ty - 2.3 * Math.sin(r) - 1.1 * Math.cos(r)]], '', INK);
}
function fcf(x, y, cells, sc = 1) {
  const h = 5.4 * sc;
  let cx = x;
  cells.forEach((c, i) => {
    const w = (i === 0 ? 6 : i === 1 ? 16 : 6) * sc;
    rect(cx, y, w, h, 'thin');
    if (i === 0) {
      if (c === 'flat') {
        line(cx + 1.7 * sc, y + 4.1 * sc, cx + 4.7 * sc, y + 1.3 * sc, 'thin');
        line(cx + 2.6 * sc, y + 4.7 * sc, cx + 5.6 * sc, y + 1.9 * sc, 'thin');
      }
      if (c === 'perp') {
        line(cx + 1.6 * sc, y + 4.1 * sc, cx + 4.8 * sc, y + 4.1 * sc, 'thin');
        line(cx + 3.2 * sc, y + 1.3 * sc, cx + 3.2 * sc, y + 4.1 * sc, 'thin');
      }
      if (c === 'par') {
        line(cx + 1.6 * sc, y + 4.1 * sc, cx + 4.8 * sc, y + 4.1 * sc, 'thin');
        line(cx + 1.6 * sc, y + 3.1 * sc, cx + 4.8 * sc, y + 3.1 * sc, 'thin');
      }
    } else txt(cx + w / 2, y + 3.8 * sc, c, { size: 2.4 * sc, anchor: 'middle' });
    cx += w;
  });
}
function finish(x, y, label, sc = 1, s = 3.4) {
  path(`M${x} ${y}L${x + 2.6 * sc} ${y + 3.9 * sc}L${x + 7 * sc} ${y - 4.8 * sc}`, 'thin');
  line(x + 2.6 * sc, y + 3.9 * sc, x + 8.7 * sc, y + 3.9 * sc, 'thin');
  txt(x + 10 * sc, y + 4.5 * sc, label, { size: s, fill: MUT });
}
function hatch(x, y, w, h, pat, p) { return rect(x, y, w, h, '', `url(#${pat})`, p); }

/* ---------- A1 sheet furniture ------------------------------------------- */
function a1Shell(n, code, subtitle) {
  rect(20, 20, 801, 554, 'frame');
  const x0 = 20, x1 = 821, y0 = 20, y1 = 574;
  for (let i = 0; i <= 8; i++) {
    const x = x0 + i * (x1 - x0) / 8;
    line(x, y0, x, y0 - 2.6, 'hair');
    line(x, y1, x, y1 + 2.6, 'hair');
    if (i < 8) txt(x + (x1 - x0) / 16, y0 - .7, String(i + 1), { size: 2.2, anchor: 'middle', fill: MUT });
  }
  for (let i = 0; i <= 6; i++) {
    const y = y0 + i * (y1 - y0) / 6;
    line(x0, y, x0 - 2.6, y, 'hair');
    line(x1, y, x1 + 2.6, y, 'hair');
    if (i < 6) txt(x0 - 1.3, y + (y1 - y0) / 12 + .8, String.fromCharCode(65 + i), { size: 2.2, anchor: 'middle', fill: MUT });
  }
  line(420.5, 0, 420.5, 5, 'thick'); line(420.5, 589, 420.5, 594, 'thick');
  line(0, 297, 5, 297, 'thick'); line(836, 297, 841, 297, 'thick');

  txt(24, 46, 'BREAKFLOOR 3×3', { size: T.display, weight: 500, ls: .01 });
  txt(24, 56, subtitle, { size: T.lead, fill: MUT, ls: .05 });
  txt(817, 35, code, { size: 6.2, anchor: 'end', weight: 500 });
  txt(817, 43, `REV A   ·   SHEET ${n} OF 4`, { size: 2.8, anchor: 'end', fill: MUT, ls: .08 });
  line(20, 66, 821, 66, 'thin');
}
function secHead(x, y, n, title, sub, w) {
  txt(x, y, String(n).padStart(2, '0'), { size: T.h1, weight: 500, fill: ACC });
  txt(x + 14, y, title, { size: T.h1, weight: 500, ls: .01 });
  txt(x, y + 5.4, sub, { size: T.label, fill: MUT, ls: .06 });
  line(x, y + 8.6, x + w, y + 8.6, 'thin');
}
function noteList(x, y, items, o = {}) {
  const size = o.size || T.body, lead = o.leading || 5.6;
  let yy = y;
  for (const [n, ...lines] of items) {
    txt(x, yy, n, { size, weight: 600 });
    lines.forEach((l, i) => txt(x + 7, yy + i * lead, l, { size }));
    yy += lines.length * lead + 3;
  }
  return yy;
}
function stat(x, y, value, label, o = {}) {
  const s = o.size || 14;
  txt(x, y, value, { size: s, weight: 500, ls: -.02 });
  txt(x, y + 6.4, label, { size: o.labelSize || T.label, fill: MUT, ls: .06 });
}
function titleBlock(sheetNo) {
  const x = 641, y = 494, w = 180, h = 80;
  rect(x, y, w, h, 'frame');
  [20, 38, 56, 68].forEach(dy => line(x, y + dy, x + w, y + dy, 'thin'));
  rect(x + 4, y + 4, 12, 12, 'thin', INK);
  txt(x + 10, y + 11.6, 'BF', { size: 4.2, anchor: 'middle', weight: 600, fill: PAPER });
  txt(x + 19, y + 8.6, 'BREAKFLOOR', { size: 3, weight: 600, ls: .1 });
  txt(x + 19, y + 13.4, 'OPEN INSTRUMENTATION', { size: 2.4, fill: MUT, ls: .08 });
  txt(x + w - 4, y + 5.6, 'DRAWING No.', { size: 2.2, anchor: 'end', fill: MUT, ls: .1 });
  txt(x + w - 4, y + 15.4, `BF-A-0${sheetNo}`, { size: 5.4, anchor: 'end', weight: 600 });
  txt(x + 4, y + 25, 'TITLE', { size: 2.2, fill: MUT, ls: .12 });
  txt(x + 4, y + 32.6, '3×3 FORCE FLOOR', { size: 4.8, weight: 500 });
  txt(x + 4, y + 36.6, 'MECHANICAL · SENSOR · SYSTEM', { size: 2.5, fill: MUT, ls: .04 });

  line(x + 62, y + 38, x + 62, y + 56, 'thin');
  line(x + 122, y + 38, x + 122, y + 56, 'thin');
  const lab = (lx, ly, s) => txt(lx, ly, s, { size: 2.2, fill: MUT, ls: .1 });
  lab(x + 4, y + 42.8, 'DRAWN'); txt(x + 4, y + 49.4, 'S. SENIK', { size: 2.7 });
  lab(x + 66, y + 42.8, 'DATE'); txt(x + 66, y + 49.4, '2026-11-26', { size: 2.7 });
  lab(x + 126, y + 42.8, 'REV'); txt(x + 126, y + 49.4, 'A', { size: 3.4, weight: 600 });

  line(x + 44, y + 56, x + 44, y + 68, 'thin');
  line(x + 74, y + 56, x + 74, y + 68, 'thin');
  line(x + 122, y + 56, x + 122, y + 68, 'thin');
  lab(x + 4, y + 60.8, 'SCALE'); txt(x + 4, y + 67, 'AS NOTED', { size: 2.6 });
  lab(x + 48, y + 60.8, 'UNITS'); txt(x + 48, y + 67, 'mm', { size: 2.6 });
  lab(x + 78, y + 60.8, 'MASS'); txt(x + 78, y + 67, '83.4 kg', { size: 2.6 });
  lab(x + 126, y + 60.8, 'SHEET'); txt(x + 126, y + 67, `${sheetNo} OF 4`, { size: 2.6 });

  lab(x + 4, y + 73, 'MATERIAL'); txt(x + 4, y + 78, 'SEE PARTS LIST', { size: 2.4 });
  lab(x + 62, y + 73, 'FINISH'); txt(x + 62, y + 78, 'SEE NOTES', { size: 2.4 });
  const sx = x + 132, sy = y + 75;
  poly([[sx, sy - 1.7], [sx + 6.4, sy - 3.6], [sx + 6.4, sy + 3.6], [sx, sy + 1.7]], 'thin');
  circ(sx + 13.5, sy, 4.4, 'thin'); circ(sx + 13.5, sy, 1.9, 'thin');
}
function revisionBlock() {
  const x = 641, y = 474, w = 180;
  rect(x, y, w, 18, 'thin');
  line(x, y + 6, x + w, y + 6, 'thin');
  line(x + 12, y, x + 12, y + 18, 'thin');
  line(x + 38, y, x + 38, y + 18, 'thin');
  line(x + 148, y, x + 148, y + 18, 'thin');
  txt(x + 4, y + 4.4, 'REV', { size: 2.2, fill: MUT, ls: .1 });
  txt(x + 16, y + 4.4, 'DATE', { size: 2.2, fill: MUT, ls: .1 });
  txt(x + 42, y + 4.4, 'DESCRIPTION', { size: 2.2, fill: MUT, ls: .1 });
  txt(x + 152, y + 4.4, 'BY', { size: 2.2, fill: MUT, ls: .1 });
  txt(x + 4, y + 14.4, 'A', { size: 2.8, weight: 600 });
  txt(x + 16, y + 14.4, '2026-11-26', { size: 2.5 });
  txt(x + 42, y + 14.4, 'INITIAL ISSUE', { size: 2.5 });
  txt(x + 152, y + 14.4, 'SS', { size: 2.5 });
}

/* Data shared by every sheet and by the deck. */
const M = {
  tile: 300, gap: 2, deck: 904, cellL: 130, cellW: 32, cellH: 32,
  cellY: 85, loadX: 125, footX: 135, footY: 85, plateT: 10,
  z: { floor: 0, railTop: 40, footTop: 64, baseTop: 72, cellTop: 104, buttonTop: 112, plateTop: 122, deckTop: 124 }
};
const BOM = [
  ['1', 'M01', 'TOP PLATE + GRIP 300×300×10+2', '9', '6061-T6, PU 60A'],
  ['2', 'M02', 'BASE PLATE 300×300×8', '9', '6061-T6'],
  ['3', 'M03', 'SHEAR-BEAM CELL DYX-301', '36', '500 kg, 2 mV/V'],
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
const GATES = [
  ['FEM', 'Plate stress and deflection under 2 500 N', 'closed form only: δ 0.288 mm, SF 12.99'],
  ['MODAL', 'Deck first mode ≥ 40 Hz', 'no test or model yet'],
  ['ASTM E74', 'Calibration of 36 channels, 9 points each', 'procedure written, not executed'],
  ['REFERENCE PLATE', 'CoP error ≤ 10 mm vs a 3D reference', 'no reference measurement yet']
];
