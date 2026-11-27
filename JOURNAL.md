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

## 2026-11-26 — FreeCAD B-rep and the A1 drawing

- Owner asked whether the sheet was CAD. It was SVG only. Web research settled the tool: FreeCAD 1.1 has A1 ISO 5457/ISO 7200 TechDraw templates, scriptable B-Rep and FEM; Rhino 8 is installed but its Mac MCP bridge is unproven; Blender is mesh-only. Picked FreeCAD, Blender reserved for final renders.
- Installed `freecad` cask 1.1.4. Headless CLI is `/Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd`; no `FreeCADCmd` binary in this build.
- `cad/build_model.py` builds the assembly from one constant table: 9 tiles, 36 DYX-301 envelopes, 36 feet, 12 EPDM strips, hollow 60×40 RHS frame. `cad/check_baseline.py` was written first and read RED with no baseline file; after the build it went GREEN 23/23.
- Ruling: outer rails moved from x=±452 to x=±422 — the frame stays inside the 904 envelope and the 824 mm cross bearers overlap the outer rails by 20 mm. Cost: BOM M08 and DESIGN §3 were corrected in the same change.
- Two baseline defects found and fixed before GREEN: longitudinal RHS outer boxes were 904 mm along X instead of Y (bbox X=1748), and the origin assertion expected 0 instead of −452.
- `cad/build_sheet.py` creates an A1 TechDraw page on the shipped `A1_Landscape_ISO5457_advanced.svg` template and exports eight view SVGs. Headless whole-page SVG export is unavailable in FreeCAD 1.1, so views are exported individually and composed into `BF-A-01.html` with `cad_views.js`.
- Visual gate at 2000 px: the first hidden-line isometric collapsed into a wireframe mess, so its source was restricted to frame, feet, top plates and grip; section and detail hatch fills were restored behind the CAD line work; Detail B's stray cell outlines were masked; the header was wrapped and the BOM moved up 6 mm off the frame line.
- Mass discrepancy recorded, not hidden: 83.4 kg is the BOM figure; the solid model gives 94.9 kg because all 36 cell envelopes are solid steel. Note 14 on the sheet states both.
- FEM, modal, ASTM E74 calibration and reference-plate validation remain unrun. Notes 10 and 12 on the sheet say so; no closed-form result is presented as validation.

## 2026-11-26 — reviewer corrections to BF-A-01

- Fresh read-only review of `4f21d92..ceb2ffe`: no Critical; two Important, three Minor. All five fixed here.
- Drawing BOM IDs and quantities now match `docs/blueprint/BOM.md` exactly; the sheet is an abridged list. Section balloons re-ordered to follow their targets (top plate, M12 bolt, cell, base plate, foot, rail) so leaders do not cross. The stack-up column is now headed LYR — its 1–7 are layer indices, not BOM item numbers.
- First-angle symbol corrected: the trapezoid's narrow end now points away from the concentric circles, per ISO 5456-2 and ISO 128-3 (verified against gdandtbasics and checkedcalc, 2026-11-26).
- Deleted the hand-drawn tile outline that duplicated the TechDraw `Tile_Open` view; all drawn geometry on the sheet now comes from the B-rep.
- M12 40 N·m, M10 20 N·m and M6 9 N·m were invented — removed. Note 6 and Detail C now say "per DYX-301 datasheet — VERIFY before release", matching the earlier recorded decision.
- Both CAD script docstrings name the verified absolute `freecadcmd` path; `FreeCADCmd` does not exist in this build.

## 2026-11-26 — 16:9 exports and remote

- Owner asked for extra 16:9 exports. Added `?fit=16x9` to `BF-A-01.html`: the same A1 SVG is centred on warm paper, scaled to viewport height, uncropped and undistorted. The A1 sheet stays the master; 16:9 files are derived.
- Rendered `sheet-16x9-1920.png` (1920×1080) and `sheet-16x9-3840.png` (3840×2160) from the same `sheet.js` + `cad_views.js` source; both inspected in the real Chrome render.
- No remote existed in `.git/config` and no GitHub repo by this name existed under `stussysenik`. Owner gave explicit push approval in this turn. Created private `stussysenik/breaking-GDF-plate` as `origin` — private is the reversible default for a BOM with prices; flipping to public is one command.

## 2026-11-26 — pending work pushed

