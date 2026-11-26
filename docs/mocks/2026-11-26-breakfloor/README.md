# Canvas — BREAKFLOOR-3×3 engineering blueprint

Target: web app, desktop-first. Light theme is base; dark is a proved variant.

Two files:
- `engineering.html` — the real canvas. One parametric model drives six sheets: Iso, Plan, Section A-A, Cell machining/GD&T, Wiring netlist, Analysis. Inputs update geometry, stack-up, mass, deflection and cost live. No server, no dependencies, no build step.
- `mock.html` — the earlier layout sketch, kept for provenance only. Superseded by `engineering.html`.

## What is verified and what is not
- Closed-form beam and plate deflection is computed in-browser from `I = b·t³/12`, `M = P·L/4`, `δ = P·L³/(48EI)`. At 2500 N the original 6 mm top plate gave 0.688 mm — a FAIL against the 0.30 mm target. Rev A revised the top plate to 10 mm, giving 0.288 mm and a 12.99 safety factor.
- FEM has not been run. The Analysis sheet marks every simulation and calibration gate as not yet executed. No result is presented as validation.
- GD&T uses ASME Y14.5-2018 callouts; general tolerance ISO 2768-m. Machining notes name the standard, not a guessed torque — the M12 torque is marked "per DYX-301 datasheet — VERIFY".

## Views
- **Plan** — 3×3 deck, 4 load-cell seats per cell, camera frusta and true distances, 904 / 302 / 300 mm dimensions
- **Section** — A-A through the deck stack, 6/32/8/110 mm layer dimensions
- **Cell** — single cell, load-cell centres at ±85 mm, CoP equations
- **Iso** — axonometric of the full rig, camera masts and callouts

## Controls
- `1`–`4` switch view; buttons do the same
- **Dims On/Off** toggles dimension geometry
- **Dark** toggles the proved dark variant
- **Rev A · 9 cells** / **A0 · 4 cells** switches geometry and cost
- **Phones in BOM** toggles three LiDAR iPhones at $750 each
- Click any balloon or callout row for part spec, quantity and extended cost

## Cost states (verified in-browser, 2026-11-26)
- Rev A, phones owned: **$3086.60**
- Rev A, phones purchased: **$5336.60**
- A0, phones owned: **$1493.60**
- A0, phones purchased: **$2243.60**

## Screenshots
- `eng-cell.png` — machining and GD&T sheet, Rev A
- `eng-wiring.png` — signal chain, pinout, calibration gates
- `eng-analysis.png` — closed-form calculations, stack-up table, unrun verification gates
- `eng-iso.png` — assembly isometric
- `shot-plan.png`, `shot-iso.png`, `shot-A0-dark.png` — superseded layout sketch

## A1 drawing (CAD-derived)

- `BF-A-01.html` + `sheet.js` + `cad_views.js` — the single A1 sheet, authored in mm. Plan, isometric, section A-A, tile plan and both details are real TechDraw projections of `cad/BF-A-01.FCStd`, not hand-drawn geometry.
- `sheet-2000.png` — A1 raster proof, 2000×1413. `sheet-16x9-1920.png` and `sheet-16x9-3840.png` — 16:9 presentation exports at 1920×1080 and 3840×2160; `?fit=16x9` centres the uncropped, undistorted A1 sheet on paper. The A1 sheet remains the master; 16:9 files are derived.
- `cad/build_model.py` — parametric B-rep builder; `cad/check_baseline.py` — 23 assertions; `cad/build_sheet.py` — TechDraw page and view SVG export.
- `cad/BF-A-01.FCStd` and `cad/BF-A-01.step` — editable model and neutral solid. `cad/baseline.json` records the verified geometry and the unrun gates.
- Verified: 904×904×124 mm envelope, 9 tiles, 36 cells, 36 feet, 12 seals, 60×40 hollow frame. Baseline 23/23 GREEN.
- Not verified: FEM, modal, ASTM E74 calibration, reference-plate validation. The sheet states all four as unrun.

## Approval gate
Nothing beyond this folder is built until the owner approves a screenshot. Approval fixes:
1. cell count and deck envelope (9 cells / 904 mm vs 4 cells / 604 mm)
2. load-cell topology (4 vertical beams per cell; shear inferred vs Rev B direct shear)
3. camera geometry (3 positions, heights, distances)
4. drawing set scope (plan / section / elevations / cell detail / exploded / electrical)
5. whether the full vector sheets and 3D render are generated now

Undo = delete this folder. Nothing here is imported by production code.
