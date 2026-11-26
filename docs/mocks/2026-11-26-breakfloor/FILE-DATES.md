# File dates and progression

The date of every file, earliest first. `Created` is the first git commit
that added the file, or the render time for rasters added this session;
`last` is its most recent commit. Times are local (+0100).
A `*` after the commit means the file is also modified in the working tree.
A `—` means the file is new and uncommitted. Paths are current paths;
renamed files keep the date of their earlier name.

## Progression — 2026-11-26

| Time | Pass | What changed |
|---|---|---|
| 01:23 | scope + first mock | blueprint scope; `mock.html` and its three screenshots; DOCS, JOURNAL, folder README |
| 01:37 | engineering canvas | `engineering.html` and four captures — analysis, cell, iso, wiring |
| 01:38 | blueprint restored | `docs/blueprint/BOM.md` + `DESIGN.md` moved from `blueprint/` |
| 03:18 | FreeCAD B-rep | model, TechDraw, nine SVG projections, STEP, baseline 23/23 GREEN; parts photos; first composed sheet |
| 03:30 | 16:9 exports | letterboxed A1 at 1920 and 3840 |
| 03:47 | primitives + review | `draw.js`/`draw.css`, TechDraw manifest, IDEA research, inspection crops |
| 04:02 | four A1 sheets + deck | sheets 01–04, twelve 16:9 pages, `render.sh`; `sheet.js` superseded |
| 13:24 | Story set | ten 1080×1920 frames, contact proof, visual philosophy |
| 13:45 | consolidated views | one A1 front sheet, six named perspectives; rasters at 13:48 |
| 13:59 | R&D organization | nested folders, per-folder READMEs, named rasters, this date index |
| 14:09 | Story v2 | chrome removed, spacing redistributed, SENSORS / PARTS / ASSEMBLED added; all rasters re-exported |
| 14:36 | Story v3 — exploded | eight real B-rep layers separated in FreeCAD, per-layer TechDraw SVGs, leader callouts in frame 14 |
| 15:13 | Story v4 — assembly hologram | frame 15 stages the same eight solids on a reticle with build-order nodes, material and quantity callouts, a seated ghost, and a 2x hero export |
| 15:50 | Blueprint alternative | frame 13 in sampled 00419f field with white linework at 1x and 2x; paper frame byte-identical |
| 16:00 | IKB section | all fifteen Story frames in International Klein Blue 002fa7 with white linework, a standalone frame 13 pair and a blue contact proof |
| 16:11 | legibility pass | TechDraw paths clamped to a 1.8px screen floor with non-scaling-stroke; frame 13 panels reflowed into the safe area; all three sets re-exported |
| 16:26 | weight balance | TechDraw floor eased to 1.2 px, chrome widths midpointed; all three sets and both proofs re-exported |

Superseded in order: `mock.html` → `engineering.html` → `sheet.js` →
`sheet-01…04.js` + `deck.js` → `views.js` as the front sheet.
Flat rasters `sheet-v*`, `eng-*`, `shot-*`, `crop-*`, `crops/`, `audit/` are
now in `archive/`; `blueprint/` is now `docs/blueprint/`.

## Every file