- Owner said "push everything to remote"; staged the untracked work on `feat/freecad-brep` and pushed to `origin`.
- `IDEA.md` preserves the source prompt and research behind the blueprint; committed as-is, not edited.
- `cad/techdraw.json` records the A1 TechDraw template and exported view manifest; its absolute FreeCAD paths match the docstrings already in `cad/`.
- `draw.css` and `draw.js` hold the shared line-weight, type-scale and hatch primitives for the four A1 sheets and the 16:9 deck.
- Captures `c1–c4`, `crop-*`, `sheet-v*`, `crops/` and `audit/` are the revision proofs for that render pass, kept beside the source as earlier screenshot sets are.
- `docs/mocks/.DS_Store` excluded through a root `.gitignore`; macOS metadata is not work.

## 2026-11-26 — legibility pass, four A1 sheets, twelve 16:9 pages

- Owner asked for a proofread pass at 1–1.5 m and up close, with a size distribution, then a clear 16:9 export and multi-page individual sheets. Three reading perspectives were applied in sequence: distance legibility, information architecture, then collision/paint inspection of each rendered surface.
- Audit of the single A1 sheet found: body type 2.1–2.5 mm (unreadable at 1.5 m), Detail C clipped by the sheet frame, the tile plan overrunning its own dimension overlay, hand-drawn hatch fills misregistered with TechDraw linework, and no electrical diagram. All confirmed against the 2000 px render before any edit.
- Rebuilt as four A1 sheets with a declared hierarchy: 15 mm title, 14–16 mm key numbers, 7.2 mm numbered section heads, 3.0–3.4 mm body, 2.4–2.8 mm reference. 01 arrangement, 02 tile and cell interface, 03 system and parts, 04 parts list and validation. Every view is still a real TechDraw projection of `cad/BF-A-01.FCStd`.
- Added the missing signal-chain diagram (36 channels → 9 ADS131M04 → 9 CS SPI → Teensy 4.1 → Pi 5, with the LED cue branch) and a load-path diagram on the deck. Rejected alternatives (HX711, ADS1256, tri-axial cells, custom PCB fab) moved from prose into a visible design-decision block on sheet 04.
- Twelve 16:9 pages at 1920×1080 and 3840×2160, one idea per page, plus a 12-page 960×540 pt PDF. `?scale=2` fills the viewport at 4K; `?fit=16x9` letterboxes the whole A1 master. `render.sh` reproduces every raster.
- Misregistered material hatches were removed from the two details rather than shipped offset from the CAD linework. The section hatches that were verified aligned remain.
- `sheet.js` is superseded by `sheet-01.js` … `sheet-04.js` + `deck.js`; removed so the drawing has one source. `sheet-2000.png` and both `sheet-16x9-*.png` were regenerated from the new sheet 01.
- Verified in the real Chrome render: 4 A1 sheets at 2400 px, 24 deck PNGs at both sizes, corner pixel `srgb(251,250,247)`. FEM, modal ≥ 40 Hz, ASTM E74 and reference-plate validation remain UNRUN at sheet 01 and deck 12. No push in this turn — publishing needs owner yes in the turn.

## 2026-11-26 — Instagram Story set, ten frames at 1080 × 1920

- Owner asked for clean visual diagrams that read as a product showcase at the exact Instagram Story destination, with individual views, exploded views and a composed finale, minimal type and numbers.
- Built `BF-STORY.html?p=1…10` + `story.js` at 1080×1920, 9:16, with all essential content inside x 72…1008 and y 248…1580 for the profile and reply bars. One noun, one number and one physical view per frame: FLOOR, PLAN, TILE, STACK, CELL, JOINT, VISION, OPENED, APART, TOGETHER.
- Both exploded frames are derived from real TechDraw paths, not drawn illustrations. `OPENED` regroups `Section_A_A` into the seven measured layer bands; `APART` regroups `Plan` by tile. First render double-shifted the tiles because CAD paths already carry their native ±30-unit centres; corrected to a 10-unit extra separation and verified the three column ink runs land at x 246–407, 459–620, 672–833.
- Plan frame was reduced from all 1336 projection paths to the 344 structural lines after the full projection turned to noise on a phone; nine red dots mark the nine tile centres.
- `STORY-PHILOSOPHY.md` records the visual brief; `story-render.sh` reproduces `story-01.png` … `story-10.png` and `story-contact.png`. All ten frames inspected in Chrome at the destination size; corner pixel remains `srgb(251,250,247)`. No push in this turn.

## 2026-11-26 — consolidated named-perspective sheet

