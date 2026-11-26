# BREAKFLOOR 3×3 — R&D source map

Date: 2026-11-26 · Rev A · units mm · nine cells, three LiDAR iPhones.

Every number here comes from `cad/BF-A-01.FCStd`, `docs/blueprint/BOM.md` and
`docs/blueprint/DESIGN.md`. Every raster here is rendered from a source in
`_source/`. This file is the index: what matches what, and where the output goes.

## Dates and progression

`FILE-DATES.md` is the authoritative list: the date of every file, its last
commit, and the ten passes that produced the set. All dates are 2026-11-26,
local time (+0100). In short:

- 01:23 blueprint scope and the first `mock.html`
- 01:37 the `engineering.html` canvas and four captures
- 01:38 blueprint specs restored to `docs/blueprint/`
- 03:18 FreeCAD B-rep, TechDraw projections, parts photos; baseline GREEN
- 03:30 letterboxed 16:9 exports
- 03:47 drawing primitives, manifest, IDEA research, inspection crops
- 04:02 four A1 sheets, twelve deck pages, `render.sh`
- 13:24 ten Story frames and the visual philosophy
- 13:45 consolidated views sheet, rasters at 13:48
- 13:59 nested folders, named rasters, per-folder READMEs
- 14:09 second Story generation: chrome removed, spacing redistributed, three new frames
- 14:36 third Story generation: EXPLODED frame from real separated B-rep solids
- 15:13 fourth Story generation: ASSEMBLY hologram and 2× hero export
- 15:50 blueprint alternative of ASSEMBLED — sampled cyanotype blue, white linework
- 16:00 International Klein Blue section — all fifteen Story frames in IKB and white
- 16:11 legibility pass — clamped screen line weights, frame 13 reflowed into the safe area
- 16:26 weight balance — 1.2 px floor between the old sub-pixel lines and the 1.8 px pass

## Start here

- `views/` — the front sheet: six named perspectives on one A1 page
- `sheets/` — four detail A1 sheets, for tolerances and parts
- `deck/` — twelve 16:9 slides, a reading aid
- `story/` — fifteen paper Story frames, a 2× ASSEMBLY hero, blueprint and IKB ASSEMBLED pairs; `story/blue/` — the full IKB set
- `_source/` — HTML/JS/CSS that generates the rasters
- `parts/` — manufacturer photographs used on the sheets
- `archive/` — early passes and review crops; not deliverables
- `FILE-DATES.md` — the dated inventory of every file

## Source → output → destination

| Source (in `_source/`) | Output | Destination / use | Date |
|---|---|---|---|
| `BF-VIEWS.html` + `views.js` | `views/views-2400.png` | A1 proof, 2400×1695 | 13:45 / 13:48 |
| `BF-VIEWS.html?fit=16x9` | `views/views-16x9.png` | 16:9 letterbox, 1920×1080 | 13:45 / 13:48 |
| `BF-A-01.html` + `sheet-01.js` | `sheets/BF-A-01-2400.png` | A1 general arrangement | 04:02 |
| `BF-A-01.html` | `sheets/BF-A-01-2000.png` | A1 master proof | 03:18 |
| `BF-A-01.html?fit=16x9` | `sheets/BF-A-01-16x9-1920.png`, `-3840.png` | letterboxed A1 | 03:30 |
| `BF-A-02.html` + `sheet-02.js` | `sheets/BF-A-02-2400.png` | tile & cell interface | 04:02 |
| `BF-A-03.html` + `sheet-03.js` | `sheets/BF-A-03-2400.png` | vision rig, signal chain, parts | 04:02 |
| `BF-A-04.html` + `sheet-04.js` | `sheets/BF-A-04-2400.png` | parts list & validation | 04:02 |
| `BF-DECK.html` + `deck.js` | `deck/BF-DECK-01…12.png`, `-4k.png` | 16:9 slide deck | 04:02 |
| `BF-STORY.html` + `story.js` + `story.css` + `exploded_view.js` | `story/BF-STORY-01…15.png` | Instagram Story upload | 13:24 / 14:09 / 14:36 / 15:13 |
| `hero-render.sh` | `story/BF-STORY-15@2x.png` | 2160×3840 ASSEMBLY hero | 15:13 |
| `cad/views/*.svg` → `cad_views.js` | all sheets and slides | geometry, never edited by hand | 03:18 |

`BF-DECK.pdf` and `story/BF-STORY-contact.png` are earlier static exports; the
render scripts do not regenerate them. Everything else is reproduced with:

```
cd docs/mocks/2026-11-26-breakfloor/_source
sh render.sh          # views/ + sheets/ + deck/
sh story-render.sh    # story/
```

## Rules that stay true

- Geometry comes from FreeCAD TechDraw projections, never from a hand-drawn path.
- Warm paper `#fbfaf7`, graphite ink `#17181a`, oxide red `#a6402c` only for the
  A-A cut and gates that are **UNRUN**.
- Closed-form plate check: 6 mm gave 0.688 mm (FAIL); the shipped 10 mm gives
  0.288 mm, SF 12.99. FEM, modal ≥ 40 Hz, ASTM E74 calibration and reference-plate
  CoP validation are **UNRUN**.
- This is the accepted mock. No layout code is imported into production. Undo is
  deleting this folder.

## Earlier layout

Before the 13:59 pass these files were flat in this folder. The old names
`sheet-a0*-2400.png`, `sheet-2000.png`, `sheet-16x9-*`, `story-0*`, `eng-*`,
`shot-*`, `crop-*`, `crops/` and `audit/` are superseded by the folders above;
`JOURNAL.md` holds the record. `FILE-DATES.md` keeps their original dates.
