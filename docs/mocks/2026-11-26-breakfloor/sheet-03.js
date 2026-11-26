'use strict';
/* BF-A-03 — SYSTEM & PARTS.  The cameras, the signal chain and the actual
   purchasable items, each with the numbers that justify the choice. */

init(841, 594, 'a1');
a1Shell(3, 'BF-A-03', 'SYSTEM & PARTS   ·   REV A   ·   2026-11-26');

/* 01 — VISION RIG ---------------------------------------------------------- */
secHead(24, 88, 1, 'VISION RIG', 'SCALE 1:25  ·  THREE MATCHED LiDAR iPHONES', 192);
const rx = x => 140 + x * .04, ry = y => 205 - y * .04;
rect(rx(-452), ry(452), 904 * .04, 904 * .04, 'thin');
line(rx(-452), ry(0), rx(452), ry(0), 'chain');
line(rx(0), ry(-452), rx(0), ry(452), 'chain');
circ(rx(0), ry(0), 1.2, 'thin', PAPER);
const CAMS = [
  { n: 'C1', x: 1556, y: -1556, lx: 196, ly: 276, s: '−45°  2.2 m  1.5 m' },
  { n: 'C2', x: 1556, y: 1556, lx: 196, ly: 134, s: '+45°  2.2 m  1.5 m' },
  { n: 'C3', x: 2600, y: 0, lx: 250, ly: 205, s: '0°  2.6 m  2.3 m' }
];
CAMS.forEach(c => {
  const x = rx(c.x), y = ry(c.y);
  line(x, y, rx(0), ry(0), 'dash');
  for (const sx of [-452, 452]) for (const sy of [-452, 452]) line(x, y, rx(sx), ry(sy), 'hair');
  const a = Math.atan2(ry(0) - y, rx(0) - x), s = 5;
  poly([[x + Math.cos(a) * s, y + Math.sin(a) * s],
        [x + Math.cos(a + 2.5) * s, y + Math.sin(a + 2.5) * s],
        [x + Math.cos(a - 2.5) * s, y + Math.sin(a - 2.5) * s]], 'thin', INK);
  txt(c.lx, c.ly, c.n, { size: 3.6, weight: 500 });
});
line(24, 290, 64, 290, 'thin');
line(24, 287.5, 24, 292.5, 'thin'); line(64, 287.5, 64, 292.5, 'thin');
txt(44, 286, '1 m', { size: 2.7, anchor: 'middle', fill: MUT });
txt(100, 293, 'AIM (0, 0, 600)', { size: 2.8, fill: MUT });
[['C1', '−45°  2.2 m  1.5 m  ·  pitch 22.2°'],
 ['C2', '+45°  2.2 m  1.5 m  ·  pitch 22.2°'],
 ['C3', '0°  2.6 m  2.3 m  ·  pitch 33.2°']].forEach((r, i) => {
  const y = 306 + i * 9;
  txt(24, y, r[0], { size: 2.9, weight: 600 });
  txt(40, y, r[1], { size: 2.9 });
});
txt(24, 338, 'SYNC: LED CUE + KEYPOINT X-CORR · NO GENLOCK', { size: 2.8, fill: ACC });

/* 02 — SIGNAL CHAIN -------------------------------------------------------- */
secHead(270, 88, 2, 'SIGNAL CHAIN', '36 CHANNELS · 1 kHz · ONE COMMON CLOCK', 270);
function block(x, y, w, h, title, sub, accent) {
  rect(x, y, w, h, 'thin', PAPER);
  line(x, y + 12, x + w, y + 12, 'hair');
  txt(x + 4, y + 9, title, { size: 3.5, weight: 500, fill: accent ? ACC : INK });
  txt(x + 4, y + 21, sub, { size: 2.7, fill: MUT });
}
function down(x, y1, y2, label) {
  line(x, y1, x, y2, 'thin'); arrow(x, y2, 90, .8);
  if (label) txt(x + 3, (y1 + y2) / 2 + 1, label, { size: 2.6, fill: MUT });
}
block(280, 116, 140, 26, '9 TILES × 4 CELLS', '36 × DYX-301 · 500 kg');
down(350, 142, 160, '36 SHIELDED PAIRS');
block(280, 162, 140, 26, '9 × ADS131M04', '4 ch · 24 bit · 2 kSPS');
down(350, 188, 206, 'SPI · 9 CS');
block(280, 208, 140, 26, 'TEENSY 4.1', 'SPI master · USB device');
down(350, 234, 252, 'USB · 108 kB/s');
block(280, 254, 140, 26, 'RASPBERRY PI 5', '8 GB · 512 GB NVMe');
line(420, 221, 452, 221, 'thin');
block(452, 208, 88, 26, 'SYNC CUE', 'GPIO · MOSFET', true);
down(496, 234, 252, '×3');
block(452, 254, 88, 26, '3 × iPHONE', 'LED in frustum', true);
line(452, 280, 420, 280, 'thin');
txt(424, 277, 'USB-C', { size: 2.5, fill: MUT, anchor: 'end' });
txt(270, 300, 'RECORD  u64 tick · i32 ch[36] · u8 sync_state · u16 crc', { size: 2.8, weight: 500 });
txt(270, 311, 'RC ANTI-ALIAS fc ≈ 482 Hz · 5 V EXC · STAR GND AT ADC', { size: 2.8, fill: MUT });
txt(270, 322, 'SHIELD TERMINATED AT ADC ONLY · NO GND LOOP', { size: 2.8, fill: MUT });
txt(270, 338, 'HX711 REJECTED: 80 SPS · ADS1256 REJECTED: MULTIPLEXED SKEW', { size: 2.8, fill: ACC });