| Created | File | Commit | Subject |
|---|---|---|---|
| 2026-11-26 01:23 · last 2026-11-26 16:26 | `DOCS.md` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 01:23 · last 2026-11-26 16:26 | `JOURNAL.md` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 01:23 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/README.md` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 01:23 | `docs/mocks/2026-11-26-breakfloor/_source/mock.html` | cb5228f | feat(mock): preview deck blueprints |
| 2026-11-26 01:23 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/mock-A0-dark.png` | cb5228f | feat(mock): preview deck blueprints |
| 2026-11-26 01:23 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/mock-iso.png` | cb5228f | feat(mock): preview deck blueprints |
| 2026-11-26 01:23 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/mock-plan.png` | cb5228f | feat(mock): preview deck blueprints |
| 2026-11-26 01:37 | `docs/mocks/2026-11-26-breakfloor/_source/engineering.html` | bf38d7e | feat(canvas): verify deck deflection |
| 2026-11-26 01:37 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/engineering-analysis.png` | bf38d7e | feat(canvas): verify deck deflection |
| 2026-11-26 01:37 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/engineering-cell.png` | bf38d7e | feat(canvas): verify deck deflection |
| 2026-11-26 01:37 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/engineering-iso.png` | bf38d7e | feat(canvas): verify deck deflection |
| 2026-11-26 01:37 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/engineering-wiring.png` | bf38d7e | feat(canvas): verify deck deflection |
| 2026-11-26 01:38 · last 2026-11-26 03:18 | `docs/blueprint/BOM.md` | c625c2a | docs(geometry): rails mass gates |
| 2026-11-26 01:38 · last 2026-11-26 03:18 | `docs/blueprint/DESIGN.md` | c625c2a | docs(geometry): rails mass gates |
| 2026-11-26 03:18 | `cad/.gitignore` | ceb2ffe | chore(cad): ignore generated backups |
| 2026-11-26 03:18 · last 2026-11-26 14:21 | `cad/BF-A-01-TechDraw.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 03:18 | `cad/BF-A-01.FCStd` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/BF-A-01.step` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/baseline.json` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 · last 2026-11-26 03:27 | `cad/build_model.py` | 85b990c | draw(review): bom symbols torque |
| 2026-11-26 03:18 · last 2026-11-26 14:21 | `cad/build_sheet.py` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 03:18 | `cad/cad_views.js` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/check_baseline.py` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Detail_B.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Detail_C.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Detail_Cell.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Front.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Isometric.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Plan.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Section_A_A.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Tile_Open.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 | `cad/views/Tile_T22.svg` | 4f21d92 | cad(model): brep baseline green |
| 2026-11-26 03:18 · last 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/BF-A-01.html` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/_source/cad_views.js` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/adc_use.png` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/ads131m04evm.png` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/dyx301.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/dyx_use.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/extrusion4040.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/extrusion_amazon.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/extrusion_photo.png` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/extrusion_use.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/iphone-blacktitanium.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/iphone-deserttitanium.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/iphone-naturaltitanium.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/iphone16pro.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/iphone_big.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/iphone_crop.png` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/rpi5.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/rpi_use.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/teensy41.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/teensy_crop.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/tripod.jpg` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 | `docs/mocks/2026-11-26-breakfloor/parts/tripod.png` | eea3eef | draw(sheet): cad projections composed |
| 2026-11-26 03:18 · last 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/sheets/BF-A-01-2000.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 03:30 · last 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/sheets/BF-A-01-16x9-1920.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 03:30 · last 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/sheets/BF-A-01-16x9-3840.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 03:47 | `.gitignore` | 1791261 | chore(git): ignore mac metadata |
| 2026-11-26 03:47 | `IDEA.md` | 5e06932 | docs(idea): preserve source research |
| 2026-11-26 03:47 | `cad/techdraw.json` | e765ad2 | cad(export): record techdraw manifest |
| 2026-11-26 03:47 · last 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/draw.css` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/_source/draw.js` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/c1.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/c2.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/c3.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/c4.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/crop-bomtot.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/crop-bottomleft.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/crop-plan.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/crop-plan2.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/crop-pocket.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/crop-rig.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/early-crops/crop-section.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-ballfix.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-bomfix.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-bottom.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-bottom2.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-details.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-details3.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-details4.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-iso.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-iso2.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-iso3.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-notesfix.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-photos.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-plan.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-plan2.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-projfix.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-rig.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-section.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-section3.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-tile.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/fix-crops/c-tilefix.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/quadrants/q-bl.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/quadrants/q-br.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/quadrants/q-tl.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/quadrants/q-tr.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/sheet-v1-full.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/sheet-v1.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 03:47 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/sheet-v2.png` | d4da066 | draw(sheets): add primitives and captures |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/BF-A-02.html` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/BF-A-03.html` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/BF-A-04.html` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/BF-DECK.html` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/deck.js` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 · last 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/_source/render.sh` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/sheet-01.js` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/sheet-02.js` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/sheet-03.js` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/_source/sheet-04.js` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-01-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-01.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-02-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-02.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-03-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-03.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-04-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-04.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-05-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-05.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-06-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-06.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-07-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-07.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-08-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-08.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-09-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-09.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 · last 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-10-4k.png` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 04:02 · last 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-10.png` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-11-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-11.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-12-4k.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK-12.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/deck/BF-DECK.pdf` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/sheets/BF-A-01-2400.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/sheets/BF-A-02-2400.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 04:02 · last 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/sheets/BF-A-03-2400.png` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 04:02 | `docs/mocks/2026-11-26-breakfloor/sheets/BF-A-04-2400.png` | dc5e54b | draw(set): four a1 sheets and 16x9 deck |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/_source/BF-STORY.html` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/_source/story-render.sh` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/_source/story.css` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/_source/story.js` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-01.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-02.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-03.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-04.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-05.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-06.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-07.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-08.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-09.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-10.png` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 13:24 | `docs/mocks/2026-11-26-breakfloor/story/STORY-PHILOSOPHY.md` | 01cdc31 | draw(story): ten instagram frames |
| 2026-11-26 14:03 · last 2026-11-26 14:40 | `cad/README.md` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:03 | `docs/blueprint/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 · last 2026-11-26 16:14 | `docs/mocks/2026-11-26-breakfloor/FILE-DATES.md` | 8522052 | draw(story): clamp line weights |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/_source/BF-VIEWS.html` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/_source/README.md` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/_source/views.js` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/archive/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/archive/inspections/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/archive/prototypes/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/deck/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/parts/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/sheets/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-contact.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 14:03 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/README.md` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/views/README.md` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/views/views-16x9.png` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:03 | `docs/mocks/2026-11-26-breakfloor/views/views-2400.png` | ea0f2ae | docs(rnd): nest dated folders |
| 2026-11-26 14:13 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-11.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 14:13 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-12.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 14:13 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-13.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 14:21 | `cad/BF-A-01-TechDraw-commented.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-A-01-commented.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-A-02-TechDraw-commented.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-A-02-TechDraw.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-A-03-TechDraw-commented.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-A-03-TechDraw.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-A-04-TechDraw-commented.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-A-04-TechDraw.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-SignalChain-commented.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-SignalChain.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-SignalChain.step` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-VisionRig-commented.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-VisionRig.FCStd` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/BF-VisionRig.step` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/build_comments.py` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/build_pages.py` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/build_signal.py` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/build_vision.py` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/check_models.py` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/check_pages.py` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/signal-baseline.json` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:21 | `cad/vision-baseline.json` | 7d6ded1 | cad(set): clean commented variants |
| 2026-11-26 14:40 | `cad/BF-Exploded.FCStd` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/build_exploded.py` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/build_exploded_bundle.py` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded.json` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M01_TOP.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M02_BASE.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M03_BUTTON.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M03_CELL.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M06_FOOT.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M07_GRIP.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M08_BEARER.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/exploded_layers/X_M08_RAIL.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `cad/views/Exploded.svg` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 | `docs/mocks/2026-11-26-breakfloor/_source/exploded_view.js` | 5d1fe3b | draw(story): explode eight layers |
| 2026-11-26 14:40 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-14.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 15:15 | `docs/mocks/2026-11-26-breakfloor/_source/hero-render.sh` | 856281e | draw(story): stage assembly hologram |
| 2026-11-26 15:15 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-15.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 15:15 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-15@2x.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 15:53 | `docs/mocks/2026-11-26-breakfloor/_source/blueprint-render.sh` | 2763834 | draw(story): add blueprint theme |
| 2026-11-26 15:53 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-13-blueprint.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 15:53 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-13-blueprint@2x.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 | `docs/mocks/2026-11-26-breakfloor/_source/klein-render.sh` | c052529 | draw(story): add klein blue |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-13-klein.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/BF-STORY-13-klein@2x.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-01.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-02.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-03.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-04.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-05.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-06.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-07.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-08.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-09.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-10.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-11.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-12.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-13.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-14.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-15.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:26 | `docs/mocks/2026-11-26-breakfloor/story/blue/BF-STORY-contact.png` | 9f66198 | draw(story): balance line weights |
| 2026-11-26 16:01 · last 2026-11-26 16:14 | `docs/mocks/2026-11-26-breakfloor/story/blue/README.md` | 8522052 | draw(story): clamp line weights |
