'use strict';
/* BF-A-01 — GENERAL ARRANGEMENT.  The sheet a reader sees from 1.5 m:
   title → isometric → plan → section → the four numbers → validation state. */

init(841, 594, 'a1');
a1Shell(1, 'BF-A-01', 'GENERAL ARRANGEMENT   ·   REV A   ·   2026-11-26');

/* 01 — PLAN ---------------------------------------------------------------- */
secHead(24, 88, 1, 'PLAN', 'SCALE 1:6  ·  SECTION CUT A-A', 192);
const PC = { x: 120, y: 205, k: 1 / 6 / .1 };   // 90.4 mm view → 150.7 mm at 1:6
cadView('Plan', PC.x, PC.y, PC.k);
for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
  const d = 302 * PC.k * .1;
  txt(PC.x + i * d - 4.5, PC.y - j * d - 5.2, `T${i + 2}${j + 2}`, { size: 2.9, fill: MUT, ls: .04, cls: 'lbl' });
}
const half = 452 * PC.k * .1, planTop = PC.y - half, cutY = PC.y - 85 * PC.k * .1;
line(PC.x - half, cutY, PC.x + half, cutY, 'acc');
line(PC.x - half, cutY - 3.4, PC.x - half, cutY + 3.4, 'acc');
line(PC.x + half, cutY - 3.4, PC.x + half, cutY + 3.4, 'acc');
arrow(PC.x - half, cutY, -90); arrow(PC.x + half, cutY, -90);
txt(PC.x - half - 4, cutY + 1.2, 'A', { size: 4.2, fill: ACC, weight: 500 });
txt(PC.x + half + 2, cutY + 1.2, 'A', { size: 4.2, fill: ACC, weight: 500 });
dimH(PC.x - half, PC.x + half, 296, '904', { from: PC.y + half, size: 3.6 });
txt(24, 314, '904 × 904 OVERALL  ·  9 × 300 TILES  ·  2 GAP', { size: T.body, fill: MUT, ls: .02 });

/* 02 — ISOMETRIC ----------------------------------------------------------- */
secHead(236, 88, 2, 'ISOMETRIC', 'B-REP PROJECTION FROM BF-A-01.FCSTD', 274);
cadView('Isometric', 373, 186, 1);
txt(236, 275, 'NINE INDEPENDENT TILES ON ONE RHS SUBFRAME', { size: T.body, fill: MUT, ls: .02 });
const ax = 240, ay = 304;
line(ax, ay, ax + 11, ay, 'thin'); line(ax, ay, ax - 5.5, ay + 9, 'thin'); line(ax, ay, ax, ay - 9, 'thin');
txt(ax + 13, ay + 1, 'X', { size: 2.8, fill: MUT });
txt(ax - 7, ay + 11, 'Y', { size: 2.8, fill: MUT });
txt(ax - 1.5, ay - 11, 'Z', { size: 2.8, fill: MUT });
txt(270, 307, '9 TILES', { size: 3.2, weight: 500 });
txt(348, 307, '36 CELLS', { size: 3.2, weight: 500 });
txt(436, 307, '124 mm HIGH', { size: 3.2, weight: 500 });

/* 03 — SECTION ------------------------------------------------------------- */
secHead(536, 88, 3, 'SECTION A-A', 'SCALE 1:2  ·  THROUGH THE TILE JOINT AT y = +85', 285);
const SE = { x: 690, y: 168 };
const hatchG = g({ transform: `translate(${SE.x} ${SE.y})` });
const hx = r => r * .5, hz = z => 31 - z * .5;
hatch(hx(-181), hz(40), 362 * .5, 40 * .5, 'hAl2', hatchG);
for (const [a, b] of [[-181, -152], [-150, 150], [152, 181]]) {
  hatch(hx(a), hz(72), (b - a) * .5, 8 * .5, 'hAl2', hatchG);
  hatch(hx(a), hz(122), (b - a) * .5, 10 * .5, 'hAl', hatchG);
  hatch(hx(a), hz(124), (b - a) * .5, 2 * .5, 'hPU', hatchG);
}
for (const [a, b] of [[-150, -20], [20, 150]]) hatch(hx(a), hz(104), (b - a) * .5, 32 * .5, 'hSteel', hatchG);
for (const x of [-125, 125]) hatch(hx(x - 10), hz(112), 20 * .5, 8 * .5, 'hSteel', hatchG);
for (const x of [-151, 151]) hatch(hx(x - 1), hz(124), 2 * .5, 12 * .5, 'hRub', hatchG);
cadView('Section_A_A', SE.x, SE.y, 1, 'cad-detail');
dimV(hz(124) + SE.y, SE.y + 31, 584, '124', { from: SE.x - 90.5, size: 3.4 });
balloon(1, 790, 138, SE.x - 85, SE.y + hz(118));
balloon(5, 790, 147, SE.x + 65, SE.y + hz(108));
balloon(3, 790, 156, SE.x + 78, SE.y + hz(88));
balloon(2, 790, 165, SE.x - 86, SE.y + hz(68));
balloon(6, 790, 174, SE.x + 84, SE.y + hz(52));
balloon(8, 790, 183, SE.x - 86, SE.y + hz(20));

