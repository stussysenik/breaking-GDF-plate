'use strict';
/* BF-A-02 — TILE & CELL INTERFACE.  Four views, each with room for its own
   dimensions, leaders and a stated tolerance. */

init(841, 594, 'a1');
a1Shell(2, 'BF-A-02', 'TILE & CELL INTERFACE   ·   REV A   ·   2026-11-26');

/* 01 — TILE PLAN ----------------------------------------------------------- */
secHead(24, 88, 1, 'TILE PLAN', 'SCALE 1:2  ·  TOP PLATE REMOVED  ·  4 CELLS', 192);
const TC = { x: 140, y: 205, k: 4 / 3 };
cadView('Tile_Open', TC.x, TC.y, TC.k, 'cad-detail');
const u = TC.k * .5;                       // sheet mm per real mm
line(TC.x - 150 * u, TC.y, TC.x + 150 * u, TC.y, 'chain');
line(TC.x, TC.y - 150 * u, TC.x, TC.y + 150 * u, 'chain');
for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
  const cx = TC.x + sx * 125 * u, cy = TC.y - sy * 85 * u;
  circ(cx, cy, 1.5, 'thin', PAPER); circ(cx, cy, .6, '', INK);
  txt(cx + 3, cy - 3, `C${(sx === 1 ? (sy === 1 ? 1 : 4) : (sy === 1 ? 2 : 3))}`, { size: 2.8, weight: 500, cls: 'lbl' });
}
dimH(TC.x - 150 * u, TC.x + 150 * u, 320, '300', { from: TC.y + 150 * u, size: 3.4 });
dimH(TC.x - 125 * u, TC.x + 125 * u, 332, '250', { from: TC.y + 150 * u, size: 2.9 });
dimH(TC.x - 135 * u, TC.x + 135 * u, 342, '270', { from: TC.y + 150 * u, size: 2.9 });
dimV(TC.y - 85 * u, TC.y + 85 * u, 256, '170', { from: TC.x + 150 * u, size: 2.9 });
dimV(TC.y - 16 * u, TC.y + 16 * u, 266, '32', { from: TC.x + 150 * u, size: 2.8 });
datum(24, 300, 'A', TC.x - 150 * u, TC.y + 150 * u, 0);

/* Middle band — why four readings, and how CoP is formed from them. */
txt(270, 304, 'WHY FOUR CELLS', { size: 4.2, weight: 500, ls: .04 });
txt(270, 315, 'FOUR VERTICAL BEAMS GIVE Fz AND TWO MOMENTS.', { size: 3 });
txt(270, 324, 'THE FOURTH READING RESOLVES CoP AND EXPOSES', { size: 3 });
txt(270, 333, 'AN OFF-CENTRE LOAD. SHEAR IS NOT MEASURED.', { size: 3, fill: ACC });
txt(270, 345, 'REV B ADDS FOUR MID-SIDE BEAMS FOR DIRECT Fx/Fy.', { size: 2.8, fill: MUT });
txt(540, 304, 'CoP FROM FOUR READINGS', { size: 4.2, weight: 500, ls: .04 });
txt(540, 316, 'CoPx = Σ Fi xi / Σ Fi', { size: 3.4 });
txt(540, 327, 'CoPy = Σ Fi yi / Σ Fi', { size: 3.4 });
txt(540, 338, 'Fz = Σ Fi      xi, yi = ±125, ±85', { size: 3 });

/* 02 — CELL INTERFACE ------------------------------------------------------ */
secHead(270, 88, 2, 'CELL INTERFACE', 'DETAIL C  ·  SCALE 2:1  ·  BUTTON AND STUD', 270);
const CC = { x: 420, y: 190 };
const cx = r => (r - 125) * 2, cz = z => -(z - 95) * 2;
cadView('Detail_C', CC.x, CC.y, 1, 'cad-detail');
dimV(172, 236, 348, '32', { from: CC.x + cx(95), size: 3 });
dimV(186, 172, 498, '8', { from: CC.x + cx(155), size: 3 });
dimV(156, 186, 498, '10', { from: CC.x + cx(155), size: 3 });
leader([[CC.x, 164], [CC.x + 14, 157], [CC.x + 24, 157]], CC.x + 26, 159, 'Ø24 SPHERICAL', { size: 2.9 });
leader([[CC.x, 154], [CC.x + 14, 259], [CC.x + 24, 259]], CC.x + 26, 261, 'M12 × 1.75', { size: 2.9 });
fcf(270, 272, ['perp', '0.10', 'A']);
txt(307, 276, 'STUD TO DATUM A', { size: 2.8, fill: MUT });
txt(270, 290, 'M12 TORQUE PER DYX-301 DATASHEET — VERIFY · LOCTITE 243', { size: 2.8 });