- Owner said the sheets say too much: keep only primordial information, put every perspective on one sheet, name each perspective, and drop the awkward numbering at the bottom. Focus on the drawing.
- Added `BF-VIEWS.html` + `views.js`: one A1 sheet, six named views — PLAN, ISOMETRIC, FRONT, SECTION A-A, TILE, CELL — each with only its name and scale. No section numbers, no BOM, no stats, no validation block, no reading-order list.
- Geometry is unchanged. All six views are the existing TechDraw projections from `cad_views.js`; the only added linework is the 904 dimension, the 124 height dimension, and the A-A cutting plane that grounds the section name.
- First render had row-two labels drawn at y=88, overlapping the row-one names; `perspective()` now takes an explicit y and the two rows sit at 88 and 372. Verified both `views-2400.png` and `views-16x9.png` in Chrome after the fix; no label collisions, no clipped views.
- `render.sh` reproduces both rasters. No push in this turn — publishing needs owner yes.

## 2026-11-26 — R&D folder organization

- Owner was confused by the flat folder: name the pictures properly, nest folders, put dates and brief `.md` files at the source, include the CAD files, and say where each output is destined.
- `docs/mocks/2026-11-26-breakfloor/` now splits into `_source/` (HTML/JS/CSS/scripts), `views/`, `sheets/`, `deck/`, `story/`, `parts/`, `archive/`. `archive/` holds `prototypes/` and `inspections/{early-crops,fix-crops,quadrants}`.
- Rasters renamed to their source: `sheet-a01-2400.png` → `sheets/BF-A-01-2400.png`, `story-01.png` → `story/BF-STORY-01.png`, `eng-iso.png` → `archive/prototypes/engineering-iso.png`, `shot-A0-dark.png` → `archive/prototypes/mock-A0-dark.png`. Old names are superseded; earlier journal entries are left intact.
- Each folder has a brief `README.md` mapping source → output → destination with dates. Added `cad/README.md` and `docs/blueprint/README.md`. Root folder `README.md` rewritten as the index.
- `render.sh` and `story-render.sh` moved into `_source/` and repointed to the new output folders; full re-render verified 2 + 7 + 24 + 10 files. No source HTML/JS/geometry changed. No push in this turn.

## 2026-11-26 — every file dated, then Story v2

- Owner asked for the date of every file and the progression. Added `FILE-DATES.md`: 202 rows from git history, with earliest commit, last commit and a ten-step timeline. Every folder README gained a created-time column; `archive/prototypes/README.md` corrected to the four captures that actually exist.
- Committed the organization as `ea0f2ae docs(rnd): nest dated folders` (132 files). Only my scope was staged; concurrent `cad/build_*.py` work stayed untouched.
- Owner marked the Story chrome as unwanted: the `01 / 10` counter, brand, big statistic, subtitle and red dot. `shell()` in `story.js` now draws only the noun and the rule; the freed band was redistributed around the drawing.
- Added three frames: `SENSORS` places all 36 load cells at ±85 mm from each tile centre, `PARTS` lays out tile / cell / joint with BOM IDs, `ASSEMBLED` composes four views with the sensor map. `OPENED` labels each exploded layer with its BOM ID; label anchors moved to each band's native top edge after the first render shifted them one band down.
- Re-exported all 13 Story frames and the full 2 + 7 + 24 raster set, regenerated `BF-STORY-contact.png` as a 5×3 proof, and visually checked frames 01, 08, 11, 12, 13. No push in this turn.

## 2026-11-26 — exploded Story frame

- Owner asked for an exploded view in the Story format, in the manner of a conventional parts illustration with leader callouts. Kept the noun-and-rule shell, warm paper, graphite ink and safe area; no counter, brand or statistic.
- `cad/build_exploded.py` opens the verified `BF-A-01.FCStd`, takes one representative solid per layer (rail segment, bearer segment, foot, base, cell, button, top, grip), translates each along Z and exports a TechDraw isometric at (1,-1,1). Outputs `BF-Exploded.FCStd`, `views/Exploded.svg`, `exploded_layers/*.svg`, `exploded.json`.
- First attempt failed on `o.Shape.translate()` — a shape fetched from a document object is immutable in FreeCAD 1.1.4. Fix: copy the shape, translate the copy, reassign. Cut segments were halved so the rail and bearer do not dominate the frame.
- `cad/build_exploded_bundle.py` recovers each layer's registration by translation-invariant path signatures, then writes `_source/exploded_view.js` with one callable path group per BOM-labelled layer. Combined-view matching was rejected: per-layer views are centred on their own geometry, so only signature matching survives.
- `story.js` frame 14 places the eight groups in a vertical cascade at scale 2, alternating leader callouts left and right with a red terminal dot. Geometry stays real; only screen spacing is composed.
- Re-rendered all 14 frames, rebuilt the 5×3 contact proof at 14:36 and visually checked frame 14 and the contact sheet. No push in this turn.

