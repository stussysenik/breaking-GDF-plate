# BOM — BREAKFLOOR-3×3 / Rev A

Ground-force deck: 9 cells (3×3), 3 LiDAR iPhones, 1 kHz synchronized force, 60 Hz multi-view RGB-D.
Prices are indicative street prices checked 2026-11-26; `est.` means scaled from a published build, not a quote.

## Mechanical — per cell (×9)

| ID | Part | Spec | Qty | Unit | Ext | Source / note |
|---|---|---|---:|---:|---:|---|
| M01 | Top walking plate | 6061-T6, 300×300×10 mm, bead-blast, 2 mm PU grip sheet bonded | 9 | $32 est. | $288 | Rev A: 6 mm failed closed-form deflection (0.688 mm vs 0.30 mm target); 10 mm gives 0.288 mm. Price held pending quote |
| M02 | Base frame plate | 6061-T6, 300×300×8 mm, 4 machined cell pockets | 9 | $26 est. | $234 | Same lineage |
| M03 | Shear-beam load cell | DYX-301, 500 kg, 2.0±0.05 mV/V, 130×32×32 mm, M12×1.75 | 36 | $15–31 | $720 | $15 sensorday.com, $31 lollette.com; qty 36 should land ~$16 |
| M04 | Cell mount bracket | PETG-CF printed or 6 mm laser-cut steel, 60×60×25 mm | 36 | $4 | $144 | Print = cheap, steel = stiffer; steel recommended at impact |
| M05 | M12 cell bolts + washers + threadlock | A2-70, M12×1.75, 60 mm | 36 | $4 | $144 | |
| M06 | Levelling foot | M10 adjust screw + locknut, ±10 mm | 36 | $3 | $108 | Needed: 9-cell coplanarity is the calibration baseline |
| M07 | Gap bridge strip | EPDM 2×12×300 mm, bonded one side only | 12 | $2.5 | $30 | Prevents hand/foot falling into the 2 mm cell gap |
| M08 | Subframe rail | 60×40×2 mm Al RHS, 4 × 904 mm + 6 × 824 mm | 1 set | $120 | $120 | Outer rails at x=±422 keep the frame inside 904; cross bearers overlap them by 20 mm |
| M09 | Rail corner brackets | 90° Al gusset + M8 hardware | 24 | $2.5 | $60 | |
| M10 | Cable tray | 60 mm slotted trunking + 9 dropouts | 1 set | $50 | $50 | Separates cell cable from sync/power |

Mechanical subtotal ≈ **$1,898**

## Electronics — synchronized acquisition

| ID | Part | Spec | Qty | Unit | Ext | Source / note |
|---|---|---|---:|---:|---:|---|
| E01 | ADC module | TI ADS131M04, 4-ch simultaneous 24-bit ΔΣ, PGA≤128, up to 64 kSPS | 9 | $21.40 | $193 | IC $8.40 @1 (Spirit Electronics) + PCB $8 + passives $5; run at 2 kSPS, log 1 kHz |
| E02 | Cell input board | 4× terminal block, RC anti-alias (fc≈500 Hz), 5 V excitation return | 9 | $6 | $54 | No external INA needed: PGA 64 on 10 mV FS gives 640 mV into ±1.2 V |
| E03 | MCU | Teensy 4.1, SPI master, USB device, GPS/time sync GPIO | 1 | $32 | $32 | 36 ch × 1 kHz × 24 bit ≈ 108 kB/s — well inside USB |
| E04 | Host logger | Raspberry Pi 5 (8 GB) + 512 GB NVMe SSD | 1 | $180 | $180 | Raw binary + sidecar metadata; no cloud dependency |
| E05 | Power | 5 V/10 A PSU, 3× buck 5 V/3 A, fuse + switch | 1 set | $55 | $55 | |
| E06 | Sync cue | 3× 1 m addressable LED strip + MOSFET driver, driven by MCU GPIO | 1 set | $45 | $45 | Visible flash inside all 3 camera frustums |
| E07 | Cables | 36× shielded 4-wire cell cable (3 m), USB-C, CAT6 | 1 set | $120 | $120 | Star-ground at ADC board only |
| E08 | Enclosure + UI | DIN rail box, power switch, 9 status LEDs, e-stop | 1 | $60 | $60 | |

Electronics subtotal ≈ **$739**

## Vision rig

| ID | Part | Spec | Qty | Unit | Ext | Source / note |
|---|---|---|---:|---:|---:|---|
| C01 | iPhone Pro with LiDAR | 12 Pro → 18 Pro / Pro Max; matched model + locked iOS/firmware | 3 | $0 owned / $700–1000 | $0–3000 | Apple: only Pro/Pro Max carry LiDAR; 17/18 Pro confirmed |
| C02 | Heavy tripod | 1.5–2.3 m, geared column, 3-section | 3 | $65 | $195 | |
| C03 | Phone clamp + arm | Metal clamp, 1/4-20, counterweight bag | 3 | $35 | $105 | Clamp must hold phone in portrait/landscape lock |
| C04 | Calibration checkerboard | 720×540 mm printed on 5 mm Al plate | 1 | $40 | $40 | OpenCap uses the same size |
| C05 | LED calibration wand | Dual-color red/green, 600 mm baseline | 1 | $35 | $35 | Bundle-adjust extrinsic calibration |
| C06 | Power banks | 20 000 mAh USB-C PD, 3× | 3 | $25 | $75 | Long sessions, no cable in frame |

Vision subtotal ≈ **$450** (phones excluded)

## Totals

- **Rev A hardware without phones: ≈ $3,087**
- **With 3 used LiDAR iPhones (≈ $750 each): ≈ $5,337**
- **Floor-only A0** (4-cell plates, plywood substrate, 1 phone): ≈ **$1,650**
- Reference sanity check: published open 3-axis plate ≈ $300 components (2023, 100 Hz); open vertical plate ≈ $820 (2026, 1 kHz, 500 kg cells). This BOM sits in that family.

## Explicit rejections

- **HX711** — 80 SPS max, 10 SPS default. Cannot resolve a <10 ms impact transient. Rejected.
- **ADS1256** — 30 kSPS but multiplexed, so 4 channels per plate carry up to 1 ms phase skew at 1 kHz logging. Acceptable for Rev A0, rejected for Rev A.
- **Tri-axial commercial load cells** — correct but cost per cell exceeds the whole deck budget. Replaced by 4 vertical beams + ML-estimated shear (Rev A) or 4 mid-side cantilever beams (Rev B).
- **Custom PCB fab run** — hand-built carrier board per ADC is enough for 9 units; the design is open so a fab run can come later.
