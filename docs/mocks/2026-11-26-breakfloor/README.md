# BREAKFLOOR 3×3 — drawing set

Four A1 sheets and a twelve-page 16:9 deck, all derived from the same numbers in
`cad/BF-A-01.FCStd`, `docs/blueprint/BOM.md` and `docs/blueprint/DESIGN.md`.
The A1 sheets are the master. The 16:9 pages are a reading aid, not a second spec.

## Why it is multi-page

One A1 sheet cannot carry the plan, section, both details, the electrical chain,
the vision rig, six real parts and a fifteen-row parts list at a size a person can
study. Spreading them over four sheets and twelve slides gives each view the space
its information needs. The eye path on every surface is the same:
title → what it is → how it is arranged → how it is built → what it records →
what is still unproven.

## Read distance and size distribution

| Tier | A1 size | Reads at | Used for |
|---|---|---|---|
| Title / key numbers | 14–16 mm | 3 m+ | `36`, `1 kHz`, `904`, `$3 087` |
| Section heads | 7.2 mm | 1.5 m | numbered `01 PLAN`, `02 ISOMETRIC`, … |
| Subheads | 4.2–4.8 mm | 1 m | `WHY FOUR CELLS`, `CoP FROM FOUR READINGS` |
| Body | 3.0–3.4 mm | arm's length | sentences, dimension labels |
| Captions / tables | 2.4–2.8 mm | up close | BOM, notes, title block |

Warm paper `#fbfaf7`, graphite ink `#17181a`, one oxide red `#a6402c`. Red marks
only two things: the A-A cutting plane and gates that are **UNRUN**. It is never
decoration. Helvetica Neue throughout. ISO 5457 frame, ISO 128 line hierarchy,
ISO 7200 title block, ISO 2768-m general tolerances, ASME Y14.5-2018 callouts,
first-angle projection.

## Files

- `BF-A-01.html` … `BF-A-04.html` + `sheet-01.js` … `sheet-04.js` — the four A1
  sheets. 01 general arrangement, 02 tile and cell interface, 03 system and parts,
  04 parts list and validation.
- `BF-DECK.html?p=1…12` + `deck.js` — the 16:9 set. One idea per page: cover,
  deck, tile, stack, cell interface, edge joint, load path, electronics, vision,
  parts, parts list, validation.
- `draw.js` + `draw.css` — shared primitives, type scale, hatches, title block,
  section heads. `cad_views.js` is generated from the TechDraw SVG views and is
  not edited by hand.
- `sheet-a01-2400.png` … `sheet-a04-2400.png` — A1 visual proof, 2400×1695.
  `sheet-2000.png` — 2000×1413 master proof.
- `deck-01.png` … `deck-12.png` — 1920×1080. `deck-01-4k.png` … `deck-12-4k.png`
  — 3840×2160, rendered with `?scale=2` so the vector page fills the viewport.
- `BF-DECK.pdf` — the twelve pages as one 16:9 PDF, 960×540 pt.
- `sheet-16x9-1920.png` and `sheet-16x9-3840.png` — the whole A1 master letterboxed
  on warm paper via `?fit=16x9`; uncropped and undistorted. Kept for continuity
  with the earlier single-sheet export.
- `render.sh` — reproduces every committed raster from the same sources.

## Instagram Story set

`BF-STORY.html?p=1…10` + `story.js` — ten frames at the exact Story destination,
**1080 × 1920 px, 9:16**. The sequence is a tap-through: `FLOOR → PLAN → TILE →
STACK → CELL → JOINT → VISION → OPENED → APART → TOGETHER`. Each frame carries one
noun, one number and one physical view. Essential content stays inside x 72…1008,
y 248…1580 so the Instagram profile bar and reply bar cannot cover it.

`OPENED` and `APART` are true exploded views, not illustrations: the first regroups
the `Section_A_A` TechDraw paths into the seven measured layer bands and pulls them
apart in assembly order; the second regroups the `Plan` paths by tile and adds a
10-unit separation beyond the native 30-unit pitch. The dashed square in `APART` is
the assembled 904 mm footprint. `TOGETHER` composes the isometric with the plan,
section and cell interface as three thumbnails.

`story-01.png` … `story-10.png` are the ten delivery files, each 1080×1920.
`story-contact.png` is a 5×2 proof sheet, not a Story frame. `story-render.sh`
reproduces all ten. `STORY-PHILOSOPHY.md` records the visual brief: warm paper,
graphite linework, oxide red only where force enters or a boundary is crossed.

## Verified and not verified

Closed-form plate deflection and safety factor are arithmetic, not validation:
6 mm gave 0.688 mm (FAIL); the shipped 10 mm plate gives 0.288 mm, SF 12.99.
FEM, modal ≥ 40 Hz, ASTM E74 calibration and reference-plate CoP validation are
**UNRUN**, stated as such on sheets 01 and 04 and on deck page 12. Rev A reads
vertical force only; shear is inferred by the model. No clinical or injury-risk
claim is made.

## Mocks before production

This drawing set is the accepted mock. It stays as HTML/SVG on the project's real
palette; no layout code is imported into production. Undo is deleting this folder.
