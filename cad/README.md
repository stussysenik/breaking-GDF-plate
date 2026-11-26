# CAD source — 2026-11-26

FreeCAD 1.1.4 parametric B-rep and TechDraw. This is the geometry source for the
whole drawing set. Only the plate assembly is modelled; the camera rig,
electronics and extrusion are specified in `docs/blueprint/BOM.md`, not as CAD.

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
| `build_signal.py`, `build_vision.py`, `build_comments.py`, `check_models.py` | 13:59–14:00 | separate workstream: purchased-electronics and vision-rig envelope models | their own `.FCStd`/`.step` and baseline files, uncommitted |

## View map

`Plan`, `Front`, `Isometric`, `Tile_Open`, `Tile_T22`, `Section_A_A`,
`Detail_Cell`, `Detail_B`, `Detail_C`. The sheets and Story frames name these
same views; no alternative geometry is drawn by hand.

Rebuild order: `build_model.py` → `check_baseline.py` → `build_sheet.py` → copy
`cad_views.js`. The copy is byte-identical, checked with `cmp -s`. Generated
`.FCBak` and `__pycache__` files are ignored by `cad/.gitignore`. The full dated
inventory of this folder is in `docs/mocks/2026-11-26-breakfloor/FILE-DATES.md`.
