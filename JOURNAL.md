# JOURNAL

Append-only. Dated entries; a changed mind is a new entry marking the old one superseded.

## 2026-11-26

- Opened the project. Owner wants a precise engineering blueprint for a 3×3 ground-force deck with three LiDAR iPhones, for breaking biomechanics and a from-scratch vision model.
- Requested an approach conversation, not immediate CAD. Decision: HTML mock first, owner approval gate before vector sheets or 3D render.
- Wrote `blueprint/BOM.md` and `blueprint/DESIGN.md` as drafts. Parts sourced from published open force-plate builds, TI datasheet, Apple ARKit docs, OpenCap and breaking-injury literature.
- Wrote `docs/mocks/2026-11-26-breakfloor/mock.html` — four interactive views, clickable component callouts, live cost, Rev A / A0 variants, light and dark themes. No external dependencies.
- Verified in Chrome: no console errors; cost states $3086.60 / $5336.60 / $1493.60 / $2243.60; screenshots saved alongside the mock.
- Constraint recorded: iPhone has no hardware genlock; sync is an optical cue plus keypoint cross-correlation with a stated residual, never called genlock.
- Cost verdict: Rev A without phones ≈ $3.1k is the honest floor; phones purchased ≈ $5.3k; A0 ≈ $1.5k. The expensive lines are 36 load cells, 9 ADC boards, machining.

## 2026-11-26 — engineering canvas (supersedes the layout sketch)

- Owner rejected the first mock as unverified and asked for MIT/NASA-level rigor: wiring, sensor placement, material engineering, full detail. Adopted the FreeCAD/B-Rep direction; the HTML is now an engineering canvas, not a visual bet.
- Wrote `docs/mocks/2026-11-26-breakfloor/engineering.html`: six parametric sheets driven by one model — Iso, Plan, Section A-A, Cell machining/GD&T, Wiring netlist, Analysis. Live inputs update geometry, mass, deflection and cost. `mock.html` is marked superseded in the README.
- Closed-form check found a real failure: 2500 N on a 6 mm top plate gives δ = 0.688 mm against a 0.30 mm target. Revised top plate to 10 mm; δ = 0.288 mm, σ = 21.3 MPa, SF = 12.99. Recorded in `blueprint/BOM.md` M01 and `blueprint/DESIGN.md` C3. Stack is now 114 mm tall.
- No FEM has been run. Analysis sheet lists five unrun verification gates; no simulation result is presented as validation.
- GD&T callouts cite ASME Y14.5-2018, general tolerance ISO 2768-m, surface finish Ra 1.6/3.2. M12 torque marked "per datasheet — VERIFY" rather than invented.
- Verified in Chrome: six sheets render, no console errors, screenshots `eng-*.png` saved beside the canvas.

## 2026-11-26 — path correction

- `blueprint/BOM.md` and `blueprint/DESIGN.md` now live at `docs/blueprint/BOM.md` and `docs/blueprint/DESIGN.md`. Earlier entries use the old path and are left intact.
- Commit `bf38d7e` staged the old paths as deletions; this entry restores both files at their current path. Content is unchanged from the 10 mm revision.
