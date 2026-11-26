'use strict';
/* BF-A-04 — PARTS LIST & VALIDATION.  The buying list, the rejected paths,
   and a plain statement of what has not been proved. */

init(841, 594, 'a1');
a1Shell(4, 'BF-A-04', 'PARTS LIST & VALIDATION   ·   REV A   ·   2026-11-26');

/* 01 — PARTS LIST ---------------------------------------------------------- */
secHead(24, 88, 1, 'PARTS LIST', '15 ITEMS · IDS MATCH docs/blueprint/BOM.md', 600);
const BX = 24, cols = [0, 18, 76, 330, 378];
const heads = ['ITEM', 'PART', 'DESCRIPTION', 'QTY', 'SPECIFICATION'];
heads.forEach((h, i) => txt(BX + cols[i], 116, h, { size: 2.7, fill: MUT, ls: .09 }));
line(BX, 120, 630, 120, 'thin');
BOM.forEach((r, i) => {
  const y = 134 + i * 12;
  txt(BX + cols[0], y, r[0], { size: 3.1, fill: MUT });
  txt(BX + cols[1], y, r[1], { size: 3.2, weight: 500 });
  txt(BX + cols[2], y, r[2], { size: 3.2 });
  txt(BX + cols[3], y, r[3], { size: 3.2, anchor: 'middle' });
  txt(BX + cols[4], y, r[4], { size: 3, fill: MUT });
  if (i % 2 === 1) line(BX, y + 4, 630, y + 4, 'hair');
});
txt(24, 320, 'PRICES ARE INDICATIVE STREET PRICES CHECKED 2026-11-26; NO QUOTES ARE IN HAND.', { size: 2.8, fill: MUT });

/* 02 — REJECTED PATHS ------------------------------------------------------ */
secHead(640, 88, 2, 'REJECTED', 'DECISIONS THAT DID NOT SURVIVE', 181);
[
  ['HX711', '80 SPS MAX, 10 SPS DEFAULT. CANNOT RESOLVE A <10 ms IMPACT TRANSIENT.'],
  ['ADS1256', '30 kSPS BUT MULTIPLEXED. UP TO 1 ms PHASE SKEW AT 1 kHz LOGGING.'],
  ['TRI-AXIAL CELL', 'CORRECT SENSOR, BUT COST PER CELL EXCEEDS THE WHOLE DECK BUDGET.'],
  ['CUSTOM PCB FAB', 'HAND-BUILT CARRIER IS ENOUGH FOR NINE UNITS; FAB COMES LATER.']
].forEach((r, i) => {
  const y = 116 + i * 54;
  rect(640, y, 181, 48, 'hair', PAPER);
  line(640, y, 642.6, y, 'acc');
  txt(646, y + 12, r[0], { size: 4, weight: 500 });
  txt(646, y + 23, r[1], { size: 2.8 });
});

/* 03 — VALIDATION ---------------------------------------------------------- */
secHead(24, 338, 3, 'VALIDATION', 'FOUR GATES · ALL UNRUN · NO CLAIM IS VALID', 600);
GATES.forEach((v, i) => {
  const x = 24 + i * 153, y = 360;
  rect(x, y, 146, 76, 'hair', PAPER);
  line(x, y, x, y + 76, 'acc');
  txt(x + 6, y + 13, 'UNRUN', { size: 2.9, fill: ACC, weight: 600, ls: .08 });
  txt(x + 6, y + 30, v[0], { size: 5, weight: 500 });
  txt(x + 6, y + 44, v[1], { size: 2.8 });
  txt(x + 6, y + 56, v[2], { size: 2.7, fill: MUT });
  txt(x + 6, y + 68, 'METHOD WRITTEN · RESULT ABSENT', { size: 2.4, fill: MUT });
});
txt(24, 456, 'CLOSED-FORM ARITHMETIC (δ 0.288 mm, SF 12.99) IS AN ESTIMATE, NOT A TEST RESULT.', { size: 3, fill: ACC });
txt(24, 468, 'THE A1 SHEETS AND THIS LIST ARE A BUILD PROPOSAL, NOT A QUALIFICATION REPORT.', { size: 3 });

/* 04 — ASSUMPTIONS --------------------------------------------------------- */
secHead(640, 338, 4, 'ASSUMPTIONS', 'MUST BE MEASURED BEFORE ANY CLAIM', 181);
[
  'SHEAR IS INFERRED BY THE MODEL',
  'CoP ERROR ≤10 mm IS A TARGET',
  'SYNC RESIDUAL ≤8 ms IS A TARGET',
  'NO CLINICAL OR INJURY CLAIM',
  'NOT CERTIFIED MEDICAL EQUIPMENT'
].forEach((s, i) => txt(640, 370 + i * 14, `—  ${s}`, { size: 2.9 }));
txt(640, 452, 'SOURCE: docs/blueprint/DESIGN.md', { size: 2.6, fill: MUT });

revisionBlock();
titleBlock(4);
