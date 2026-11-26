'use strict';
/* BREAKFLOOR — 16:9 presentation deck.  Twelve pages, one idea per page.
   Every number and view comes from the same sources as the four A1 sheets. */

const P = Number(new URLSearchParams(location.search).get('p') || 1);
const D = { title: 58, lead: 24, body: 20, cap: 16, kicker: 18 };
init(1920, 1080, 'deck');

const dd = mk('defs');
dd.innerHTML = `
  <pattern id="dAl" width="1" height="1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="1" stroke="${INK}" stroke-width=".07"/></pattern>
  <pattern id="dAl2" width=".8" height=".8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line y2=".8" stroke="${INK}" stroke-width=".06"/></pattern>
  <pattern id="dSteel" width=".7" height=".7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line y2=".7" stroke="${INK}" stroke-width=".06"/></pattern>
  <pattern id="dPU" width=".6" height=".6" patternUnits="userSpaceOnUse"><path d="M0 0L.6 .6M.6 0L0 .6" stroke="${INK}" stroke-width=".05" fill="none"/></pattern>
  <pattern id="dRub" width=".5" height=".5" patternUnits="userSpaceOnUse"><path d="M0 0L.5 .5M.5 0L0 .5" stroke="${INK}" stroke-width=".05" fill="none"/></pattern>`;

function shell(n, kicker, ruleY = 210) {
  txt(88, 92, kicker, { size: D.kicker, fill: MUT, ls: .18, weight: 500 });
  line(88, ruleY, 1832, ruleY, 'thin');
  line(88, 1000, 1832, 1000, 'hair');
  txt(88, 1036, 'BREAKFLOOR 3×3   ·   BF-A-01…04   ·   REV A   ·   2026-11-26', { size: 15, fill: MUT, ls: .06 });
  txt(1832, 1036, String(n).padStart(2, '0') + ' / 12', { size: 15, anchor: 'end', fill: MUT, ls: .08 });
  rect(1826, 80, 6, 6, '', ACC);
}
function title(s, size = D.title) { txt(88, 160, s, { size, weight: 500, ls: -.015 }); }
function lead(s) { txt(88, 192, s, { size: D.lead, fill: MUT }); }
function dStat(x, y, value, label, size = 54) {
  txt(x, y, value, { size, weight: 500, ls: -.02 });
  txt(x, y + 34, label, { size: D.cap, fill: MUT, ls: .08 });
}
function dBlock(x, y, w, h, head, sub, accent) {
  rect(x, y, w, h, 'thin', PAPER);
  line(x, y + 46, x + w, y + 46, 'hair');
  txt(x + 18, y + 32, head, { size: 26, weight: 500, fill: accent ? ACC : INK });
  txt(x + 18, y + 72, sub, { size: D.body, fill: MUT });
}
function dArrow(x, y1, y2) { line(x, y1, x, y2, 'thin'); arrow(x, y2, 90, 3.4); }
function dRows(x, y, rows, size = D.body, leading = 44) {
  rows.forEach((r, i) => {
    txt(x, y + i * leading, r[0], { size, fill: MUT });
    txt(x + 120, y + i * leading, r[1], { size, weight: 500 });
  });
}

/* 01 — COVER --------------------------------------------------------------- */
function p1() {
  shell(1, 'OPEN INSTRUMENTATION   ·   BUILD PROPOSAL   ·   REV A', 266);
  txt(88, 190, 'BREAKFLOOR 3×3', { size: 104, weight: 500, ls: -.03 });
  txt(92, 238, 'An instrumented force floor for breaking — nine tiles, thirty-six channels, three LiDAR iPhones.', { size: 28, fill: MUT });
  cadView('Isometric', 1180, 610, 3.5);
  dStat(92, 520, '36', 'SIMULTANEOUS CHANNELS');
  dStat(92, 650, '1 kHz', 'COMMON CLOCK');
  dStat(92, 780, '904 × 904', 'MILLIMETRE DECK', 46);
  txt(92, 940, 'FOUR GATES UNRUN · NO CLINICAL OR INJURY CLAIM', { size: 19, fill: ACC, ls: .06 });
}