txt(536, 218, 'STACK-UP', { size: 2.8, fill: MUT, ls: .12, weight: 500 });
txt(542, 228, 'LAYER', { size: 2.6, fill: MUT, ls: .08 });
txt(686, 228, 't', { size: 2.6, fill: MUT, anchor: 'middle' });
txt(766, 228, 'z', { size: 2.6, fill: MUT, anchor: 'middle' });
line(536, 231, 821, 231, 'hair');
[['7', 'GRIP / PU 60A', '2', '122–124'],
 ['6', 'TOP PLATE 6061-T6', '10', '112–122'],
 ['5', 'LOAD BUTTON', '8', '104–112'],
 ['4', 'DYX-301 CELL', '32', '72–104'],
 ['3', 'BASE PLATE 6061-T6', '8', '64–72'],
 ['2', 'LEVELLING FOOT', '24', '40–64'],
 ['1', 'RHS FRAME 60×40×2', '40', '0–40']].forEach((r, i) => {
  const yy = 242 + i * 9.4;
  txt(542, yy, r[1], { size: T.body });
  txt(686, yy, r[2], { size: T.body, anchor: 'middle' });
  txt(766, yy, r[3], { size: 2.8, fill: MUT, anchor: 'middle' });
});
line(536, 310, 821, 310, 'hair');
txt(542, 320, 'TOTAL HEIGHT', { size: T.body, weight: 500 });
txt(686, 320, '124', { size: 3.8, anchor: 'middle', weight: 500 });

/* 04 — WHAT IT RECORDS ----------------------------------------------------- */
secHead(24, 338, 4, 'WHAT IT RECORDS', 'ONE RECORD PER MILLISECOND · THREE VIEWS PER FRAME', 488);
stat(24, 376, '36', 'SIMULTANEOUS CHANNELS', { size: 16 });
stat(146, 376, '1 kHz', 'SAMPLE RATE', { size: 16 });
stat(268, 376, '3', 'LiDAR iPHONES', { size: 16 });
stat(390, 376, '500 kg', 'PER CELL · 19.6 kN', { size: 16 });
line(24, 390, 512, 390, 'hair');
txt(24, 406, 'Fz + CoP per tile  →  per-limb ground reaction force  →  contact flags and move class', { size: T.body });
txt(24, 416, '24-bit ΔΣ, 2 kSPS oversampled  ·  RGB 60 Hz, depth ≈30 Hz  ·  optical sync cue, not genlock', { size: 2.8, fill: MUT });

/* 05 — VALIDATION ---------------------------------------------------------- */
secHead(536, 338, 5, 'VALIDATION STATUS', 'FOUR GATES OPEN · NO CLAIM OF VALIDATION', 285);
line(536, 350, 541, 474, 'acc');
GATES.forEach((v, i) => {
  const y = 368 + i * 27;
  rect(548, y - 5, 24, 7, 'thin', PAPER);
  txt(560, y + .2, 'UNRUN', { size: 2.7, fill: ACC, anchor: 'middle', weight: 600, ls: .06 });
  txt(578, y, v[0], { size: 4.2, weight: 500 });
  txt(578, y + 6, v[1], { size: 2.8 });
  txt(578, y + 11.4, v[2], { size: 2.5, fill: MUT });
});
txt(536, 484, 'Closed-form arithmetic is not validation. Nothing on this sheet is certified.', { size: 2.8, fill: ACC });

/* 06 — HOW TO READ THIS SET ------------------------------------------------ */
txt(24, 444, 'READ THIS SET IN ORDER', { size: 2.8, fill: MUT, ls: .12, weight: 500 });
[['01', 'GENERAL ARRANGEMENT — what it is and what it records'],
 ['02', 'TILE & CELL INTERFACE — how a tile is built and tolerated'],
 ['03', 'SYSTEM & PARTS — signal chain, cameras and real parts'],
 ['04', 'PARTS LIST & VALIDATION — what to buy, what is unproven']].forEach((r, i) => {
  const y = 455 + i * 9;
  txt(24, y, r[0], { size: 3, fill: ACC, weight: 600 });
  txt(38, y, r[1], { size: 3 });
});

/* 07 — LIMITS -------------------------------------------------------------- */
txt(24, 496, 'LIMITS OF THIS REVISION', { size: 2.8, fill: MUT, ls: .12, weight: 500 });
txt(24, 508, 'REV A READS VERTICAL FORCE ONLY. SHEAR IS INFERRED BY THE MODEL, NOT MEASURED.', { size: 2.9 });
txt(24, 518, 'NO PALM PRESSURE MAP. NO CLINICAL OR INJURY-RISK CLAIM. RESEARCH INSTRUMENT ONLY.', { size: 2.9 });
txt(24, 528, 'BOM 83.4 kg · $3 087 HARDWARE · $5 337 WITH THREE PHONES', { size: 2.9 });
txt(24, 544, 'DATUM A = FINISHED WALKING SURFACE · X ALONG A ROW · Y ALONG A COLUMN', { size: 2.7, fill: MUT });
txt(24, 554, 'GENERAL TOLERANCES ISO 2768-m · INTERPRET PER ASME Y14.5-2018', { size: 2.7, fill: MUT });

revisionBlock();
titleBlock(1);
