# CAD source — 2026-11-26

FreeCAD 1.1.4 parametric B-rep and TechDraw. This is the geometry source for the
whole drawing set. Every model and page ships twice: the **clean** file is
geometry or projections only; the **commented** file adds one `Comment` property
per solid (role · material · decision) or one `DrawViewAnnotation` block per
page. The vision rig and signal chain are layout envelopes, not supplier part
geometry; extrusion stays specified in `docs/blueprint/BOM.md`.

| File | Created | Role | Destination / use |
|---|---|---|---|
| `BF-A-01.FCStd` | 03:18 | parametric assembly, 157 solids, 904×904×124 mm | source of truth; open in FreeCAD |
| `build_model.py` | 03:18 | rebuilds the assembly from one constant table | regenerates `BF-A-01.FCStd` |
| `check_baseline.py` | 03:18 | 23 assertions on counts, bbox, mass | gate: was RED before the build, GREEN after |
| `baseline.json` | 03:18 | recorded bbox, counts, mass 94.913 kg | read-only baseline for that gate |
| `BF-A-01-TechDraw.FCStd` | 03:18 | editable A1 ISO 5457 / ISO 7200 page | drawing source in FreeCAD |
| `build_sheet.py` | 03:18 | exports the nine projections and the manifest | regenerates `views/*.svg` + `techdraw.json` |
| `techdraw.json` | 03:47 | view names, scales, exported paths and bytes | manifest of what was projected |
| `views/*.svg` | 03:18 | nine TechDraw projections | geometry for `cad_views.js` |
| `cad_views.js` | 03:18 | JS bundle of those SVGs | copied byte-identical to `docs/mocks/2026-11-26-breakfloor/_source/` |
| `BF-A-01.step` | 03:18 | neutral STEP export | destination for other CAD tools |
| `BF-VisionRig.FCStd`, `BF-VisionRig-commented.FCStd`, `BF-VisionRig.step` | 14:00 | three phones, tripods and floor datum, 19 solids | clean and commented rig models; STEP for other CAD tools |
| `BF-SignalChain.FCStd`, `BF-SignalChain-commented.FCStd`, `BF-SignalChain.step` | 14:00 | 9 ADC + 9 input boards, MCU, host, power, cue, enclosure, 25 solids | clean and commented chain models; STEP for other CAD tools |
| `BF-A-01-commented.FCStd` | 14:00 | plate model with 157 one-line comments | shop walkthrough inside FreeCAD |
| `build_vision.py`, `build_signal.py`, `build_comments.py`, `check_models.py` | 14:00 | rebuild the two envelopes and all three commented models; 35/35 gate | regenerates models, STEP and baselines |
| `BF-A-0{1..4}-TechDraw.FCStd` | 14:01 | four clean native A1 pages; A04 is annotation-only | drawing source in FreeCAD |
| `BF-A-0{1..4}-TechDraw-commented.FCStd` | 14:01 | same pages with one annotation block each | annotated native drawing source |
| `build_pages.py`, `check_pages.py` | 14:01–14:15 | rebuild all eight pages; 36/36 gate | regenerates the native page set |
| `build_exploded.py` | 14:36 | separates one representative solid per layer; eight layer views | regenerates `BF-Exploded.FCStd`, `views/Exploded.svg`, `exploded_layers/*.svg`, `exploded.json` |
| `BF-Exploded.FCStd` | 14:36 | editable TechDraw page of the separated solids | source of the exploded Story frame |
| `views/Exploded.svg` | 14:36 | combined isometric of the separated stack | real geometry for the exploded frame |
| `exploded_layers/*.svg` | 14:36 | one isometric projection per layer, eight files | per-part paths in `exploded_view.js` |
| `exploded.json` | 14:36 | labels, source part names and Z offsets of each layer | manifest of what was separated |
| `build_exploded_bundle.py` | 14:36 | writes `docs/mocks/2026-11-26-breakfloor/_source/exploded_view.js` | reproduces the Story bundle from the layer SVGs |

## View map

`Plan`, `Front`, `Isometric`, `Tile_Open`, `Tile_T22`, `Section_A_A`,
`Detail_Cell`, `Detail_B`, `Detail_C`, plus `Exploded` (14:36). The sheets and
Story frames name these same views; no alternative geometry is drawn by hand.

Rebuild order: `build_model.py` → `check_baseline.py` → `build_vision.py` →
`build_signal.py` → `build_comments.py` → `check_models.py` → `build_sheet.py` →
`build_pages.py` → `check_pages.py` → `build_exploded.py` →
`build_exploded_bundle.py` → copy `cad_views.js`. Page `addView` resets
view position to page centre, so scripts set `X`/`Y` **after** `addView`. The
copy is byte-identical, checked with `cmp -s`. Generated `.FCBak` and
`__pycache__` files are ignored by `cad/.gitignore`. The full dated inventory of
this folder is in `docs/mocks/2026-11-26-breakfloor/FILE-DATES.md`.

FEM, modal, ASTM E74 and reference-plate gates remain UNRUN on every file.