/* 02 — THE DECK ------------------------------------------------------------ */
function p2() {
  shell(2, '01   THE DECK');
  title('Nine 300 mm tiles make one 904 mm surface.');
  lead('A continuous walking surface, split into independently measured cells.');
  const k = 5.9, cx = 560, cy = 540;
  cadView('Plan', cx, cy, k);
  const half = 452 * .1 * k, cut = cy - 85 * .1 * k;
  line(cx - half, cut, cx + half, cut, 'acc');
  line(cx - half, cut - 16, cx - half, cut + 16, 'acc');
  line(cx + half, cut - 16, cx + half, cut + 16, 'acc');
  arrow(cx - half, cut, -90, 3); arrow(cx + half, cut, -90, 3);
  txt(cx - half - 26, cut + 8, 'A', { size: 32, fill: ACC, weight: 500 });
  txt(cx + half + 12, cut + 8, 'A', { size: 32, fill: ACC, weight: 500 });
  dimH(cx - half, cx + half, 250, '904 mm', { from: cy - half, size: 24 });
  dStat(1010, 360, '904 × 904', 'OVERALL DECK, mm', 44);
  dStat(1010, 520, '9', 'INDEPENDENT FORCE TILES', 64);
  dStat(1010, 680, '2 mm', 'GAP, BRIDGED ONE SIDE', 52);
  txt(1010, 800, 'DATUM A = FINISHED WALKING SURFACE AT Z = 124 mm', { size: D.body, fill: MUT });
  txt(1010, 832, 'X ALONG A ROW  ·  Y ALONG A COLUMN', { size: D.body, fill: MUT });
  txt(1010, 884, 'EPDM 2 × 12 STRIP BONDED TO ONE EDGE ONLY,', { size: D.body, fill: MUT });
  txt(1010, 918, 'SO ADJACENT PLATES DEFLECT INDEPENDENTLY.', { size: D.body, fill: MUT });
}

/* 03 — THE TILE ------------------------------------------------------------ */
function p3() {
  shell(3, '02   THE TILE');
  title('Four cells per tile read vertical force and CoP.');
  lead('Load points at ±125, ±85 mm; levelling feet directly below them at ±135, ±85.');
  const k = 3.55, cx = 520, cy = 600;
  cadView('Tile_Open', cx, cy, k);
  const u = k * .5;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = cx + sx * 125 * u, y = cy - sy * 85 * u;
    circ(x, y, 7, 'thin', PAPER);
    circ(x, y, 2.6, '', INK);
  }
  dimH(cx - 150 * u, cx + 150 * u, 958, '300', { from: cy + 150 * u, size: 22 });
  dStat(980, 350, '4', 'DYX-301 BEAMS PER TILE', 64);
  const rows = [['C1', '+125, +85 · CH 1'], ['C2', '−125, +85 · CH 2'], ['C3', '−125, −85 · CH 3'], ['C4', '+125, −85 · CH 4']];
  dRows(980, 448, rows, D.body, 46);
  txt(980, 676, 'CoPx = Σ Fi xi / Σ Fi', { size: 30, weight: 500 });
  txt(980, 722, 'CoPy = Σ Fi yi / Σ Fi', { size: 30, weight: 500 });
  txt(980, 784, 'Fz = Σ Fi    Mx = Σ Fi yi    My = Σ Fi xi', { size: D.body, fill: MUT });
  txt(980, 840, 'SHEAR IS INFERRED BY THE MODEL IN REV A — NOT MEASURED.', { size: D.body, fill: ACC });
  txt(980, 880, 'REV B ADDS FOUR MID-SIDE BEAMS FOR DIRECT Fx/Fy.', { size: D.body, fill: MUT });
}