/* 03 — EDGE JOINT ---------------------------------------------------------- */
secHead(540, 88, 3, 'EDGE JOINT', 'DETAIL B  ·  SCALE 5:1  ·  TWO PLATES, ONE BRIDGE', 281);
const EC = { x: 680, y: 190 };
const ex = r => (r - 152.5) * 5, ez = z => -(z - 115) * 5;
cadView('Detail_B', EC.x, EC.y, 1, 'cad-detail');
dimH(EC.x + ex(150), EC.x + ex(152), 118, '2', { from: EC.y + ez(124), size: 3 });
dimV(EC.y + ez(122), EC.y + ez(112), 602, '10', { from: EC.x + ex(138), size: 3 });
dimV(EC.y + ez(124), EC.y + ez(122), 594, '2', { from: EC.x + ex(138), size: 3 });
dimV(EC.y + ez(124), EC.y + ez(112), 762, '12', { from: EC.x + ex(162), size: 3 });
leader([[EC.x + ex(151), EC.y + ez(116)], [762, 266], [778, 266]], 780, 260, 'EPDM 2×12', { size: 2.8 });
txt(556, 276, 'BONDED ONE SIDE ONLY · ADJACENT PLATES DEFLECT INDEPENDENTLY', { size: 2.8, fill: MUT });
finish(556, 292, 'Ra 1.6 ON WALKING FACES', 1, 2.8);

/* 04 — GEOMETRIC CONTROL --------------------------------------------------- */
secHead(24, 358, 4, 'GEOMETRIC CONTROL', 'ASME Y14.5-2018 · DATUMS SET ON THIS SHEET', 192);
fcf(24, 388, ['flat', '0.10']); txt(59, 392, 'TOP PLATE WALKING FACE', { size: 3 });
fcf(24, 406, ['par', '0.30']); txt(59, 410, 'DECK COPLANARITY, 9 TILES', { size: 3 });
fcf(24, 424, ['perp', '0.10', 'A']); txt(65, 428, 'CELL STUD TO DATUM A', { size: 3 });
txt(24, 450, 'GENERAL TOLERANCES ISO 2768-m', { size: 2.9, fill: MUT });
txt(24, 460, 'GAP 2 ±0.2 TYP · BREAK EDGES 0.2–0.5', { size: 2.9, fill: MUT });

/* 05 — MANUFACTURING NOTES ------------------------------------------------- */
secHead(240, 358, 5, 'BUILD NOTES', 'SEQUENCE MATTERS: COPLANARITY IS THE CALIBRATION BASE', 340);
[
  '1  INTERPRET PER ASME Y14.5-2018; ISO 2768-m',
  '2  REMOVE BURRS; BREAK SHARP EDGES 0.2–0.5',
  '3  DATUM A = WALKING SURFACE; B, C = TILE EDGES',
  '4  SHIM NINE TOP FACES COPLANAR WITHIN ±0.5',
  '5  PRELOAD EACH CELL 20 % FS; SHIM TO SHARE LOAD',
  '6  M12 TORQUE PER DYX-301 DATASHEET — VERIFY',
  '7  BOND GRIP WITH 3M VHB 5952; NO THROUGH BOLTS'
].forEach((s, i) => txt(240, 382 + i * 11, s, { size: 3 }));

/* 06 — MATERIALS ----------------------------------------------------------- */
secHead(600, 358, 6, 'MATERIALS', 'BY ITEM ID · SEE SHEET 04 FOR THE FULL LIST', 221);
[
  ['M01', '6061-T6 + PU 60A'],
  ['M02', '6061-T6 BASE'],
  ['M04', '6 mm STEEL BRACKET'],
  ['M07', 'EPDM 2×12×300'],
  ['M08', '6061-T6 RHS 60×40×2'],
  ['FIN', 'BEAD BLAST · Ra 1.6']
].forEach((r, i) => {
  const y = 384 + i * 11;
  txt(600, y, r[0], { size: 2.8, fill: MUT });
  txt(636, y, r[1], { size: 3 });
});

revisionBlock();
titleBlock(2);