## 2026-11-26 — more FreeCAD pages and models

- Owner said "make sure to have all the CAD files ... clean versions but also commented versions", then "more pages and models": all four A1 sheets are now native TechDraw pages, and the two BOM-only domains are real B-rep envelopes.
- `BF-VisionRig.FCStd` holds 19 solids (three phones, nine tripod legs, three columns, three clamps, one floor datum); `BF-SignalChain.FCStd` holds 25 (nine ADC, nine input boards, MCU, host, PSU, three LED cues, enclosure). Each has a clean FCStd, a STEP export and a recorded baseline. Envelope geometry is stated as layout, not supplier part geometry.
- `build_comments.py` copies each clean model and adds one `Comment` per solid: role · material · decision. Coverage is 157 + 19 + 25 solids with no unmapped prefix. The full reasoning stays here; the property is the one-liner.
- `build_pages.py` makes four clean A1 pages and four commented pages. A01 reuses the nine plate projections; A02 projects five tile/cell views; A03 projects three rig views; A04 is annotation-only because a parts list has no projected geometry.
- Found and fixed a real defect: TechDraw `page.addView(view)` resets `X`/`Y` to the page centre, so all nine original page views were stacked. Both build scripts now set position **after** `addView`. Also found `DrawViewAnnotation.LineSpace` is a percentage of type size: 2 collapsed four notes into one line, 80 gives 6.3 mm spacing for 4.7 mm type.
- Gates: `check_baseline.py` 23/23, `check_models.py` 35/35, `check_pages.py` 36/36. Verified in FreeCAD 1.1.4 through the MCP bridge. Page-level SVG export omits the A03 views in this build, so those projections were verified with `TechDraw.viewPartAsSvg` (67 / 125 / 47 paths).
- No claim promoted: FEM, modal, ASTM E74 and reference-plate validation stay UNRUN. No push in this turn — publishing needs owner yes.

## 2026-11-26 — assembly hologram

- Owner asked for a bigger "wow" from the exploded view: an Iron Man style assembly illustration that shows how the parts fit together, but still in our Story format. Kept the noun-and-rule shell, warm paper, graphite ink and oxide red accent.
- `story.js` frame 15 stages the same eight real B-rep layers on a dashed reticle with radial ticks, four acquisition arcs, viewfinder corners and a single build datum. Numbered nodes run 08→01 from top to bottom, each with BOM identity, material and installed quantity; a faint real isometric of the seated floor closes the sequence.
- First render exposed a real defect: `exploded_view.js` stores bbox corners (`x0/x1/y0/y1`), not `w/h`, so every leader endpoint and targeting bracket was `NaN`. Derived width and height from the corners; verified the DOM has zero `NaN` elements.
- Second pass fixed label/badge collisions by balancing the node columns at x 328/752 and shortening noun strings; added continuous leaders from label to node to part.
- Re-rendered all 15 frames, rebuilt the full 5×3 contact proof, wrote `hero-render.sh` and exported `BF-STORY-15@2x.png` at 2160×3840. Visually checked frames 15, the 2× hero and the contact sheet. No push in this turn.

An annotations pass on frame 13 was committed then rejected by the owner, who preferred the clean frame. It was removed with a hard reset to `856281e`; the branch is back to 4 commits ahead and the paper frame is byte-identical to its original.

## 2026-11-26 — blueprint alternative

- Owner asked for another alternative in a blueprint colour scheme and supplied two references. Sampled both: the first gave `#4988cb`, the second and the later instruction to focus on contrast and full colours gave `#00419f`. Used the deeper field — about 9:1 white-on-blue contrast against roughly 3.7:1 for the first sample.
- `draw.js` now reads `?theme=blueprint` and swaps the four semantic colour roles (field, ink, muted, accent) plus the page background. Paper defaults are unchanged; the paper frame hash was checked before and after and is byte-identical.
- `blueprint-render.sh` exports frame 13 at 1080×1920 and 2160×3840. Geometry, type scale and spacing are untouched — only colour, so every line still comes from the FreeCAD B-rep.
- Visually checked the blueprint frame at full size and verified the dominant pixel is exactly `#00419f`. No push in this turn.

## 2026-11-26 — International Klein Blue section