/* 04 — THE STACK ----------------------------------------------------------- */
function deckSection(cx, cy, k) {
  const grp = g({ transform: `translate(${cx} ${cy}) scale(${k})` });
  const hx = r => r * .5, hz = z => 31 - z * .5;
  hatch(hx(-181), hz(40), 181, 20, 'dAl2', grp);
  for (const [a, b] of [[-181, -152], [-150, 150], [152, 181]]) {
    hatch(hx(a), hz(72), (b - a) * .5, 4, 'dAl2', grp);
    hatch(hx(a), hz(122), (b - a) * .5, 5, 'dAl', grp);
    hatch(hx(a), hz(124), (b - a) * .5, 1, 'dPU', grp);
  }
  for (const [a, b] of [[-150, -20], [20, 150]]) hatch(hx(a), hz(104), (b - a) * .5, 16, 'dSteel', grp);
  for (const x of [-125, 125]) hatch(hx(x - 10), hz(112), 10, 4, 'dSteel', grp);
  for (const x of [-151, 151]) hatch(hx(x - 1), hz(124), 1, 6, 'dRub', grp);
  cadView('Section_A_A', cx, cy, k);
}
function p4() {
  shell(4, '03   THE STACK');
  title('124 mm from floor to grip, in seven layers.');
  lead('Section A-A through the tile joint at y = +85 mm.');
  const k = 5.1, cx = 700, cy = 560;
  deckSection(cx, cy, k);
  dimV(cy - 31 * k, cy + 31 * k, 190, '124 mm', { from: cx - 90.5 * k, size: 24 });
  const rows = [
    ['7', 'PU GRIP 60A', '2'], ['6', 'TOP PLATE 6061-T6', '10'],
    ['5', 'LOAD BUTTON', '8'], ['4', 'DYX-301 CELL', '32'],
    ['3', 'BASE PLATE 6061-T6', '8'], ['2', 'LEVELLING FOOT', '24'],
    ['1', 'RHS FRAME 60×40×2', '40']
  ];
  txt(1280, 292, 'LAYER', { size: D.cap, fill: MUT, ls: .1 });
  txt(1660, 292, 't', { size: D.cap, fill: MUT, anchor: 'middle' });
  line(1280, 302, 1832, 302, 'hair');
  rows.forEach((r, i) => {
    const y = 350 + i * 66;
    txt(1280, y, r[1], { size: D.body });
    txt(1660, y, r[2], { size: D.body, anchor: 'middle' });
    if (i % 2 === 1) line(1280, y + 16, 1832, y + 16, 'hair');
  });
  line(1280, 824, 1832, 824, 'thin');
  txt(1280, 868, 'TOTAL', { size: 26, weight: 500 });
  txt(1660, 868, '124 mm', { size: 26, anchor: 'middle', weight: 500 });
  txt(1280, 920, 'FEM STILL UNRUN — CLOSED FORM ONLY', { size: D.cap, fill: ACC });
}

/* 05 — CELL INTERFACE ------------------------------------------------------ */
function deckCellDetail(cx, cy, k) {
  cadView('Detail_C', cx, cy, k);
}
function p5() {
  shell(5, '04   CELL INTERFACE');
  title('The cell loads through a spherical button.');
  lead('Detail C, scale 2:1 — the load path into a 500 kg DYX-301 beam.');
  const k = 4.2, cx = 620, cy = 590;
  deckCellDetail(cx, cy, k);
  dStat(1060, 350, 'Ø24', 'SPHERICAL CONTACT', 52);
  dStat(1060, 500, 'M12 × 1.75', 'STUD, A2-70', 40);
  dStat(1060, 650, '32 mm', 'CELL DEPTH', 48);
  txt(1060, 770, 'PERPENDICULARITY 0.10 TO DATUM A', { size: D.body });
  txt(1060, 808, 'M12 TORQUE PER DYX-301 DATASHEET — VERIFY BEFORE RELEASE.', { size: D.body, fill: ACC });
  txt(1060, 856, 'CELL PRELOAD 20 % FS; SHIM UNTIL ALL FOUR CELLS SHARE A STATIC LOAD.', { size: D.body, fill: MUT });
}

/* 06 — EDGE JOINT ---------------------------------------------------------- */
function p6() {
  shell(6, '05   EDGE JOINT');
  title('A 2 mm gap, bridged on one side only.');
  lead('Detail B, scale 5:1 — a strip that does not tie the two plates together.');
  const k = 4.1, cx = 620, cy = 580;
  cadView('Detail_B', cx, cy, k);
  dStat(1060, 360, '2 mm', 'GAP, ±0.2 TYP', 52);
  dStat(1060, 510, '2 × 12', 'EPDM BRIDGE SECTION', 48);
  dStat(1060, 660, 'Ra 1.6', 'WALKING FACE FINISH', 46);
  txt(1060, 790, 'BOND TO ONE PLATE EDGE ONLY.', { size: D.body });
  txt(1060, 828, 'THE OTHER EDGE SLIDES AS THE PLATES DEFLECT.', { size: D.body, fill: MUT });
  txt(1060, 878, 'GENERAL TOLERANCES ISO 2768-m · ASME Y14.5-2018', { size: D.cap, fill: MUT });
}