/* 03 — PARTS --------------------------------------------------------------- */
secHead(580, 88, 3, 'PARTS', 'MANUFACTURER IMAGES · NOT TO SCALE', 241);
const PARTS = [
  { id: 'M03', name: 'LOAD CELL', spec: 'DYX-301 · 500 kg', qty: '36 × $16.00', img: 'parts/dyx_use.jpg' },
  { id: 'E01', name: 'ADC CARRIER', spec: 'ADS131M04 · 4 ch', qty: '9 × $21.40', img: 'parts/adc_use.png' },
  { id: 'E03', name: 'MCU', spec: 'Teensy 4.1', qty: '1 × $32.00', img: 'parts/teensy_crop.jpg' },
  { id: 'E04', name: 'HOST LOGGER', spec: 'Raspberry Pi 5', qty: '1 × $180.00', img: 'parts/rpi_use.jpg' },
  { id: 'C01', name: 'LiDAR CAMERA', spec: 'iPhone 16 Pro', qty: '3 × $750.00', img: 'parts/iphone_crop.png' },
  { id: 'M08', name: 'FRAME RAIL', spec: '60×40 6061-T6', qty: '1 set · $120', img: 'parts/extrusion_use.jpg' }
];
PARTS.forEach((p, i) => {
  const col = i % 2, row = Math.floor(i / 2);
  const x = 580 + col * 124, y = 98 + row * 84;
  rect(x, y, 116, 78, 'hair');
  const clip = mk('clipPath', { id: `pc${i}` });
  mk('rect', { x: x + 3, y: y + 3, width: 56, height: 56 }, clip);
  mk('image', {
    href: p.img, x: x + 3, y: y + 3, width: 56, height: 56,
    preserveAspectRatio: 'xMidYMid slice', 'clip-path': `url(#pc${i})`,
    style: 'filter:grayscale(1) contrast(1.03)'
  });
  rect(x + 3, y + 3, 56, 56, 'hair');
  txt(x + 64, y + 12, p.name, { size: 2.9, weight: 500 });
  txt(x + 64, y + 23, p.spec, { size: 2.6, fill: MUT });
  txt(x + 64, y + 34, p.qty, { size: 2.7 });
  line(x + 64, y + 40, x + 112, y + 40, 'hair');
  txt(x + 64, y + 49, p.id, { size: 2.8, fill: MUT, ls: .08 });
});

/* 04 — SYSTEM NOTES -------------------------------------------------------- */
secHead(24, 358, 4, 'SYSTEM NOTES', 'WHAT THE ELECTRICAL AND VISION DESIGN COMMITS TO', 530);
[
  '8   CHANNEL MAP Tij → ADC i; C1..C4 = +X+Y, −X+Y, −X−Y, +X−Y',
  '9   STAR GROUND AT EACH ADC; SHIELD BONDED AT ADC END ONLY',
  '10  DESIGN LOAD 2 500 N PER TILE; CLOSED-FORM SF 12.99, FEM PENDING',
  '11  DECK fₙ TARGET ≥ 40 Hz; MODAL TEST PENDING',
  '12  FEM, MODAL, ASTM E74, REFERENCE PLATE: NONE EXECUTED',
  '14  83.4 kg BOM · 94.9 kg SOLID UPPER BOUND · $3 087 / $5 337'
].forEach((s, i) => txt(24, 382 + i * 12, s, { size: 3 }));

/* 05 — TOTALS -------------------------------------------------------------- */
secHead(580, 358, 5, 'TOTALS', 'INDICATIVE STREET PRICES · CHECKED 2026-11-26', 241);
stat(580, 398, '$3 087', 'HARDWARE WITHOUT PHONES', { size: 11 });
stat(580, 434, '$5 337', 'WITH THREE USED PHONES', { size: 11 });
txt(580, 462, '83.4 kg BOM  ·  94.9 kg SOLID-MODEL UPPER BOUND', { size: 2.8, fill: MUT });

revisionBlock();
titleBlock(3);