- Owner asked for another export in Yves Klein blue, then for all the stories in that colour and a blue section. Confirmed the IKB value from primary and reference sources: Wikipedia, ColorHexa and the Centre Pompidou all give `#002fa7` / RGB (0, 47, 167) as the screen stand-in for the 1960 pigment.
- Refactored `draw.js` from a two-way `BLUEPRINT` flag into a named three-palette table — `paper`, `blueprint`, `klein` — so adding a colour no longer needs a new boolean. Paper and blueprint entries reproduce their old values exactly.
- `klein-render.sh` exports frame 13 at 1× and 2× into `story/` and all fifteen frames into the new `story/blue/` section, with a 5×3 contact proof and its own README. 1080×1920 each; the 2× hero is 2160×3840.
- Verified before and after: paper hash `a0c5f74` and blueprint hash `2a9204c` were unchanged at that point, the dominant IKB pixel is exactly `(0, 47, 167)`, the DOM had zero `NaN` elements, and all 15 frames were visually checked on the blue contact sheet. Geometry, type and spacing were untouched. No push in this turn.

## 2026-11-26 — legibility pass

- Owner reported that lines could be fleeting or too thin and that ASSEMBLED left too much empty space at the bottom. Root cause: `story.css` drew TechDraw paths at `stroke-width:.45` in view units, so a path inside the `scale(k)` group rendered at `0.45 × k` — about 0.5 px in the 1.1–1.5 scale panels.
- Fixed with a screen-space floor rather than a global bump: CSS applies `vector-effect:non-scaling-stroke` and `stroke-width:var(--lw,2px)`, and `cadView`, `sCadGroup` and the exploded groups set `--lw` to `max(1.8px, 0.45 × k)`. Large views keep their old weight (frame 2 stays 4.05 px); small panels get 1.8 px. Raised `.thin`/`.hair`/`.acc`/`.dash` to 2.4/1.8/2.6/2.2 px. Frame 15's inline `stroke-width:.85` was overriding the rule; removed it and set `--lw` from the hero multiplier instead.
- Frame 13 reflow: isometric k 3→3.3 at y 820→855, panels 268×268 at y=1130 became 300×330 at y=1170 with x 72/390/708, internal scales 1.4/1.35/1.1 became 3/1.5/2, sensor dots carried at the same scale, labels moved 1428→1542. Content now reaches the safe-area edge at y=1580. No annotations were added — the owner rejected that pass earlier.
- Re-rendered all 15 paper frames, the 2× hero, the blueprint pair, all 15 IKB frames and both 5×3 contact sheets. Verified zero `NaN` on all 15 frames, the clamped `--lw` values on frames 1/2/8/13/14/15, unchanged theme fields, and visually checked the paper and blue contact sheets plus frame 13 at 2× crop. No push in this turn.

## 2026-11-26 — weight balance

- Owner said the 16:11 lines were too thick and asked for a common ground with the pre-pass lines. The old panels drew at 0.5–0.9 px; the 16:11 floor made them 1.8 px. Chosen middle: `max(1.2px, 0.45 × k)` in `draw.js` and `story.js`, keeping the scale multiplier so large views are unchanged. Chrome widths are the arithmetic midpoints of the old and 16:11 sets: `.thin` 2.2, `.hair` 1.4, `.acc` 2.5, `.dash` 1.9 px. Frame 15's hero multiplier uses the same 1.2 px floor.
- Geometry, type, spacing and palettes were untouched. Re-exported 15 paper frames, the blueprint pair, the standalone Klein pair, 15 IKB frames, the 2× hero and both 5×3 proof sheets; contact geometry reproduced exactly at 324×576 thumbnails on a 336×588 grid with a 24 px outer margin (1716×1800).
- Dark-pixel count in frame 13's CAD band: 30,689 pre-pass, 60,844 at 16:11, 53,788 now — the same geometry makes the reduction a line-weight effect. Visually checked frame 13 against the two earlier exports; all linework stays legible and no panels lost detail. No push in this turn.

## 2026-11-27 — physics stack readout, pushed

- Owner asked for a readout of prior attempts and a low-level stack before any code; research covered THUMS, OpenSim Moco, MJX/MJWarp, Diff-MSM, breaking studies, BioCV and athlete CFD
- No breaking-specific normative force data exists, so the car analogy transfers the corridor validation protocol, not the mesh
- Stack decision: C++ MuJoCo/Simbody core, JAX/MJX gradients and system ID, Moco collocation, WASM studio; CFD out of scope until a measurement demands it
- `IDEA2.nmd` holds the dated readout; `IDEA2.md` holds the synthesis and the fork between a tier-0 validator and MJX system ID
- A prototype at `docs/mocks/2026-11-27-break-studio/mock.html` was written ahead of approval, deleted the same session, and left no screenshot or commit
- Owner's explicit "push everything" authorized publishing; both artifacts and this entry were committed and pushed to `origin/feat/freecad-brep`