/* 07 — LOAD PATH ----------------------------------------------------------- */
function p7() {
  shell(7, '06   LOAD PATH');
  title('Every newton takes the same path to the floor.');
  lead('Eight layers, four feet per tile, no compliant shortcut.');
  const chain = [
    ['01', 'DANCER', 'Contact at the walking surface'],
    ['02', 'PU GRIP', '2 mm, bonded — no through fasteners'],
    ['03', 'TOP PLATE', '10 mm 6061-T6, flatness 0.10'],
    ['04', 'LOAD BUTTON', 'Ø24 spherical, 8 mm'],
    ['05', 'DYX-301 CELL', '500 kg shear beam, 4 per tile'],
    ['06', 'BASE PLATE', '8 mm 6061-T6 on four feet'],
    ['07', 'BEARER + FOOT', '60×40 RHS, feet at ±135, ±85'],
    ['08', 'RAIL → FLOOR', 'Outer rails at x = ±422']
  ];
  chain.forEach((r, i) => {
    const y = 250 + i * 88;
    rect(300, y, 1080, 68, 'thin', PAPER);
    line(300, y, 306, y, 'acc');
    txt(326, y + 44, r[0], { size: 26, fill: ACC, weight: 500 });
    txt(400, y + 44, r[1], { size: 26, weight: 500 });
    txt(800, y + 44, r[2], { size: D.body, fill: MUT });
    if (i < 7) dArrow(840, y + 68, y + 88);
  });
  txt(1440, 300, 'DESIGN LOAD', { size: D.cap, fill: MUT, ls: .1 });
  txt(1440, 360, '2 500 N', { size: 52, weight: 500 });
  txt(1440, 420, 'PER TILE', { size: D.cap, fill: MUT, ls: .1 });
  txt(1440, 500, 'CLOSED FORM', { size: D.cap, fill: MUT, ls: .1 });
  txt(1440, 560, 'δ 0.288 mm', { size: 38, weight: 500 });
  txt(1440, 612, 'SF 12.99', { size: 38, weight: 500 });
  txt(1440, 690, 'FEM, MODAL AND CALIBRATION ARE UNRUN.', { size: D.body, fill: ACC });
  txt(1440, 730, 'THESE ARE ESTIMATES, NOT TEST RESULTS.', { size: D.body, fill: ACC });
}

/* 08 — SIGNAL CHAIN -------------------------------------------------------- */
function p8() {
  shell(8, '07   ELECTRONICS');
  title('Thirty-six channels, sampled together at 1 kHz.');
  lead('A simultaneous ΔΣ ADC per tile; no multiplexer in the force path.');
  const bx = [88, 520, 952, 1384], w = 408;
  ['9 TILES · 36 CELLS', '9 × ADS131M04', 'TEENSY 4.1', 'PI 5 + NVMe'].forEach((h, i) => dBlock(bx[i], 300, w, 170, h, [
    'DYX-301 shear beams', '4 ch · 24 bit · 2 kSPS', 'SPI master · USB device', '8 GB · raw binary + JSON'
  ][i]));
  for (let i = 0; i < 3; i++) {
    const x1 = bx[i] + w, x2 = bx[i + 1];
    line(x1, 385, x2, 385, 'thin');
    arrow(x2, 385, 0, 2.2);
  }
  txt(88, 546, '36 SHIELDED PAIRS', { size: D.cap, fill: MUT });
  txt(520, 546, 'SPI · 9 CS', { size: D.cap, fill: MUT });
  txt(952, 546, 'USB · 108 kB/s', { size: D.cap, fill: MUT });
  dBlock(952, 636, 840, 150, 'SYNC CUE · GPIO → MOSFET → 3 LED BARS', 'Visible inside all three frustums; video aligned by cue frame + keypoint cross-correlation.', true);
  line(1156, 470, 1156, 636, 'thin');
  txt(88, 660, 'RECORD', { size: D.cap, fill: MUT, ls: .1 });
  txt(88, 706, 'u64 tick · i32 ch[36] · u8 sync_state · u16 crc', { size: D.body });
  txt(88, 752, 'RC anti-alias fc ≈ 482 Hz · 5 V excitation', { size: D.body, fill: MUT });
  txt(88, 794, 'Star ground at each ADC; shield one end only', { size: D.body, fill: MUT });
  txt(88, 860, 'HX711 REJECTED (80 SPS) · ADS1256 REJECTED (MULTIPLEXED SKEW)', { size: D.body, fill: ACC });
  txt(88, 908, 'IPHONE HAS NO HARDWARE GENLOCK — THIS IS ALIGNMENT WITH A STATED RESIDUAL TARGET.', { size: D.cap, fill: MUT });
}

