'use strict';
/* BREAKFLOOR — one sheet, six named perspectives. No section numbers, no prose. */

init(841, 594, 'a1');

rect(20, 20, 801, 554, 'frame');
txt(24, 46, 'BREAKFLOOR 3×3', { size: 14, weight: 500, ls: .01 });
txt(817, 34, 'BF-A-00', { size: 6.2, anchor: 'end', weight: 500 });
txt(817, 43, 'VIEWS  ·  REV A  ·  2026-11-26', { size: 2.8, anchor: 'end', fill: MUT, ls: .06 });
line(20, 66, 821, 66, 'thin');

function perspective(x, y, name, scale) {
  txt(x, y, name, { size: 7.2, weight: 500, ls: .01 });
  txt(x + 244, y, scale || '', { size: 3, anchor: 'end', fill: MUT, ls: .06 });
  line(x, y + 7, x + 244, y + 7, 'hair');
}

/* PLAN --------------------------------------------------------------------- */
perspective(24, 88, 'PLAN', '1:4');
cadView('Plan', 145, 215, 2.5, 'cad-fine');
/* Section cut through the tile joint at y = +85. */
const cutY = 215 - 85 * .25;
line(30, cutY, 259, cutY, 'acc');
arrow(30, cutY, 180); arrow(259, cutY, 0);
txt(24, cutY + 1.2, 'A', { size: 3.6, fill: ACC, weight: 500 });
txt(262, cutY + 1.2, 'A', { size: 3.6, fill: ACC, weight: 500 });
dimH(32, 258, 340, '904', { from: 327, size: 3.6 });

/* ISOMETRIC ---------------------------------------------------------------- */
perspective(290, 88, 'ISOMETRIC');
cadView('Isometric', 412, 205, .95);

/* FRONT -------------------------------------------------------------------- */
perspective(572, 88, 'FRONT', '1:5');
cadView('Front', 694, 205, 2.2, 'cad-fine');
dimV(191.4, 218.6, 806, '124', { from: 794, size: 3.4 });

line(24, 354, 816, 354, 'hair');

/* SECTION ------------------------------------------------------------------ */
perspective(24, 372, 'SECTION A-A', '1:2');
cadView('Section_A_A', 145, 460, 1.2);

/* TILE --------------------------------------------------------------------- */
perspective(290, 372, 'TILE', '1:2');
cadView('Tile_Open', 412, 465, 1.05);

/* CELL --------------------------------------------------------------------- */
perspective(572, 372, 'CELL', '2:1');
cadView('Detail_C', 694, 460, 1.1);

line(24, 556, 816, 556, 'hair');
txt(24, 566, '904 × 904 × 124 mm   ·   9 TILES   ·   36 CELLS', { size: 3, fill: MUT, ls: .05 });
txt(816, 566, 'ISO 2768-m  ·  mm', { size: 2.8, anchor: 'end', fill: MUT, ls: .05 });
