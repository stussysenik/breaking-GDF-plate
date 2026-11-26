# DOCS — developer's board

## Active
- Line weights balanced at 16:26: TechDraw floor 1.2 px (between sub-pixel and the 16:11 1.8 px pass), chrome 2.2 / 1.4 / 2.5 / 1.9 px; frame 13 panels stay 300×330 at the safe-area edge, no annotations added
- Six CAD models and eight A1 TechDraw pages, each clean and commented; model gate 35/35, page gate 36/36
- TechDraw `addView` resets view X/Y to page centre; set position after `addView`, and use `LineSpace=80` for legible annotation lines
- IKB section at 16:00: all fifteen Story frames in International Klein Blue #002fa7 with white linework, plus a standalone frame 13 pair; paper and blueprint hashes unchanged
- Blueprint alternative at 15:50: frame 13 in sampled #00419f field with white linework, 1× and 2×; paper version byte-identical
- Story set v4 at 15:13: ASSEMBLY hologram — reticle, build order 01→08, material/quantity callouts, seated ghost, 2× hero (15 frames)
- Story set v3 at 14:36: EXPLODED frame from eight real B-rep layers with leader callouts (14 frames)
- Story set v2 at 14:09: chrome removed from every frame, spacing redistributed, SENSORS / PARTS / ASSEMBLED added (13 frames)
- R&D folder organized into `views/`, `sheets/`, `deck/`, `story/`, `_source/`, `parts/`, `archive/`; each with a source → output → destination README
- Consolidated `BF-VIEWS` sheet: six named perspectives, one A1 page, no prose or section numbers
- A1 sheet BF-A-01 Rev A composed from real FreeCAD TechDraw projections; baseline 23/23 GREEN
- FreeCAD 1.1.4 installed at /Applications/FreeCAD.app; headless CLI at Contents/Resources/bin/freecadcmd
- FEM, modal, ASTM E74 and reference-plate gates remain unrun and are stated as such on the sheet
- Open forks: direct shear vs ML-inferred shear (Rev B); photo card images are manufacturer photos, not to scale

## Tasks
- [ ] 2026-11-26 — Confirm deck envelope and cell count from the mock screenshot
- [ ] 2026-11-26 — Confirm load-cell topology and whether shear is direct or inferred
- [ ] 2026-11-26 — Confirm camera positions, heights and distances
- [ ] 2026-11-26 — Approve drawing set scope
- [x] 2026-11-26 — Install FreeCAD 1.1.4 and build the parametric B-rep; baseline GREEN
- [x] 2026-11-26 — Export TechDraw A1 views and compose BF-A-01 with GD&T, BOM and real parts
- [x] 2026-11-26 — Compose six named perspectives on one A1 sheet; verify 2400 px and 16:9 renders
- [x] 2026-11-26 — Nested R&D folders, dated READMEs, descriptive raster names; render scripts repointed and verified
- [x] 2026-11-26 — Commit ea0f2ae: docs(rnd): nest dated folders
- [x] 2026-11-26 — Commit the Story v2 generation and 13-frame re-export
- [x] 2026-11-26 — Commit 5d1fe3b: draw(story): explode eight layers
- [x] 2026-11-26 — Commit the ASSEMBLY hologram frame and 2× hero export
- [x] 2026-11-26 — Commit the blueprint alternative of ASSEMBLED at 1× and 2×
- [x] 2026-11-26 — Commit the IKB section: fifteen blue Story frames, contact proof and standalone pair
- [x] 2026-11-26 — Commit the legibility pass: clamped line weights and frame 13 reflow across all three sets
- [x] 2026-11-26 — Balance Story line weights at a 1.2 px floor across all three sets and both proofs
- [ ] 2026-11-26 — Wire freecad-mcp addon and server into opencode
- [ ] 2026-11-26 — Run FreeCAD FEM: 2500 N point load, four cell seats fixed, modal check
- [ ] 2026-11-26 — Validate against a reference 3D force plate before any clinical claim

## Plan — more pages and models (2026-11-26, owner "do all that")

Four A1 sheets become native FreeCAD TechDraw pages; the two sheet domains that
were BOM-only become real B-rep models. Every model and every page ships in a
clean variant (geometry only) and a commented variant (one-line role notes on
each solid / annotation notes on each page). No claim is promoted: FEM, modal,
ASTM E74 and reference-plate stay UNRUN.

- [x] P1 — `build_vision.py`: model three cameras, tripods, floor proxy; clean `BF-VisionRig.FCStd` + STEP
- [x] P2 — `build_signal.py`: model ADC/MCU/host/power envelopes; clean `BF-SignalChain.FCStd` + STEP
- [x] P3 — `build_comments.py`: commented variants of all three clean models, one `Comment` per solid
- [x] P4 — `check_models.py`: 35/35 counts, bbox and comment coverage on all six models
- [x] P5 — `build_pages.py`: four clean A1 TechDraw pages from the three models
- [x] P6 — `build_pages.py`: four commented pages = same views + `DrawViewAnnotation` notes
- [x] P7 — `check_pages.py` 36/36; all eight pages reopen with template, views and notes
- [x] P8 — update `cad/README.md`, `JOURNAL.md`, root `DOCS.md` in the same change

Dependency order P1→P2→P3→P4→P5→P6→P7→P8. Checkpoint after P4 and P7.