/* 09 — VISION -------------------------------------------------------------- */
function p9() {
  shell(9, '08   VISION');
  title('Three phones, one clock, no genlock claim.');
  lead('Two cameras at ±45°, one elevated at 0° for palm and shoulder visibility.');
  const s = .18, ox = 460, oy = 590;
  const rx = x => ox + x * s, ry = y => oy - y * s;
  rect(rx(-452), ry(452), 904 * s, 904 * s, 'thin');
  line(rx(-452), ry(0), rx(452), ry(0), 'chain');
  line(rx(0), ry(-452), rx(0), ry(452), 'chain');
  circ(rx(0), ry(0), 5, 'thin', PAPER);
  const cams = [
    { n: 'C1', x: 1556, y: -1556 }, { n: 'C2', x: 1556, y: 1556 }, { n: 'C3', x: 2600, y: 0 }
  ];
  cams.forEach(c => {
    const x = rx(c.x), y = ry(c.y);
    line(x, y, rx(0), ry(0), 'dash');
    for (const sx of [-452, 452]) for (const sy of [-452, 452]) line(x, y, rx(sx), ry(sy), 'hair');
    const a = Math.atan2(ry(0) - y, rx(0) - x), z = 18;
    poly([[x + Math.cos(a) * z, y + Math.sin(a) * z],
      [x + Math.cos(a + 2.5) * z, y + Math.sin(a + 2.5) * z],
      [x + Math.cos(a - 2.5) * z, y + Math.sin(a - 2.5) * z]], 'thin', INK);
    txt(x, y - 18, c.n, { size: 24, anchor: 'middle', weight: 500 });
  });
  line(140, 930, 140 + 1000 * s, 930, 'thin');
  txt(140 + 500 * s, 916, '1 m', { size: D.cap, anchor: 'middle', fill: MUT });
  dRows(1080, 300, [
    ['C1 / C2', '−45° / +45° · 2.2 m · 1.5 m'],
    ['C3', '0° · 2.6 m · 2.3 m · pitch 33.2°'],
    ['RGB', '60 Hz, keypoints for joints'],
    ['DEPTH', '≈30 Hz, 320×240, occlusion + scale']
  ], D.body, 52);
  txt(1080, 570, 'SYNC', { size: D.cap, fill: MUT, ls: .12 });
  txt(1080, 616, 'MCU flashes an LED cue inside all three frustums.', { size: D.body });
  txt(1080, 656, 'Video aligns to the force clock by cue frame and', { size: D.body });
  txt(1080, 696, 'keypoint-velocity cross-correlation.', { size: D.body });
  txt(1080, 760, 'RESIDUAL TARGET ≤ 8 ms — MEASURE, DO NOT ASSUME.', { size: D.body, fill: ACC });
  txt(1080, 820, 'NEVER DERIVE FINGER PRESSURE FROM LiDAR DEPTH.', { size: D.body, fill: MUT });
}

/* 10 — PARTS --------------------------------------------------------------- */
function p10() {
  shell(10, '09   PARTS');
  title('The real parts, at real prices.');
  lead('Indicative street prices checked 2026-11-26; no quotes in hand.');
  const PARTS = [
    ['M03', 'LOAD CELL', 'DYX-301 · 500 kg', '36 × $16.00', 'parts/dyx_use.jpg'],
    ['E01', 'ADC CARRIER', 'ADS131M04 · 4 ch', '9 × $21.40', 'parts/adc_use.png'],
    ['E03', 'MCU', 'Teensy 4.1', '1 × $32.00', 'parts/teensy_crop.jpg'],
    ['E04', 'HOST LOGGER', 'Raspberry Pi 5', '1 × $180.00', 'parts/rpi_use.jpg'],
    ['C01', 'LiDAR CAMERA', 'iPhone 16 Pro', '3 × $750.00', 'parts/iphone_crop.png'],
    ['M08', 'FRAME RAIL', '60×40 6061-T6', '1 set · $120', 'parts/extrusion_use.jpg']
  ];
  PARTS.forEach((p, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 88 + col * 588, y = 268 + row * 352;
    rect(x, y, 552, 318, 'hair');
    const clip = mk('clipPath', { id: `dc${i}` });
    mk('rect', { x: x + 12, y: y + 12, width: 232, height: 232 }, clip);
    mk('image', { href: p[4], x: x + 12, y: y + 12, width: 232, height: 232,
      preserveAspectRatio: 'xMidYMid slice', 'clip-path': `url(#dc${i})`,
      style: 'filter:grayscale(1) contrast(1.03)' });
    rect(x + 12, y + 12, 232, 232, 'hair');
    txt(x + 268, y + 54, p[1], { size: 27, weight: 500 });
    txt(x + 268, y + 104, p[2], { size: D.body, fill: MUT });
    txt(x + 268, y + 152, p[3], { size: 24, weight: 500 });
    line(x + 268, y + 180, x + 530, y + 180, 'hair');
    txt(x + 268, y + 220, p[0], { size: 20, fill: MUT, ls: .1 });
  });
}

/* 11 — PARTS LIST ---------------------------------------------------------- */
function p11() {
  shell(11, '10   PARTS LIST');
  title('Fifteen line items, about $3,087 without phones.');
  lead('IDs match docs/blueprint/BOM.md. Quantities cover the full 3×3 floor.');
  const cols = [88, 150, 270, 1120, 1300];
  ['ITEM', 'PART', 'DESCRIPTION', 'QTY', 'SPECIFICATION'].forEach((h, i) =>
    txt(cols[i], 258, h, { size: D.cap, fill: MUT, ls: .1 }));
  line(88, 270, 1832, 270, 'thin');
  BOM.forEach((r, i) => {
    const y = 320 + i * 43;
    txt(cols[0], y, r[0], { size: 20, fill: MUT });
    txt(cols[1], y, r[1], { size: 21, weight: 500 });
    txt(cols[2], y, r[2], { size: 21 });
    txt(cols[3], y, r[3], { size: 21, anchor: 'middle' });
    txt(cols[4], y, r[4], { size: 20, fill: MUT });
    if (i % 2 === 1) line(88, y + 14, 1832, y + 14, 'hair');
  });
  txt(88, 990, '15 ITEMS  ·  REV A  ·  PRICES INDICATIVE  ·  SEE SHEET BF-A-04 FOR REJECTED ALTERNATIVES', { size: D.cap, fill: MUT });
}

/* 12 — VALIDATION ---------------------------------------------------------- */
function p12() {
  shell(12, '11   VALIDATION');
  title('Four gates are unrun. Nothing here is validated yet.');
  lead('A build proposal and a measurement plan — not a qualification report.');
  GATES.forEach((v, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 88 + col * 912, y = 268 + row * 320;
    rect(x, y, 872, 286, 'hair', PAPER);
    line(x, y, x, y + 286, 'acc');
    txt(x + 24, y + 48, 'UNRUN', { size: 19, fill: ACC, weight: 600, ls: .1 });
    txt(x + 24, y + 112, v[0], { size: 42, weight: 500 });
    txt(x + 24, y + 166, v[1], { size: D.body });
    txt(x + 24, y + 204, v[2], { size: D.body, fill: MUT });
    txt(x + 24, y + 252, 'METHOD WRITTEN · RESULT ABSENT', { size: D.cap, fill: MUT });
  });
  txt(88, 944, 'CLOSED-FORM δ 0.288 mm AND SF 12.99 ARE ESTIMATES. NO CLINICAL OR INJURY CLAIM.', { size: D.body, fill: ACC });
}

[p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12][P - 1]();
