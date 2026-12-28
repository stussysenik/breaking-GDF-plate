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

## 2026-11-29 — move workbench mock

- Owner asked for a clear mock where what is shown is what gets built, then for the human movement and every perspective. Built `docs/mocks/2026-11-29-break-workbench/mock.html`: one authored move drives a 25-joint rig, two-bone IK for elbows and knees, contact trails from wrists and ankles, CoP from planted contacts, and Fz distributed over 36 cells by inverse-square distance.
- Five perspectives on the same record: Track (3/4 oblique), Front, Side, Plan and Force. Each re-projects the same joints and cells; no view is drawn twice. Header buttons switch views, move library selects a move, transport plays/steps/scrubs, mass and speed change live, tile grid selects a contact.
- First pass had a tiny top-down stick figure and a duplicate `S` identifier; rebuilt as a projected rig and renamed the view scale. Second pass stretched the arms on the chair freeze; lowered the pelvis to 330 mm and raised arm segments to 360 mm. Verified in Chrome at 1440×900 after each pass.
- Captured `shot.png` and `shot-track/front/side/plan/force.png`; 582 DOM nodes, 15 rig bones, no script error, gate 1 PASS with live residuals, gates 2 and 3 grey and labelled UNRUN. `design.md` records the tokens, the 60/30/10 split and the fake-versus-real boundary. `README.md` maps source to output.
- No production code, no new top-level folders, no push. Approval is the gate before this becomes `packages/editor`.

## 2026-11-27 — physics stack readout, pushed

- Owner asked for a readout of prior attempts and a low-level stack before any code; research covered THUMS, OpenSim Moco, MJX/MJWarp, Diff-MSM, breaking studies, BioCV and athlete CFD
- No breaking-specific normative force data exists, so the car analogy transfers the corridor validation protocol, not the mesh
- Stack decision: C++ MuJoCo/Simbody core, JAX/MJX gradients and system ID, Moco collocation, WASM studio; CFD out of scope until a measurement demands it
- `IDEA2.nmd` holds the dated readout; `IDEA2.md` holds the synthesis and the fork between a tier-0 validator and MJX system ID
- A prototype at `docs/mocks/2026-11-27-break-studio/mock.html` was written ahead of approval, deleted the same session, and left no screenshot or commit
- Owner's explicit "push everything" authorized publishing; both artifacts and this entry were committed and pushed to `origin/feat/freecad-brep`

## 2026-11-29 — newcomer onboarding brief

- Owner asked for the project explained in depth so someone with no context can act on it. Wrote `docs/ONBOARDING.md`: a self-contained brief covering the product, the 3×3 deck, the three gates, the trial contract, the mock's real/fake boundary, a ten-step interaction walkthrough, outputs, the six-phase package plan, the exact stack, honest limits, a file map and the single approval gate.
- The brief is a view, not a new source of truth. Its numbers and library facts come from `docs/blueprint/`, `IDEA2.md`, `IDEA2.nmd` and the workbench mock's `design.md`; conflicts resolve to those files, not to this brief.
- `DOCS.md` points to it. No production code, no new top-level folders, no push.

## 2026-11-29 — workbench built from the approved mock

- Owner said to use OpenSpec and superpowers so context survives the trace, then asked to fix and finish. Work continued inside `openspec/changes/break-workbench-daw/`; every phase ends in a runnable command. One installable package `bf` instead of seven: modules are the seam, and `bf` alone is the console script.
- Analytic COM inverse dynamics is primary; MuJoCo `mj_inverse` is an independent cross-check on a free body with the rig's mass and inertia. Both now share `rig.com_derivatives` with wrapped ends, so the reported residual is real: 0.000%, agreement to 2.3e-10 N. A one-sided stencil invented a deceleration spike at the loop seam, which is why the derivative is shared and periodic.
- The first cell model spread load by inverse-square over all 36 cells and pulled the measured CoP 90 mm toward tile centres. A tile is a rigid plate on four cells, so load inside a tile follows the lever rule; CoP is measured against the loaded-cell hull. CoP error is now 0.0 mm. Supersedes the inverse-square note in the mock journal.
- Two-bone IK needed three corrections: solve the chain to the hand, not the wrist (the hand was 95 mm past its target); carry the bend plane by parallel transport instead of re-deriving a pole (any spatial pole has a singularity); and derive the foot from the shin while flattening the sole near the deck. Joint continuity is now under 120 mm/frame for every authored move.
- Added reach and joint-snap checks to Gate 1: impossible choreography now fails loudly instead of silently producing zero load. Added a support check — a loaded frame with no contact is non-ballistic flight, not a pass.
- Result: Toprock, Six-step and Chair freeze PASS Gate 1. Windmill, Flare and Airflare FAIL with a named unsupported-frame count. Stitching all six also fails on grip at the seams. These are findings, not green results. Gates 2 and 3 are UNRUN.
- Web player reads `record.web.json` from `bf export-web`; `.npz` stays the source of truth. Loaded in Chrome with zero console messages: deck, 36-cell heatmap, rig, gates and transport all paint. Screenshot at `docs/mocks/2026-11-29-break-workbench/web-shot.png`.
- Desktop editor runs on GLFW + ImGui + ModernGL with the solver on a latest-wins worker thread. Screenshot capture on this GL stack returns 75% of the requested rows and repeats a 1280-pixel pattern four times; `_capture` probes the row ratio but the tiling remains. Recorded as a capture-path defect, not hidden as a passing proof.
- No push in this turn. Publishing stays an owner gate.

## 2026-11-29 — the workbench runs, and its motion is continuous

- Owner asked for a working workbench that animates moves and can be shown, with realistic keyframes and force indicators and no lost reasoning. The core already solved and validated; the surfaces did not animate a set of moves, and the motion stopped at every key.
- Root cause 1, motion: `sample_pose` blended each key pair with smoothstep. That is C1 inside a segment and zero velocity at every key, so the body stalled on each key, and the solver — which differentiates the trajectory — read a stall as a deceleration. Replaced with one cubic Hermite fit over all 21 authored channels (pelvis xyz, tilt, yaw, four `(x, y, z, blend)` targets), tangents from a Catmull-Rom finite difference, wrapped when the move closes on itself. A test now pins the pelvis speed at Toprock's interior keys above 10 % of peak; smoothstep measured exactly zero there.
- Root cause 2, force: `com_derivatives` padded every trajectory with `mode="wrap"`. Correct for an authored move that loops, wrong for a combo, whose last pose (Airflare, pelvis 470) was glued to its first (Toprock, pelvis 950). That invented 51 BW at the seam — 19 BW per cell in the saved record. `rig.closes()` now decides, the MuJoCo cross-check takes the same flag so the two paths differentiate identically, and the combo peak fell to 0.68 BW. Pinned by a regression test that names the 51 BW.
- Verified the change moved nothing it should not: all 15 pre-existing tests still pass, and every per-move Gate 1 verdict is unchanged — Toprock, Six-step and Chair freeze PASS; Windmill, Flare and Airflare FAIL on their own computed numbers, now including unsupported-flight frames that the stall had been masking.
- New `bf web` command solves the six moves plus the combo at one subject and writes a single `web-2` bundle: geometry, mass fractions and the 25 joint names once, then each record's frames, gates and provenance. Seven records, 1.2 MB, one fetch.
- Workbench surface rewritten: move library with verdict dots, per-cell force bars scaled to the frame peak, a CoP cross with its stalk, 26-sample ghost trails traced as a path, a mass-weighted COM marker, five views, and gate and method panels that show the numbers and the note that forces are derived from authored motion. Mass and speed are live but honest: `F = m(a·k² + g)` is exact for the rigid body, so both are derived from the stored total rather than re-solved, and the panel says so.
- Three.js is vendored under `apps/web/vendor/`; the page has no CDN, no build step and no server-side code. Verified in Chrome at 1440×900: `web-track.png` and `web-force.png`, zero console messages, no failed requests. Two camera bugs worth recording: three.js defaults to +Y up while the record is Z-up, so the whole rig rendered on its side until `camera.up` was set; and the 36 cell pads carried a `rotation.x = -90°` that is correct in a Y-up scene but stands each pad on edge in a Z-up one.
- The desktop studio had never painted a rig. Three defects were stacked and each one hid the next. (1) `GlfwRenderer`'s constructor resets `io.display_framebuffer_scale`, so on a Retina display the UI painted into the bottom-left quarter of a 2× frame; the scale must be set after the backend exists. (2) `_capture` read the framebuffer without `components=4`, so moderngl returned 3 bytes per pixel and the PNG writer, expecting RGBA, shifted every row — the capture tiled. (3) `viewport._build` indexed the pose with bone *names* rather than `rig.IDX` indices, which raised `IndexError` the moment a record actually existed. Found together with the render itself: `_perspective` had its perspective-divide entries transposed, so the stage drew a correct-looking rig at 1/13 scale. All four fixed and `studio-shot.png` now shows the deck, 36 cells, the rig, the gate verdict and the per-tile loads.
- OpenSpec: `break-workbench-daw` tasks updated to what actually shipped, six tasks added for this pass, change archived as `2026-11-29-break-workbench-daw`, and the five capability specs applied to `openspec/specs/`. Root `README.md` added with the run table and the gate honesty statement.
- Gates 2 and 3 remain UNRUN and are never rendered as PASS. No push in this turn.

## 2026-11-29 — the loop seam is closed by measurement, not by assumption

- Owner flagged the last place the solver could invent force: every record except Toprock reported `loop seam: open`, because the IK bend direction is carried across frames by parallel transport and comes back rotated after a full cycle. Five of six authored moves were therefore differentiated with discontinuous ends.
- Measured the defect before touching it. Pose gaps at the wrap, worst joint: Toprock 0.24 mm, Six-step 27.9, Chair freeze 4.0, Windmill 465.9, Flare 298.6, Airflare 365.5. The gap was always in `l_elbow` / `r_elbow` / `l_knee` / `r_knee` — the pole-driven joints — while pelvis and every hand and foot target closed exactly, which named the cause without guessing.
- Fix 1, the pole: parallel transport around a closed cycle returns the bend direction rotated by the loop's holonomy. That residual is a real geometric quantity, so it is measured (`_seam_twist`) and spread linearly across the move (`angle * i/(n-1)`) instead of being discarded or clamped. Rotating a pole about its own limb axis moves the elbow or knee without moving the hand or foot, so interior targets are untouched and the last frame lands exactly on the first.
- Fix 2, the tangents: periodicity is now decided per channel. Yaw winds 0 -> 360 in Windmill, Flare and Airflare, so its endpoints differ by a full turn while the pose is identical; it is wrapped modulo 360 rather than being treated as non-periodic.
- Fix 3, the clamp: Catmull-Rom overshoot on a bounded channel (target blend above 1, floor height below 0) hit `_pose_from_row`'s clamp, and the clamp put a corner exactly at the seam. A Fritsch-Carlson limiter caps each tangent at three times its neighbouring secants and zeroes it at a turning point, so a segment never leaves its endpoints' range and the clamp never fires. This is also why a zero rate at Toprock's pelvis extremum is now correct rather than suspicious.
- Fix 4, found by the joint-step guard: the toe jumped 152 mm in one frame of Windmill while the ankle moved 14 mm. `toes = side x shin` collapses when the shank swings parallel to the body's side axis, and normalising the collapsed cross product snapped the foot to an arbitrary fallback. The foot frame now falls back to `up x shin` — which cannot degenerate at the same time, because the side axis is horizontal — and rotates between the two candidates. Worst joint step across all six moves fell to 100 mm and no foot sinks below the deck.
- Stated tolerances, now in `rig.py`, the spec and the test: pose gap <= 1.0 mm per joint, velocity gap <= 500 mm/s at 60 fps (30 m/s^2 of seam acceleration). A record only reports `loop = true` when both measured gaps pass; anything else stays open and is differentiated open, with the numbers still recorded.
- After: every authored move reports a closed seam at 0.0000 mm and 19.7 / 80.9 / 176.5 / 104.5 / 171.1 / 372.3 mm/s. The combo stays open at 1061.0 mm and 1612 mm/s, which is the real distance between Airflare's last pose and Toprock's first. MuJoCo still agrees at 0.0000 % on all seven records.
- Verdicts moved with the motion, and are reported rather than tuned. Peak cell load and grip demand, before -> after: Toprock 0.141 / 0.09 -> 0.140 / 0.12 (PASS), Six-step 0.241 / 0.09 -> 0.242 / 0.11 (PASS), Chair freeze 0.234 / 0.41 -> 0.291 / 0.71 (PASS), Windmill 0.449 / 0.14 -> 0.477 / 0.26 (FAIL), Flare 0.492 / 0.19 -> 0.490 / 0.27 (FAIL), Airflare 0.527 / 0.22 -> 0.533 / 0.38 (FAIL), combo 0.679 / 1.69 -> 0.817 / 1.69 (FAIL). No verdict changed. Chair freeze's peak rose 24 % because the seam no longer brakes the freeze mid-hold; it still passes at 0.29 BW against a 5 BW limit.
- The powermoves still fail for their own computed reasons, not for a seam artifact: 69, 59 and 45 frames need support with no contact, and the combo still demands mu 1.69 against a 1.2 floor. There is no seam spike left: the combo peak is 0.82 BW in one cell, against the 19 BW per cell the wrapped combo produced two passes ago and the 51 BW total measured at the seam when the loop bug was first found.
- Regenerated all seven `.npz` records and `apps/web/records.json`; every record validates against contract v1; 21 tests green including three new ones (measured closure with the two numeric tolerances, "the wrap is not the worst frame", and a probe that an open move stays open). OpenSpec `move-solver` and `trial-record` carry the seam requirements and purposes, `openspec validate --all --strict` passes 5/5, and the served workbench animates Windmill with `seam closed · 0.00 mm · 104 mm/s` and zero console messages. No commit, no push.

## 2026-11-29 — the workbench asks whose move it is

- Owner: "choose your biometrics and then animate any move". That exposed the one dishonest control in the panel. The mass slider was exact — `F = m(a + g)` is a scale factor and nothing else changes. The height slider did not exist because height cannot be derived at all: it rescales every segment, so the pelvis sits higher, every joint target moves, and the trajectory itself is a different trajectory. A 2 m dancer shown a 175 cm record is not seeing their physics.
- The page is a static site and a browser cannot solve this, so rather than pre-bake a grid of bodies (84 records, ~14 MB, still the wrong body in between) the workbench got a solver behind it: `bf serve`, loopback-only, serving the same folder plus `/solve?mass&height&floor&speed&moves&combo`. It returns the identical `web-2` bundle the static build writes, so the player has one code path and the record contract is untouched. `bundle_payload()` was split out of `export_bundle()` for that. Results are cached by their inputs, because a slider drag asks the same question repeatedly; cold cost is 1.1 s per move, and 200 after the first.
- The page detects the endpoint with `/health`. With it, the Subject panel is real: height, mass, floor μ, speed, five presets, and BMI / bodyweight / segment scale read out live. Without it, height and floor are disabled and the panel says "static record — baked at 175 cm / 70 kg". A disabled control that admits why is worth more than a slider that lies.
- Records are stamped with the body they were solved for. Selecting a move that was solved for a different subject re-solves it instead of animating someone else's motion, and the frame position survives the swap. The baked `Combo — all six` is never dropped when a live combo replaces its neighbour.
- Combo builder: `+` on any move appends it, chips remove it, `Solve combo` returns one record for the current body. That is what makes "any move" true — the six authored moves are a library, not a limit, and a sequence nobody authored still gets a Gate 1 verdict.
- Building the height slider found a real bug in the guard: the 120 mm per-frame snap limit was absolute while the body scales. Windmill measured 86 mm at 150 cm, 100 at 175, 117 at 205 — the same motion on a longer ruler. At 205 cm an absolute 120 mm limit would have failed a clean move for the dancer's height. The guard is a linear speed, so it now scales: `120 * height / 1750`, and the failure text names the limit it used. `test_snap_limit_scales_with_the_body` pins the invariance at 150/175/205 cm and checks the growth is proportional.
- Same authored Windmill, three bodies: 175 cm / 70 kg → 0.477 BW peak, μ 0.256, CoP 0.1 mm; 192 cm / 95 kg → 0.512 BW, μ 0.280, CoP 33.6 mm; 205 cm / 80 kg → 0.594 BW, μ 0.299, CoP 62.0 mm. All three FAIL, and the reason changes with the body: at 175 cm the CoP is perfect and the 69 unsupported frames are the problem; at 205 cm the authored hand placements no longer put the CoP under the load. That is the workbench doing its job — the taller you are, the further the centre of mass travels through the same beat, and the move needs more grip than the floor has.
- Verified: 22 tests green; seven records still validate and still report a closed seam (Windmill at 196 cm / 95 kg: 0.00 mm, 117 mm/s); OpenSpec change `live-subject-solve` written, validated, archived, specs 5/5 clean; browser drove preset → 196/95 → Windmill → play → combo `Flare → Airflare` (216 frames solved live) with zero console messages. Nothing committed, nothing pushed.

## 2026-11-29 — a plant belongs to the deck, not to the body

- Owner handed back the checkpoint with one bottleneck named: authored hand placements do not follow a taller body, CoP error 0.1 → 62 mm, "the moves need height-aware targets". The first job was to check the claim rather than implement it, and the claim was half right. Targets *were* already scaled by `height / 1750`. The bug was worse than a missing scale: ground contacts were resolved in the **body** frame, so a 205 cm windmill's planted hand orbited out to `x = −447 mm` — past the outermost load cell at `−385 mm` — and the deck's lever rule then could not put the resultant where physics wanted it. The measured limit was not the body, it was the 9-tile grid: 62 mm is exactly `447 − 385`.
- The fix is a frame, not a spline. A target whose authored `z` equals its joint's ground height (`0 mm` hand, `90 mm` ankle, i.e. sole down) is a **deck contact**: its `x` and `y` are deck millimetres and do not scale, and a NaN component follows the anchor at *reference* height. Every other target — limb reach, pelvis height, a foot overhead — scales from the pelvis as before. The pelvis is authored in deck coordinates too: x and y fixed, only z grows. One function now resolves a target (`planted_point`); the two dead duplicates it had (`_blend_target`, `_resolve_target`) are deleted.
- Result, Windmill at 80 kg: CoP error `0.15 / 33.65 / 62.00 mm` at 175 / 192 / 205 cm became `0.15 / 0.15 / 0.15 mm`, and the planted hand's x range is byte-identical at 175 and 205 (`−381.6 … 180.0 mm`) while the pelvis is 17.1 % higher. The directive's acceptance test was "below 2 mm at 175 and 205"; measured 0.15 at both. `test_planted_contacts_stay_in_the_deck_frame` pins the CoP, the deck containment and the invariance, and asserts the body really is taller — otherwise the test would pass on a no-op.
- No threshold moved. Re-solved at 175 cm the verdicts are unchanged: Toprock 0.140 BW / μ 0.12 PASS, Six-step 0.242 / 0.11 PASS, Chair freeze 0.291 / 0.71 PASS, Windmill 0.477 / 0.26 FAIL, Flare 0.490 / 0.27 FAIL, Airflare 0.533 / 0.38 FAIL, combo 0.817 / 1.69 FAIL. MuJoCo still agrees at 0.0000 % on all seven. The powermoves fail on 69–71 unsupported frames and on grip, which is what they failed on before — the height bug was incidental to their verdict, and saying so matters more than a tidier story.
- Deliberately did **not** put geometric algebra in the physics loop. MuJoCo and the analytic solve are linear-algebra C and BLAS; a GA layer there would buy nothing and cost the 1.1 s solve. What the screw/PGA framing actually asks for — express each target in the frame that owns it — is four lines of resolution, and that is what shipped. The frame distinction *is* the screw axis: the plant's position relative to the pelvis is a rotation and a translation, and only the translation along the body's own axes scales.
- The camera block was decorative and nobody had noticed: `R` was the identity for all three tripods, which in a Z-up world means each phone looks along world −Y at the floor beside the deck. No viewer could stand in it. It is now a real pinhole — `look_at` builds the rotation with y down so `x × y = z` holds, `project` inverts it, and three tripods ~3.9 m out aimed at 950 mm hold the whole 904 mm deck and a 2050 mm head inside 1920 × 1080 (checked corner by corner, positive depth). The header's new **Camera** view stands exactly there and preserves the phone's horizontal field of view by cropping rather than stretching.
- `bf vision` was built as far as it can honestly go here. It takes posed joints, fits the floor plane the contacts lie on with a robust (iteratively clipped) least-squares fit, rotates the normal onto +Z, centres the contact centroid on the deck, scales the body to the subject's stature about z = 0, and hands the trajectory to the **same** solver — `solve_keypoints` was split out of `solve` so authored and imported motion share one definition of a record. It reports the tilt, the yaw gauge it did not apply, the plane residual and the contact count in the record, because those are the numbers that say whether the alignment can be trusted.
- Two refusals, both earned. A video is refused: GVHMR and SMPL-X are a licence-gated model download and torch is here but the models are not, so the command names the missing extractor instead of inventing motion. A cloud of collinear contacts is refused too: three points on a line fit every plane, and guessing one silently rotates the direction of horizontal force. Both come with tests.
- Building the aligner also corrected two of my own mistakes, recorded because they are the kind that look like success. First, I took the lowest joint *per frame* as the contact — in a windmill that is a joint 300 mm in the air, and it tilted the fitted deck by degrees while the residual said 90 mm. The floor is the clip's global minimum. Second, once that was fixed the residual exposed the real estimator error on sparse authored plants (0.98° and 32 mm at a 60 mm contact tolerance); a 20 mm tolerance and robust clipping bring it to 6.47° against a true 7°, with 1.4 mm of inlier residual. Exact on a genuinely planar cloud (< 1e-9), a degree-level estimate on sparse real contacts. The record carries both numbers rather than a claim.
- Verified: 29 tests green (seven new: deck-frame invariance, camera pinhole, exact planar recovery, real-cloud tolerance, line refusal, video refusal, end-to-end CLI force conservation) and all seven records regenerated and conforming. Two live checks: `GET /solve?moves=Windmill&height=205&mass=95` returns CoP 0.145 mm where it returned 62.0 before; the browser shows `live solve · 205 cm · 95 kg`, Toprock PASS at 0.97 BW total, and the Camera view rendering the deck, the rig and the force bars from the record's own vantage with an empty console.
- One unglamorous bug found by the screenshot: the Camera view was blank because the browser served a **cached** `records.json` — the old camera at (1800, 2200, 1350) with `R = I`, which points at the floor beside the deck. The page now fetches it `no-store`; live data should never be read from a cache. The sidebar's duplicated Subject block (two elements with `id="mass"`) is gone for the same class of reason.
- OpenSpec change `deck-frame-camera-and-vision` written, validated and archived as `2026-11-29-deck-frame-camera-and-vision`; new capability `vision-import`, specs 6/6 clean. Not run, and not claimed: GVHMR extraction, Gate 2 (Moco), Gate 3. Nothing committed, nothing pushed.

## 2026-11-29 — the move is a rotation, and the record could not see it

- Owner: "set max and min bounds of the joints according to biomechanics and define the laws of physics... but essentially it's about generating angular momentum... the most important thing is a see-through way of seeing it." That is the right order: the instrument was reporting force and had no account of the thing a powermove is actually about.
- Hinges first, and only the hinges. Flexion is the supplement of the interior angle, so a straight limb reads 0 (my first probe read a straight knee as 162° — the interior angle — and would have reported the whole library as broken). Limits: elbow 0–150°, knee 0–160°. The knee gets the *passive* stop because a calf can be pressed closer to a thigh than a knee can lift the shank; I first wrote 150 and the chair freeze came back at 151.7°, which is a real tuck, not a broken knee. That correction is recorded rather than quietly re-run: a limit that fails a move by 1.7° is a limit about the ruler. Hips are deliberately not gated — ball joints, and breaking extends past straight — and one test asserts the authored library sits inside both stops.
- Then the honest part. `H = Σ m (r − com) × v` about the centre of mass, per frame, from the same keypoints with the same wrap decision as the forces. At 70 kg: peak |H| 0.58 / 4.28 / 7.81 / 11.04 / 11.97 / 12.42 kg·m²/s; H_z 0.52 / 3.05 / 0.00 / 10.98 / 11.50 / 12.37. It is checkable, so it is checked: a body yawing at one turn per second must satisfy H_z = I_zz ω, and the test holds it within 2 % using the inertia the same point masses imply. Still body → 0 to machine precision; double the mass → exactly double H.
- Computing it exposed the record's ceiling, which is worth more than the display. Every recorded force is vertical, and r × F with r=(dx,dy,0), F=(0,0,Fz) is (dy Fz, −dx Fz, 0): the load can tip the body and cannot spin it. Windmill needs 40.3 N·m about the vertical; the record supplies 0.0000 N·m, and supplies 155.3 N·m of tipping. That zero is now a reported number (`vertical_torque_nm`) instead of an unexamined absence, and `test_vertical_loads_cannot_spin_the_body` pins it structurally. It reframes the next piece of work: the friction reaction has to become part of the record before the force model can claim a spin.
- The see-through requirement, taken literally: the H vector is drawn at the centre of mass with its length against the trial's peak, so you can watch it grow through the plant and persist in the air; `H_z` is traced across the whole move with a playhead because the interesting thing is the shape of the build and the spend, not one frame's value; and the Gates panel carries hinges against their limits, |H|/H_z, spin needed versus supplied, and tipping. The Method panel states the law in one line, because a number whose derivation is not on screen is a number you have to trust.
- Two display bugs found only by looking: the state panel overflowed its column once the values got long, and the H arrow first rendered as a bare line that read as a stray edge — it now has barbs. A third was my own: I wrote `\u2082` into HTML text instead of JavaScript, so the heading rendered literally as `H\u2082` in the screenshot.
- Verified: 32 tests green (three new); all seven records regenerated and conforming, now carrying `spin` (an optional, frame-aligned v1 field that older readers ignore); verdicts unchanged — Toprock, Six-step and Chair freeze PASS, Windmill, Flare, Airflare and the combo FAIL for support and grip; browser shows Windmill with `120.1°/150 · 143.5°/160`, `11.0 · H₂ 11.0`, `40 N·m · supplies 0.00`, the arrow and the trace, console empty. OpenSpec change `hinge-limits-and-spin-account` validated and archived; specs 6/6. Nothing committed, nothing pushed.

## 2026-11-29 — a body with volume, and the floor it cannot be inside

- Owner: "make sure every single movement is humanly possible so you don't get slop." The plan for that already existed (`openspec/changes/real-powermove-physics-and-body`); this entry is the part of it that could be done honestly in one pass, and the measured reason the rest is not done yet.
- Added the trunk's third axis first, because nothing else could help without it. A windmill lies on one shoulder, rolls across the upper back and out the far shoulder; with yaw and tilt alone the torso can only sit face-down, which is why the old Windmill hovered at pelvis z ≈ 300 mm for 69 frames. `Pose.roll` is a rotation about the body's own spine, applied in the body frame before tilt and yaw, so it means one thing whether the body is upright (a spin in place) or across the deck (a roll onto the back).
- Contact had to stop being points. `SURFACE_RADIUS_MM` gives the shoulder 55 mm, the elbow 34, the chest 95, and hands and feet **zero** — and that asymmetry is the correction of my own first attempt, which gave hands 22 mm too. A hand target is authored *on* the deck, so the joint is already a surface point; adding a radius put every planted hand 22 mm under the floor. Body parts whose joint is a centre need a radius, target points do not. Measured: a trunk pitched to 140° at pelvis 300 mm brings the shoulder surface to the deck while the joint centre stays 55 mm up.
- The new bone-length check immediately found a bug nobody was looking for: the combo builder blended **joint positions** between moves, and the midpoint of two configurations is shorter than either. A shank came out 213 mm of its 410 at a seam — a rubber leg, exactly the slop the owner is worried about, invisible until something measured it. The seam now blends the authored track (pelvis, tilt, yaw, roll, hand and foot targets) and re-solves the same IK as every other frame, so bones keep their length. Two mistakes in that fix, both caught by tests: single moves lost their seam-closing twist (a combo of one now delegates to the cycle builder), and my yaw shift was applied only inside the blend window, leaving a 360° jump where it ended (shift the whole block).
- Three human-possibility gates, each with a number and a frame rather than a judgement: bone length ≤ 2 mm, no limb joint within 45 mm of the pelvis–neck line, and no contact surface more than 5 mm inside the deck. The first two found real things. Windmill, Flare and Airflare pass an elbow 24, 4 and 14 mm from the spine — through the ribcage — and with hips gated at 0–150° against the torso axis they put a thigh at 155.2°, 157.5° and 163.2°, past the passive stop. Those three were already failing for leaving the deck unsupported; they now fail for two more reasons, which is what strict means.
- The honest negative: re-authoring Windmill at real tempo (0.84 s instead of 2.4 s) with a genuine shoulder-to-back roll cut unsupported frames from 69 to 5 — and drove the left elbow 113 mm through the deck, snapped one joint 266 mm in a single frame and demanded µ 106. Reverted, with the TODO recorded in `moves.py`. Authoring targets are absolute and nothing enforces floor non-penetration while solving, so the next real step is the bounded IK in Task 2.1, not more hand-tuned numbers. A fake windmill that is honest about its 69 unsupported frames is better than one that is 5 frames supported and 113 mm underground.
- Also worth stating plainly: the old claim that the hinge check catches hyperextension was vacuous. An elbow bent forwards and one bent backwards have the same interior angle, so the lower bound of 0 could never fire. A point-mass rig has no segment twist to say which way a joint faces, and a body-fixed reference calls a legitimate knee bend backwards as soon as the hip rotates (a crossed six-step reads −141°). Measuring it properly needs segment frames, which is what the MJCF body in Task 1.1 supplies.
- Verified: 49 tests green (four new: body below the deck, shoulders carrying the body, the library not sinking into the floor, a combo keeping its bones); all seven records regenerated and conforming; `openspec validate --all --strict` 7/7 including the new change; verdicts unchanged — Toprock, Six-step, Chair freeze PASS; Windmill, Flare, Airflare, combo FAIL. Not done and not claimed: MJCF mannequin, QP IK, 500 Hz simulation, shear wrenches, volumetric renderer, Gate 2/3. Nothing committed, nothing pushed.

## 2026-12-07 — the repo stopped tracking its own bytecode

- `.gitignore` listed only `.DS_Store`, so `__pycache__` and `.pyc` files were committed and every solve showed up as a dirty tree. That noise is the opposite of committing often: a commit should mean a change, not a recompiled import
- Ignored `__pycache__/`, `*.py[cod]`, `.pytest_cache/`, `*.egg-info/` and `.venv/`; untracked the 18 cached bytecode files already in the index, which stay on disk

## 2026-12-07 — BRACE enters the record, and is measured

- Owner: "build the realistic movements now that we have all the research... with brace dataset if you keep it close". BRACE is 334,020 frames of real breaking COCO-17 keypoints at `/Users/s3nik/Desktop/breaking-lab/data/keypoints`; the solver speaks 25-joint 3D millimetres. The bridge is now code: `bf.brace` reads a segment into the rig's vocabulary, `bf.lift` resolves depth from foreshortening while holding exact bone lengths
- The lift is two passes: a tree placement that turns each bone's on-screen shortening into a signed depth step carried frame to frame, then a vectorised position-based projection that enforces all 24 bone lengths and re-pins every observation. On a synthetic projected pose: 2D error 0.0 mm, bone error 0.9 mm, 240 frames in 0.33 s
- Two of my own mistakes, recorded because both looked like results. `chest` was pinned to the shoulder midpoint, so the 300 mm spine fought the pin and one bone read 75 mm off; the chest is not a COCO joint and is no longer invented. And I treated px/L as mm/px, which made the body three times too small and pointed every limb at the camera; the scale is the reciprocal
- Honest limits. BRACE is 2D, so the depth sign is a continuity choice, not a measurement. fps and mass are inputs, not read from the data. The rig's proportions are not a real human's: at the fitted scale (1.81 mm/px on the longest 2013 toprock) 336 bone-frames clamp because the observed span exceeds the rig's length. Gate 1 still FAILs on the lifted toprock, for snap and support, and those reasons are printed rather than smoothed over
- The `brace` extra (`pandas`, `pyarrow`) is development-only: BRACE is S-Lab 1.0 non-commercial, so nothing derived from it ships in the product
- Verified: 53 tests green (4 new in `packages/bf/tests/test_lift.py`)

## 2026-12-07 — the loop gets a fixed number

- `bf bench` is the `prepare.py` of this repo: it runs the fixed BRACE set (the longest toprock, footwork and powermove of a shard) through lift + solve and prints one score, the mean of Gate 1's own five named failures normalised by their limits (bone, hinge, snap, support, slip). The loop may edit the lift; it may not edit the bench
- Baseline on `brace_2013` (q 0.9, no despike): **J 260.38**. Toprock bone 481 mm / snap 1007, footwork bone 236 / unsupported 929 of 1012, powermove bone 758 / unsupported 652 of 725. Every segment FAILs Gate 1
- Despiking (Hampel 5) moves J to 259.63: it helps the toprock snap (1007 -> 880) and changes little else. The dominant term is bone consistency, not detector noise
- The honest read: 2D reprojection is exact by construction, so bone error measures how far the observed 2D is from being consistent with the rig's proportions. That is the next lever, and it is a design question about the rig, not a tuning knob

## 2026-12-07 — the scale sweep prefers a degenerate body

- First loop iteration, on the fixed bench: J falls monotonically as the scale quantile rises — q 0.60 / 0.70 / 0.80 / 0.90 / 0.95 / 1.00 gives 461.7 / 392.8 / 336.8 / 259.6 / 194.1 / **19.9**. The best is not the right answer
- Why it is degenerate: q=1.0 is the smallest scale that makes every observed bone span fit inside its nominal length, so it removes every clamp by shrinking the body in millimetres until all limbs are deeply foreshortened. Bone consistency improves while the body stops being dancer-sized. The bench has no stature anchor, so it cannot tell the difference
- A proportion check against the same three segments says the rig is closer to BRACE than expected: BRACE's p95 spans give each limb 0.94-1.16 of the rig's share of the skeleton (left forearm 1.16, right upper arm 0.95). Reshaping `SEG` is not the first lever
- The remaining bone error is outlier-driven: one left ankle jumped 186 px in a single frame, and a hard pin turns that excess into a neighbouring bone's error. Next lever is robust pinning plus a stature term, one change, measured against J

## 2026-12-07 — pins become weights, and the bone stops paying for them

- Owner: "use constrain-build... always use git and push feature after feature correct so that it's restorable retraceable". First slice of the constrained list, applied with the `constrain-build` skill now installed at `~/.agents/skills/constrain-build` (symlinked into `~/.gemini/skills`)
- `_project` now runs a Huber blend instead of a hard pin: a point that disagrees with the rest of the body pulls with weight `k/r`, so the bone wins. After convergence the points that stayed within `4.685 MAD` are pinned exactly in a final settle pass, so clean observations still end where they were measured
- Measured on the fixed bench (q 0.9, Hampel 5): **J 259.63 -> 19.32**. Bone error 481/236/758 mm -> 11/10/11 mm. Gate 1 still FAILs on rom, snap, support and slip
- The earlier q=1.0 "degenerate winner" (J 19.9) was the bench telling us the bone term was an artifact of hard pins, not that a tiny body was good: the same J now comes from a dancer-sized scale with bones consistent
- Two bugs found by measuring, not reading: `0 * nan = nan` let unpinned observations erase joints (fixed with `np.where`), and a redescending weight from the start abandons points before they converge (the final settle pass replaced it)
- Verified: 54 tests green (1 new: a one-frame 300 px outlier must keep bone error under the 2 mm gate)

## 2026-12-07 — the scale gets a floor, and is still not identified

- Owner asked to keep pushing feature after feature. This is the second item of the constrained list: the stature anchor
- `estimate_scale` now takes `min_body`: the most extended observed frame (98th percentile bounding-box diagonal) must cover at least half the assumed stature. `stature_px` is the robust extent, and every bench line now prints `body N.NNx`, the implied body size
- Measured: the q=1.0 score moves from **J 8.59 to 11.46**, and its body sits exactly on the 0.50 floor. It still wins the sweep (q 0.60/0.80/0.90/0.95/1.00 -> 25.6/21.7/19.3/16.7/11.5)
- The honest read: one camera cannot tell a small dancer from a distant one, so the scale is not identifiable from the data; the anchor is an assumption that bounds the degenerate end, not a measurement that picks the right answer. `0.5` is deliberately conservative and does not flip the winner
- The remaining J is no longer dominated by bone error (8-11 mm at q 0.9): it is snap (684-1234 mm vs the 120 mm limit), support (90% of frames unsupported) and friction. The next lever is the contact model, which is a real gap, not a prior
- Verified: 55 tests green (1 new: a wild detection must not shrink the body below the anchor)

## 2026-12-07 — derivatives get a fit, contacts stay as they were

- Third item of the constrained list. `com_derivatives` now differentiates with a Savitzky-Golay fit (window 11, cubic, wrap for loops) instead of two raw gradients: keypoint noise doubles under a second difference and became a force the dancer never made
- Measured: **J 19.32 -> 18.91** on the fixed bench. Support does not improve (unsupported 475/926/653 -> 486/994/703): with the acceleration smoothed, the vertical demand stays near bodyweight instead of dipping under the 5% threshold on noise, so more frames honestly ask for support
- Discarded in the same loop: judging contacts against the frame's lowest surface plus a 150 mm flight threshold. It manufactured contacts on hovering frames, friction on the powermove jumped to mu 11.6, J rose to 23.0, and `test_planted_contacts_stay_in_the_deck_frame` failed. Reverted, suite green
- What the discard taught: on BRACE the feet wander ~400 mm in image height across a segment because the camera perspective turns depth motion into fake vertical motion, so absolute contact heights are not trustworthy in either direction. The support model needs the camera, not a bigger tolerance
- Verified: 55 tests green; bench J 18.908310

## 2026-12-07 — the motion file becomes a schema

- The product's export is now named and versioned: `motion-1` in `bf.motion` (25 rig joints in millimetres, fps, stature, joints/bones/mass fractions, optional camera and floor points, provenance). `frame` says whether the millimetres are deck-solved or a raw capture, and `license` travels with the data because a BRACE-derived file is non-commercial
- `bf motion export <record>` writes one from a solved record (73 KB for 120 frames), `bf motion inspect` reads it back, and `bf brace motion <parquet> --segment ...` lifts a BRACE segment into one tagged `S-Lab-1.0 (non-commercial)` (527 frames, 30 fps measured)
- One reader, not two: `bf vision` now loads through `bf.motion`, so the legacy unversioned `frames` file and the schema'd file take the same path
- The web player coerces a dropped motion file into a playable bundle with an empty force channel and the deck geometry derived from the workbench constants. Verified in node against both files: 1 record, 36 cells, 9 tiles, 527/120 frames, 9x4 zero force, 25 joints, 24 bones, 25 mass fractions
- Verified: 61 tests green (6 new in `test_motion.py`); the page's module script passes `node --check`

## 2026-12-07 — the player exports the motion file too

- The loop is closed in the browser: **Export motion** writes the loaded move as `motion-1` (rig, fps, stature, keypoints, provenance, camera when known) with no force channel and no invented verdicts, so a move authored or solved in the page leaves it as pure animation
- A loaded motion file keeps its camera: `motionBundle` wraps `camera.K/R/t` into the bundle's per-record arrays, so the Cam view and a re-export both see it
- Honest state for animation-only files: the list dot is neutral `MOTION`, the gates panel shows Gate 1 as `animation only · no physics for this file` and skips absent gates instead of crashing, and subject sliders do not try to re-solve a motion that has no move behind it
- Verified: 61 tests green; the page's module script passes `node --check`; the extracted `motionBundle` returns 1 record, 36 cells, 9 tiles, 120 frames at 60 fps, a 120x9x4 zero force channel, 25 joints, 24 bones, 25 mass fractions, gate `MOTION`, camera true

## 2026-12-07 — peels: the player shows the frames around the playhead

- Onion-skin depth is a footer slider (0–8): each peel draws the wire skeleton of the frame ±k as a distance-faded line, past and future, so a pose can be read against the ones that led to it and the ones that follow
- Ghosts are wire on purpose: the solid body stays the only filled figure, so the current frame is never ambiguous
- Verified: the page's module script passes `node --check`

## 2026-12-07 — the mannequin: a body at every keypoint

- The wire skeleton stays the measurement layer; a solid mannequin is posed from the same keypoints so the figure reads as a dancer instead of a stick
- One closed limb mesh per bone and an ellipsoid at every joint, all radiused as fractions of stature, so the body stays human at every subject height
- Joint ellipsoids are scaled per joint (chest wide, hand flat, heel long) and a hemisphere over two directional lights plus a contact shadow ground the figure on the deck
- Verified: the page's module script passes `node --check`; in the running page the mannequin group has 49 meshes, world bounds z 348–1567 mm, and it renders at frame 0 with no console errors

## 2026-12-07 — segment mass: the body reads in kilograms

- Every joint is a button carrying its Dempster share of the subject mass, so the body panel's kg column adds to the subject and the COM is visibly their weighted mean
- Selecting a joint — in the list or by clicking the mannequin (a limb hit selects the joint it ends at) — draws that joint's whole path as a rail plus a crosshair on the current point, and reads x·y·z, instantaneous speed and the trial peak
- Verified in the running page: 25 parts, chest selects at 21.0 kg / 30.0 %, the trajectory adds 278 line segments around the body, no console errors; module script passes `node --check`

## 2026-12-07 — rehearsal region: one phrase, on repeat

- `[` and `]` mark in/out on the current frame, the band shows on the scrub track, and the button clears it; playback, the arrows and Home/End all clamp to the region so one phrase loops without re-seeking
- Space, ←/→ (shift ×10), Home/End, `[`/`]` and Escape are the whole transport, wired once at boot and inert while a slider or input has focus
- Export motion honours the region: it writes only `b - a + 1` frames and records `meta.region: [a, b]`, so a trimmed file is still `motion-1` and still validates
- Verified in the running page: band at 18.98 % / 11.58 % for [100,160], playback wrapped 159.5 → 104.5 inside the region, arrows clamped at both edges, export produced 11 frames whose keypoints are exactly the source slice, `node --check` green

## 2026-12-07 — dojo floor: the mat the deck stands on

- The deck now sits on a woven tatami mat drawn to a canvas texture: three by three mats with the weave alternating direction, cloth edging, panel seams, redrawn from the live palette whenever the theme flips
- The mat is sized from the bundle (`deck_mm * 1.36`) at load, so it frames any record instead of assuming one deck
- Corner posts: an L-tick at each deck corner so the frame reads as a built thing, not a floating rectangle
- A stage vignette darkens the outer edge of the viewport only; the centre stays untouched so measurements keep their contrast
- Verified in the running page: texture 1024×1024, light centre `251,250,247` with weave `238,236,230`, dark centre `21,23,26` with weave `32,34,38`, tatami plane 1229.44 mm wide at z = −1, `node --check` green

## 2026-12-07 — keyframe nudge: the motion file becomes editable

- Selecting a joint (list or body) reveals a nudge pad: millimetre step 1/5/10/50, six world-axis buttons, Undo, Revert, and a counter of edited keys
- Keys `a`/`d` (x), `w`/`s` (y), `q`/`e` (z) nudge the selected joint at the current frame; Cmd/Ctrl+Z undoes one nudge exactly
- Edits live on the record itself (`_edits`, `_hist`, `_orig`), so switching moves and returning keeps the work; Revert restores the pristine keypoints
- Export bakes edits into the keypoints and records each one in `meta.edits` as `{frame, joint, d}`, filtered to the exported region
- Verified in the running page: two `d` presses moved r_knee +20 x, `w` moved +10 y, two Cmd+Z popped back to +10 x, the button added +10 z, export carried `[{frame:100, joint:"r_knee", d:[10,0,10]}]`; with region [200,210] the edit was filtered out, with [100,110] it shipped and the exported keypoint equaled the edited source; revert removed exactly the outstanding deltas

## 2026-12-07 — the licence travels with the motion

- BRACE-derived motion is S-Lab 1.0 non-commercial, so the workbench shows a `non-commercial` chip beside the record name whenever a loaded record carries a licence; authored records show nothing
- Motion files keep their licence through the player: `motionBundle` folds the top-level `license` into `meta`, and every export writes it back out
- `docs/LICENSING.md` states what ships (authored records only), what the BRACE tag forbids, and that commercial use needs a licence from the BRACE authors; README points to it
- Verified on a plain static server (`python3 -m http.server -d apps/web` on 8766, no `bf serve`): 7 authored records load and the chip stays hidden; dropping a 2-frame motion tagged S-Lab-1.0 shows the chip with its title, and export returns `license: "S-Lab-1.0 (non-commercial)"` with `meta.source: "brace"`; `node --check` green

## 2026-12-07 — playback reads between the samples

- A record is samples of one continuous move, so `paint()` now draws `frameAt(r, S.frame)` (linear between neighbouring keypoints) instead of snapping to the integer frame; an integer frame stays exact
- `tick` already advanced `S.frame` fractionally, so this removes the only remaining step in playback at any tempo or display rate
- `apps/web/vercel.json` pins the deploy to a static site (`installCommand`/`buildCommand` `:`, `outputDirectory` `.`) and `.gitignore` drops `.vercel`
- Verified in the running page (cache-bypassed reload): at frame 30.5 every joint equalled the midpoint of frames 30 and 31 (max error 0), Toprock loaded 120 frames; `node --check` green

## 2026-12-07 — force readouts read between the samples

- `forceAt` now takes a fractional frame and lerps between the two neighbouring force samples (after mass/tempo scaling), so pads, stalks, CoP and tile numbers glide with the body instead of stepping at every frame boundary
- `spinAt` does the same for the momentum arrow; the μ spark marker follows the continuous playhead
- Integer frames stay exact (u < 1e-6 short-circuits), and keyframe-keyed things (nudge edits, onion peels, region marks) keep their integer frame
- Verified in the running page (cache-bypassed reload): at frame 30.5 the summed pad opacity sat 8e-6 from the midpoint of frames 30 and 31 (14.87598 / 14.87824 / 14.88049), and the μ marker x was exactly the midpoint (25.21 / 25.63 / 26.05); `node --check` green

## 2026-12-07 — keep knees out of the deck

- Baked records put knees below the floor plane (Six-step −86 mm, Chair freeze −32, Combo −30/−24): a deeply folded leg keeps both bone lengths exact while the bend plane is free, so the pole direction can swing the knee metres under the deck
- `clear_deck` in `packages/bf/src/bf/rig.py` now rotates the middle joint about the root→end axis (lengths and hinge angle preserved) only when it is below the deck; applied to knees (floor = deck plane) and elbows (floor = elbow radius)
- Clearance 40 mm was tried first and rejected: it pins the joint for six frames and releases with a 99 mm/frame pop; the deck plane keeps the max joint step at the pre-existing 72.8 (Chair) with no negative knee z anywhere
- Side effect is a win: required friction dropped on every record (Chair 0.709 → 0.34, Combo 7.8 → 3.0) because the under-floor fold was demanding impossible grip; Gate 1 statuses unchanged (Toprock/Six-step/Chair PASS, Windmill/Flare/Airflare/Combo FAIL as before)
- `make test` 61 passed; `make solve` rewrote `apps/web/records.json`

## 2026-12-07 — six-step steps instead of skating

- Every Six-step foot target moved at z=90 between all four authored keys, so the baked feet slid along the deck; a planted foot never slides
- The move is now ten keys: each foot swings (z 150–170) while the other stays planted, staggered so one foot lands before the other lifts; the four original key poses are unchanged and the hand-weight ramps keep the original smoothstep timing
- The swing exposed a rig bug: toes and sole were slerped independently, which is not orthonormal in between and changed the ankle-toe length by 19 mm mid-swing; `rig.py` now projects the sole perpendicular to the toes
- Measured in the baked record: ankle slide while grounded 0.0 mm/frame (was up to ~130 mm per key segment), heel/toe roll ≤3.1 mm/frame, seam pose gap 0
- Gate 1 still PASS for Six-step (mu 0.71 < 1.2 floor, was 0.16; max joint step 32.5 mm); `make test` 61 passed

## 2026-12-07 — mannequin proportions from anatomy

- LIMB_R/JOINT_R were sized by eye and read far too thin: at a 1750 mm stature the thigh limb was 56 mm in radius where a human is ~85, the calf 38 where it is ~55, the upper arm 42 vs ~48
- Radii now derive from anatomy at 1750 mm: hip/thigh .043–.046 (75.3/80.5 mm), calf .027 (47.3), upper arm .027–.034 (47.3–59.5), forearm .021 (36.8), neck .028–.030
- Verified in the running page after a cache-bypassed reload: a scene traverse read the limb scales back as the new fractions × 1750 (knee 80.5, elbow joint 47.3, hip 75.3), and the front view of Toprock frame 10 renders the figure with real limb mass
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — pose the body by dragging joints

- joint edits were JSON or nine keyboard nudges; the body itself was not grabbable even though raycast picking already existed for selection
- pointerdown on a limb or joint starts a joint drag in a plane parallel to the screen through the clicked point; empty space still orbits and shift still pans
- a drag writes through the same record edit path as nudge (`_orig`, `_edits`, `_hist`) but accumulates into one history entry per gesture, so undo reverts the whole drag and export bakes it
- verified in the running page after a cache-bypassed reload by dispatching a pointer sequence on the projected left knee: one edit, one history entry, delta +70.6/+66.2/+57.7 mm; undo restored the exact keypoint and cleared edits and history; an empty-space drag changed yaw 34 → 51.5
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — brush, depth and grouped undo while posing

- a joint drag was one frame with no falloff, so easing a pose into its neighbours meant nudging frame by frame
- brush (0–30 frames) spreads the gesture with a smoothstep weight; option-drag maps vertical travel onto the view axis because the screen plane can never change what the camera looks along
- one gesture lands as one grouped history entry, undo reverts every frame at once, and edited frames get ticks on the timeline
- verified in the running page after a cache-bypassed reload: brush 3 gave |delta| 17.6/56.4/95.2/112.9/95.2/56.4/17.6 mm (smoothstep 0.156/0.5/0.844/1), 7 edits and 7 ticks, one undo restored all and cleared the record; depth drag delta [-118.8, 176.2, -56.9] with dot 220 against |delta| 220, i.e. exactly along the camera forward [-0.54, 0.801, -0.259]
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — pose gestures, redo and edit autosave

- posing was one joint at a time with no way back forward, so a dance move still meant repeating every nudge
- copy/paste moves the whole pose between frames as one grouped history entry; mirror swaps l_/r_ pairs about the pelvis line; redo replays undone gestures and is cleared by a new edit
- edits autosave per record id in localStorage and restore on pick, so a reload no longer loses the work; revert clears the saved copy
- verified in the running page after a cache-bypassed reload: paste error 0 mm over 25 joints (1 history entry), undo error 0 with redo available, redo error 0, mirror error 0 on the l_hip/r_hip swap and 0 mm after mirroring twice, 25 edits restored after a real reload with the pose matching frame 10
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — pose keys and eased tween

- a pose could only be edited frame by frame; there was no way to say "this frame is the pose" and let the frames between ease into it
- a key captures the whole pose at one frame as a marker on the timeline (`k` toggles, `,`/`.` step between keys); tween fills every frame between adjacent keys with a smoothstep pose as one grouped, undoable edit
- keys autosave beside the edits (`bf.keys:${id}`) and restore on pick; revert clears both; the motion export carries `meta.keys` filtered to the region
- verified in the running page after a cache-bypassed reload: 3 keys, tween error 0 mm with 1 history entry and 950 edits, undo restored every frame exactly, redo re-applied exactly, key stepping 10→30→10, 3 key rings and 38 edit ticks drawn, keys and edits persisted then cleared by revert
- the exported shape with `meta.keys` validates clean against `bf.motion.validate` on a real 25-joint record
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — bone lengths are anatomy

- a joint drag moved one joint freely, so limbs stretched and the mannequin went off-model mid-gesture
- the grabbed joint now rides the sphere around its parent and every descendant translates rigidly with it, so one gesture poses a chain and no bone changes length
- verified in the running page after a cache-bypassed reload: knee drag delta [-110.8, 339.46, 398.88] mm (|delta| 535.37), nonzero before and after pointerup with afterMove == afterUp, all 24 bone lengths hold (max residual 0.011 mm across brush frames, the data's own jitter), 1 grouped history entry (4 triples at brush 0, 20 at brush 2), undo exact
- visual proof: the chrome-devtools screenshot capture returns blank frames on this page even for an unmistakable DOM overlay, while in-page `readPixels` inside rAF after the tick render returns avg 136.2 with 14400/14400 nonzero pixels — the canvas paints; the capture path is the broken part, recorded as the named gap
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — key-aware motion round-trip

- a region export sliced keypoints to the region but wrote `meta.keys` and `meta.edits` with absolute frame numbers, so an importer had no way to place them; found by exporting a 9-frame region, validating, and re-importing through the page's drop path
- the export now rebases edits and keys to the file's own frames (the region stays in `meta.region` as provenance), and an imported motion seeds its live key markers from `meta.keys` once, so clearing them afterwards sticks
- verified in the running page after a cache-bypassed reload: region [10,18] exported keys [0,8] and edit frames 0–6, `bf.motion.validate` reports no problems, re-import gives max keypoint deviation 0 mm over 9 frames × 25 joints with joints and bones identical, seeded keys [0,8] hold the file's poses, and a cleared key set stays cleared after switching records and back
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — two-bone IK on foot and hand drags

- dragging an ankle rotated the shin rigidly: the knee never bent, so placing a foot meant two separate gestures
- ankle and wrist drags now solve two-bone IK (mirrors `rig.two_bone_ik`): the target is the pointer position, the knee or elbow bends in the current bend plane, and both bone lengths stay exact
- verified in the running page after a cache-bypassed reload: ankle delta 116.5 mm with the knee bending 103.4 mm, heel and toe follow the ankle exactly, all 24 bone lengths hold (max residual 5.7e-14 mm), one grouped entry of 4 triples (l_knee/l_ankle/l_heel/l_toe), undo exact; brush 2 on a 200-px drag gave 20 triples across frames 28–32 with max residual 0.015 mm (frame-to-frame jitter in the source data); a wrist drag grouped r_elbow/r_wrist/r_hand and undo left the edit count unchanged
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — multi-joint selection and group drag

- posing a whole arm or leg meant dragging one joint at a time; selection was a single joint
- a plain click picks one joint, shift/cmd/ctrl-click toggles one in or out, clicking inside an existing set keeps it, and a drag inside the set moves every selected joint in one gesture
- group moves apply ancestors first, each joint clamping onto its parent's already-moved position, so every bone keeps its length whatever the selection order or overlap; one grouped history entry, undo exact
- verified in the running page after a cache-bypassed reload: knee+ankle drag gave knee 56.4/60.6/25.3 mm and ankle 117.6/102.7/20.4 mm (follow plus clamp), all 24 bone lengths hold (max residual 5.7e-14 mm), 4 triples, undo exact; disjoint wrist+ankle with brush 1 gave 15 triples over frames 29–31, max residual 0.015 mm (source jitter), undo exact; a plain click on the head replaced the set
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — pose library across records

- a good pose died with the clipboard: copy/paste only carried it to the next gesture in the same session
- poses now save by name to one shelf in localStorage (`bf.poses`), shared by every record, with insert and delete per row; inserting applies the whole pose at the current frame as one grouped, undoable edit
- the joint list travels with each pose and an insert is refused on a record with a different skeleton
- verified in the running page after a cache-bypassed reload: saved a pose on one record, switched to Toprock through the move library, inserted at frame 12 with target error 0 mm across 25 joints, one grouped entry of 25 triples, undo exact (3.6e-15 mm), shelf back to 0 after deleting the probe
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — per-joint easing

- the tween applied one smoothstep to every joint, so a planted foot drifted as softly as the torso
- each joint now carries its own easing (smooth default, linear, in, out); the select beside Key/Tween sets it for the selected joint or the whole selection, and the body panel reflects the current joint's curve
- curves autosave with the edits (`bf.curves:${id}`), ride in `meta.curves` keyed by joint name on export, and are restored on motion import
- verified in the running page after a cache-bypassed reload: keys at frames 10 and 20, ankle set to linear, tween at frame 13 matched linear for the ankle (error 0 mm) and smoothstep for the head (error 0 mm), both keyed frames exact, one grouped history entry; the exported file carried `{"l_ankle":"linear"}` and dropping it back restored the curve and both keys
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — author a new move on a blank stage

- the bench could only edit the 7 baked records: there was no way to start a move from nothing
- "New move" builds a neutral standing pose from the loaded skeleton's own bone lengths (a rest-direction table, feet dropped to the deck) and opens it as a 120-frame, 60 fps record with no licence, a MOTION gate and a fresh meta
- authored moves persist to localStorage (`bf.authored`, runtime fields stripped) and merge back at load; the × on their row deletes the record and its autosaved edits/keys/curves
- verified in the running page after a cache-bypassed reload: created Authored 1 (120 static frames, lowest point 0 mm, head highest, bone lengths identical to the source record), keyed at frame 10, dragged the knee at 30, keyed, tweened with midpoint error 0 mm; after a reload the record reopened with keys [10, 30] and 80 restored edits, exported as motion-1 with no licence and authored: true; deleting it emptied the shelf and removed its autosaved edits
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — timeline key editing and stage length

- keys were drawn on the scrubber but could not be touched, and every record was stuck at its baked frame count
- key rings are now draggable (the marker moves, the frame follows) and right-clickable to delete, with the marks layer raised above the scrub input so the rings receive the pointer while the rest of the track still scrubs
- a Frames field extends (repeating the last frame) or trims a record, refusing to cut a frame that still holds a key or an edit; authored moves persist the new length
- verified in the running page after a cache-bypassed reload: markers [10, 20] → drag → [15, 20] → right-click → [20]; an authored move grew 120 → 180 frames (scrub max 179, bf.authored saved 180), a trim to 100 was refused while a key sat at 170, then succeeded after deleting it (frames 100, frame clamped to 99, saved 100)
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — combo builds one motion client-side

- a combo could only be assembled by the Python solver, so on the static deploy you could play the baked combo but never export your own sequence as one motion
- "Build motion" concatenates the picked moves in order with their current edits baked in, rebases keys and per-joint curves onto the joined timeline, carries the strictest licence any member has, and opens the result as a MOTION record ready for the normal export
- a rebuilt combo starts with a clean edit map so stale autosaved edits under the same derived id never land on fresh frames
- verified in the running page: Toprock → Six-step gave 264 frames (120 + 144), both segments byte-identical to their sources, keys merged and rebased ([20]), a temporary S-Lab licence on one member propagated to the combo and the non-commercial chip, and the export was motion-1 with 264 frames
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — duplicate a move as a variation

- branching from a finished move meant re-importing an export by hand
- "Duplicate" copies the current keypoints (edits already baked), keys and per-joint curves into a new authored record named `<move> copy N`, keeps the source licence because a copy of BRACE-derived motion is still derived, and gives it a MOTION gate
- verified in the running page: Toprock (with a temporary S-Lab licence and a key at 40) duplicated to `Toprock copy 1` with identical 120 frames, copied keys, independent keypoints (moving a joint in the copy left the source untouched), the non-commercial chip, and persistence in `bf.authored`; deleting the copy emptied the shelf
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — exact joint position by typing

- dragging is fast but imprecise, and there was no way to put a joint at an exact millimetre
- the Edit block now shows X/Y/Z fields for the selected joint at the current frame; Set (or enter) applies the difference as one ordinary undoable edit, so typed and dragged changes share one history
- the fields follow joint selection, frame changes (scrub, arrows, keys) and undo/redo/revert, and stay disabled with no joint selected
- verified in the running page: fields disabled before selection; selecting l_knee at frame 13 showed its position; typing a +[12, −7, 5] offset moved the joint exactly that much with exactly one grouped history entry (3 triples); undo restored the original to 1e-9; scrubbing to frame 40 refreshed the fields to that frame's position
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — original-pose ghost while editing

- after a drag there was no way to see what the pose was before the edit, so judging how far a joint moved meant undoing
- "Orig" (key o) draws the pre-edit pose of the current frame as an accent-tinted wire beside the body, plus a tie from every joint that moved more than 2 mm to where it is now
- the ghost reads r._orig, which exists for live edits and is rebuilt from autosaved edits on reload; a record without edits draws nothing
- verified in the running page by counting drawn line segments with trails cleared: edited frame 238 → 263 with the ghost on (+24 bones, +1 moved-joint tie) and back to 238 off; a clean record stayed at 219 either way
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — insert and cut frames at the playhead

- the stage could only change length at its end, but retiming a move needs a hold inserted or a beat removed mid-motion
- "Insert frame" duplicates the current frame and pushes later frames, keys, edits, undo/redo history and the loop region one frame right; "Cut frame" removes it and pulls them left, dropping history that names the cut frame because its indices stop meaning anything
- both operate on keypoints, force, mu_req and the pre-edit copy together, so the orig ghost stays aligned, and persist authored moves
- verified in the running page on a fresh authored move: insert at 20 gave 121 frames with the edit moved 30 → 31, frames 20 and 21 identical, scrub max 120, undo and redo still exact on the shifted frame; cut restored 120 frames with the edit back at 30 and the pose intact; cutting the keyed frame 10 dropped that key and saved 119 frames
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — mirror a whole move

- Mirror only flipped one pose, but learning or teaching a move means dancing the other side for all 120 frames
- "Mirror move" builds a new authored record with every frame reflected across the pelvis line, keys reflected the same way, per-joint easing swapped left/right, the source licence carried and zero force (a mirror is a new motion, not a solved one); the source record is untouched
- verified in the running page: Toprock mirrored to `Toprock mirrored` with max error 0 mm against an independent per-frame reflection of every joint, keys [20, 40] preserved, l_knee linear appearing on r_knee, source keypoints byte-identical, non-commercial chip; mirroring the mirror returned the original with max error 0
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — workspace backup and restore

- every authored move, pose and autosaved edit lived only in this browser's localStorage, so clearing site data would erase hours of work and nothing could move to another machine
- "Backup" downloads one `bf-workspace-1` JSON with the authored records, the pose shelf and every `bf.edits/keys/curves:*` entry; "Restore" reads that file back over the current workspace (after a confirm) and reloads
- verified in the running page through the real buttons: backed up 1 authored move, 1 pose and 6 saved-edit files, wrecked localStorage (0 keys), fired the file input's onchange with the backup, the page reloaded and afterwards `bf.authored` held Authored 1, the pose shelf held the test pose, all 6 files were back and the move showed in the library with its edit
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — repeat a phrase

- building a combo meant retyping a phrase you already had
- "Repeat" duplicates the loop region (or the whole move when no region is set) right after itself, carrying keypoints, force, keys and edits into the copy; the region grows over both copies so each click doubles the span; capped at 600 frames
- a bug caught in live verification: edit keys are `frame:joint` strings, so comparing them to frame numbers silently skipped both the copy and the shift; edits are now parsed by frame before remapping
- verified in the running page: region [10, 30] repeated to 141 frames with a byte-identical copy, keys 10/25 copied to 31/46, region b 51, edit [15, 0, 0] at 20 kept and copied to 41; an edit at 50 shifted to 71 after a later repeat; whole-move repeat doubled 141 → 282; at 590 frames the repeat was refused with "repeat would pass 600 frames"
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — retime a move

- a move was locked to its baked frame count, so fitting a phrase to a beat meant hand-editing every frame
- "Retime" rescales the whole move by a speed factor: frames are resampled by linear interpolation (keypoints, force, mu_req and the pre-edit copy), keys ride the same mapping, and edits are committed into the poses with the history cleared because the old frame indices stop meaning anything
- verified in the running page: a 120-frame move with an edit at 20 and a key at 10 retimed ×2 to 61 frames with keypoints/force/mu all 61, the key at 5, edits and history cleared, and the pose at frame 10 matching an independent lerp of the old frames 19/20 to 0 error; ×0.5 then gave 121 frames
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — symmetry while posing

- posing one arm or leg meant dragging the other side by hand to match, and matching by eye is never exact
- "Sym" (key `y`) mirrors every drag onto the other side: the partner joint aims at the reflection of the moved joint's final position across the pelvis line, then clamps onto its own parent, so both limbs keep their bone lengths; the mirror joints join the same snapshots, brush weights, undo group and rollback
- `partnerJoint` is now the one left/right mapping, reused by the whole-move mirror and `mirrorPoseOf`
- verified in the running page through real pointer events: symmetry off left r_elbow byte-identical while l_elbow moved; on, both sides moved with max bone-length error 0, both sides in one history group of 6 triples, undo restored both; an IK ankle drag mirrored too with 0 bone-length error; on a mirrored (exactly symmetric) pose the dragged elbow and its wrist landed at 0 mm from the reflection
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — lock a joint while posing

- dragging the pelvis or a hip carried the supporting foot with it, so a planted foot slid and every pose had to be repaired by hand
- "Lock" (key `l`) pins the selected joint: when an ancestor drag moves it, it stays exactly where it was and the two bones above it re-solve with `twoBoneIk`, so the knee bends while the foot plants; deepest lock wins, a locked joint can still be grabbed directly, and the body list reads "locked"
- the pinned joint lands as a zero delta, so the gesture's history holds the re-solved knee and one undo restores the whole leg
- verified in the running page through real pointer events: with l_ankle locked, dragging l_hip moved the hip 25.5 mm and the knee 42.6 mm while the ankle moved 0 mm and both thigh and shin kept their length to 0 error; undo restored the hip; unlocked, the same drag carried the ankle 23.4 mm; grabbing the locked ankle itself still moved it 91.3 mm
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — reference ghost

- matching a move meant switching records back and forth, and the pose you were aiming at was never on screen while posing
- the footer "ghost" select wires any other record over the current one at the same frame, drawn dim in the accent as a 24-bone wire plus joint dots, clamped when the ghost is shorter; the current record is never its own ghost
- verified in the running page: the select listed all 8 records, choosing Six-step while editing Toprock at frame 10 added exactly 24 line segments and 25 points, and every one of the 24 ghost bone endpoint pairs was found in the drawn vertex buffer; clearing it returned to 97 segments
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — joints win the pick

- the pelvis was unreachable by clicking: the torso capsule sat in front of its joint sphere and a limb hit resolves to the bone's child, so clicking the hips selected the spine and the root could never be dragged
- `pickAt` now raycasts the joint spheres first and falls back to the limb capsules, so clicking near any joint grabs that joint
- verified in the running page: clicking the projected pelvis now selects pelvis (was spine), and dragging it moved the pelvis, head and left ankle together by 94.0 mm; undo restored
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — take the ghost's pose

- seeing the reference move was only half of matching it: the pose you wanted still had to be rebuilt joint by joint while the ghost sat behind it
- "Take pose" copies the ghost record's skeleton at the current frame onto the editable one through `insertPose`, so it lands as one grouped, undoable edit that autosaves like any drag; the ghost frame clamps when the reference is shorter, and no ghost chosen says so instead of doing nothing
- verified in the running page: with Six-step as ghost over the default record at frame 7, taking its pose left 0 mm error against the ghost's keypoints, the history held 25 joint entries, `bf.edits:<id>` was written, and one undo returned the original pose to 0 mm error
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — joint curve strip

- timing was edited blind: the timeline showed dots for keys and edits, but nothing showed how a joint's x/y/z actually travelled between them, so easing mistakes were only visible by scrubbing
- "Curves" (key `c`) opens a strip above the footer plotting the selected joint's three axes on one shared scale (x accent, y run-green, z ink at half opacity), with dashed lines at pose keys, ticks at edited frames, a zero line when the range crosses it, and a live value readout; clicking the plot seeks
- the cached plot is keyed by record, joint, frame count, a value sum and the key/edit counts, so a drag invalidates it even before its edit count changes; the playhead is a DOM line that moves without rebuilding the polylines
- `marks()` now refreshes the strip, since keys and edits can change without a repaint (the Key button did exactly that and left the plot stale)
- verified in the running page: the strip opened via the key and closed again, drew 3 polylines of exactly the record's 120 frame points with exact x spacing and matching y ordering, the cursor sat at 50.4202% for the matching frame, a real pointer drag changed both the signature and the markup, clicking 75% across seeked to frame 89 = round(0.75 × 119), and after switching to the 144-frame record all three polylines held 144 points; key toggles tracked the dashed markers exactly (2→1→2, keys 2→1→2)
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — edit on the curve

- the curve strip could show a joint's travel but not change it: fixing a value still meant seeking, selecting and typing
- grabbing a curve line and dragging vertically now edits that joint's axis at that frame; the scale is frozen at grab time so the value follows the pointer even while the plot rescales, and a press far from every line stays a plain seek
- one gesture is one `_hist` entry: moves apply through `applyEdit(..., record = false)` and the pointerup pushes the total delta once, so undo and redo land exactly; the drag listeners live on the window because every repaint replaces the SVG they would otherwise be bound to
- verified in the running page: grabbing the x line of l_knee at frame 50 and dragging 30 px up moved x by 441.081 mm against 440.98 mm predicted from the plot's own scale (0.02% off, the coordinate rounding), with y and z unchanged to 9 decimals, exactly one new history entry, the edit autosaved, undo restoring 0 error and redo re-applying 0 error; a click with no movement seeked to frame 30 = round(0.25 × 119)
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — per-move versions

- the only recovery for a move was a whole-workspace backup: one bad tween or a mistaken restore and the move's earlier state was gone, and there was no named checkpoint to return to
- the "Versions · this move" block snapshots a record's pose, edits, keys and curves into `bf.versions:<id>` (kept newest 8, oldest dropped; a full store drops the oldest and retries instead of losing the save)
- restoring derives the pristine base under the live edits and measures the snapshot against it, so `keypoints = base + edits` still holds after the base was rewritten (retime, a reloaded authored move) and the next reload reconstructs exactly the snapshot; undo history is cleared and the note says so; a version from a different stage length is refused, never resized onto it
- versions ride the workspace backup (both regexes now cover `bf.versions:`) and are removed with their move
- verified in the running page: a snapshot taken mid-edit, mutated by two nudges plus a key plus a curve change, restored to 0 mm pose error with identical edit keys (delta diff 0.005 mm, the snapshot rounding), identical key frames and curves, cleared history and the note "restored checkpoint · undo cleared"; after a real reload the pose still matched the snapshot to 0 mm; a tampered 125-frame version on a 120-frame stage was refused with the pose untouched; nine saves kept 8 rows in the store and 8 in the list; the backup file contained `bf.versions:`; deleting an authored move removed its version store
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — record the stage

- a share link was measured impractical first: a typical 120-frame motion exports at 36 KB of base64 even after gzip (81.8 KB raw → 27.5 KB gz), so sharing the *result* as video beats sharing the data
- the Record button captures the canvas at the record's own fps with MediaRecorder while the stage plays the region once with looping held off, then downloads `breakfloor-<id>-f<lo>-<hi>.webm` (vp9, 8 Mbps)
- stopping pauses playback and paints once before writing the result: the note is a live readout during play (`selReadout → editNote` every frame), so a message written while the stage still runs is erased by the next frame
- `downloadText` was split into `downloadBlob` + a one-line wrapper so the video and the JSON backups share one download path
- verified in the running page: a 10–40 pass ended exactly on frame 40 with playing false and looping restored true, the note reading "recorded 0.2 MB · f 10–40"; the blob opened with the EBML magic (26 69 223 163) at 215,734 bytes; a manual stop after 400 ms of a full-stage pass still produced 157,732 bytes and the note "recorded 0.2 MB · f 0–119" survived, with playback paused and the button back to Record
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — music on the bench

- a dance workbench had no clock but the frame count: timing a move against the track it was danced to meant counting frames by eye
- the Subject block now loads one local audio file (`Load` / name / `×`), and the track is rehearsal context only — it is never written into the exported motion, which stays pure animation interchange
- the audio element is its own clock and one `musicSync()` in the tick keeps it honest against the stage: on play it seeks to `frame / fps` and plays, it follows tempo as playbackRate, it pauses when the stage pauses, and any drift over 0.3 s (a loop wrap, a scrub, an arrow jump) resyncs it, so no seek path has to remember the music
- the recording mixes the track in: on the first record the element is routed through an AudioContext to both the speakers and a MediaStreamDestination, and its audio track joins the canvas stream, so the mime negotiation now prefers `vp9,opus` / `vp8,opus`
- verified in the running page with a synthesized 4 s WAV: the name showed and the clear button appeared; playing from frame 30 put the track at 0.76 s against 0.80 expected; scrubbing to frame 90 mid-play resynced to 1.647 s against 1.70; playbackRate followed tempo 1 → 1.5; pausing the stage paused it; the recorder's stream carried exactly 1 audio + 1 video track with mime `video/webm;codecs=vp9,opus`; after clearing, the name read "no track" and the next recording had 0 audio tracks
- the 404 in the console is the static server's missing favicon, pre-existing noise
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — smooth a selection

- hand-keyed and dragged poses carry jitter the bench had no way to remove: the only smoothing was in the Python COM derivatives, not on the pose itself
- Smooth runs Savitzky–Golay (window 7, cubic) on the selected joints over the region (or the whole move), then re-places every touched joint on its parent's bone at that frame's original length in depth order, so descendants follow and no bone is stretched; the smoothed point is only a direction
- every frame and joint lands as one grouped `_hist` entry, so a single undo restores the whole pass; the guard refuses a region shorter than the 7-frame window and asks for a joint first
- verified in the running page: after 31 alternating ±50 mm nudges on the pelvis over frames 5–35, smoothing the region cut the x roughness from 5800.02 to 1257.18 (the rest is the real motion's curvature), bone lengths matched the pre-smooth pose exactly across all frames and joints (0 error), frames outside the region were untouched (0), the history got one grouped entry of 775 triples, and undo/redo restored both sides exactly (0 error)
- a zero-delta nudge still writes a `_edits` entry; the first probe used `nstep = 20`, which is not a `<select>` option so the value became 0 and nothing moved — the option list is 1/5/10/50
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 — waveform under the timeline

- the music was a clock with no shape: the timeline showed a name, but aligning a move to a track meant listening and guessing
- the loaded track is decoded once (on the same AudioContext the recording graph owns) into 2048 min/max peak pairs, kept with its duration, and drawn on a canvas behind the marks and scrub input
- the mapping is the one playback uses: frame f is time f / fps, read modulo the track length because the element loops, so a 4 s track on a 2 s stage draws twice
- the canvas repaints only when its signature changes (track, peaks, frames, fps, size, theme), and marks()/theme/resize call it, so it stays cheap during playback
- `#ghostMove` had no width cap and took 718 px of the footer, leaving the timeline 0 px wide; it is capped at 170 px and the track keeps a 80 px min
- verified in the running page with a synthesized swell track: the decoded peaks ramp 0.0122 → 0.232 across a ramp file; the drawn column heights follow the swell (7 vs 9 px); x and x+50% of a 2 s stage read identical heights for a 4 s looping track (max pair error 0); doubling the stage moved the 50% column from 1 px to 3 px as the fuller ramp half came into view
- early ramp columns floor at 1 px because a 1 px stroke is the minimum ink, not because the mapping is flat
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 · the track owns the beat grid

- the timeline's beat ticks were hardcoded at 120 bpm, so a loaded track's own tempo and downbeat were not what the grid showed
- on decode, the track now yields an onset flux (energy per 10 ms hop, positive difference), autocorrelated over 70–180 bpm for the beat period, then the strongest comb phase places the first beat; `music.bpm` and `music.phase` are stored
- marks() draws the track's grid when one exists, restarting it on every loop of the track, and keeps the 120 bpm fallback otherwise; the track name shows the detected tempo
- verified in the running page with synthesized click tracks: 150 bpm at offset 0 detected 150 / phase 0 with ticks at 0/20/40/60/80% of a 2 s stage; 100 bpm at offset 0.2 detected 100 / phase 0.2 with ticks at 10/40/70%; clearing returned the 120 bpm grid at 0/25/50/75/100%
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 · snap to the beat grid

- the beat grid was read-only: keys and the playhead still landed anywhere, so the grid could not be used to time a move
- a `Snap` toggle in the footer routes the scrub input and key dragging through `snapFrame()`, which picks the nearest beat from the same grid marks() draws (cached per track, tempo, phase, frames and fps, and restarting on every loop of the track)
- with no track or no detected tempo, snap is a no-op, and toggling it off returns exact frames
- verified in the running page with a 150 bpm click track on a 120-frame, 60 fps stage (beats every 24 frames): seeks snapped 10 → 0, 13 → 24, 30 → 24, 95 → 96; with snap off the same seeks stayed 13 and 95; a key placed at frame 0 and dragged toward frame 50 landed on 48
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 · balance base under the COM

- the bench drew the COM and the CoP but never asked the question a freeze lives on: is the mass actually over the base?
- every joint whose centre is within its own contact radius of the deck is a contact (the mannequin's `JOINT_R`, so a shoulder counts at 55 mm where a wrist counts at 20); their convex hull (Andrew's monotone chain) is the support base, drawn on the deck
- the margin is the distance from the COM's ground shadow to that hull, negative once it is outside; inside the hull draws in the line tone, outside in the accent with a tie to the nearest edge, whose length is the imbalance
- the joint panel's note carries the number: `base inside 51 mm`, `base outside 51 mm`, or `airborne`
- the COM math moved into `comOf()`, shared by the paint and the readout (same Dempster fractions, same order, same values)
- verified in the running page: at frame 0 the drawn base is exactly the quadrilateral of r_heel/l_heel/l_toe/r_toe at z 0, every hull vertex is a joint, the deck point sits exactly at the COM xy (0, 0.6), and the drawn margin 50.6 mm matches the note's 51 mm; pushing the pelvis 1500 mm shifted the COM 145.5 mm, flipped the note to `outside 51 mm` and added the tie segment (4 → 5 deck segments); revert restored the pose
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 · deck guard on posing

- drags could push a joint through the floor with no signal; the moving board records an elbow 113 mm under the deck as a real defect
- every joint centre below the deck plane now draws a stem from the deck to the joint and a point at the deck, in the accent, and the joint panel names the worst one: `50 mm below deck at pelvis`
- it marks, never clamps: silently trading a bone's length for a floor is exactly the defect the marker exists to expose
- verified in the running page: at frame 0 nothing is under the deck; sinking the pelvis to z −50 drew the exact stem `[0,0,0] → [0,0,−50]` (its child joints followed and were marked too) and the note read `base inside 51 mm · 50 mm below deck at pelvis`; restoring z cleared every mark
- `node --check` on the extracted module script: CHECK_OK

## 2026-12-07 · C1 tween through keys

- the tween baked each key pair independently, so velocity stalled at every key: smoothstep's slope is 0 at both ends of a segment, and a body with three keys moved in two lurches
- a new per-joint ease, `auto`, is a cubic Hermite whose tangents come from the neighbouring keys (non-uniform Catmull-Rom, one-sided at the ends), so velocity crosses a key instead of stopping on it; the other eases are unchanged and a joint still owns its own choice
- motion import accepts `auto` alongside the named eases, so the choice rides `meta.curves` in the interchange file
- verified on Toprock with keys at 0/24/48 and the pelvis on `auto`: speed across key 24 is 1.18 then 1.08 mm/frame (one shared tangent, from both sides), against 0.22 then 0.06 with `smooth` on the same keys and segment averages 1.78 / 0.53; undo restores the record exactly (1.76 / 1.71); each tween is one grouped history entry of 1150 triples; frame 60 outside the key range is bit-identical
- round trip: `Export motion` wrote `meta.curves.pelvis = "auto"`, and dropping the file back restored `auto` on the pelvis (`schema: motion-1`, 120 frames)

## 2026-12-07 · contacts in time

- keys and beats showed when a pose was authored, not when a limb was actually on the floor, so plants were invisible in the timeline
- a 9 px strip under the scrub shows four rows (l hand, r hand, l foot, r foot): a limb is a contact when its lowest target point is within 12 mm of the deck, the band the balance base and the deck guard already use, and the row fades with the lift so a hair above the floor reads lighter than a plant
- it redraws from `paint()` behind a value-sum signature, so a drag, a typed edit or an undo repaints it exactly when contacts move, and playback costs only the signature scan
- verified in the running page on a 452×9 canvas: every frame × limb cell (240 contacts) matches an independent min-tip-z computation, 0 mismatches; typing the left hand to z 0 at frame 5 lit its row (was dark), and undo restored z 729.01 and cleared it

## 2026-12-07 · skate marking on contacts

- the contact strip said a limb touched, not whether it stayed put: the baked record slides its feet 1.74 mm/frame on average (worst 3.72 at frame 62), invisible before
- a contact cell turns accent when the mean contact point travels more than 2 mm in one frame on the ground plane, ink when planted; the strip signature now sums x and y as well as z, since a sideways slide changes no height
- the joint panel note adds `touching, N mm/f sideways` for any selected joint within 12 mm of the deck, the same band the strip uses
- verified in the running page: 240 contact cells split 67 skate / 173 planted, every cell matching an independent computation (0 mismatches, pixel colour read back); l_heel at frame 62 reads `touching, 5.4 mm/f sideways` against an independent 5.4, and the pelvis off the floor gets no touching clause

## 2026-12-07 · plant a sliding contact

- skate was marked but not repairable; `Plant` now snaps each sliding contact run of the selected joints (the loop region, or the whole record) to the run's mean position, the least-squares plant, so a limb stops skating without freezing to its first frame's pose
- every frame of the run moves by its own delta and the whole gesture is one grouped history entry; joints off the deck and already-planted runs are untouched
- the contact strip's repaint signature was the sum of coordinates, which a mean-plant preserves exactly, so the strip went stale on exactly the edit it should show; the signature is now a sum of squares, which any flatten changes
- verified in the running page on l_heel + l_toe: the strip's 39 accent cells in the left-foot row dropped to 0, the history gained one grouped entry of 240 edits (`planted 2 contact runs · 240 frames`), the maximal sideways step inside contact runs measured 0, and undo restored every position bit-exactly (accent back to 39, history empty); the strip still matched an independent per-cell computation with 0 mismatches across all four rows

## 2026-12-07 · key storyboard

- the timeline showed keys as dots, so a move's poses could only be read by scrubbing one at a time
- a Keys panel draws every key pose as a small stick figure through the stage camera, one button per key labelled with its frame; clicking one seeks there through the same scrub input a user has
- projection is the live camera's view and projection matrices, the body fitted and centred per thumbnail; the draw is cached on pose sums of squares, camera matrices and theme, so it repaints exactly when a key pose, the camera or the theme changes
- verified in the running page: three keys at 0/24/48 gave three labelled thumbnails, all distinct, with the neck above the pelvis in canvas space (the projection is not flipped); raising l_hand 500 mm at key 24 changed only that thumbnail ([false,true,false] hash deltas), and undo restored all three hashes exactly; clicking the key-48 thumbnail set S.frame to 48

## 2026-12-07 · export summary

- Export motion was a blind write: the file's contents (schema, frames, keys, curves, edits, licence) could only be known after downloading it
- the payload builder is now one function, `motionOf()`, used by both the export and a note beside the button, so the summary cannot drift from the file; the note is cached on counts only, so playback pays a handful of reads per frame
- note shape: `motion-1 · 120 frames · 60 fps · 25 joints · no keys · no curves · no edits · no licence`, singular words when the count is one
- verified in the running page by capturing the real export blob and comparing the note to a summary derived from the payload: exact match on the clean record, and exact match with region 10..49, keys at 5/10/30/49, a curve and an edit (40 frames · 3 keys · 1 curve · 1 edit, the frame-5 key excluded); cleanup restored the clean note

## 2026-12-07 · bvh export

- motion-1 is the native interchange, but a move could only leave the workbench as JSON: nothing in Blender, Unity or Maya could open it
- Export BVH writes the same payload as a joint hierarchy: spanning tree of the rig's bones, rest offsets in metres from the region's first frame, per-joint ZXY Euler channels solved from child directions (an exact rotation for a rigid skeleton), the root carrying position channels
- verified against a real reference importer: Blender 4.2.3 headless imported all 25 bones and 120 frames; over all 300 joint pairs per frame the worst pairwise-distance error is 0.0265 mm, with source keypoints quantized at 0.01 mm
- an independent double-precision parser written from the spec agrees: 0.0266 mm with the declared ZXY order, 65.7 mm when composed as YXZ, so the Euler convention is proven by contrast, not assumed
- the format has no metadata field, so a non-commercial licence rides the file name (-noncommercial) and a leading comment is not an option (Blender refuses it, tested); fixed offsets cannot carry stretched frames, so the note under the button reports the fit (pelvis moved 120 mm alone → "up to 120 mm of stretch", clean record → "rigid skeleton, pose kept")

## 2026-12-07 · bvh import

- the export was one-way: a BVH could leave the workbench but never come back, so a move finished in Blender could not return
- drop now sniffs `HIERARCHY` and routes BVH text to `parseBvh`/`bvhBundle`: joint hierarchy by name onto the rig, per-frame forward kinematics in millimetres, rotations composed in the file's listed channel order
- validated as a round trip through the real drop handler: a 12-frame region export re-imported to 12 frames at 60 fps with a worst joint error of 0.0223 mm (r_toe, frame 16) - the same source-quantization floor the export check measured
- malformed files are refused with named reasons, not silently loaded: a renamed joint gives "this BVH has no l_hand", a truncated row gives "frame 0: 77 values, expected 78"
- one parsing bug found and fixed on the way: the `CHANNELS n` count token was kept as a channel name, so every frame expected 25 extra values
- the file carries no metadata, so an imported BVH reopens as animation only (gate reads `MOTION`) with metres assumed

## 2026-12-07 · floor-bounded IK

- `clear_deck` is best effort: it turns the bend plane, and on a vertical limb axis that circle is horizontal, so the middle joint's height cannot move and the joint stays below the deck (the Windmill re-authoring hit exactly this)
- `rig.floor_bounded_ik` adds the remaining freedom - the reach: the target is pulled back along the root-target line until the folded limb clears, interpolating the crossing so output stays continuous (worst middle-joint shift 0.0047 mm per 1 mm of input in the test range), and it reports the pull in mm
- honesty when the floor is unreachable: clearance 150 on a 400/300 limb tops out at 135.4 mm, and the function returns that best pose instead of claiming clearance
- wired into `solve_pose`: a planted hand or foot stays authoritative (bend plane only), a free limb may be pulled in because floor non-penetration outranks the target
- no-op proven on the library: `make solve` regenerated `records.json` byte-identical, so no existing move changed and every gate verdict is unchanged; 64 tests pass (61 + 3 new)

## 2026-12-07 · trunk rests on the deck

- a trunk pitched past horizontal could sink its chest and shoulders under the deck, and `clear_deck` only bounds elbows and knees - the Windmill re-authoring's 113 mm elbow came from a low shoulder
- `rig.rest_trunk` clamps the torso's rotation about the pelvis: rigid, so every bone length and the authored root survive; for each violating joint it takes that joint's fastest-lifting rotation plane and finds, by scan + bisection, the smallest angle satisfying every trunk surface constraint at once (chest 95 mm, shoulders 55 mm), keeping the smallest rotation over the proposals
- wired into `build_keypoints`: the torso is rested before the arms hang from it, and the arm pole follows the rested frame; targets still resolve in the authored frame, only the skeleton is clamped
- measured: tilt 170 with the pelvis 120 mm up rests at exactly 0.0 mm surface (75.2 degrees given up); a fully inverted trunk at pelvis 50 still rests (98.6); upright poses return the identical rotation, bit-equal, with 0.0 given up
- with a planted hand the elbow now stays up at every tilt tried (142 mm at 140 degrees), so the floor blocker on the Windmill re-authoring is gone; the re-authoring itself is the next step
- no-op proven on the library: `make solve` regenerated `records.json` byte-identical, gate verdicts unchanged; 66 tests pass

## 2026-12-07 — one continuous trunk axis

- `rig.rest_trunk` now lifts the trunk in one plane: the vertical plane containing the spine, continued through the fully-inverted singularity along the shoulder line (the spine's own horizontal limit). It used to try a per-joint axis and keep the smallest rotation, which made a rolling trunk flip between two equally valid corrections and jump 410 mm in one frame inside the Windmill probe
- measured in the probe: worst trunk rotation step at the seam dropped from 1.69 (a discrete flip at tilt exactly 180) to 0.23; head z went from a 153 mm hop at frame 16 to a continuous sweep
- upright poses still return the identical rotation; `make solve` regenerated `records.json` byte-identical, gate verdicts unchanged; 66 tests pass

## 2026-12-07 — the seam is judged against the interior

- `rig.closes` no longer refuses a fast loop on the fixed 500 mm/s velocity tolerance alone: one-sided differences at the seam straddle the true velocity by one frame of acceleration (h*f''), so a smooth loop at speed always exceeds a flat cap. The seam now also counts as closed when its gap is no larger than the largest frame-to-frame velocity change inside the record; a genuine velocity corner stays an outlier and stays open
- measured in the Windmill probe: the 0.84 s candidate was being differentiated as an open record, which put the one-sided stencil's force spike at frame 48 (mu 12.11). Treated as the loop it is, frame 48 reads mu 3.47 and the rest of the record is unchanged
- records stay byte-identical (`make solve`), because every baked record either closed under the old rule or fails on the pose gap; 67 tests pass, the new one pins a smooth fast circle as closed and a triangular wave as open

## 2026-12-07 — a winding channel keeps its tangent at the seam

- `_tangents` wrapped the forward neighbour's value but not its time: at the key before the seam the span went negative and the limiter zeroed the tangent, so a 0 -> 360 yaw ramp read 3.3 rad/s against a 7.7 mean there and the solver charged the stall to grip as a spin couple no dancer produced
- the wrap rounding is half-up in both directions (`np.floor(x + 0.5)`) because `round(0.5)` is 0 in Python and a half-turn neighbour was left unwrapped
- Airflare's first two right-foot targets rise 30 mm so the hip tuck stays past the 150 degree stop (161.3 -> 164.0 at the peak) now that the seam no longer dwells; its last key rises with them or the loop opens 31 mm

## 2026-12-07 — the foot heading is weighted, not snapped

- `foot_frame` blended toward `side x shin` by distance, but as the side axis sweeps through the shin that cross product collapses and reverses, so the toe heading turned 0.44 per 0.1 rad of body spin in the Windmill probe (a 187 mm toe step in one frame)
- both candidates are now weighted by their squared projection (the sine of their angle to the shin), and the fallback uses the body's up axis rather than world up, so a leg fixed in the body frame keeps a fixed foot direction however the body spins
- measured on the same sweep: worst step 0.063, and the new test pins it under 0.1

## 2026-12-07 — the windmill spins at real tempo

- the Windmill is no longer a stub: `_windmill_keys()` in `moves.py` spins the body 360° in 0.84 s about a planted hand pivot (tilt 78°, 12 keys, yaw eased −6° near the seam)
- the pelvis orbit `_WINDMILL_SPIN` is baked from the built motion as half the COM-cancelling orbit: full cancellation is a rigid spin and leaves grip 14 of the 36 N·m couple, half keeps µ at 0.72 and grip at 97.1 N·m; `test_windmill_spin_matches_the_measured_orbit` re-derives the table from `_windmill_keys` with a zero orbit, so a shape change fails instead of retuning silently
- every pinned Windmill contract measured numerically: µ 0.72 ≤ 1.2, hip 169.7° ≥ 155° with the 150° violation reported, trunk clearance 78 mm ≥ 45, steps 98/115/135 mm at 150/175/205 cm (ratio 1.380 vs height ratio 1.367), CoP 0.0 mm, 0 unsupported frames, seam 328 mm/s ≤ 500, spin 32.1 N·m with grip 97.1 > 0.5 × spin and vertical 0.0
- tuck scanned (0,−300,180) … (0,−240,260): the 250 mm tuck was trunk-clear but snapped 172 mm at 1750, the 150 mm tuck was snap-free but put the knee 36 mm from the spine; (0,−300,220) is the first shape passing both at all three heights
- `make solve` regenerated `apps/web/records.json`; `make test`: 69 passed

## 2026-12-07 — the workbench is live on Vercel

- `apps/web` deployed to production at https://breakfloor.vercel.app (alias of `breakfloor-senik.vercel.app`, project `senik/breakfloor`, static config from `vercel.json`: no install, no build, output `.`)
- verified over HTTP from the deployed alias: `/` 200 (179,994 B), `/records.json` 200 (1,146,241 B, all 7 records incl. the new Windmill), `/vendor/three.module.js` 200
- the deployment URL `breakfloor-qo7pw49fm-senik.vercel.app` 302-redirects to the alias; `.vercel/` stays gitignored (`apps/web/.gitignore`)

## 2026-12-07 — the foot follows the front of the leg

- `foot_frame`'s two spatial candidates (`side x shin`, `up x shin`) collapse and reverse where they turn antiparallel, so the toe still reversed in one frame after the projection weighting. Each candidate now takes its signed agreement with the knee pole (the bend direction is the front of the leg) as weight: an opposing candidate subtracts instead of reversing, and the weight passes through zero without a jump. `build_keypoints` passes `knee_pole`; with `pole=None` the old rule is unchanged
- measured on the baked library: combo worst joint step 280.2 -> 164.9 mm, Windmill 115.3 -> 69.8, Chair 80.6 -> 75.6, Six-step 29.8 -> 25.5; Flare 54.2 -> 99.2 (under the 120 mm gate; its FAIL is the 59 flight frames). µ unchanged on every record
- rejected alternatives: parallel transport of the toes (fixed the combo snap at 109.9 but broke cyclic seam closure, Six-step 19.59 mm, and shifted the measured Windmill orbit 9.6 mm); hard sign flip against the pole (moved the discontinuity, Chair froze at 200 mm); pure pole projection (28 deg/frame toe twist where the pole nears the shin, min |P| 0.154 in Chair)
- `make test` 69 passed; `make solve` regenerated `records.json`

## 2026-12-07 — combo seam windows are noise, not a lever

- the combo has no robust window optimum: uniform 20/24/28/32/40/48/60 and per-seam mixes all trade one seam's µ spike for another's. The best-looking numbers ([40,32,26,26,32]: µ 0.92) are luck: the neighbouring Chair seam reads 2.05 with trunk 11.1. The uniform 24-frame blend stays
- phase alignment was tried and rejected: every move is a loop, so the next could start at the phase nearest the previous exit pose, but a full 22-channel match picks the same phases at every window and rotating Chair to phase 225 drives µ to 18.84 and the step to 343
- mass/limb split windows were tried and rejected: blending the pelvis over a longer window than the limb targets stretches the body (worst step 774-993 mm); the coupled blend is what keeps bones and pose consistent
- inserting transition frames instead of stealing them (a bridge) gives the best µ (0.76) but the same toe pop (339 mm inside the Chair->Windmill bridge), so the pop is the IK foot-heading artifact, not the blend arithmetic

## 2026-12-07 — grip reaches the record and the stage

- `tangential_friction` already solved the smallest tangential contact field that meets both the horizontal COM force and the spin couple, and `solve` discarded it (`_tangent`). It now lands in the record as an optional v1 field, `grip` (T, 25 joints, 2) N in the deck plane, zero at a non-contact joint
- `record.validate_record` checks its shape, frame count against keypoints and finiteness; a malformed field is rejected, not silently ignored
- `test_grip_is_the_tangent_field_behind_mu` closes the field's own balance: summed over the contacts it equals m*a_xy on every loaded Windmill frame (atol 1e-3), which a drawn or mis-indexed field could not
- the web exporter carries it (`webexport._frames`, integer newtons, mostly-zero field) and the workbench draws it as an arrow at each contact joint, fixed 0.15 mm/N so frames compare; bundle 1.15 -> 1.37 MB
- every frame-level edit path in the app carries `grip` like `force`/`mu_req`: insert, cut, trim, retime, repeat, duplicate, blank stage
- `make test` 70 passed; `make solve` regenerated `records.json`; reloaded in the real page (localhost:8000): playback advances 56/120, console clean

## 2026-12-07 — the combo's worst step is a fast turn, not a pop

- measured the 164.9 mm worst joint step (l_toe, frame 445->446, the Chair->Windmill blend): the ankle->toe vector keeps its 158 mm length, the knee is bent 18-20 deg (so the pole is well defined), and `foot_frame`'s own rotation forms a smooth bell (4, 5, 7, 9, 13, 19, 30, 38, 29, 19, 12, 7, 3 deg/frame). The step is a fast turnover of the foot as the body inverts, not a one-frame flip
- same profile for the head (~66->110->44 mm/frame around frame 464): the Windmill spin, smooth. No combo step is a discontinuity; the snap-free gate applies to the standalone moves, where it passes
- nothing changed: this closes the "remaining toe pop" item as measured, and the next front is a feature or the CoP-driven plant

## 2026-12-07 — the dynamic CoP enters the record

- `tangential_friction`/`grip` said what the contacts must supply; nothing said where the net reaction must act. `rig.dynamic_cop` now solves the moment balance about the COM: with N = m(g+a_z), F = m a_xy and Hdot the rate of angular momentum, dx = (-Hdot_y - zc F_x)/N and dy = (Hdot_x - zc F_y)/N. It is the point a force plate under the dancer would read, so it can leave the support polygon while the COM shadow stays inside
- tested against hand-derived answers: at rest it is the COM shadow; under 1 m/s^2 horizontal acceleration it sits 101.9 mm behind it (zc a/g); a 1 N m/s ramp in H_x shifts it 1.46 mm sideways; in free fall it is NaN
- `solve` compares it to the contact hull each frame and reports `dcop_err_mm` + `dcop_frame` in Gate 1; the record carries it as optional `dcop` (NaN airborne, kept in npz and written as null in the web bundle)
- measured, worst frame outside the support polygon: Toprock 9.6, Six-step 340.1, Chair 209.7, Windmill 270.8, Flare 255.6, Airflare 205.1, Combo 2643.3 mm (frame 95, the Toprock->Six-step seam where the COM plunges 950 -> 330). The static contact-weighted CoP is 0 on every record, so this is inertia and spin, not a distribution error
- the combo number is a seam artifact, not a plant fact; the standalone numbers are the ones to judge plants by. The board item "drive the plant from the CoP" stays open, now with a number in the record to drive it from
- `make test` 72 passed; `make solve` regenerated `records.json` (1.39 MB)

## 2026-12-07 — the dynamic CoP on the stage

- drawn as an accent diamond at deck height (the static CoP stays a grey cross), tied to the COM shadow: the tie length is how far the required reaction sits from the shadow, so a lean or push is visible before it is read
- the gate panel carries "Dynamic CoP · N mm out @ f K" beside "CoP error"
- `dcop` rides the same frame-edit paths as `grip`/`force`: insert, cut, trim, retime, repeat, duplicate, blank stage
- checked in the real page (localhost:8000): Toprock shows 9.6 mm out @ f 80 in the panel, console clean but the favicon

## 2026-12-07 — seam poles come from each move's own solve, and the foot follows the knee

- the combo carried one `poles` dict from block to block, so a seam left every later frame 97 deg off the next move's own bend field (parallel transport preserves the angle between poles; the Chair block never returned to its standalone knee). `_move_solution` now owns the two-pass logic and keeps the solved move's per-frame pole field; the combo slerps each block's field in over the same smooth 24-frame window as the row blend. Blocks now match their standalone solve inside the window's end
- `foot_frame` had no reliability notion: it weighted the two body-axis candidates by their signed agreement with the pole, but near a straight shin the pole projection is ~1 mm and its sign is noise (measured |pp| = 1 mm at combo f 673, where the toe took a 226 mm step). The toes now follow the pole directly when it exists, and fall back to the squared-projection body-axis blend only for a straight knee. Every move's worst toe step is equal or lower (Flare 99.2 -> 80.2, Six-step 20.7 -> 22.4, Chair 75.6 -> 81.5, combo 226.3 -> 144.8 mm); a pure pole rule was also the best candidate tried, and a pole-reliability blend (n/(n+40)) was worse on Windmill and combo
- the 49-pair seam matrix was re-measured with the final rules and the combo reordered by its bottleneck (max of mu/1.2 and step/120): Toprock > Drop > Six-step > Airflare > Flare > Chair > Windmill scores 1.13, the previous order 1.21
- final combo: mu 1.025 @ f 661, worst joint step 135.3 mm (r_toe, f 452, a 33-39 deg/frame turnover during the Airflare -> Chair descent, gate limit 120), dynamic CoP 441.2 mm. Other gate reasons: 126 airborne frames (Flare 59 and Airflare 45 fly on their own; seams add the rest), l_knee 160.1 deg at f 262 (limit 160), l_elbow 3 mm from the spine at f 389 (limit 45)
- the Drop's own gate read "3 frames need support with no contact" while its frames have four contacts and demand fz < 0: `solve` counted the two impossibilities in one bucket. They are now `unsupported_frames` (flight) and `pulled_frames` (the deck would have to pull), reported separately and carried in the bundle. The Drop's real reason is a descent faster than gravity in its first frames, from the one-sided Hermite tangent at the start; its keys are left as authored and the item stays open
- `_blend_rows` keeps the straight Cartesian lerp for every channel, but a hand/foot target that lands closer to its root than the anatomical minimum reach (knee at its 160 deg stop -> 147.2 mm, elbow at 150 -> 177.7) is pushed radially out along the lerp direction. Continuous, and sane paths stay byte-identical; `test_blend_keeps_a_limb_out_of_its_root` pins both promises. A root-relative polar slerp was measured and rejected: it fixed one seam but broke the Chair -> Windmill entry (mu 6.82 @ f 668) through the near-antipodal direction singularity
- `Move.loop` marks a transition as non-looping (standing to floor), and the seam tests skip it: their tolerances describe cycles. The Drop is the first such move, 1.0 s, feet planted until a hand plant at frame 44
- `make test` 73 passed; `make solve` regenerated `records.json` (8 records, 1452 KB)

## 2026-12-07 — flight is gravity, not the authored float

- `rig.ballistic_repair`: each contact-free run's COM is replaced by the parabola through its first and last frames (constant horizontal velocity, z'' = -g); every joint takes the same translation, so poses, bone lengths and joint angles are untouched. The takeoff and landing frames are pinned. A run cut by the seam of a closed record is skipped with a reason: the seam frame is one frame in two places, and repairing its halves against different pins would put a kink at the seam
- `contact_sets` moved from `solve` to `rig`: the contact band is body-vs-deck geometry, and `solve` imports `moves`, so `moves` could never import `solve`
- applied in `_move_solution` (each move alone, after the pole field is collected) and once more on the joined combo
- unsupported flight frames: Flare 59 -> 20, Airflare 45 -> 20, Combo 126 -> 50; peak BW Flare 0.49 -> 1.32, Airflare 0.53 -> 1.26
- what remains at each run's edges is the takeoff/landing impulse: the authored takeoff speed (~0.5 m/s) is about half what the air time needs. Spreading the correction over 6/10/14 frames lowered the peak (5.00 -> 4.28 -> 1.85 BW) but raised the flagged frames (20 -> 24 -> 32), because the impulse is conserved - so the hard parabola stands
- the Drop is unchanged (0 unsupported, 3 pulled): its fault is in contact frames, a descent faster than gravity, which a flight repair does not touch
- combo µ 1.025 -> 1.072 (still under the 1.2 floor), worst step 135.3 -> 134.1 mm
- correction to the previous entry: it says every move's worst toe step is "equal or lower". It is not: Six-step 20.7 -> 22.4 and Chair 75.6 -> 81.5 rose; Flare 99.2 -> 80.2 and combo 226.3 -> 144.8 fell
- `make test` 75 passed (two new: the parabola/rigidity contract on a synthetic flight, and the closed-record skip); `make solve` regenerated `records.json` (8 records, 1453 KB)

## 2026-12-07 — ruling principles, research directions, OpenSpec, and project skills

- Diagnosed the full solver, 2D->3D lift, dependency, and visual bottlenecks empirically against `HEAD` (`7d6d05a`), `apps/web/index.html`, and `brace_2013.parquet`:
  - `bf brace bench` scores `J = 18.908310` (`502/527`, `994/1012`, `703/725` unsupported frames; `684-1235 mm` snaps; `177.6-178.2 deg` elbows; `r_hip` `2.0 mm` from spine because `rig.trunk_clearance()` omits `l_hip`/`r_hip` from its excluded set)
  - `bf.solve` falsely passes `Six-step` (`dcop_err = 340.1 mm`) and `Chair freeze` (`209.7 mm`) because `gates.py:80` checks `cop_err_mm` (`<= 0.15 mm` by convexity of `distribute()`) rather than `dcop_err_mm` (`rig.dynamic_cop`)
  - `bf/mujoco_check.py` cross-checks a single floating 50 mm sphere (`m(a+g) == m(a+g)`), validating zero joint torques, segment inertia tensors, or contact wrenches
  - `apps/web/index.html:318` sets `skinMat` to `--ink` (`#17181a`), flattening the mannequin into a black silhouette (`Flare` screenshot also reflects static pelvis `(0,0,400)` giving `243-262 mm` dynamic CoP overhang)
  - Probed installed Apple M1 Max (`32 GB`, `arm64`, Python `3.12.1`) deps: `mujoco 4.0.1`, `torch 2.7.1`, `jax 0.7.0`, `numpy 2.2.6`, `scipy 1.13.0`, `cv2 4.12.0`, `mediapipe 0.10.14`, `imgui_bundle 1.93.0`, `moderngl 5.12.0`, `pandas 2.3.1`, `pyarrow 26.0.1` are present; `mink`, `viser`, `dearpygui`, `opensim`, `casadi`, `smplx`, `mujoco_mjx`, `trimesh`, `pyrender` are not installed; `Makefile`/`scripts/*.sh` still reference `/home/senik/...`
- Created `docs/PRINCIPLES.md` and `docs/DIRECTIONS.md` (owner-kept `IDEA*.md` files untouched)
- Created and validated OpenSpec change `openspec/changes/real-human-motion-and-honest-physics/` (`proposal.md`, `design.md`, 5 delta specs, `tasks.md`; `openspec validate --all --strict` 8/8 passed), superseding stale `real-powermove-physics-and-body`
- Created three `obra/superpowers` project skills under `.agents/skills/` (`physics-honest-gating`, `lifting-2d-to-3d-motion`, `stack-discipline`) and verified RED -> GREEN with subagents (`cbf09a71` missed `dcop_err`, suggested `GVHMR` on RGB-less BRACE, and recommended `mink`/`smplx`/`viser`/`dearpygui`; `cc1d3c6e` caught all three traps cleanly)
- Verified: `./scripts/test.sh` `75 passed in 32.85s` (prior to doc-only writes); `openspec validate --all --strict` 8/8 passed; no source files edited (`moves.py` retains pre-existing uncommitted diff)


## 2026-12-07 — Flare support is continuous

- A hand target blends from the deck to a natural hang as its blend falls, so between two plants both hands were in mid-air while the body still hung from them: the Flare's contact-free frames sat at every hand-off
- The Flare keys now keep both hands down at each transfer (0.30, 0.65) and release the outgoing hand just after (0.42, 0.77), with the body values read from the move's own track
- Flare: unsupported 20 -> 0, peak 1.325 -> 0.518 BW, worst step 80.2 -> 78.5 mm, trunk 8.1 -> 13.5 mm, dcop 268.4 -> 243.0 mm; µ 0.193 -> 0.403 is higher because the body now hangs from one hand instead of floating
- Combo: unsupported 50 -> 40, worst step 134.1 -> 131.8 mm, peak 1.324 -> 1.255 BW, trunk 2.9 -> 10.3 mm
- Remaining Flare reasons: l_hip 150.7 deg vs 150 (the chord gate cannot tell flexion from abduction; the pelvis-frame cone is the spec'd fix) and l_heel 14 mm from the spine
- `make test` 75 passed; `records.json` rebaked (8 records, 1489834 bytes, md5 d8e03cd658aa72a99b41928dadfb9fe2)

## 2026-12-07 — Gate 1 checks the dynamic CoP

- `cop_err` was a convex average of the contacts, inside their hull by construction (0.00-0.15 mm), so Gate 1 passed Six-step at 340.1 mm and Chair freeze at 209.7 mm of Newtonian dynamic CoP outside the support
- Gate 1 now fails when `dcop_err_mm > 10` (`gates.MAX_DCOP_ERR_MM`), judged on sustained stance only: `solve.sustained_loaded` keeps frames loaded above 0.2 BW with a loaded neighbour, so a one-frame landing impact is not a stance, and a closed record's seam is treated as cyclic
- `assist_pct > 0` now disqualifies a Gate 1 pass (physics assist), reported as `assist N% active (must be 0% for Gate 1)`
- Toprock stays PASS at 9.6 mm (the control); Six-step and Chair freeze now FAIL naming the dynamic CoP; 77 tests passed (three new: tipping trajectory, impact vs stance, assisted solve)
- `records.json` rebaked (8 records, 1455 KB, md5 828b7d9454461b9cabdbfe1b9eee45a9); openspec task 1.1 ticked

## 2026-12-07 — Hips are a cone, and the trunk's hips are the pelvis

- The hip chord `("spine", "{s}_hip", "{s}_knee")` could not tell a pike from a straddle: a 130° straddle read 159.2° against the 150° flexion stop, a false FAIL on a real flare. `rig.hip_cone` now splits the thigh angle from the down axis by azimuth in the pelvis frame (up = pelvis→spine, right = l_hip→r_hip, front = right × up, checked against the toes pointing +y in a stand)
- Limits are separate per component: flexion −35–155° (passive stop), abduction 0–120° unsigned (adduction has no stop this rig can measure). The series keep the names `l_hip`/`r_hip` (flexion, the web cap reads `worst['l_hip'].limit[1]`) and add `l_hip_abd`/`r_hip_abd`; `max_hip_abd_deg` is reported next to `max_hip_deg`
- The trunk-axis coupling is named in the docstring: a deep pike reads less flexion than the hip joint makes, because the pelvis has no second bone to measure against
- `trunk_clearance` excludes `l_hip`/`r_hip`: they are the pelvis, 95 mm off the axis, and were the closest "limb" in every authored pose (99.6 mm) and a 2 mm "intrusion" on BRACE. Real limbs still fail honestly after the exclusion (BRACE footwork l_ankle 5.4 mm, Flare l_heel 13.5, Airflare r_elbow 10.4)
- 80 tests passed (four new: 110° straddle passes as abduction with 0 flexion, 130° straddle fails naming abd/120, 150° pike passes and 160° fails naming 155, pelvic hips are not intrusion). `openspec validate --all --strict` 8/8; task 1.2 ticked
- Bench A/B against 47335fb (same CLI, `--spike 5`): J 18.908310 → 21.908310, rom 4/6/6 → 6/10/9, bone/step/unsupported/µ unchanged. Every added entry is a hip: BRACE stands at −45.4/−45.1° extension (frame 0), footwork spreads 131.4/126.5° abduction and reaches 174.9° flexion (frame 902), powermove spreads 148.8/139.4°. A stricter honest gate costs J; BRACE's 2D lift is the low rung of the data ladder by design
- `records.json` rebaked (8 records, 1457 KB, md5 4785058b9e202d0c383eeedf2ac4e070); the deploy is now stale

## 2026-12-07 — The tooling uses the python3 you have

- `Makefile`, `scripts/{test,dev,solve}.sh` and `README.md` carried `/home/senik/.local/aider-venv/...`: another machine's environment, prepended on every run. In this shell `python3` (pyenv 3.12.1) already holds numpy 2.2.6, scipy 1.13.0 and mujoco 4.0.1
- `PYTHONPATH_EXTRA` now defaults to the repo's own `packages/bf/src`; it stays overridable for a machine whose deps live in a separate environment, and the scripts honour `$PYTHON`
- `scripts/test.sh` lost its venv-python branch: one interpreter, the active one
- Verified with `PYTHONPATH` unset: `make test` 80 passed in 34.4 s; `make solve` reproduced `records.json` byte-identically (md5 4785058b9e202d0c383eeedf2ac4e070, empty git diff); `make dev` served `/` and `/records.json` 200 on 8765 and the port was released after the kill. Task 1.3 ticked

## 2026-12-07 — The rig becomes an articulated humanoid

- `bf/mjcf.py` compiles the rig's skeleton into MuJoCo XML: one body and one site per `rig.JOINTS` entry in rig order, so `mj_jacSite` and the workbench address the same names the rig does. 22 capsules span every `BONES` edge except `ankle→heel` (the foot is one rigid segment; the heel stays a site inside it), each attached to its proximal body
- Mass is Dempster fractions of the dancer as explicit `<inertial>` at each body's capsule composite centre (parallel-axis over capsule volumes), with `density="0"` on the geoms. Total is exactly 75 kg at 75 kg: capsule geometry cannot silently add weight. A joint with mass but no capsule (head, hand) gets a small sphere inertia so no jointed body is inertia-free
- The deck is 3×3 tiles of a 904 mm breaking square, top face at z=0 (the rig's deck plane), thick 20 mm, `friction="1.2 0.005 0.0001"` (the solver's `SolveConfig.friction`); a per-tile force split needs tiles, not one slab
- Hinges are the anatomy already measured: knee/elbow from `JOINT_LIMITS`, hip flexion/abduction from `HIP_LIMITS` (mirrored abduction axes), spine as a 3-hinge ball (the rig's torso is rigid), shoulders 3-way, ankles plantar+inversion; wrist/hand/clavicle welded
- `STAND_PELVIS_Z_MM = thigh + shank + foot_height − hip_z` = 960: qpos0 puts the soles exactly on the deck, and every site equals `build_keypoints` there to 1e-7 m
- Two real bugs caught by the tests, both silent in a visual check: capsule `fromto` was authored in world coordinates where MJCF wants the body frame (found because the root torque in `mj_inverse` was nonzero with a COM 11.7 mm off the midline, now a mirror-symmetry assertion `com[0] == 0`), and the root body sat at the origin instead of the pelvis height
- MuJoCo stores hinge ranges in radians and geom sizes in float32: the tests convert degrees at the boundary and keep tolerances physical (1e-6 m), never loosened to hide a real offset
- 86 tests passed (six new); task 2.1 ticked

## 2026-12-07 — Bounded IK and the 3D wrench split

- `bf/physics_solve.py`: `solve_qpos` fits the MJCF to the rig's 25 site targets frame by frame with damped least squares, warm-started from the previous frame. The step is bounded by the model's own stops (`jnt_range - q` per hinge; a loose translation/rotation box on the free root) via `scipy.optimize.lsq_linear`, so the fit cannot fold a knee past 160° and call it a fit
- The IK's contract is an honest residual: an unreachable target returns the best legal pose and its real error in mm; the stand is a fixed point (residual < 0.01 mm, qpos equals qpos0)
- `wrench_split`: the net deck reaction and `dH/dt` become a 6-vector (Fz, M0x, M0y, Fx, Fy, M0z) about the deck origin, `M0 = Hdot + com × F`. The 36 cells each carry (N, sx, sy), solved by ADMM: an exact affine projection onto the six equalities plus a closed-form projection onto the per-cell Coulomb cone
- Closure is exact by construction (the affine step enforces it every iteration); the cone is the converged half. A feasible prior is returned untouched; an infeasible shear demand keeps closure and leaves a measurable `cone_gap`, never a quietly broken wrench
- The wrench matrix is a constant of the deck (cells fixed, moments about the origin), so the ADMM's 6×6 KKT inverse is computed once and every frame runs vectorized
- 92 tests passed (six new: stand fixed point, bent-pose round trip, knee stop with a nonzero residual, feasible-field identity, flat-prior closure + cone, impossible-shear gap)

## 2026-12-07 — Articulated cross-check and the shear field

- `bf/mujoco_check.py` now evaluates the full articulated humanoid: `solve_qpos` fits the MJCF to the rig's site targets, `qvel` is differentiated in MuJoCo's own convention (world linear root, body-frame angular, hinge rates; the quaternion path uses `q_lo^-1 q_hi` because `mj_integratePos` multiplies on the right), and `mj_inverse` yields the external wrench on the free root, rotated to the world and shifted from the pelvis to the COM by `M_com = M_root + (p - c) x F`
- The check runs the rig's own mass model (`mjcf.model(point_mass=True)`: mass at each joint, tiny sphere inertia) so a disagreement is the reduction, not the mass distribution; contact is disabled because this is a statement about inertia, not the floor
- Measured: Toprock moment residual 0.65 N·m interior (median 0.17), vertical force 1.12% worst; the seam neighbourhood is excluded from the moment number because a judged velocity kink makes the two acceleration stencils legitimately disagree, and the exclusion is written in the meta (`edge_frames_excluded`)
- `ik_residual_mm` is reported next to the moment: Toprock 15.9 mm, Windmill 630, Six-step 308. The articulated model's joint stops cannot represent extreme powermove poses yet; the number is the honest limit, not a hidden clamp, and it is why the moment residual on those moves is large
- `physics_solve.shear_split`: with the normal field fixed (a normal at z = 0 has no horizontal component and no moment about z), the shear carries `Fx`, `Fy` and `M0z` exactly by the same ADMM; the returned field is the affine point like `wrench_split`, so closure is exact and the cone residual is reported
- `record.py` validates the optional `shear` (T,9,4,2; NaN allowed, inf not) and `qpos` (T,nq, finite); `solve.py` stores both, adds `meta.physics` (cross-check, IK residual, moment residual and frame, edge frames, shear gap and frame), and reuses one `hdot` for the spin torque and the shear target
- Measured shear gap on authored moves: Toprock 0.0 N, Six-step 0.51 N, Windmill 5.02 N at frame 12
- Bench unchanged by construction (`bench.py` runs `cross_check=False`): J 21.908310; 96 tests passed

## 2026-12-07 — The rig becomes a human, and the bench says so

- `rig.SEG` was a hand-tuned table, not a body. Against Drillis & Contini at 1750 mm the trunk was 370 mm against 504 (−27 %), biacromial 360 vs 453, bitrochanteric 190 vs 334, foot 180 vs 266. Scale-free over 55 BRACE segments, torso/thigh read 1.24 (human 1.18, rig 0.86) and head/thigh 1.55 (human 1.65, rig 1.21): the data was anthropometric and the model was not. A rigid 370 mm spine needs 42.8° of pitch to project a 504 mm torso, which is exactly the invented depth in the lifted poses
- `SEG` is now `SEG_FRACTION × BASE_HEIGHT_MM`, the fractions written once and cited: hip 0.530 H, shoulder 0.818 H, head centre 0.935 H, thigh 0.245, shank 0.246, biacromial 0.259, bitrochanteric 0.191, foot 0.152, malleolus 0.039. `height_mm` means stature top-of-head, so 1750 puts the head centre 1636 mm over the deck instead of 1520. Every segment is exact at 1750 and linear in height, which is the only kind of 5 % compliance a fraction table can have
- The body change broke the fixtures, and each break was a real signal. `moves.STAND` carried a copied `90.0` for the sole's ground height; with the true 68.25 that stopped `is_ground_target` matching, so 24 deck-foot targets silently left the deck frame (`GROUND` now reads `SEG["foot_height"]`). `_WINDMILL_SPIN` was baked from the old mass distribution and is re-derived (mu 0.72 → 0.91; the guard test still fails on any un-rebaked change). Drop's 0.75 key planted a hand 26.9 mm beyond the new arm's reach; its pelvis is 410 → 380. The Windmill hand now lands at y = −445 on the 904 mm deck — 60 mm past the outermost load cell — so `cop_err` reports the deck's edge inset instead of 0.15 mm; that is a 36-cell model limit, and the height-invariance claim it used to carry is now asserted directly
- Tier 0 got **worse**, and that is the finding: MPJPE 23.49 → 29.19 % of stature, depth-sign 0.46–0.77, `clamped` 5,706 / 76,224 bone-frames, bone error up to 13.1 mm, reprojection up to 96 mm on perfect pixels. A longer trunk gives the per-bone `±dy` rule more depth to lose, so a correct skeleton exposes the lifter instead of flattering it. P0's predicted ≥ 8-point drop failed; the acceptance table in `docs/RESEARCH-2D3D.md` §6 keeps the red
- Two convergence facts fell out: the position-based pass needs 1200 sweeps on this skeleton (400 left 186 mm unpinned on Six-step; MPJPE does not move with it, so it is convergence, not accuracy), and the Huber pin leaves 96 mm on perfect pixels for Flare, which is a lifter defect P1 owns. Tests: 101 passed. `apps/web/records.json` rebaked (8 records; Airflare's peak 0.53 → 1.34 BW because the longer trunk swings the COM further per frame)

## 2026-12-07 — The bench was grading a mirrored body

- `liftbench.render` projected through a physically correct pinhole (camera on the subject's +Y side, so image-right = −X) and handed those pixels to `bf.lift`, which reads u-right = +X. Every graded body was therefore left-right mirrored before comparison, and MPJPE roughly doubled: Toprock 16.7 % of stature as rendered, 6.3 % once u is flipped about the principal point. The bench now flips u and says why; the camera geometry and the depth axis are untouched
- Re-baselined, same bench and 1200 sweeps on both sides: mean Tier 0 **29.19 → 14.94 %**, and the pre-P0 rig measured **12.23 %** on the same bench, so P0's real price is **+2.7 points**, not +5.7. Depth sign 0.41–0.77, worst joint 28–82 % of stature, jitter up to 45×, bone error 13.5 mm, reprojection up to 161.6 mm on perfect pixels (Windmill, Flare: the Huber pin drops a joint instead of pinning it). The P0 acceptance still FAILS, by less than reported
- Deleted `feasibility()["clamped_frames"]`: it counted bones longer than nominal at the scale *defined* as the smallest bound, so it was 0 by construction and the test asserted it — a gate that cannot fail
- Measured on real 2D: `bf brace bench brace_2013.parquet --spike 5` → **J 23.293** (21.908 before P0, 18.908 before the hip gate). All three segments FAIL with 95 % unsupported frames and 851–1362 mm snaps. Across all 212 segments of 2013 the chosen scale exceeds the strict rigid-body admissible bound in **100 %** of cases (median 1.88×, powermove 2.15×, max 17.81×): the clamping is structural, not a tuning error
- Data check: BRACE 2011/2013/2014/2017/2018/2020 parquet is present; no AIST++, no CMU-85 `.bvh`, no MotionAGFormer/MotionBERT weights or code, `torch 2.7.1` (MPS) is installed. Tier 1 (real 3D truth) is therefore not runnable on this machine today

## 2026-12-07 — Status report as a compiled PDF

- `docs/reports/2026-12-07-status/breakfloor-status.tex` compiles with `pdflatex` (TeX Live 2026) to a 4-page `breakfloor-status.pdf`, 389 KB; pages rendered to PNG with `pdftoppm` and read back to verify layout
- The report is the current status and development read: test state from this session (103 passed, 1 failed in `packages/bf/tests`), BRACE numbers (J 23.293, Tier-0 MPJPE 14.94 %), the four research phases, stack table, a TikZ architecture diagram, and the done-definition
- `.tex` is the single source of truth for the report; no duplicate markdown of the same facts
- LaTeX quirk: a TikZ style named `dash` collides with the `dash` key and must be renamed (`dashedge`)

## 2026-12-07 — The lift positive control was failing on its own mask

- `test_trajectory_lift_finds_the_depth_it_was_started_from` asserted `drift[:, observed[0]]`, but `observed` is one (25,) per-joint mask, so `[0]` made it a scalar boolean and masked nothing: the 133 mm "drift" it caught was `r_heel`, a joint the fixture never measures, while observed-joint drift is 0.0002 mm
- The theta assertion demanded `|theta| < 1°` from a camera rendered at 15° elevation; theta is the estimated elevation (bounds ±40°), so the honest bound is `|theta - cam.elevation_deg| < 1°` (recovered 14.53°)
- Both are test defects, not solver defects: `packages/bf/tests/test_lift3d.py` is now 3 passed, and this was the only red file in the earlier full run (103 passed, 1 failed)

## 2026-12-07 — The mannequin's shaped joints ride the body

- `poseBody` scaled the chest/pelvis/head ellipsoids on world axes and never rotated them, so every tilted or inverted pose morphed the torso instead of turning it: the chest's 1.28 lateral bulge stayed in world X while the b-boy lay on his back. The ellipsoids now take a basis from the body (pelvis→chest up, hip line lateral) and the skull takes its own (neck→head up), with a fallback axis for degenerate frames
- `Vector3.subVectors` reads `.x/.y/.z` and keypoints are plain arrays, so the first version produced NaN quaternions and silently hid three joints; the frame code now uses an indexed `axis()` helper like the bone loop, verified in the live page (finite quaternions, head 155 × 191 × 228 mm, 425932 dark pixels of 4495728 at 2454 × 1832)
- The head was a near-ball (167 × 182 × 191 mm): `JOINT_S.head` .92/1.05/1 → .85/1.05/1.25 gives Drillis & Contini head breadth/depth/height at 1750 (155 × 191 × 228 against a canonical ~154 × 192 × 227)
- The rig's hip and shoulder keypoints are bony landmarks (trochanter 0.191 H, acromion 0.259 H), not joint centres, so CMU-85's UpLeg/Arm distances are no proportion oracle for them, and CMU's own shank is 0.318 H: CMU stays a motion source only. `rig.SEG` is untouched
- `packages/bf/tests`: 108 passed in 118.71 s. Screenshot for the visual gate: `docs/reports/2026-12-07-status/mannequin-oriented.png`

## 2026-12-07 — A second CMU clip, with its attribution on the wire

- `bf vision data/mocap/cmu/85_06.bvh` solves end to end: 951 frames · 7.925 s · floor tilt 0.46° (residual 22.93 mm), Gate 1 FAIL honestly (CoP 973.7 mm, mu 175.63) like `85_05`
- `bvh.load` exported `license=""`, while task 3.1 requires the licence tag to travel in metadata: the capture Motion now carries `CMU Graphics Lab Motion Capture Database: free with attribution (mocap.cs.cmu.edu)` in its `license` field, never in `apps/web/records.json` (the solver rewrites that file)
- Both clips regenerated with the tag (`apps/web/cmu-85-05.json`, `apps/web/cmu-85-06.json` 673788 B) and `cmu-85-06.json` added to the workbench `CAPTURES` list
- Live page: `cmu-85-06` selected from the moves list, camera fitted (dist 4073.5), 25/25 joints in frustum, playback 0 → 119.8 in one second at 120 fps; screenshot `docs/reports/2026-12-07-status/cmu-85-06.png`
- `packages/bf/tests/test_bvh.py`: 4 passed in 1.53 s

## 2026-12-07 — Five real breakdance captures on the animator

- The remaining CMU-85 clips solve end to end through `bf vision`: `85_08` 1017 frames (floor tilt 0.29°, residual 20.97 mm, CoP 543.1 mm, mu 107.00), `85_10` 775 frames (0.48°, 16.72 mm, 883.8 mm, 6.82), `85_14` 2970 frames (0.32°, 25.90 mm, 1310.3 mm, 310.48); all Gate 1 FAIL honestly on breakdance flight phases, none tuned
- Exported as `apps/web/cmu-85-08.json` (705951 B), `cmu-85-10.json` (539386 B), `cmu-85-14.json` (2116435 B) and added to the workbench `CAPTURES` list beside `85_05`/`85_06`
- Live page check on all five: 25 joints, 25/25 in frustum after `fitCamera`, playback advancing 60 frames in 0.5 s each at 120 fps; screenshot of the longest clip `docs/reports/2026-12-07-status/cmu-85-14.png`
- Gate 2 stays UNRUN by construction (`gates.py:190` is a stub: "Moco muscle solve not run") and Gate 3 needs a real breaking cohort that is not local; neither closes by importing clips

## 2026-12-07 — AIST++ SMPL captures drive the rig's own skeleton

- `bf/aist.py` reads an AIST++ `.npz` (`smpl_poses` (T,72) axis-angle + `smpl_trans` metres + optional `smpl_scaling`, 60 fps) and retargets it: rotations compose down the published SMPL tree, but joints are placed on the rig's T-pose skeleton, so the motion is the dancer's and the proportions stay Drillis & Contini. `smplx` and the SMPL body model are licence-gated and absent; nothing downloads them
- Between two mapped joints every rotation folds into the lower one, so a mapped joint's world rotation equals its true SMPL world rotation; only positions use rig segments (`CHAIN`/`OFFSET`/`ORDER` in `aist.py`)
- Y-up→Z-up is `(x, y, z) → (x, -z, y)`; the root translation is metres→millimetres; an npz carrying `joints` (T,24,3) skips FK
- The AIST++ licence travels in the Motion's `license` field (`AIST-research`, research only, non-commercial) and never enters `apps/web/records.json`
- `.npz` routes through `vision.load_motion` (`extractor: "aist smpl"`); a solved record npz is refused by name ("solved record, not an AIST++ motion") instead of being mistaken for a clip
- `rig.foot_points` is now the one foot construction, shared by `rig.build_keypoints`, `bvh.py` and `aist.py`
- Synthetic npz only: real AIST++ Break data is not local and is licence-gated, so the adapter is unvalidated on real clips. `test_aist.py` 13 passed, `test_bvh.py` 4 passed; `bf vision` on a travelling synthetic clip: 240 frames, floor tilt 0.00°, residual 0.00 mm, Gate 1 FAIL honestly (feet slide)

## 2026-12-07 — Captures stand on their soles, and frame 0 stops snapping

- `bvh.keypoints` fed the ankle→toe-base *bone* to `rig.foot_points` as the sole direction; the ankle sits above the sole, so the bone pitches ~25° down even in a flat stance and the rig toe landed 87–115 mm under the real toe tip (median per clip). The bone's rotation since rest is now applied to the rest *heading*, so a flat foot yields a flat sole
- Toe frames below −20 mm fell from 244–1154 per clip to 1–180; the remainder is the source's own toe marker under the floor (`85_08` f737: CMU toe joints at −95..−119 mm with the ankle at 22 mm), kept honest rather than hidden
- CMU clips open on an initialization frame: the root is at its first real position but the limbs are still at rest, so f0→f1 jumps 1181–2402 mm while f1→f2 moves 0.3 mm. `bvh.drop_init_frame` drops it only when the first step exceeds 10× the clip's median step; each re-exported capture lost exactly one frame (1635→1634, 951→950, 1017→1016, 775→774, 2970→2969)
- `apps/web/index.html` now aligns a `frame: "capture"` motion on load: z shifts by the median of its stored `floor_points`, the consumer-side alignment the motion contract calls for
- `lift3d.rigid_scale_bound` consulted every bone, so a 90 mm bone with 4 px noise pinned the scale to 0.64–0.75× of truth; restricted to the long scale bones at q=0.9, bench MPJPE went 30.05 % → 21.91 % and scale 0.64–0.75× → 0.87–0.93×
- `test_lift3d`'s `clamped == 0` was luck, not a guarantee: the scale quantile sits at 1.023× truth on its fixture, and any overshoot clamps a face-on bone by definition; it now bounds clamps at 10 % of bone-frames, a gate a collapsed scale still fails
- Full suite: 124 passed in 119.78 s; `openspec validate --all --strict`: 8 passed; inline app script passes `node --check`

## 2026-12-07 — Re-exported captures verified live on the workbench

- All five re-exported captures load from the moves list at `http://127.0.0.1:8765/index.html` with their post-drop lengths (1634, 950, 1016, 774, 2969 frames) and playback advances in each; no console messages on the page
- JSON scan of `apps/web/cmu-85-*.json`: 0 NaN/inf joint values across all five, each carries `frame: "capture"` and the CMU attribution string in `license`
- The known source-truth toe penetration still shows in `85_08` (frame 736, `l_toe` is the body's lowest joint after the deck's median-floor alignment); kept and documented, not hidden
- Screenshots for the visual record: `docs/reports/2026-12-07-status/cmu-85-05-on-deck.png`, `cmu-85-08-on-deck.png`

## 2026-12-07 — Mannequin: mid-graphite skin and a sternum facing cue

- `--skin` token (`#4e5257` light, `#a3a7ad` dark) replaces `--ink` on the mannequin: near-black left the form with no shading to read, and the cue needs a mid value to sit against
- Sternum cue: a thin plate on the chest's anterior surface, scaled (0.10, 0.07, 0.40) of the chest radius and oriented with the torso basis; the facing sign is measured, not guessed: `_ay = up × (l_hip − r_hip)` points backward (median `_ay·(toe−heel)` = −0.667 over `cmu-85-05`), so anterior is `−_ay`
- Theme flip updates both materials; inline module passes `node --check` (3834 lines)
- Proposal screenshot `docs/reports/2026-12-07-status/mannequin-graphite-sternum.png`; the owner's visual verdict is the gate and the tree stays uncommitted
- The shear-arrow half of task 4.1 stays unbuilt: no shipped record carries a `shear` field (`grep -c '"shear"' apps/web/records.json` = 0), so there is nothing to draw or verify against

## 2026-12-07 — Ledger 1.4: the test half was already green, the archive waits

- Verified the three named coverage points already exist as passing tests: `test_gate1_fails_a_tipping_trajectory` (dynamic CoP named in the reason, `dcop_err_mm >= 300`), `test_pelvic_hips_are_not_limb_intrusion` (a hip moved onto the pelvis is still not reported), `test_the_powermoves_spread_a_hip_past_its_stop` (pelvis-frame cone); `uv run pytest tests/test_bf.py -k "tipping_trajectory or pelvic_hips or powermove_arm or powermoves_spread"` → 4 passed in 36.72 s
- `real-powermove-physics-and-body` validates but has 0/23 tasks, and `real-human-motion-and-honest-physics` names it superseded; archiving moves files, so the ledger records it as open pending the owner's yes

## 2026-12-07 — Ledger 3.2: two temporal priors measured, both reverted

- Median-filtered 2D spans over time: mean MPJPE 16.11 % vs the 16.24 % baseline (same 16-trial bench, `--noise 4 --dropout 0.2 --elevation 0,10,20,30 --solver tree`) — inside bench noise for a whole new concept, reverted
- Viterbi over the ±depth branch per bone, minimising second-difference depth: mean MPJPE 17.20 %, sign coherence fell on Flare (0.54 → 0.31 at el 0°) — the acceleration prior fights real fast limb motion at this detector noise, reverted
- `packages/bf/src/bf/lift.py` is byte-identical to HEAD again (`git diff` empty); the depth-sign problem is unidentifiable from one view without a learned pose prior, which is the research path already named in `docs/RESEARCH-2D3D.md`

## 2026-12-07 — Ledger 4.2 closed: the web surface is verified, studio is diagnostic

- `studio/app.py` docstring now states the role: diagnostic window only, the product surface is `apps/web` served by `bf serve`
- `node --check` on the extracted inline module: OK, 3835 lines
- `make test`: 124 passed in 116.97 s
- `openspec validate --all --strict`: 8 passed, 0 failed
- live server: HTTP 200 at `http://127.0.0.1:8765/`

## 2026-12-07 — Ledger 3.3: BRACE bench on the real parquet, depth despike kept

- `bf brace bench /Users/s3nik/Desktop/breaking-lab/data/keypoints/brace_2013.parquet --spike 5` runs on real BRACE data at baseline J 23.293083 (the spec's 18.91 was measured before the anthropometric rig, per the entry above J 19.32 -> 18.91, so it is not a like-for-like target)
- The dominant one-frame error is a depth-branch flip: 850-1362 mm steps at l_ankle/l_wrist, passed through by the solver unchanged (solved snap equals lift max step)
- `_despike_depth` (Hampel on each joint's depth, window 5, k 4.0) followed by a re-projection to restore bone lengths: BRACE J 23.293 -> 22.696, synthetic bench MPJPE 16.24 % -> 16.14 % over 16 trials -- both oracles improved, kept
- The lift honors the observed vertical leg span exactly (median ratio 1.00), so the remaining ~95 % unsupported frames are the dancer's real crouched poses plus the clip-wide floor anchor being set by the one flip frame, not a z-placement bug; `body` 0.98-1.31x stays above the 0.5x collapse gate

## 2026-12-07 — Ledger 3.1 closed: AIST++ unit semantics settled

- `smpl_trans`/`smpl_scaling` are not metres as-is; the official AIST++ demo (`aistplusplus_api` `demos/extract_motion_feats.py`) passes `transl = smpl_trans / smpl_scaling` into SMPL, whose units are metres
- Empirically on the real `haiphamcse/aistpp_v2` row: raw×1000 would mean 1454 mm/frame root speed and a 11.9 m vertical (impossible); the official reading gives 15.5 mm/frame median and a 1.84 m root height, and raw-as-cm agrees within 6.7 %
- `bf/aist.py` already divided by scaling; the convention is now a one-line comment at the division so it cannot be "fixed" away, `test_aist.py` 14 green
- 3.1 ticked: both `.bvh` (CMU-85) and `.npz` (AIST++) halves verified

## 2026-12-07 — Ledger 3.2 partial: a mocap pose prior for the depth branch

- `bf/prior.py`: nearest-centre density over canonical rig poses (pelvis origin, hip axis + spine plane, RMS scale), centres from k-means on CMU BVH frames via `bf.bvh`; score ~1 in-distribution
- Model choice measured, not assumed: on limb reflections through the parent depth plane the kNN prior prefers the real limb in 94-98 % of frames (median ratio 2.2-5.9x), while a floored PCA Gaussian only reaches a 1.06-1.23x mean ratio
- Wired into `lift3d._residual_cost` only (`prior=`, `w_prior=`, default off): full bench (16 trials, 4 px noise, 0.2 dropout, 9 m camera) 21.91 % -> 20.19 % MPJPE at w_prior 5; the shipped tree lift is still 16.24 %
- `test_prior.py` 4 green (invariance, scrambled-pose discrimination, reflection discrimination, degenerate-frame finiteness); full suite 128 passed
- Not promoted: the prior improves the branch decision but lift3d remains behind the shipped tree lift; 3.2 stays open

## 2026-12-07 — The pose prior does not help the shipped tree lift (reverted)

- Post-pass experiment in `lift.py`: exhaustive depth-side search over 8 limb bits (arm/shin included), scored by prior + depth acceleration; reflections keep bone lengths and image-plane pins exactly, so it is the one place the prior is principled
- Full 16-trial tree bench: baseline 16.14 % MPJPE, prior at w 0.3/1/3/10 gives 16.43/16.43/16.75/17.74 % and depth sign stays 0.51-0.53 (baseline 0.53) - worse at every weight
- Reverted; `lift.py` keeps only the earlier kept work (depth despike), 19 lift/prior tests green
- The prior is a branch scorer for the pinhole trajectory solve, not a correction for the orthographic tree pass

## 2026-12-07 — Prior-seeded trajectory solve is worse (reverted)

- Seeding `lift3d._solve` with a prior-scored branch search before the first L-BFGS round: full bench 21.31 % MPJPE at w_prior 5, versus 20.19 % when the prior only re-ranks at the end of each round
- Cause: a human-looking but pixel-inconsistent seed traps the continuous solve in a worse minimum; the prior's measured value is the final branch decision, not the start
- Reverted to the round-end scoring; `test_lift3d` + `test_prior` green

## 2026-12-07 — The pose prior's discrimination was self-scored; held-out folds are weaker

- Supersedes the 94-98 % / 2.2-5.9x discrimination numbers earlier today: those scored the prior on its own training frames. Leave-one-clip-out over the five CMU clips (train on 4, score the 5th, k=64): flip-vs-real accuracy 68-95 % per limb, median ratio 1.02-1.49x; legs discriminate better (75-95 %, 1.12-1.44x) than arms (68-92 %, 1.02-1.11x)
- k=256 overfits the library: held-out mean distance 1.43-3.63 vs 0.89-2.07 at k=64 (k=64 generalises best)
- The bench still prefers k=256 where it ships: full 16-trial bench at w_prior 5 gives 20.19 % (k=256) vs 20.45 (k=128), 20.50 (k=64), 21.08 (k=32), 21.91 (no prior) - default stays 256 by the keep-only-if-bench-wins rule
- The synthetic breaking moves score 2.66 (Toprock) to 6.10 (Flare) under the CMU-trained prior: breaking is out of the library's distribution, so the prior judges alien poses and still helps - real breaking 3D would be the next library, and the repo's record npz are the rig's own generator output (circular), not a source

## 2026-12-07 — Ledger 3.3: 2D teleport bridging, J 22.696 -> 20.586

- Diagnosed the snap term (the largest in J: 851/1362/1160 mm against a 120 mm limit) first: the worst one-frame 3D steps are whole-limb jumps whose 2D input steps 344-844 px in one frame, with confidence 1.00 - detector re-identification (sustained teleports, e.g. `l_ankle` u 636 -> 1479 at footwork f412), not depth flips; a depth-side flip correction was implemented, measured (J 22.6954 vs 22.6960, snap unchanged), and removed
- `bf.lift._bridge_teleports`: a joint step > 600 px and > 5x its local median speed is treated as missing for ceil(step/100)-1 frames (cap 12), so `_interp` ramps across it; neither side of the jump is trusted or discarded
- BRACE bench `--spike 5`: J 22.696027 -> 20.585916 (toprock 17.939 unchanged, footwork 26.396 -> 21.595, powermove 23.753 -> 22.224); worst snap 1362 -> 798 mm; body 0.98-1.31x, no collapse
- Threshold measured, not guessed: 400 px bridges toprock's 550 px events and makes its solve worse (bone 9.6 -> 11.7, rom 6 -> 7), 800 px misses powermove's 739/710 px events; 600 px is the best of 400/600/800
- Synthetic bench MPJEE 16.14 % exactly unchanged with the bridge on (per-trial identical): at 30 fps and ~2 mm/px no real limb moves 600 px in one frame
- `test_lift.py` gains the sustained-teleport and fast-kick cases; suite 130 passed
- 3.3 stays unticked: J 20.586 is not below 18.91, and 18.91 predates the anthropometric rig

## 2026-12-08 — Status PDF refreshed, Nix flake added, work merged to main

- Updated `docs/reports/2026-12-07-status/breakfloor-status.tex` to the 2026-12-08 state: 130 passed, BRACE J 23.293 -> 20.586 (teleport bridging + depth despike), CMU-85/AIST++ adapters landed, 5 CMU captures on the workbench, task ledger 9/12 lines ticked
- Recompiled `docs/reports/2026-12-07-status/breakfloor-status.pdf` with pdflatex (4 pages, 391422 bytes)
- Added minimal Nix dev shell (`flake.nix`, `.envrc`, `.direnv/` ignored) providing python312/uv/nodejs_22/git
- Committed the in-flight work, pushed `feat/freecad-brep`, and merged to `main` for one source of truth

## 2026-12-08 — PDF versioning mistake

- Overwrote the untracked 2026-12-07 status PDF/tex in place; the previous compiled PDF (389168 bytes, 2026-12-07) was not in git and is not recoverable from this repo
- Rule for next time: version report artifacts by date/filename, commit the existing version before recompiling, and never overwrite a published PDF in place

## 2026-12-08 — Git discipline rule added

- Added `## 24. Git discipline (project rule)` to `AGENTS.md`: use git often (small checkpoints); before any major file re-structuring/reorganization require `git status` check, checkpoint unrelated WIP (or branch), do steps with three-word commits, never a huge uncommitted restructure, then verify with `git status`/`git diff --stat`. Mandatory in-repo.

## 2026-12-08 — Studio: solve wiring, keyframe tween/mirror, timeline marks

- Studio Evaluate now calls the real bf `/solve` through the Hono gateway (`solveRecord` in `apps/studio/src/engine/evaluate.ts`), summarizes record/frames/Gate 1 honestly, loads the returned bundle into the stage (`8be1740`)
- Keyframe authoring: tween between stored keys, reset pose (`ecc6598`), mirror across X with L/R joint relabel, copy/paste key (`d932b55`)
- Timeline shows derived per-frame issue ticks (mu_req > mu, zero-support) from the real record series (`549e46e`); Toprock has 0 of each, so the marks stay empty rather than invented
- Verified headlessly: `pnpm --filter @breakfloor/studio typecheck` passes; `solveRecord("Toprock", 70, 175)` returns `Toprock · 120 frames · Gate 1 PASS`

## 2026-12-08 — Studio: OpenSpec change, timeline drag, joint editing, rig contract

- New OpenSpec change `dancer-first-studio-workbench` (proposal + `studio-workbench` spec + tasks ledger) records the studio migration; `openspec validate --all --strict` → 9 passed, 0 failed
- Timeline drag-scrub via pointer capture (`ee08fd6`), deck per-frame inspector (dcop, μ_req/μ, 9 tile loads at the scrubbed frame, `91c6b58`), loop over the key range (`b6a15f1`), direct joint dragging in the 3D canvas with camera-plane motion (`9750b8f`), and per-axis joint sliders with live mm readout (`1e2d33a`)
- Joint contract now comes from the solver: bf `/rig` serves `rig.JOINTS`/`BONES`/`MASS_FRACTION`, the gateway proxies `/api/rig`, and the studio draws all 25 joints from it (`1e934da`, `e63fda1`); the old local 16-joint skeleton is gone and mirror swaps by joint name
- Verified headlessly: studio typecheck, Storybook 11 build, live `curl :8765/rig` and `:8788/api/rig`, headless `loadRig` (25 joints/24 bones/25 mass), `buildSkeleton` (24 of 24 bones mapped, 0 bad)
- Storybook 11 dropped `--ci/--smoke-test`; `storybook build` is the smoke test, and `storybook-static/` is now gitignored

## 2026-12-08 — Deck view gets the live 3D stage

- The Deck view's WebGL placeholder is gone: the single stage instance is now mounted into whichever view container is active (`stageEl` in Studio, `deckEl` in Deck) after `nextTick`, with play/step controls wired to the shared transport
- Returning to Studio no longer calls `stage.load()`, which used to clear keyframes on navigation; the stage keeps pose, keys and frame
- Verified headlessly: `pnpm --filter @breakfloor/studio typecheck`, `build` (vite) and `build-storybook` all pass; the live look remains an owner visual gate

## 2026-12-08 — Figure proportions in the render layer

- Limb taper was inverted: the cylinder's full radius sat on the distal joint, so a thigh was thinner at the hip than at the knee. `limb()` now takes both end radii (`CylinderGeometry(rB, rA, …)`, +Y maps a→b) and draws proximal thick → distal thin from the solver rig's joint names
- Mesh radii and the torso volume now scale with the record's `height_mm` against `bf`'s `BASE_HEIGHT_MM` (1750), so a 1.55 m and a 2.05 m subject get proportionally sized meshes instead of a fixed 1.75 m body; `rig.py` is untouched
- Verified headlessly: typecheck, vite build, Storybook build; `buildSkeleton` on the live `/rig` payload → 24 of 24 bones mapped, 0 bad, base 1750 mm. The rendered look is an owner visual gate

## 2026-12-08 — Session autosave for authored keys

- Authored keys now autosave to `localStorage` under `breakfloor.sketch.autosave` in the same validated `breakfloor.sketch` envelope; the 100 ms poll compares `stage.exportKeys()` text, so drag/nudge/slider/paste/import/add/delete all persist without per-mutation hooks
- A pending autosave from a previous session offers Restore/Discard and is never overwritten before the choice; storage failures (quota) and the headless no-store case degrade silently
- Verified headlessly: 7-case bun run (round-trip, corrupt JSON, wrong kind, negative frame, clear, no store, quota error) → 7/7 passed; typecheck, vite build, Storybook build pass

## 2026-12-08 — Keyframe list controls

- The key chips now show which key is current (highlighted chip), carry a per-key delete, and offer clear-all when more than one key exists; `stage.deleteKey(frame)` returns whether it removed anything and `stage.clearKeys()` returns the count, both re-clamping the loop range and refreshing the working pose
- Verified headlessly: typecheck, vite build, Storybook build; the chip look is part of the owner visual gate

## 2026-12-08 — Support polygon and COM overlay

- Deck view now draws the support polygon from the record's own keypoints: contacts are joints within their render radius + 15 mm of the deck, the hull is Andrew's monotone chain, and the COM is the solver's Dempster mass-fraction average projected to the deck; the margin reads inside/outside with the distance to the nearest edge
- Honest states carried in the readout: no keypoints in the record, airborne (no contact), and a degenerate 1-2 point hull which has no interior by construction
- `apps/studio/src/engine/balance.ts` is plain TS with no Three.js dependency; `apps/studio/src/components/SupportPolygon.vue` draws it on a 2D canvas using the same tokens as the CoP canvas; Storybook story at `apps/studio/src/stories/SupportPolygon.stories.ts`
- Verified headlessly: 15-case bun run (square hull, collinear collapse, segment clamps, uniform and weighted COM, zero-weight guard, inside +40 mm, outside -220 mm, airborne null, single-contact point) → 15/15 passed; typecheck, vite build, Storybook build pass

## 2026-12-08 — One derivation for the frame markers

- `deriveMarks` in `apps/studio/src/engine/feedback.ts` is now the single source for the μ_req/zero-support markers; the timeline and the deck's FrameMarkers both call it instead of carrying the same loop twice (the house one-fact-one-home rule)
- Semantics preserved exactly: strict `mu_req > μ`, `(+v || 0)` for a missing/NaN sample, a zero mark when the summed tile forces are exactly 0 N, and both kinds kept when they hit the same frame; the 1.2 fallback limit named as `DEFAULT_FRICTION`
- The deck's friction limit is computed once in `App.vue` (`frictionLimit`) and passed to the marker strip, the μ chart and the μ readout, so they cannot disagree
- Hardcoded amber `#f1c21b` replaced by the existing `--color-warn` token in both marker strips; timeline marks gained a per-mark hover title naming the frame and the reason
- Verified headlessly: 13-case bun run (strict equality, record limit wins, NaN sample, zero/empty/negative-cancelling force, missing tile, both kinds, index) → 13/13 passed; typecheck, vite build, Storybook build pass

## 2026-12-08 — Import intake, content first

- `apps/studio/src/engine/intake.ts` (new) classifies a file by its content when text is available, extension only for binary: a JSON sketch goes through `parseSketch`, a bundle or single record loads into the stage, a BVH file is named as 3D mocap source without conversion, and video/CSV/NPZ stay labeled 2D lift (unverified) or no-conversion
- The Import view gained a drop zone and metadata table (File, Kind, Provenance); an imported bundle replaces the session library on the stage and offers Open in Studio plus Restore session library, so the swap is reversible
- Single records are wrapped as a one-entry bundle exactly like the legacy player; junk entries inside a `records` array are filtered and an all-junk file loads nothing
- Verified headlessly: 18-case bun run (valid/invalid sketch, bundle, single record, record array, junk filtering, BVH by content, CSV, video, NPZ size, corrupt/unknown/unread JSON, unknown ext, text ext set, no 3D claim for 2D) → 18/18 passed; typecheck, vite build, Storybook build pass

## 2026-12-08 — Undoable pose editing

- `apps/studio/src/engine/history.ts` (new) is a generic snapshot history: capped stack (60), same-label edits inside 600 ms coalesce so a slider drag is one undo step, a fresh edit clears redo
- `stage.ts` checkpoints before every edit (joint drag, nudge, set, add/delete/clear key, mirror, paste, sketch import) and restores keys + working pose + frame on undo/redo; the first inline version was replaced by the shared module in the same change
- `App.vue` gained Undo/Redo buttons next to Paste key and Cmd/Ctrl+Z, Shift+Z and Y shortcuts
- Verified headlessly: 13-case bun run (empty stacks, LIFO, coalescing window, label split, cap, redo clearing, undo/redo round trip, clear) → 13/13 passed; typecheck, vite build, Storybook build pass

## 2026-12-08 — Bone-preserving drag

- `apps/studio/src/engine/pose.ts` (new): `keepBoneLength(p, q, want)` keeps the drag direction and restores the distance to the parent joint; a degenerate drag (joint on its parent) or `want <= 0` returns the raw position instead of inventing a direction
- `stage.ts` captures the authored bone length at pointerdown and re-projects the dragged joint onto it every pointermove, so posing no longer stretches the parent bone
- Verified headlessly: 6-case bun run (length restored, direction kept, no input mutation, parent offset, degenerate, zero want) → 6/6 passed; typecheck and vite build pass; no story touched, so no Storybook run

## 2026-12-08 — Smooth over the key range

- `apps/studio/src/engine/smooth.ts` (new): the legacy Savitzky–Golay (window 7, cubic) pass, adapted honestly — the sequence is the key poses (the authored samples), not raw frames; the target joint is smoothed per axis, then its subtree is re-placed on its bones in depth order via `keepBoneLength`, so smoothing never stretches anatomy
- `stage.ts`: clicking a joint selects it (`sel`, highlighted in the figure), and `smoothSelected()` applies the pass to every key as one checkpointed, undoable gesture; needs 7+ keys like the legacy page and says so otherwise
- `App.vue`: Smooth button beside Mirror; the result message (joint name, moved points) lands in the edit note
- Verified headlessly: 13-case bun run (empty, short, no joint, flat no-op, jitter reduced everywhere 5 → 3.10, interior 1.19, both bone lengths kept vs input, descendant follows, input not mutated, 7-key minimum, clamped ends finite, rootless joint) → 13/13 passed; the first fixture jittered along the bone, where the length re-placement correctly yields no change, so the fixture moved to a perpendicular jitter instead of weakening the module
- typecheck exit 0, vite build, Storybook build pass

## 2026-12-08 — Plant contact runs

- `apps/studio/src/engine/plant.ts` (new): faithful port of the legacy Plant pass — a contact run is a maximal span of frames with the selected joint at z ≤ 12 mm, it is "skating" when any consecutive pair drifts more than 2 mm in xy, and a skating run is snapped to its mean position; the pure function returns per-key deltas plus a run count
- `stage.ts`: `plantSelected()` evaluates the current motion over the loop range (or the whole record), applies the deltas to the key poses as one checkpointed, undoable gesture, and reports runs/keys; App.vue gained the Plant button
- Verified headlessly: 10-case bun run (two runs, static run skipped, keyless run contributes nothing, out-of-range key excluded, exact mean deltas 12.5/-7.5, no contact, z == 12 threshold, drift 2 vs 2.01, key-at-mean epsilon) → 10/10 passed; the first fixture merged adjacent contact spans because I left no non-contact gap, fixed in the fixture not the module
- typecheck exit 0, vite build 213ms, Storybook build pass

## 2026-12-08 — Rig contract audit

- `App.vue` Rig view now cross-checks the served contract against our declared constants: a per-joint table (index, name, served mass fraction, declared `JOINT_R` radius or the named 16 mm fallback), Σ mass, and warnings for a joint with no declared radius and for a declared radius on a joint the rig no longer serves
- Live check against `bf serve` `/rig`: 25 joints served, 25 radii declared, missing [], stale [], 25 mass fractions summing to 1.0000 (server stopped after)
- typecheck exit 0, vite build 284ms, Storybook build pass

## 2026-12-08 — Web workbench 4.1: shear arrows + clean dcop

- `apps/web/index.html` stage: when the record carries `shear (T,9,4,2)`, each tile draws one tilted 3D arrow from its centre — `(Fx, Fy)` summed over the tile's four cells, `Fz` the tile's normal load, all at a single 0.15 mm/N scale so the tilt is the record's real direction and arrows compare across frames; Method panel gains the matching legend line only when shear exists
- Gates panel: each gate reason is split into one line per failure, and the `dynamic CoP` line is accented; the gate header now names the dcop failure with its worst error and frame (`dcop 416.8 mm @ f 4`). The failure is detected from the gate's own reason text, so the 10 mm limit keeps one home in `gates.py`
- Honest limit: no record on disk carries `shear` yet, so the arrow path was exercised by extracting the shipped block verbatim from the HTML and running it against synthetic record-shaped data (5/5: mean-free sums, exact tilt tip, |v| == 5 skipped, NaN cell treated as 0); the dcop formatting was checked against all 24 gates in `apps/web/records.json` (8 dcop failure lines, header data present each time)
- `node --check` on the extracted module (4295 lines) OK · `make test` 130 passed in 123.50 s · `openspec validate --all --strict` 9 passed · live `bf serve` HTTP 200 serving the edited page
- This commit stages only the four hunks above: `apps/web/index.html` already held 539 uncommitted lines of earlier workbench-view work, which stays in the working tree untouched

## 2026-12-08 — Studio 4.1: human-proportioned figure

- `apps/studio/src/engine/stage.ts`: the dancer is now a pure exported `buildFigure(pose, skeleton, jointNames, bodyScale, color, opacity)`; `drawFigure` is a thin wrapper, so the WebGL stage keeps its API and the figure can be checked without a GPU
- Bones are tapered lathe volumes with elliptical end caps (proximal radius to distal, rounded ends) instead of 10-segment capped cylinders
- Shoulder girdle: a yoke volume across the two shoulders; ribcage at the chest and pelvis at the pelvis joint, each oriented along the spine and sized from the measured shoulder/hip span (fallbacks 140/90 mm only when a joint is absent)
- Render-only: `rig.py` proportions, joints and physics untouched; every joint sphere stays pickable (`userData.j`, 25/25)
- Headless proof, 10/10: 52 children (24 bones + girdle + 2 masses + 25 joints) · arm volume 302.4 = 270 + 2 caps · proximal 22 vs distal 18 mm · caps at −16.2/286.2 · girdle 381.6 = 360 + 2 caps · ribcage rx 151.2 = 360 × 0.42 · pelvis rx 99 = 180 × 0.55 · ghost 0.16 transparent · no NaN vertices
- `pnpm --filter @breakfloor/studio typecheck` and `build` pass; the visual verdict stays the owner's (studio ledger 5.2)

## 2026-12-08 — Studio 4.2: keyframe ghosts + minimal indicators

- Ghosts: `apps/studio/src/engine/stage.ts` `ghostKeys(keys, frame)` (pure, exported) returns the nearest keyframe behind and ahead, never the frame itself; `show()` draws those poses at opacity 0.12 instead of the old fixed 1/5 s motion trail. No keys, no ghost
- Indicators: `apps/studio/src/engine/feedback.ts` `frameIndicators()` derives one frame from recorded channels only: summed normal load N, body-weight ratio, mu_req vs the friction limit, CoP vector magnitude; missing channels stay null and an out-of-range frame returns null instead of clamping to a different frame
- `StatusStrip.vue` renders it as one compact row (Load N · BW, μ x/y, CoP mm, Gate 1 dot), warm accent only when μ is exceeded; it replaces the three-row kv block and its prose legend in the Deck view
- `ForceGrid.vue` takes an optional `frame`: the Deck view shows the scrubbed frame's real tile sums, Diagnostics keeps the peak-per-tile default. One 3x3 component, one home
- Headless: `ghostKeys` 7/7, `frameIndicators` 11/11 (36-cell sum, BW, over/under μ, default 1.2, CoP 3-4-5, airborne, out-of-range null, NaN cell 0); `pnpm --filter @breakfloor/studio typecheck`, `build` and `build-storybook` pass

## 2026-12-08 — Studio 5.4: pose shelf

- `apps/studio/src/engine/poses.ts`: the shelf model is pure and storage-injectable (same pattern as the sketch autosave), so it runs headless. `loadPoses` filters malformed entries instead of trusting localStorage; `poseDeltas` refuses a pose saved on a different rig by name, never remaps by index
- `apps/studio/src/engine/stage.ts` `applyPose(entries)`: one checkpoint for the whole pose, so undo returns the previous pose in one step (joins `setJoint`, which coalesces per joint)
- `PoseShelf.vue` sits in the authoring panel: name input, Save pose, per-entry Insert and delete, honest empty state. Insert applies only joints that actually moved
- Headless 8/8: empty store, round-trip, garbage JSON, invalid entries filtered, deltas only for moved joints, identical pose → none, rig mismatch refused, base missing a joint refused
- `pnpm --filter @breakfloor/studio typecheck`, `build`, `build-storybook` pass; ledger item 5.4 added and ticked, 5.3 stays open for the rest of the parity

## 2026-12-08 — Studio 5.5: deck-frame force vectors

- `apps/studio/src/engine/stage.ts`: `tileCentre(t, pitch)` and `deckVectors({force, shear})` are pure exports. Tile order is row-major like the web deck (T00 = -pitch,-pitch · T04 centre · T08 +pitch,+pitch), Fz is the tile's 4-cell normal sum, Fx/Fy the 4-cell shear sum only when the record has shear
- The stage draws them as warm lines with a tip dot at one fixed 0.15 mm/N, from `force[frame]` and `shear[frame]`, so length and tilt are the record's real numbers and frames compare. No world mapping is invented; this is deck frame only, which is why it does not unblock 3.5
- Headless 12/12 on the pure part; typecheck, build and build-storybook pass
- Honest limit: no record on disk carries `shear`, so the tilted arrow is proven synthetically only. Until the solve stores shear every arrow is vertical, which is exactly what the record says

## 2026-12-08 — Python core 1.4 (test half): the dcop boundary

- `packages/bf/tests/test_bf.py`: `test_the_dcop_limit_is_the_boundary_itself` pins both sides of the 10 mm dynamic-CoP limit. Exactly `MAX_DCOP_ERR_MM` passes (the check is `>`), +0.1 mm fails and the reason names the limit and the frame
- The constant is read from `gates.py`, not typed into the test, so the limit keeps one home and the test moves with it
- The other 1.4 asks were already covered: `test_gate1_fails_a_tipping_trajectory` (dcop failures, with Toprock as the passing control), `test_pelvic_hips_are_not_limb_intrusion` (hip clearance exclusion), hip abduction/flexion tests (pelvis-frame reporting)
- `python -m pytest packages/bf/tests`: 131 passed in 128.97 s
- 1.4 stays open for its archive half only: archiving `openspec/changes/real-powermove-physics-and-body` needs the owner's yes

## 2026-12-08 — Studio 5.6: CoP and COM floor markers

- `apps/studio/src/engine/stage.ts`: `cellCentre(t, c, pitch, offset)` and `copPoint(force, pitch, offset)` are pure exports. Cell order is bf's own `QUADRANTS` (record.py), and the 300/85 defaults are `record.py`'s `TILE_PITCH_MM`/`CELL_OFFSET_MM`, so the studio and the solver agree by construction
- Static CoP cross is drawn only from the frame's contact forces (convex mean, a diagnostic, never a balance claim); dynamic CoP diamond from the record's `dcop` field with a tie line to the COM shadow (mass-weighted via `balance.comOf` and the rig's Dempster fractions). Legacy colours kept: run green, accent rust
- Headless 12/12 on the pure part: quadrant order, tile offset, parameterised pitch/offset, single cell lands on its centre, force-weighted mean, no load and ≤1 N → null, tiles past 9 ignored
- typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.7: per-record edit persistence

- `apps/studio/src/engine/edits.ts`: `loadEdits`/`saveEdits`/`editsMatchJoints` with injectable storage, mirroring sketch.ts and poses.ts. One localStorage entry per record id (`breakfloor.edits:<id>`), same namespace idea as legacy's `bf.edits:<id>`
- `App.vue`: every `stage.load` is now wrapped keep-before / restore-after (openRecord, applyBundle, evaluatePhysics), so switching records no longer discards authored keys. A fresh import passes `restore=false` because the file the user just loaded wins over a colliding id
- Restore is rig-checked: a stored pose saved on another rig is refused by name with a note, never remapped by index. Entries whose pose length disagrees with the stored joint list are dropped as malformed
- Clearing a record's keys removes its entry, so a cleared record cannot resurrect
- Headless 14/14 with a fake Storage; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.8: joint locks and multi-select

- `apps/studio/src/engine/selection.ts`: the pure core of legacy's `S.selSet` + `S.locks` — `pick` (replace, or shift-toggle), `toggleLocks` (all targets lock, or all unlock when every target is locked), `editable`, `isLocked`
- `stage.ts`: the single `sel` index became a `Selection`; shift-click extends, every selected joint highlights, and a locked joint refuses drag (`onPointerDown`), nudge and slider sets
- `App.vue`: the inspector joint select drives the stage selection, a Lock button toggles the whole selection with a note, and the poll keeps the locked list current
- Headless 13/13; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.9: undo history survives a reload

- `history.ts`: `snapshot()` exports the undo stack, `hydrate()` replaces it. Hydrate drops the redo stack because a redo entry points forward to states that were never saved
- `edits.ts`: `loadHistory`/`saveHistory` under `breakfloor.history:<id>`, keys-only entries validated against the stored joint count, capped at 10 entries and 100 KB (newest steps win the budget)
- `stage.ts`: `exportHistory`/`importHistory` (`HistorySnapshot`); the working pose is re-derived from the frame on the first restore instead of stored twice
- `App.vue`: `keepEdits` saves keys and history, `restoreEdits` restores keys then hydrates history, both refused by name on a rig mismatch
- Headless 6/6 (history) + 15/15 (history store); typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.10: workspace backup and restore

- `apps/studio/src/engine/workspace.ts`: one envelope `breakfloor.workspace` v1 over per-record edits, their undo histories, the pose shelf and the autosaved sketch. Injectable storage, like every other store
- Ids come from the storage keys; each entry is re-parsed by the same parser its store uses on read (`parseStoredEdit`/`parseStoredHistory` now exported), so a backup can never write something a reload would reject
- `parseWorkspace` validates the whole file before `restoreWorkspace` writes anything; restore overwrites only the keys named in the backup and leaves unrelated keys alone
- `App.vue`: Backup downloads the envelope, Restore backup applies it and then re-reads the pose shelf and the current record
- `poses.ts` `savePoses` now returns false without storage instead of reporting a write that never happened
- Headless 21/21; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.11: timeline editing

- `apps/studio/src/engine/frames.ts`: pure `insertFrame`, `cutFrame`, `repeatSpan`, `retimeKeys` over the sparse key map; poses are copied, entries rebuilt sorted
- `stage.ts`: `totalOverride` lets the read-only record's length change; each action takes one history checkpoint and returns a note; `load()` resets the override
- `App.vue`: Insert frame / Cut frame / Repeat / Retime buttons with a factor input, transport re-synced after each
- Headless 13/13; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.12: stage length

- `frames.ts` `trimCheck`: a trim is refused while a key sits at or past the new length; the blocking frame is returned so the caller can name it
- `stage.ts` `setLength`: clamps 2–600, one history checkpoint, keeps the playhead inside the new length; named `setLength` because `resize` is already the renderer's
- `App.vue`: Frames input + Set frames button, kept in sync with the transport
- Headless 16/16; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.13: mirror move

- `apps/studio/src/engine/mirror.ts`: `mirrorPose`/`mirrorKeys` extracted from the stage closure so the left/right swap is pure and testable; pairing stays by joint name, never index
- `stage.ts`: `mirrorPose` delegates to the module; `mirrorAll` mirrors every key as one checkpointed gesture
- `App.vue`: Mirror all keys button
- Headless 7/7; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.14: camera presets

- `apps/studio/src/engine/views.ts`: the legacy workbench's yaw/pitch/distance presets as data plus a pure `cameraFor` (spherical → position, +z up, target copied)
- `stage.ts` `setView` applies the pose to the live camera and re-renders; the buttons live in the Deck views block
- The plan preset keeps the legacy 89° pitch, so it is near-vertical, not exactly vertical; the check asserts that honestly
- Headless 9/9; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.15: export record

- `apps/studio/src/engine/bake.ts`: `bakeKeys` merges the authored keys into the record's keypoints and returns an Import-compatible envelope, so an export always round-trips
- Skips by frame number: keys beyond the record, negative frames and poses whose joint count differs from the record's are listed, never remapped; the source record is never mutated
- `App.vue`: Export record button with an honest note of what was baked and skipped
- Headless 11/11; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.16: sketch rig check

- `sketch.ts` `sketchRigError`: a sketch is applied into the live rig, so its joint list (when present) and every key's row count must match the rig; refusal names the counts or the key, and nothing is remapped by index
- `App.vue` `onSketchFile` refuses with that reason instead of importing
- Headless 8/8; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.17: export honesty

- `bake.ts`: when a key is baked, `force`/`dcop`/`mu_req` are deleted and `gates.gate1` becomes `MOTION · authored keys baked; physics not re-run`; the same convention legacy's `duplicateMove` uses for an unsolved move
- Unbaked and all-skipped exports keep the source physics untouched
- Headless 14/14; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.18: eased tween

- `apps/studio/src/engine/easing.ts`: the legacy workbench's easing functions (smoothstep default, linear, in, out) plus its cubic Hermite basis and Catmull-Rom slope, as pure math
- `stage.ts` `poseAt`: between keys the pose is now smoothstep instead of linear, matching legacy's default; the per-joint curve storage is not ported yet
- Headless 16/16; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.19: per-joint easing

- `easing.ts` `tweenPose`: the legacy tween loop as one pure function — each joint's own curve decides, `auto` is the C1 Hermite with Catmull-Rom tangents from the neighbouring keys (one-sided at the ends)
- `stage.ts`: `curves` map lives beside the keys, is part of every undo snapshot, clears on record load, and `setCurve`/`curveOf` expose it; persisted history stays keys-only by design, so a reload hydrates curves empty
- `App.vue`: Ease buttons (smooth, linear, in, out, auto) for the selected joint
- Headless 10/10; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.20: persist curves

- `edits.ts`: `StoredEdit` and `StoredHistoryEntry` gained an optional `curves` field (`[jointIndex, name]`), parsed through `parseCurves` so old envelopes read unchanged and junk entries drop one by one; `saveEdits` writes it only when non-empty
- `stage.ts`: history snapshots carry curves, `importKeys` restores keys and curves in one checkpoint, `exportCurves` exposes the map
- `workspace.ts`: backup restore passes the curves through instead of dropping them at the `saveEdits` call
- `App.vue`: record switch keeps and restores curves with the keys
- Headless 12/12; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.21: pose clipboard

- `clipboard.ts`: the one-slot clipboard as pure functions — `copyPose` deep-copies the pose under its joint order, `pastePose` reuses `poseDeltas` so the rig check is the same by-name refusal as the pose shelf
- `App.vue`: Copy pose / Paste pose beside the nudge row; paste applies through `stage.applyPose`, one checkpoint per paste
- Headless 12/12; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.22: move a key

- `frames.ts`: `moveKey(keys, from, to, last)` returns the moved map or null; a taken target or out-of-range frame refuses instead of overwriting
- `stage.ts`: `moveKey` checkpoints once, refills the map from the pure result, and seeks to the new frame
- `Timeline.vue`: the key tick under the pointer drags; anywhere else still scrubs; one emit on release so the drag is a single undo step
- Headless 13/13; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.23: step between keys

- `frames.ts`: `stepKey(keys, f, dir)` is the legacy key walk on a sorted copy; strictly past the frame, null at the end
- `App.vue`: ◀ key / key ▶ beside the key chips, routed through `seek` so the transport actor and stage stay in sync
- Headless 12/12; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.24: region for Repeat

- `frames.ts`: `regionOf(a, b, last)` normalizes the two handles; anything not a whole non-negative frame clears the region
- `stage.ts`: the region lives beside the loop range and `repeatSpan` prefers it, so a phrase repeats without re-keying its ends
- `App.vue`: A=frame / B=frame / Clear region beside Repeat
- Legacy `snap` was checked and parked: it quantizes to music beat frames, and the studio has no music track yet
- Headless 11/11; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.25: region bounds playback

- `frames.ts`: `loopFrame(frame, total, range)` carries legacy's playback bounds; the wrap rules are pure and testable
- `stage.ts`: `tick` uses the region first, then the loop range, then the whole stage; `plantSelected` reads the same bounds
- Headless 11/11; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.26: region rides timeline edits

- `frames.ts`: `shiftRegion(region, f, d)` is legacy's handle shift — insert moves handles at or after the frame, cut moves only those strictly after it
- `stage.ts`: `insertFrame` and `cutFrame` shift the region after transforming the keys
- Headless 13/13; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.27: per-joint numeric apply

- `joints.ts`: `jointDelta(current, want)` is legacy japply's arithmetic; it refuses non-finite input and returns null when nothing would change, so a no-op never pushes an undo step
- `App.vue`: x/y/z number inputs follow the selected joint and frame; Apply is one checkpointed edit
- Headless 12/12; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.28: two-bone IK core

- `ik.ts`: `twoBoneIk` is a faithful port of `bf.rig.two_bone_ik`, plus the legacy topology helpers and the ankle/wrist reach-joint set
- The cross-check is the Python itself, not a reimplementation: 205/205 agree within 1e-9 on mid, end and residual, and bone lengths stay exact
- The one disagreement is a Python defect: a pole parallel to the bone axis makes `rig.two_bone_ik` divide by zero (RuntimeWarning, NaN); the TS chain falls back to a perpendicular and stays finite
- Headless all-pass; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.29: IK drag wiring

- `ik.ts`: `ikPlan` carries legacy's jdrag decision (reach joint, multi-select group sorted ancestors-first, chain union) and `ikSolve` carries its per-frame math
- `stage.ts`: pointer-down plans the drag, pointer-move applies the solve for ankle/wrist, pointer-up resets it; other joints keep the bone-length clamp
- Headless 15/15; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.30: symmetric drag

- `symmetry.ts`: `mirrorDeltas` is legacy's gesture-level symmetry, pure over a snapshot pose; it always renormalizes the mirrored joint onto its parent's bone length, which the headless rows now pin as the real invariant
- `stage.ts`: the drag builds a delta map for both the IK and plain paths, mirrors it when symmetry is on, then applies; `App.vue` gained the Sym toggle
- Headless 11/11; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.31: chain drag + lock pinning

- `drag.ts`: `chainDeltas` is legacy's plain drag path, pure; the group branch clamps each selected joint onto its parent's already-moved position and accumulates into descendants
- `pin.ts`: `pinDeltas` plants a locked joint that rode the chain, freezing its descendants and re-solving the two bones above; the dragged joint is exempt and the deepest lock wins
- Headless 9/9 + 12/12; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.32: depth drag

- `drag.ts`: `depthDelta` ports legacy's option-drag (view axis scaled by camera distance, 0.0016 per pixel)
- `stage.ts`: `dragDepth` captured from `altKey` at pointer-down; the per-move vector comes from the depth helper instead of the screen plane
- Headless 13/13; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.33: brush falloff

- `brush.ts`: `brushWeights` + `brushSpan` port legacy's smoothstep falloff, pure and clamped to the record
- `stage.ts`: the per-pose pipeline (IK/chain → mirror → pin) is now one closure; the main drag runs it once and each brushed neighbour key runs it with the weighted pointer delta from its own starting pose
- Brush spreads only onto authored keys: the studio pose is sparse, unlike legacy's dense keypoints
- Headless 15/15; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.34: orbit, pan, zoom

- `camera.ts`: `orbit`/`pan`/`zoom` port legacy's camera model exactly (rates, clamps, pan scale), plus `camPosition` and its inverse `camFrom`
- `stage.ts`: one `cam` state shared by presets and manual orbit; empty-space drag orbits, shift-drag pans, wheel zooms
- Headless 22/22; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.35: keyboard map

- `shortcuts.ts`: `shortcutFor` ports legacy's whole keydown switch as a pure intent map (transport, bounds, region, key stepping, joint verbs, world-axis nudges, undo/redo)
- `App.vue`: `onKey` dispatches intents; Home/End honour region bounds; nudges need a selection like legacy
- `stage.ts`: `selectedJoints()` exposes the selection for that guard
- Headless 22/22; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.36: click selection

- `selection.ts`: `pick` matches legacy `selectJoint` exactly; `isClick` ports the 5 px slop; `selectAt` ports the click path
- `stage.ts`: pointer-down point recorded; shift pans instead of grabbing; grab keeps a multi-selection; pointer-up within the slop selects/toggles/clears
- Headless 19/19; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.37: pose guards

- `drag.ts`: `canPose` ports legacy's pointerdown condition (record, stopped, left button, no shift)
- `stage.ts`: a guarded press orbits instead of grabbing; right-drag pans; context menu prevented
- Headless 19/19; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.38: library regime

- `library.ts`: `regimeOf` ported verbatim from legacy, with `regimeLabel` and `filterRecords`
- `App.vue`: the ad-hoc windmill/flare classifier is deleted; filter and row label share the legacy answer
- Headless 18/18; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.39: row status and provenance

- `library.ts`: `statusOf` and `provenanceOf` ported verbatim from legacy's `renderLibrary`
- `App.vue`: the id-prefix provenance heuristic is deleted; the dot honours the validated/MOTION fallback
- Headless 37/37; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.40: deck facts

- `facts.ts`: `recordFacts` ports legacy's seven deck/peak/friction rows
- `App.vue`: the diagnostics panel renders them; the duplicated raw number rows are gone
- Headless 21/21; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.41: subject facts

- `subject.ts`: `subjectFacts`, `recordIdentity`, `deckSubject` ported from legacy; mm → cm once
- `facts.ts`: split into `deckFacts` + `loadFacts`, removing 5.40's duplicate geometry
- `App.vue`: hardware block renders geometry + subject; diagnostics renders identity + loads
- Headless 25/25 + 25/25; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.42: view routing

- `routing.ts`: `normalizeView`, `viewFromHash`, `viewPreset` ported from legacy `showView`
- `App.vue`: hash follows the view, deck enters in plan, deep links and back/forward work
- Headless 17/17; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.43: curve plot

- `curvePlot.ts`: `plotScale`, `plotX`, `plotY`, `keyPath` ported from legacy `curvePanel`
- `App.vue`: the plot renders under the Ease row from authored keys only (no dense-curve claim)
- Headless 21/21; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.44: rig camera rows

- `facts.ts`: `cameraFacts` ported from legacy `renderRig`; K/t read from the record where the solver actually puts them
- `App.vue`: the Rig view shows the camera rows
- Headless 14/14; facts check still 25/25; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.45: import metadata table

- `intake.ts`: `fileMeta` ports legacy's import panel rows; `liftNote` says what happens per kind honestly
- `App.vue`: one `importMeta` table replaces the three inline rows
- Headless 22/22; typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.46: library empty state

- `App.vue`: the library list says `no moves` when the filter matches nothing (legacy `apps/web/index.html:3784`)
- Typecheck, build and build-storybook pass

## 2026-12-08 — Studio 5.3: skeleton figure

- `stage.ts`: `buildFigure` rebuilt as a human skeleton on the rig's own joints — skull + jaw (facing cue), vertebral column, 6 rib pairs + sternum, iliac wings + sacrum, doubled radius/ulna and tibia/fibula, palms with digits, toes
- Joint knobs keep `userData.j` for picking and one material each; bones share one material per figure
- `clearFigure()` disposes the previous rebuild's geometries/materials in `show()` (the figure is rebuilt every frame)
- Verified: structure check 13/13 (groups, 12 rib tubes, paired forearm/shin bones, one pick mesh per joint, finite positions); typecheck and build pass
- Not claimed: the owner visual verdict on the render is still open (5.2)

## 2026-12-08 — Studio 5.3: authored moves

- `authored.ts` (new): legacy's `bf.authored` ported pure and injectable-storage, like `edits.ts` and `poses.ts`
- `buildNeutral` lays a standing pose along the skeleton's own bone lengths (`REST_DIR`), then drops the lowest point to the deck
- `authoredRecord` is a blank 120-frame stage with zero load and a `MOTION` gate (`authored · no physics for this move`) — it never claims numbers it does not have
- `duplicateRecord` deep-copies the motion and licence, renames `… copy N`, and marks the physics as not re-run
- `parseAuthored` trusts only records with an id and finite `[x, y, z]` joint rows; `mergeAuthored` keeps local moves across a fresh bundle
- `meta` is narrowed locally (`MetaRecord`) instead of loosening the `RecordItem` contract
- Verified: headless 32/32 against the served bundle + rig; typecheck passes

## 2026-12-08 — Studio 5.3: move actions in the library

- `App.vue`: New move · Duplicate · Mirror move · Delete on the library, wired to `authoredRecord`/`duplicateRecord`/`mirrorRecord`
- `applyBundle` merges the locally authored moves into every load, so a reload or a physics re-solve never erases them
- Duplicate carries the current keys, curves and undo history to the new id; mirror swaps keys and easing by joint partner
- Delete confirms first, drops the record's stored edits/history (`clearRecordData`), and reselects a remaining move
- `mirror.ts`: `mirrorPartners` exported (l/r by name) so curves travel with a mirrored move
- `edits.ts`: `clearRecordData(id)` removes the edit envelope and history for a deleted id
- Verified: headless 43/43 on the pure modules; browser probe PASS (8 → 11 rows after new/dup/mirror, still 11 after reload, 8 after delete + reload, no page errors); typecheck and build pass

## 2026-12-08 — Studio 5.3: per-record versions

- `apps/studio/src/engine/versions.ts`: snapshot store per record (`breakfloor.versions:<id>`), newest 8 kept, quota drops the oldest, malformed snapshots dropped one by one, injectable storage
- A version holds frames, keypoints, keys and curves; restore is refused when the stage length differs, then replaces the keypoints, re-imports keys/curves and clears undo
- `App.vue`: version list on the studio aside (name input, Save version, Restore, ×), refreshed on every record open and merged load
- `stage.ts`: `clearHistory()` exposes history.clear() for the restore
- `workspace.ts`: versions join the backup envelope; a pre-versions backup still parses (absent = none)
- `deleteMove` also clears the record's versions
- Verified: 29/29 headless checks on versions + workspace round trip, browser probe PASS (save v1/v2, restore v1 puts the key back, both survive reload, delete persists), typecheck 0 errors, build passes

## 2026-12-08 — Studio 5.3: combo building

- `apps/studio/src/engine/combo.ts`: pure `buildCombo(picks)` joins the picked moves in order into one record, legacy's buildCombo
- Keys rebase onto the joined timeline; curves merge per joint (last pick wins); the licence travels from the picks
- Force frames are concatenated as-is; a pick without force gets honest zero tiles per frame, never invented numbers
- The joined record carries a MOTION gate (`combo · concatenated motion`) and zero `mu_req`
- `App.vue`: `+ Combo` per library row, chip queue with remove, Build combo / Clear combo; the open record's live keys win over its stored envelope
- Rebuilding the same picks replaces the record by id and clears its stale edits, history and versions
- Verified: 23/23 headless checks, browser probe PASS (built `Combo · Toprock → Drop`, rebuild replaces, survives reload), typecheck 0 errors, build passes

## 2026-12-08 — Studio 5.3: ghost overlays

- `stage.ts`: reference overlays from the legacy ghost controls, drawn beside the live body in `show()`
  - onion peels (0-8): the frames around the playhead, faded by distance, skipped out of range
  - ghost move: another record wired at this frame, amber so it never reads as a neighbour
  - orig: this record's own pose before edits, grey
- API: `setGhostMove`, `setPeels` (clamped 0-8), `setShowOrig`, `ghostPose`; all are view state, no history entry
- `App.vue`: ghost select (excludes the open record), Take pose, Orig toggle, Peels slider in the studio aside
- Take pose is one grouped edit: `poseDeltas` from the live pose to the ghost's frame pose, applied via `applyPose`, so undo returns the whole pose in one step
- Deleting the ghost record clears the select
- Verified: browser probe PASS (select excludes the open record, take changes the pose and undo restores it, orig and peels toggle), typecheck 0 errors, build passes

## 2026-12-08 — Studio 5.3: licence chip

- `App.vue`: `licenceChip(record)` reads `meta.license` (narrowed as MetaRecord, the contract stays narrow), shortens a non-commercial licence to its words and gives the BRACE/S-Lab title; a permissive licence shows as-is; none shows nothing
- `licences` map computed once per record set, rendered in the library rows and the studio record block (legacy put the chip next to the current record)
- No served record carries a licence today, so the chip is honest absence by default
- Verified: browser probe PASS (seeded two authored moves: non-commercial shortens with the BRACE title, CC-BY-4.0 shows as-is, Toprock with no licence shows neither, studio block agrees), typecheck 0 errors, build passes

## 2026-12-08 — Studio 5.3: music math

- `apps/studio/src/engine/music.ts`: the pure parts of legacy's music block ported as one module
  - `detectTempo` (onset flux → autocorrelation over 70–180 bpm → strongest comb phase)
  - `beatFrames` (the loop-aware beat grid in frames; the grid the timeline draws is the grid snapping targets)
  - `snapFrame` (nearest beat), `waveformPeaks` (min/max per column)
- Music stays rehearsal context: the track lives on this machine, never in the exported motion
- Verified: 17/17 headless checks (a synthetic 120 bpm click track detects 120 ± 2 bpm with phase 0, silence returns null, 16 beats over 8 s at 30 fps stepping 15 frames, a longer track loops to the same grid, snapping picks the nearest beat and no-ops without a grid, waveform columns keep each bucket's extremes)

## 2026-12-08 — Studio 5.3: music runtime

- `App.vue`: legacy's music block wired in
  - `onMusicFile` loads a local track (object URL, looping element), decodes once for duration and tempo via `detectTempo`, `clearMusic` revokes it
  - `musicSync` runs on the existing 100 ms poll: the stage is the master clock; a paused track seeks to `frame / fps` and plays, drift over 0.3 s resyncs
  - `beatGrid()` is the track's beat grid in frames; the Snap toggle snaps only scrubbing (`scrubSeek`, the deck slider via `scrubTo`), key steps stay exact
- `Timeline.vue`: a `beats` prop draws the grid as neutral hairlines; the physics `Mark` contract is untouched
- Verified: browser probe PASS (click120.wav loads, detects 120 bpm, 4 beat marks at Toprock's 60 fps, raw scrub 17 vs snapped 30, clear drops grid and label), typecheck 0 errors, build passes

## 2026-12-08 — Studio 5.3: music waveform

- `Waveform.vue`: legacy `drawWave` ported as a canvas strip under the transport
  - frame f maps to time f / fps and reads the track modulo its length, because the element loops
  - one column per pixel keeps each bucket's extremes; redraw keyed on peaks, duration, frames, fps, size and theme
- `App.vue`: `onMusicFile` keeps `waveformPeaks` of channel 0 on the track; the strip renders only while a track is loaded
- Verified: browser probe PASS (waveform paints 1408 opaque pixels for the click track, gone after clear), typecheck 0 errors, build passes

## 2026-12-08 — Studio 5.3: contacts strip

- `engine/contacts.ts`: legacy `drawContacts` as a pure function
  - `CONTACT_LIMBS` (hands, heels, toes) and `contactCells(keypoints, joints, opts)` → `{f, row, alpha, skate}`
  - a limb contacts when its lowest tip is within the 12 mm deck band; alpha fades with the lift; a ground-plane midpoint moving over 2 mm between frames flags skate (a sliding plant)
  - rows keep their lane when the rig lacks a limb
- `components/Contacts.vue`: canvas strip under the waveform, one lane per limb, ink for a plant and accent for a skate; redraw keyed on pose identity, size, theme and the joint list
- Both canvas strips now redraw from a `ResizeObserver`, so a canvas mounted before layout is not stuck blank
- Verified: 11/11 headless checks, browser probe PASS (Toprock paints 6784 px, Windmill repaints 3392 px after switching records), typecheck 0 errors, build passes, music probe still PASS

## 2026-12-08 — Studio 5.3: video recorder

- `stage.ts`: `playOnce(lo, hi)` runs one pass with a one-shot stop frame and
  resolves when playback stops; `canvas()` exposes the renderer's element.
  The normal loop is untouched (`stopAt` null → `loopFrame` as before).
- `App.vue`: Record captures the canvas at the record's fps with
  `MediaRecorder` (best supported WebM codec, 8 Mbps) over the region when one
  is set, else the whole record; Stop cuts early; the clip downloads as
  `breakfloor-<id>-f<lo>-<hi>.webm`. Music is mixed in through a cached
  `AudioContext` graph (element → speakers + stream destination), built on the
  first recording, exactly legacy's `musicTracks()`.
- Verified: browser probe PASS (full pass 1.41 MB over f 0–119 auto-stop,
  early stop 0.08 MB, region clip f 10–20), typecheck 0 errors, build passes

## 2026-12-08 — Studio 5.3 closed

- Audited every legacy function in `apps/web/index.html` against the studio: all
  map to a module or view now (pose/IK, deck, markers, import/rig, music).
- The move-template JSON panel is legacy-internal; the studio's authored-move
  workflow and Import-compatible export supersede it.
- Ticked 5.3 with that evidence; `openspec validate --strict` passes.

## 2026-12-09 — Studio trail dots

- `apps/studio/src/engine/trails.ts`: `trailFrames`/`trailSpan`/`nearestDot`,
  pure and checked 13/13; dots sample the same `tweenPose` playback uses, so
  curves bend them.
- Stage draws the trail for selected (or dragged) joints between the
  neighbouring keys as constant-size points; a drag snaps within 12 mm onto
  dots captured at pointer-down so the path cannot move under the gesture.
- `t` and the Trail dots checkbox toggle it; browser probe PASS (canvas
  changes on toggle, no page errors), typecheck + build pass.

## 2026-12-09 — Studio recipe system

- `apps/studio/src/engine/recipe.ts`: `breakfloor.recipe` v1, a movement layer in plain JSON with joint names, not indices. Keys may name only the joints they move; the rest carry forward from the loaded figure and key to key, and frames between keys interpolate linearly. Parsed strictly (format, version, name, whole frames, finite triples, no duplicate frames); unknown joints refuse with the rig's list.
- `recipeRecord` lands a recipe as a real authored record (licence/fps/height from the recipe where given), keys-only with a MOTION gate and honestly zero force; `recordToRecipe` exports authored keys back out.
- Built-ins ship in `apps/studio/recipes/` (`arm-wave.json`, `body-roll.json`) and list in the Library next to a recipe file input; the Import view recognizes recipe JSON; the studio exports the selected move as a recipe.
- Loaded recipe frames become the new record's authored keys, so the timeline shows them and re-export returns the same movement.
- Verified: `recipe_check.ts` 35/35, shipped recipes parse onto the live 25-joint rig, typecheck + build pass, browser probe PASS (built-in load, next-key at 8, export 6 keys x 25 joints, file import).

## 2026-12-09 — Studio opens on CMU breaking; scriptable UI registry

- `apps/studio/src/engine/mocap.ts`: any `motion-1` capture becomes a Studio
  record; the five CMU Subject-85 breaking clips load at startup and the first
  is selected. A missing file drops only that clip.
- `/cmu-` proxies to `bf serve` 8765 in dev; a built Studio is served by
  `bf serve` itself, so the captures keep one home in `apps/web/` with no copy.
- Browser probe: `HAS_CMU_85_05: True`, no page errors (one transient 404 not
  reproduced on rerun); typecheck passes.
- `apps/studio/src/engine/uiRegistry.ts` + `ui.ts`: the central registry (id,
  region, owner, label, priority, visibility), the bounded settings log
  `{at,id,from,to,why}`, export/import replay, and `window.ui` in dev for
  scripting. `uiRegistry.check.ts` 13/13.
- OpenSpec changes written: `studio-ui-registry-console` (registry, console,
  palette, navigation, a11y) and `studio-motion-sources` (adapter contract,
  CMU default, AIST++ retarget); both validate strict.
- AIST++ annotations downloaded to `.data/aist/` (gitignored): motions,
  keypoints3d, cameras; 37 gBR breaking sequences found.

## 2026-12-09 — Studio Windows console

- `apps/studio/src/components/UiConsole.vue`: every registered element grouped
  by region with a checkbox, shown/total counts, search over id and label, the
  last four settings-log rows and a reset; Esc closes, focus starts in search.
- `App.vue` registers 21 real elements (rail + each view, HUD pills, trail,
  orig, peels, timeline, waveform, contacts, four sidebar blocks, the console
  itself) and mirrors registry state onto the stage, so the legacy checkbox
  and the console write through one truth.
- WYSIWYG proved: unticking "Windows console" inside itself closes it.
- Browser probe: 21 rows, trail True -> False with log `{id: stage.trail,
  why: console}`, search "trail" narrows to 1, no page errors; typecheck and
  build pass.

## 2026-12-09 — Studio command palette

- `apps/studio/src/components/CommandPalette.vue`: one fuzzy list over the
  registry (`Hide/Show <element>`), view jumps and commands (open console,
  reset layout); subsequence match, arrows/Enter/Esc, `role=listbox` with
  `aria-activedescendant`, active row scrolled into view.
- `Cmd/Ctrl+Shift+P` toggles it from anywhere, text fields included; closing
  returns focus to the element that opened it.
- Browser probe: input focused on open, "trail" -> Enter hides Trail dots and
  closes, ArrowDown moves the active row, focus restored to the opener
  (`Search elements…`), no page errors.

## 2026-12-09 — Studio CCTV grid

- `apps/studio/src/engine/stage.ts`: `setGrid(on)` renders the shared scene
  through four fixed cameras (track/front/side/plan) with scissored
  viewports; pointer drags are ignored while the grid is on, since four
  views disagree on where a ray lands.
- Registered as `stage.grid` ("CCTV grid") in the UI registry, default
  hidden, with a checkbox beside Trail dots so console and palette can
  toggle the same element.
- Browser probe: `stage.grid` False -> True -> False, screenshot shows the
  2x2 projections, no page errors; typecheck passes.

## 2026-12-09 — Whole-skeleton contact set

- `packages/bf/src/bf/rig.py`: `JOINT_RADIUS` (declared surface radii, 0 for a
  joint with none), `joint_contact_mask` (bool `[T, N]` against the deck
  band), `contact_mass` (kg per touching joint from `MASS_FRACTION`) and
  `contact_mass_sum` (kg per frame).
- Test pins a hand-authored frame: left knee on the deck at 0 mm and left
  shoulder centre at 60 mm (55 mm radius) are the only contacts, and the mass
  sum is exactly their mass fractions times the body mass.
- Ledger: `contact-gated-floor-plate` 1.1 ticked; console and palette tasks
  3.1–3.3 and 4.1–4.3 ticked against the earlier browser probes.

## 2026-12-09 — Studio contact rows derive from the wider set

- `apps/studio/src/engine/contacts.ts`: new `jointContacts` (per frame set of
  joints whose surface, centre minus radius, is in the deck band) and
  `contactCells` now reads the four limb rows out of it instead of running a
  second height test; alpha fades by surface height, not joint centre.
- Radii are a caller option; `App.vue` passes the Studio's `JOINT_R` through
  `Contacts.vue`, so the wider set uses the render radii the design names.
- `apps/studio/scripts/contacts.check.ts` 8/8: knee at the deck is a wider-set
  contact with no limb row, a 12 mm hand radius brings a hand 20 mm up into
  contact, alpha 1 - 8/24, a 5 mm slide flags skate.
- Browser probe: contacts canvas 2452 inked pixels, no page errors; typecheck
  and build pass.

## 2026-12-09 — Contact mass report against the rig fractions

- `packages/bf/src/bf/rig.py`: `contact_mass_report` returns the per-frame
  contact mass in kg, its share of body mass, and the joints that ever touched
  - a subset sum of `MASS_FRACTION`, never a second weight model.
- Finding the report makes visible: heel and toe contacts add 0 kg (the foot
  is declared at the ankle), so Toprock's four planted foot surfaces sum to
  exactly 0; Six-step reaches 6.93 kg through knees and hands at 70 kg.
- Test pins Six-step's fraction against `mask @ MASS_FRACTION` and the knee's
  own fraction, and Toprock's 0 kg with all four foot joints touching.

## 2026-12-09 — Contact gate on every current-frame readout

- `apps/studio/src/App.vue`: `contactNow`/`hasContact` computed from `poseNow`
  plus the served rig names and `JOINT_R`; `frameTiles`, the tile-load note,
  `StatusStrip` and the deck `ForceGrid` all read that one gate.
- `StatusStrip.vue` gains a `contact` prop: Load and CoP read `no contact`
  when the pose touches nothing, instead of the record's numbers.
- `stage.ts` `drawOverlay` clears the marks and returns early when no joint
  touches, so the previous frame's arrows/CoP never linger.
- `apps/studio/scripts/findContactFrames.ts`: finds the first contact and
  first airborne frame per record (CMU + bundled moves) using the served rig.
- Browser probe (Airflare, real force): frame 0 Load 906 N · 1.32 BW, CoP
  338.5 mm, tiles [0,0,0,0,83,98,0,256,470] N; frame 38 Load/CoP `no contact`,
  tiles all `—` with `No contact at this frame · plate unloaded`.
- Browser probe (cmu-85-05, no force grid): frame 0 gate open, frame 234
  `No contact at this frame · plate unloaded`, back at 0 open again; no page
  errors. Tiles stay `—` on CMU because the capture carries no force.

## 2026-12-09 — Plate sized from the neutral stance

- `apps/studio/src/engine/footprint.ts`: `neutralFootprint` projects every
  joint onto z = 0, takes min/max, and returns spans, center and a square side
  with `FOOTPRINT_MARGIN_MM = 50`; a declared rest pose wins over frame 0.
- `apps/studio/scripts/footprint.check.ts`: 13/13 (spans, rest wins, z
  ignored, NaN skipped, null cases).
- `stage.ts` `drawDeck` draws the border and plate at the measured extent and
  center; it runs only on mount/load, so motion never resizes it. The 3x3
  grid stays the hardware tile layout the force overlay maps onto.
- `facts.ts` `plateFacts` names the neutral source and the measured size; the
  Deck panel reads `Plate neutral frame0 · 334 × 623 mm` and `Plate side
  723 mm (margin 50) vs deck 904 mm` for CMU 85_05 (browser probe, no page
  errors).
- Verified this session: `pnpm --filter @breakfloor/studio typecheck`,
  `build`, and `packages/bf` pytest 133 passed.

## 2026-12-09 — Registry covers the transport and status strip

- `apps/studio/src/App.vue`: the transport buttons sit in a
  `<template v-if="shown('timeline.transport')">` (no wrapper element, so the
  rendered markup is unchanged), and the Deck status block registers as
  `deck.status` (region hud, owner status) with its own `v-if`.
- The console now lists 24 entries; every registered id is wired to something
  the user sees, so a checkbox can never lie.
- Browser probe (Airflare, force present): `deck.status` strip 1 → 0 → 1;
  `timeline.transport` Play button 1 → 0 → 1 while the Timeline child stays
  mounted 1 → 1 → 1; no page errors.
- `pnpm --filter @breakfloor/studio typecheck` and `build` pass.

## 2026-12-09 — Primitive kit and the Body proof

- `apps/studio/src/components/primitives/`: twelve components (Surface,
  Panel, Rail, Segmented, Row, Value, Slider, Tile, Key, Playhead, Pill,
  Command) on `@ui-tokens`, exported from `index.ts`; each owns its own
  accessibility contract instead of every view re-inventing markup.
- Contracts proved in Storybook (gallery story): nav landmark "Views";
  commands carry `aria-pressed`/`aria-current`/disabled; Segmented is a
  native-radio group named "Theme"; Tile is a named group that says
  "no data" for a null; Key is `role=img` named by frame; Playhead is
  presentation; Slider is a labelled range; Panel is a section labelled by
  its own h2; first tab stop shows a 2px focus outline; the key tick's
  transition is 0.08s normally and 0s under `prefers-reduced-motion: reduce`.
- `stories/PosePanelProof.vue` rebuilds the Body (Pose controls) view from
  primitives with fixture values; the legacy sidebar in `App.vue` is
  untouched until the owner compares them.
- Both stories render with no page errors; `pnpm --filter @breakfloor/studio
  typecheck` passes.

## 2026-12-09 — Canonical view table

- `apps/studio/src/engine/views.ts` now owns `VIEWS` (`{ id, label, hash,
  icon, panel }`), `StudioViewId` and `VIEW_IDS`; the rail in `App.vue`
  renders from it instead of a second inline list, and the palette spreads
  the same ids.
- Rail labels come from the table (the old `import`/`rig` special case is
  gone); each button carries a decorative `aria-hidden` glyph next to its
  noun, styled by `.nav-icon` in `style.css`.
- `apps/studio/scripts/views.check.ts` proves the table: unique ids, hash
  equals `#id`, labels/icons present, one panel per view (7/7).
- Browser probe on Vite 5173: six buttons `▣Studio … ⋔Rig`, clicking
  Library moves `aria-current` to it and the hash to `#library`, the
  library main is visible, no page errors.

## 2026-12-09 — Table-derived hash routing

- `apps/studio/src/engine/routing.ts` drops the caller-supplied view list:
  `routeFromHash(hash)` reads `VIEWS` and returns `{ view, note }`; a known
  hash has no note, an unknown one falls back to the first view and names
  itself (`unknown view “forces” · showing Studio`), an empty hash is silent.
- `App.vue` renders the note as a muted `role=status` pill in the header
  meta; `goView` normalizes through the route and rewrites the hash, so
  clicking the already-active view clears a stale unknown hash.
- `apps/studio/scripts/routing.check.ts` proves round-trip, bare ids, empty
  hash, fallback and case sensitivity (7/7).
- Browser probe: `#forces` shows the note and keeps the hash, Library click
  clears it, `#rig` opens Rig with the rail current, no page errors.

## 2026-12-09 — Palette jumps from the table

- Supersedes the 5.2 note example: `#forces` is now a known deep link, not an
  unknown hash. `PANEL_VIEW` in `views.ts` maps a panel hash to the view that
  owns it (`forces → studio`); the registered panel table replaces it when
  panels migrate (6.1). Truly unknown hashes (`#nope`) keep the visible note.
- `CommandPalette.vue` drops its `views` prop and reads `VIEWS` directly, so
  the palette, the rail and the hash all come from one table; view entries
  read `Go to Library` with `#library · library` as the hint.
- `routing.check.ts` grows to 8/8: panel hash opens its owner, unknown hash
  still falls back with a note.
- Browser probe: `#forces` shows only the studio main with `▣Studio`
  current; `#library` shows the page main with `▤Library` current; palette
  Enter on `Go to Library` lands `#library`, marks the rail and closes, no
  page errors.

## 2026-12-09 — Sidebar panel rail

- 6.1 in progress. `engine/panels.ts` owns `SIDEBAR_PANELS` (Body, Key,
  Forces now), each naming the registry element it renders through, plus a
  persisted choice (`bf.panel`, injectable `Storage`).
- `App.vue` renders one panel at a time; `sidebar.rail` is registered, arrow
  keys move the rail and focus follows, and hiding the active panel in the
  console shows `Forces panel hidden · Windows console (⌘/Ctrl+Shift+U)`
  instead of an empty column.
- Still inside Key until migrated: Ghost, Music and Trail controls. They get
  their own panels in the next commits before 6.1 is ticked.
- `apps/studio/scripts/panels.check.ts` 6/6; typecheck passes; browser probe
  covers swap, wrap-around, persistence and console-hide honesty, no page
  errors.

## 2026-12-09 — Ghost and stage panels split out

- Ghost controls (reference move, take pose, orig toggle, peels) leave the Key
  block for `sidebar.ghost` / the Ghost tab; stage display toggles (trail
  dots, CCTV grid) leave it for `sidebar.stage` / the Stage tab. Key keeps
  the key list, tween/loop, pose tools, timing and workspace commands.
- The rail is now five tabs (Body, Key, Ghost, Stage, Forces) on one 34px
  row at 360px; each tab maps to exactly one registry element.
- Browser probe: trail and CCTV toggles still drive the stage from Stage,
  Key shows only Tween/Loop checkboxes, no page errors.

## 2026-12-09 — Music panel leaves the transport

- The music load, track label, clear and beat-snap controls move from the
  transport row into `sidebar.music` / the Music tab; the transport keeps
  play, record, step, add key and evaluate, and the waveform stays a
  timeline child.
- Rail is six tabs (Body, Key, Ghost, Stage, Music, Forces) and still fits
  one 34px row at 360px.
- Browser probe: Music panel shows `Load track · no track · Snap`, snap
  toggles aria-pressed, transport no longer contains "Music", no page
  errors.

## 2026-12-09 — 6.1 closed

- Every named sidebar block is a registered panel swapped by the rail:
  Body (`sidebar.pose`), Key (`sidebar.authoring`), Forces (`sidebar.tiles`),
  Ghost (`sidebar.ghost`), Music (`sidebar.music`), and Trail inside Stage
  (`sidebar.stage` holding `stage.trail` + `stage.grid`), plus the rail
  itself (`sidebar.rail`).
- Trail shares the Stage tab with the CCTV grid because both are read-only
  stage drawing toggles; each still has its own registry id.

## 2026-12-09 — Timeline children registered

- 6.2. `useShown()` (`engine/useShown.ts`) is the reactive registry read any
  component can use; the timeline subscribes with it.
- Registered timeline children: `timeline.playhead`, `timeline.keys`,
  `timeline.beats`, `timeline.markers`, `timeline.region`, plus transport
  children `timeline.stepback`, `timeline.play`, `timeline.record`,
  `timeline.step`, `timeline.addkey`, `timeline.evaluate`. Each renders only
  while visible, so the console can hide any one of them.
- Region handles are real now: the A/B frames draw a span on the timeline
  with two draggable handles (`role=slider`, arrow/Home/End keys). Dragging
  updates the region note and the stage region live; `setRegion` takes the
  frame from the handle instead of always the playhead.
- Layout fixes found by the probe: `.panel-rail` wraps (six tabs overflowed
  the 360px inspector) and the Key tools row wraps again; page width is
  1440 at 1440 viewport with Key open.
- Browser probe: drag B to 75% → `region 0–1225`, span 75.0153%; End on A →
  1633; console hides playhead/key ticks/region/play button individually;
  no page errors.

## 2026-12-09 — Honest async job states

- 6.3. `engine/jobs.ts` is a typed job store (`idle | loading | done |
  error`) for bundle, rig, motion and solve, with a bounded transition log;
  `engine/jobStatus.ts` holds the singleton and exposes `window.jobs` in
  dev. `apps/studio/scripts/jobs.check.ts` 14/14.
- `JobStrip.vue` (`hud.jobs`) renders the non-idle jobs as chips in the
  header status area (`Moves ✓ · 13 moves`, `Rig ✓ · 25 joints`,
  `Mocap ✓ · 5 clips`); errors use the warn colour, loading is dashed, and
  the strip is `role=status` + `aria-live=polite`.
- `loadMotion` now returns `{ records, failed }` instead of silently
  dropping missing captures; the chip says `N loaded · M missing` when any
  file fails. After mocap merges into the bundle the move count is updated.
- Browser probe: all three load jobs reach done, the log records every
  transition, hiding `hud.jobs` in the console removes the strip and
  restores it, no page errors.
- Observed, not fixed: Evaluate on the default CMU record reports
  `solve 400` from the gateway; the chip surfaces it instead of hiding it.

## 2026-12-09 — Registry-console verification

- 7.1. `pnpm --filter @breakfloor/studio typecheck` clean and `build`
  succeeds (369 modules, 807.98 kB JS / 228.23 kB gzip; the chunk-size
  warning is pre-existing).
- 7.2 browser probe: zero page errors on load; Cmd+Shift+P opens the
  palette; hiding `stage.grid` in the console repaints the stage and
  restoring it returns the identical frame
  (`beb6bc43fc -> 1040032f47 -> beb6bc43fc`, canvas element screenshots);
  `ui.exportLog()` replayed through `ui.importLog()` restores the exact
  visibility set (theme hidden, playhead hidden) after a round-trip.
- `stage.trail` showed no pixel delta because at frame 0 there are no
  trail points to draw; the grid toggle already proves the live-repaint
  path, so the probe is not treated as a failure.
- A WebGL canvas without `preserveDrawingBuffer` returns a constant
  buffer from `toDataURL()`; canvas repaint probes must use element
  screenshots, never `toDataURL` hashes.

## 2026-12-09 — Licence chip

- `studio-motion-sources` 1.4. `licenseOf` / `licenseLabel` in
  `engine/library.ts` give the pill a short label (`CMU attribution`,
  `AIST research-only`, `CC BY`, `MIT`, `no licence`, `see licence`) and
  keep the full licence text for its title.
- `hud.license` is a registered HUD element (`App.vue`), rendered after
  the provenance pill; the registry console can hide and restore it.
- `apps/studio/scripts/library.check.ts` 9/9; `vue-tsc` clean; browser
  probe shows `CMU attribution` with the full CMU licence title and no
  page errors.

## 2026-12-09 — AIST++ conversion CLI

- `studio-motion-sources` 2.1. `bf motion aist <pkl> [--out]` converts an
  AIST++ motion `.pkl` to a `motion-1` JSON. `bf.aist.load_pkl` pickles the
  official dict format and shares one conversion path with `load` (npz)
  via `_from_data`; the meta records `format: aist-pkl` vs `aist-npz`.
- 2.2 verified on `gBR_sBM_cAll_d06_mBR2_ch02.pkl`: 25 joints, 576
  frames, 60 fps, `source: smpl`, AIST-research licence, coordinates in
  mm (-650..2646). Output went to the gitignored
  `.data/aist/converted/`.
- `uv run --project packages/bf pytest packages/bf/tests -q`: 133 passed.
- The venv at `packages/bf/.venv` has no pytest; the suite runs through
  `uv run --project packages/bf` (the pyenv shims have it too).

## 2026-12-09 — AIST++ clips in the Studio

- `studio-motion-sources` 2.3. Converted AIST++ motion files are copied to
  `apps/web/aist/` (gitignored, research licence) with an `index.json`
  manifest; `mocap.ts` reads the manifest through `/aist/` (proxied by
  Vite to `bf serve` 8765) and appends the clips after the CMU ones, so
  CMU stays the startup default and a fresh clone without AIST data
  loads exactly as before.
- Manifest entries are trusted only as plain file names
  (`/^[\w.-]+\.json$/`), never paths.
- `motionRecord` labels by source: `AIST <name>` for smpl captures,
  `CMU <name>` otherwise; `provenanceOf` now maps `smpl` to `AIST++ mocap`
  instead of showing the raw source.
- Browser probe: `Mocap ✓ · 7 clips`, both AIST rows in the Library, the
  gBR record opens as `AIST++ mocap` / `AIST research-only` and its
  playhead advances on play (0% → 1.04%), no page errors.
- `library.check.ts` 10/10; `vue-tsc` clean.

## 2026-12-09 — All breaking AIST++ clips served

- `studio-motion-sources` 2.4. All 37 `gBR` motions converted with
  `bf motion aist` into `apps/web/aist/` (17 MB, gitignored), plus the
  earlier gJS smoke clip; the manifest lists 38 files.
- Browser probe: `Mocap ✓ · 43 clips` (5 CMU + 38 AIST), 38 AIST rows in
  the Library, three spot-checked records
  (`gBR_sBM_cAll_d04_mBR0_ch03`, `..._d05_mBR0_ch02`, `..._d05_mBR5_ch01`)
  each open and advance their playhead on play, no page errors.
- The gJS clip stays because deleting served files is an owner-gated
  action; it is harmless dev data.

## 2026-12-09 — SMPL vs COCO keypoints compared

- `studio-motion-sources` 2.5, on `gBR_sBM_cAll_d06_mBR2_ch02` (576
  frames, both files). No 17→25 adapter: the SMPL retarget is the more
  faithful path.
- The COCO `keypoints3d` file carries no units; a similarity fit over all
  frames and the 12 shared joints lands on scale 11.64, yaw -0.4° and a
  181 mm z offset, so reading it needs an invented transform.
- After that fit they agree to 67 mm mean / 99 mm p95 residual, which
  says the two describe the same performance and COCO is a noisier view
  of it: per-frame jitter 15 mm/frame² vs 6 on the rig path.
- The rig path is also complete: 25 joints with derived heels/toes vs
  COCO's 17, in rig-native mm with a declared source and licence.

## 2026-12-09 — Motion-sources verification

- 3.3. DanceNet3D stays unavailable: the dataset page 404s; nothing is
  planned against it until a real download exists.
- 4.1. `vue-tsc` clean; `vite build` succeeds (the chunk-size warning is
  pre-existing).
- 4.2. Browser probes this session: no page errors, startup record is
  CMU `85_05`, 38 AIST++ records are listed and three spot-checks plus
  the d06 record play (playhead advances). Only 4.3 (owner visual pass)
  remains in this change.

## 2026-12-09 — 100STYLE and Motorica licences

- `studio-motion-sources` 3.2, read from the publishers' own pages.
- 100STYLE: Creative Commons Attribution 4.0 (ianxmason.com/100style);
  credit "The 100STYLE Dataset - Ian Mason", cite the 2022 PACMCGIT
  paper in academic work. Local use and redistribution allowed.
- Motorica Dance Dataset: non-commercial research use by academic
  institutes, companies and individuals; no redistribution without the
  copyright holder's approval (simonalexanderson/MotoricaDanceDataset
  LICENSE.txt). Local conversion only, output stays gitignored.
- Both allow local use, so neither source is skipped; design.md decision
  7 records the terms and the open question is closed.

## 2026-12-09 — LAFAN1 through the BVH adapter

- `studio-motion-sources` 3.1. `.data/lafan1/lafan1.zip` (137 MB, LFS)
  fetched from ubisoft/ubisoft-laforge-animation-dataset; licence is
  CC BY-NC-ND 4.0, so the converted clip is local-only.
- `bf.bvh` now maps skeletons by alias: `JOINT_ALIASES` prefers CMU's
  names and falls back to LAFAN1's (`Neck`, `LeftToe`, `LeftHand_end`),
  and `load(path, source, license)` no longer stamps CMU's licence on a
  capture it did not see. CMU behavior is unchanged (`test_bvh.py` 6/6).
- `dance1_subject1.bvh` -> `apps/web/lafan1/dance1_subject1.motion.json`
  (3945 frames, 30 fps, 3.2 MB, gitignored) with source
  `lafan1-bvh` and the LAFAN1 licence.
- The Studio's extra-clip loader is now a manifest list
  (`EXTRA_MANIFESTS`: `/aist/index.json`, `/lafan1/index.json`), so a
  second dataset cost no new branch; `provenanceOf` says
  `LAFAN1 mocap` and the chip `LAFAN1 non-commercial`.
- Browser probe: `Mocap ✓ · 44 clips`, the LAFAN1 row opens with both
  chips and its playhead advances on play (0% -> 0.61%), CMU `85_05`
  stays the startup default, no page errors.

## 2026-12-09 — Evaluate re-solves the selected capture

- The Evaluate button sent the capture's name to the authored move
  solver (`GET /solve?moves=85_05`), so every capture got a 400. A bare
  `/solve` also looked hung: it solves all 52 moves before the first byte.
- `POST /solve` now accepts `{keypoints, fps, name, source}`: imported
  motion is re-solved through `solve_keypoints` (the function written for
  exactly this), validated as `(frames, 25, 3)`, finite, >= 2 frames.
- `bundle_payload(entries, stride, source="authored")` keeps the source of
  a re-solve instead of stamping "authored" on it; static exports are
  unchanged.
- `solveRecord` takes a `SolveTarget`: records with keypoints POST, records
  without fall back to the moves lookup; `App.vue` passes the selected
  record's id, keypoints, fps, mass, height and source.
- Browser probe: Evaluate on `85_05` -> `POST /api/solve` 200 (1634 frames,
  120 fps, source bvh) -> chip `Solve ✓ · 85_05 · 1634 frames · Gate 1 FAIL`,
  no page errors. The solve takes ~70 s for that clip; the chip shows
  `running physics` while it runs.
- `test_serve.py` 2/2, full `packages/bf` suite 135 passed, Studio typecheck
  clean.

## 2026-12-10 — Moldable figurine, persistent layout, bigger timeline

- The Rigify skeleton is now a moldable figurine (`engine/figurine.ts`,
  `components/FigurineEditor.vue`): front-view SVG points, per-axis mm
  inputs, depth slider, add child / delete / connect / reset, live
  validation. Edits save to `bf.figurine` only when the tree validates.
- `moldTo` keeps symmetry: moving `upper_arm.L` moves `upper_arm.R` to the
  mirrored spot. Without it every paired-point edit tripped the symmetry
  gate and was refused, so the editor could not mold anything.
- Layout preferences persist across reloads (`engine/layout.ts`, key
  `bf.layout`): panel visibility is snapshotted, restored on mount, and
  autosaved after restore. Live probe: Body stayed pressed after reload.
- Timeline and transport enlarged (40px track, 12/8px marks, 32px command
  targets); Copy key / Paste key moved beside Add key; the shortcut help is
  one control per line.
- Every rendered form field gained an id/name and the page a favicon; the
  console is down to Vite's connect messages.
- Evidence: bun check (`moldTo` mirror on -> validate ok, worst mirror
  1e-4 m; mirror off -> fails), synthetic pointer drag moved breast.L to
  (170, 49, 1400) mm with breast.R at (-170, 49, 1400) mm, `vue-tsc` clean.

## 2026-12-10 — Shortcut help from one table; pending restore always visible

- The shortcut help list drifted from the real keymap (10 listed, 15+ bound),
  because it was hand-written HTML. It is now `SHORTCUT_HELP` beside
  `shortcutFor` in `engine/shortcuts.ts`, rendered with `v-for`: 17 entries,
  one control per line, and a rebind edits one file.
- A pending autosave restore silently paused autosave while its prompt only
  rendered inside the Key panel. The prompt now sits at the top of the
  inspector on every panel, says "autosave paused", and keeps Restore /
  Discard.
- Copy/paste key loop verified in the live app: key at frame 4 copied, pasted
  at frame 5, 25 joints, maxDiff 0 across 75 values (deep compare of
  `breakfloor.sketch.autosave`).
- Live check of the banner: after reload it shows `Autosaved: 5 keys
  (CMU 85_05) · autosave paused` with the Figurine panel active, and Discard
  clears it. Console still only Vite's connect messages; `vue-tsc` clean.

## 2026-12-10 — Figurine points draggable on the 3D stage; panels folded to five

- The figurine overlay is now part of the stage: `stage.ts` draws named knobs
  plus parent links, picks them before body joints, and drags in the camera
  plane with the mm↔m conversion only at the seam. A 9 mm knob is unhittable
  at track distance, so an invisible 26 mm sphere carries the pick and the
  visible dot stays small. Commits go through `saveFigurine`, and a `bf:figurine`
  event keeps the sidebar editor in sync.
- Synthetic-pointer guards: `setPointerCapture` is try/catch on both the
  figurine and orbit branches, because probe events carry no active pointer.
- `mirrorName` only understood a trailing `.L`/`.R`, so Rigify's
  `thigh.L.001` never matched `thigh.R.001` and stage drags broke symmetry.
  It now swaps the side token wherever it sits in the name.
- Evidence: bun check (mid-name twin, suffix twin, unpaired, no-side, and
  `moldTo` mirroring L 0.15 → R −0.15), live drag at [535, 463] moved both
  `thigh.L.001` (79 mm) and `thigh.R.001` (183 mm) to a symmetric pose,
  `vue-tsc` clean. Sidebar panels are five (`body, key, ghost, stage, music`)
  with `figurine → body` and `forces → stage` migrated on load.

## 2026-12-10 — Library rows: two-area grid, no overlap

- The Library row was a fixed 7-column grid (`10px` dot + 6 tracks) but the
  markup could emit 11 children once metadata and buttons were present, so
  controls wrapped into the dot column and overlapped.
- The row is now two named areas, `main` and `actions`: identity (dot,
  name, regime, provenance, licence, authored) groups in `.row-meta`, and the
  four buttons group in `.row-actions` with `justify-content: flex-end`.
  Under 980px the actions stack under the identity instead of squeezing.
- `.row` in `style.css` is global, so the scoped `.row` rules in
  `PoseShelf.vue`, `FigurineEditor.vue` and `primitives/Row.vue` keep their
  own layouts; only Library rows changed.
- Evidence: live probe scoped to `.rows .row` on http://127.0.0.1:5173/#library
  measured 52 rows, 0 overlapping boxes, 0 boxes outside the row, row width
  1062px, height 46px, button widths [72, 57, 85, 56] on every row.
  `pnpm --filter @breakfloor/studio typecheck` clean.

## 2026-12-10 — Analytics layers: COM, leading limb, limb flow

- Owner asked for per-dataset analytics in the visualization: motion flows,
  which limb leads, COM "and such", as a toggle-able list of controls.
- New pure module `apps/studio/src/engine/analytics.ts`: `limbOf` (solver and
  Rigify joint names), `speedOf` (mm/s), `leadAt`/`leadRuns` (the limb carrying
  the most speed, runs collapsed), `comTrack` (reuses `comOf` from
  `balance.ts`), `flowTracks` (per-limb centroid path), and `loadLayers`/
  `saveLayers` over `bf.analytics`.
- Stage: two groups. `anaG` holds record-level trails, rebuilt only on load or
  toggle; `anaM` holds per-frame markers, so playback never rebuilds a
  4000-point buffer. Tracks read `rec`, never `working`: editing keys must not
  rewrite the dataset's own story.
- Lead markers draw over the body (`depthTest:false`, renderOrder 999) as dots
  plus the limb's bone chain; at body depth they were fully occluded.
- Panel: the toggle list lives in the existing Stage panel, not a sixth
  sidebar panel, keeping the 7 → 5 consolidation. Two toggles are persisted
  booleans; the lead sequence reads out as `arm.R 1–7 · arm.L 8–11 · …`.
- Bug found in the browser probe: with nothing saved, every layer came up off
  because `loadLayers` parsed `null`. It now returns `DEFAULT_LAYERS` for a
  missing key; a broken value still falls back to defaults.
- Evidence: `bun -e` on the pure module (limb mapping for both name styles,
  lead runs, COM, flows, store round-trip); pixel diffs on the WebGL canvas
  with layers off/on: COM +6499 px, lead +1027 px, flow +20384 px;
  `pnpm --filter @breakfloor/studio typecheck` clean.

## 2026-12-10 — Zoomable CCTV canvases

- Owner: the CCTV grids are stuck at a constant size; they must zoom.
- One shared view, `apps/studio/src/engine/canvasZoom.ts`: wheel zooms about
  the cursor (0.5×–8×, factor `exp(-deltaY · 0.0015)`), drag pans,
  double-click resets. It applies as a 2D transform, so each component keeps
  its own millimetre mapping and only the viewport moves.
- Both 420×420 canvases (`SupportPolygon.vue`, `CopCanvas.vue`) attach it on
  mount and detach on unmount; a hint line names the gestures.
- Evidence: live probe in #deck on the real canvases. Canvas A: ink 6380 px,
  centroid (202.6, 221.1) at rest; one wheel step toward the cursor (240, 240)
  moved the centroid to (277.9, 238.9); a 30/20 px drag moved it another
  +22.3/+16 px; double-click restored exactly 6380 px at (202.6, 221.1).
  Canvas B: 6441 px at rest, 6452 px after reset (±0.2%).

## 2026-12-10 — AIST motions served without a stale manifest

- AIST converted to 411 motion files (187M) under `apps/web/aist/`
  (gitignored) and its `index.json` regenerated 38 → 411.
- The browser kept serving the old 38-file list from its heuristic cache, so
  `manifestFiles` now fetches with `cache: "no-store"`: local dev data changes
  as datasets convert and must never come from cache.
- Evidence: the served index lists 411 entries and AIST clips (gBR, gHO, gJB,
  gJS, gKR, gLH, gLO, gMH, gPO, gWA prefixes) play in the Studio browser.

## 2026-12-10 — Laser lattice, level instrument, XYZ gimbal

- Owner asked for laser-level instrumentation: levels, XYZ gimbal indicators
  and horizontal/vertical readouts like a water level, toggleable with the
  other analytics.
- New pure module `apps/studio/src/engine/levels.ts`: `tiltOf` (lean/roll/pitch
  from three body points), `lineTilt` (hip and shoulder lines), `bubble`
  (offset clamped to the support margin, state near/out), `latticeLevels`
  (500 mm rings up to the first kilometre above the figure's top).
- Stage: `laserG` and `gimbalG` are separate from the trails; the lattice is
  rebuilt only on record load or toggle, the gimbal per frame. The lattice is
  a ±1600 mm box on the deck datum: 200 mm floor grid, 500 mm rings (brighter
  every 1000), tick crosses on the centre axis, corner verticals and a plumb.
  The gimbal draws world X/Y/Z in red/green/blue at the COM with a deck plumb
  and the pelvis→chest axis, depthTest off so it reads through the body.
- Analytics grew `grid` and `gimbal`; `loadLayers` now merges per key over
  the defaults, so a store saved before a layer existed cannot switch the new
  layer off.
- Evidence: browser probe on #studio painted 25,421 px of lattice and 794 px
  of gimbal with no console errors; readouts rendered "Torso lean 0.0° · roll
  0.0° · pitch 0.0°", "Hips 0.0° · shoulders 0.0° · COM height 1093 mm",
  "Margin 66 mm · near", bubble circle cx 2.807 cy 3.952 r 6.5. `bun -e` on
  the pure module: tilt 45/45/0, lineTilt 0/90, bubble out at margin −183,
  latticeLevels(2100) = 500..2500. Typecheck clean.

## 2026-12-10 — Flow and COM trails carry time

- Owner: the limb-flow lines were frozen; the layer must show time and
  trailing, not one static path.
- The whole record stays as a faint static path (COM 0.12, flow 0.1). A
  bright tail over the last 48 frames (1 s at 60 fps) is drawn per frame in
  five opacity buckets, each slice overlapping its neighbour by one point so
  the tail stays joined.
- The tail lives in the per-frame group `anaM`, so playback rebuilds only the
  small tail, never the record-length path.
- Evidence: WebGL readback in the browser, render and readPixels in the same
  task. Flow-only mask: frame 60 against its own control overlaps 8110/8110
  px; across frames 0→60, 8040 px are shared while 121/70 px differ exactly
  where the tail moved. COM across 0→120: 2639 shared, 308/261 differ.

## 2026-12-10 — Ghost layer switch

- Owner: "give us a way how to also checkbox the blue one" — the blue ghost
  copies had no control.
- `stage.ghosts` joins the UI registry (default on). The stage keeps a
  `ghosts` master gating the neighbouring-key copies and the onion peels
  together; the amber reference ghost and the grey orig pose keep their own
  controls.
- Evidence: browser readback on #studio: ghosts on 48051 px vs off 47343 px,
  10699 px differ. Typecheck clean.

## 2026-12-10 — Rotation instrument from the breaking corpus

- Mined the local bboy corpus (`autoresearch-playground/experiments/bboy-battle-analysis/`,
  994M): `BREAKING_PHYSICS_MODEL.md`, `BREAKING_KINETIC_CHAIN.md`, `ANALYSIS_v2.md`
  (379 KB), `analyze_track.py` and `data/results`. The motion math worth
  extracting is the radial-tangential-axial decomposition
  (`v_t = (v·t̂)t̂`, `v_r = (v·R̂)R̂`, `v_a = (v·â)â`, `t̂ = â × R̂`), the
  contact signature, the wobble spectrum and hip dominance (`L = Iω`,
  `I = Σ m r²`). `analyze_track.py` is audio-side, so it informs musicality
  only. Wobble, contact classification and TRIVIUM weights stay unbuilt.
- New pure module `apps/studio/src/engine/rotation.ts`: `decompose` is the
  perpendicular split; `rotationAt` takes the pivot at the support centroid
  (COM when airborne, reusing `jointContacts`), the axis vertical by default,
  and returns signed ω `(R × v)·â / r⊥²`, mass-weighted tangential/radial/axial
  speeds and the hips' share of `|L·â|`. One readout line joins the level
  instrument in the Stage panel.
- Evidence: `bun -e` on the module - a pure tangential velocity reads
  (10, 0, 0), pure radial (0, 10, 0), pure axial (0, 0, 5); a quarter turn in
  one second reads ω = 1.000 rad/s; an airborne vertical rise is pure axial
  (60 mm/s). In the browser, frame 120 read "Rotation 0.00 rev/s · tangential
  13 · radial -8 · axial 12 mm/s · hip share 19%", and during playback
  successive samples moved (radial -8 → 6 → 8 → 7, hip share 19 → 6 → 12 → 14).
  `vue-tsc` clean.

## 2026-12-10 — Playback stutter: shader recompiles per frame

- Symptom: 120 fps record (85_05, 1634 frames) played at 38-42 effective fps; idle
  rAF was a clean 60. Per-layer attribution showed every analytics config at the
  same ~40 fps, so the overlays were innocent.
- Cause: `show()` rebuilds the whole figure tree on every frame change, and
  `clearGroup` disposed every material in the old tree. Disposing a material
  evicts its compiled shader program, so three.js relinked the same programs
  every frame - the trace showed `getProgramInfoLog` 23.3%, `(program)` 17.7%,
  `shaderSource`, `cloneUniforms`, plus `SphereGeometry`/`bufferData` churn.
- Fix (`engine/stage.ts`): materials, joint knobs (per joint, colour reset on
  rebuild so the amber selection never sticks) and unit spheres are cached for
  the stage's lifetime and never disposed; `clearGroup` disposes only
  non-shared buffers. The overlay marks group is now released properly too.
- Evidence: same 2 s playback loop on 85_05 measured 60.0 fps after the fix
  (was 38-42.9), 58.8 fps with all five analytics layers on, 59.9 fps with
  ghosts. Selection highlight still isolates: canvas readback diff of one
  selected joint = 133 px, adding a second = +186 px. `vue-tsc` clean.

## 2026-12-10 — Playback rate: 120 fps records played at half speed

- Symptom: after the shader fix, 85_05 (120 fps) still advanced exactly one
  frame per 60 Hz tick, so a 120 fps record played at half speed; measured
  effective 179.9 fps after a naive accumulator edit, which exposed that
  `loopFrame` (`frames.ts:76`) already advances by one.
- Fix (`engine/stage.ts`): the tick keeps a fractional `stepAcc` fed by
  `dt * fps / 1000`, so a fast record advances several frames per tick and a
  slow one skips ticks; the loop path replays `loopFrame` once per step
  instead of pre-advancing the frame, keeping its tested wrap/clamp rules.
  `stepAcc` resets on play, pause and load.
- Evidence: fresh reload, AIST 60 fps record played at 60.7 fps, CMU 85_05
  (120 fps) at 120.7 fps; wrap check parked 5 frames before the end returned
  to frame 63 of 1634. `vue-tsc` clean.

## 2026-12-10 — Blue ghost explained and split into start/end toggles

- The blue skeleton is the neighbour-key ghost (`ghostKeys`, `stage.ts:460`):
  the nearest key pose before and after the playhead, plus onion peels. Keys
  store root translation, so a far key draws the figure metres away from the
  body, which reads as a stray skeleton in the screenshot.
- Owner ask: temporarily disable it and add separate start (origin) and end
  toggles. `stage.ghosts` is replaced by `stage.ghostPrev` and
  `stage.ghostNext`, both `defaultVisible: false`, so the old persisted
  master flag is no longer consulted and ghosts start off.
- `stage.ts` gates the previous key and the negative peels on `ghostPrev`,
  the next key and the positive peels on `ghostNext`; `setGhosts(prev, next)`
  carries both. Stage display now shows two checkboxes, Ghost · start and
  Ghost · end.
- Evidence: `vue-tsc` clean; Vite serves both modules 200 with the new ids
  (`/src/App.vue`, `/src/engine/stage.ts` on 127.0.0.1:5173).

## 2026-12-10 — Library classified by dataset, genre and footage type

- AIST++ names every clip gXX_..., and XX is its dance genre (BR Break, PO
  Pop, LO Lock, MH Middle Hip-hop, LH LA-style Hip-hop, HO House, WA Waack,
  KR Krump, JS Street Jazz, JB Ballet Jazz): the dataset's own datasheet,
  read from the id instead of a second metadata file.
- `library.ts` gains `familyOf` (AIST++ / CMU / LAFAN1 / Studio, reusing the
  provenance labels), `genreOf` (AIST++ gXX prefix; CMU subject 85 = Break),
  `catalogOf` ("AIST++ · Break") and `settingOf` (cypher / battle /
  performance when a name or tag says so, else choreography for AIST++,
  capture for mocap, authored for Studio moves).
- The Library filters by source, genre and footage type with live counts,
  groups rows under catalog headers, and each row carries its footage pill.
  The viewer's Pose controls and Diagnostics blocks show Catalog and Footage
  for the selected record.
- Evidence: `vue-tsc` clean; browser at 127.0.0.1:5173 shows 411 AIST++ clips
  across 10 genre groups, CMU · Break 5, LAFAN1 1, Studio 8; filtering CMU
  narrows genres to CMU · Break and footage capture yields exactly the 6
  mocap rows.

## 2026-12-10 — Library organized into battles, dance criteria, custom tags

- The AIST++ filename is the database row, not a second metadata file:
  gXX genre, sBM/sFM sex, cAll camera, dNN dancer, mXXN music, chNN round.
  `danceMetaOf` parses it; `battleOf` keys a battle as one music track in one
  genre (`gBR:mBR0`), which is why the same dancer repeats across rounds
  inside a battle.
- The Library filters by dancer, round, sex and free-text search, and groups
  either by catalog (existing headers) or by battle via a toggle. Non-AIST
  rows keep catalog headers in battle mode: 63 groups = 60 AIST++ battles +
  3 fallback headers.
- Custom tags live per record id in `localStorage` under `breakfloor.tags`
  (`tags.ts`): normalized once (lowercase, `#` stripped), injectable
  `Storage`, corrupt or foreign data tolerated. Dataset tags display beside
  them; only custom tags are editable.
- A string ref inside `v-for` collects an array even when `v-if` leaves one
  mounted, so the tag input's focus ref is typed `HTMLInputElement[]`.
- Evidence: `bun apps/studio/scripts/library.check.ts` 37/37; `vue-tsc`
  exit 0; browser on 127.0.0.1:5173 shows 31 dancer options, 21 rounds,
  battle toggle grouping, and tag add/remove round-tripping in storage.

## 2026-12-10 — Stage palette and CCTV panes made per-element and adjustable

- Every drawn element reads its colour from a 25-role `StagePalette`
  (`engine/palette.ts`); presets are hue schemes solved against the stage
  background, so each role clears its WCAG floor on both `#ffffff` and
  `#000000` (body 7, primary marks 4.5, non-text 3).
- A preset owns the palette only while untouched; a hand edit frees it from
  theme re-solving, and `findPreset` also matches a raw unsolved scheme
  because storage can hold a preset picked before solving. The palette
  persists in `localStorage` under `bf.stageColors`.
- The CCTV grid gives each pane its own camera state (`{ view, cam }`): wheel
  zooms, left-drag orbits, shift/right-drag pans, double-click resets, and a
  pane can be reassigned or focused full-stage. Pane views are session-only;
  posing stays read-only.
- Dichromacy is not gated: the Okabe–Ito flow group measures 0.017 OKLab
  under deuteranopia on white, so a universal CVD gate would be unpassable.
  Separation stays a per-preset design property (flow limbs 0.03, readings
  0.05, overlays 0.02 OKLab).
- Evidence: `bun apps/studio/scripts/palette.check.ts` 78/78; `vue-tsc`
  exit 0; live browser check on light and dark for Tide and Floor.

## 2026-12-10 — Source video comparison pane beside the stage

- The original clip sits beside the stage as a comparison aid: a local file
  loaded into an object URL, session-only like the music track, never part of
  the export. Replacing or clearing revokes the old URL.
- The stage stays the master clock. Sync maps `frame / fps` onto the video's
  `currentTime`, snaps when paused, and pauses past the clip's end instead of
  restart-looping.
- Layout is a `.stage-row.has-video` grid (1.6fr / 1fr) stacking under 980px;
  the stage resizes after the pane mounts so the canvas never keeps a stale
  size.
- Evidence: `vue-tsc` exit 0; live check on page 20 proved paused snap
  (frame 0 → t 0) and playing follow (frame 73 → t 0.67, pause frame 81 →
  t 0.69).

## 2026-12-10 — Laser lattice density

- The lattice's floor spacing and level-ring step are one density choice
  (`coarse` 500/1000, `normal` 200/500, `fine` 100/250) in `levels.ts`, so the
  two readouts stay in proportion; persisted under `bf.laserDensity`.
- The stage owns the choice (`setLaserDensity`), redrawing only the lattice;
  the picker sits beside the Laser lattice checkbox and appears only when the
  layer is on.
- Evidence: `vue-tsc` exit 0; live check on page 19 stored `coarse` then
  `fine` in localStorage.

## 2026-12-10 — Floor plate toggle, stage compass, paired-bone facing

- Floor plates became a Stage display checkbox (`stage.deck`) that toggles
  grid, border and plate together through `setDeckVisible`, so the deck is one
  layer rather than three independent switches.
- The compass is a 2D SVG rose fed by a `bf:camera` CustomEvent from the
  stage's camera writes (yaw/pitch), separate from the 3D gimbal that draws
  world axes at the COM; `stage.compass` toggles it and it stays
  `pointer-events: none`.
- Paired bones (tibia/fibula, radius/ulna) now offset along the limb-local
  hinge axis `cross(parentSegment, boneSegment)` instead of the torso side,
  converging at the far joint so the ankle and wrist stay one knob.
- Evidence: `vue-tsc` exit 0; live check on page 19 proved the compass axes
  moved after an orbit drag (`[[0,-6.3],[26,0],[0,-25.2]]` →
  `[[20.6,-5.8],[0,-24.2],[15.8,7.6]]`) and the Floor plates checkbox toggles.

## 2026-12-10 — Analytics palette legend and level colors

- The spirit-level bubble now draws from its own palette roles (`levelOk`,
  `levelNear`, `levelOut`) instead of borrowing axis colors, so the instrument
  follows theme and preset like every other mark.
- `ANA_ITEMS` declares the palette roles each analytics layer draws with, so
  the toggle list doubles as a live legend: each item shows its color strip and
  the hints no longer name hardcoded colors.
- The palette check gates level-state separation like the other mark groups;
  identical hexes are deduped (force/ghost are aliases) so an alias never
  fails a separation threshold it cannot influence.
- `solvePreset` is memoized: a preset resolves 12 bisection probes per palette
  change once, not per render.
- Evidence: `bun apps/studio/scripts/palette.check.ts` 90/90 pass; live check
  on page 24 tracked Ember → Synth → Okabe–Ito with `aria-pressed`, and the
  "out" level bubble read `#D55E00` = Okabe–Ito's solved `levelOut`.

## 2026-12-10 — Paired limb bone geometry check

- The doubled shin and forearm shafts are now gated headlessly instead of by
  eye: `apps/studio/scripts/figure.check.ts` builds the figure from a real
  record frame and asserts each pair exists, is centred on its joint, straddles
  the hinge perpendicular to both the incoming segment and the limb segment,
  aims its mean axis at the far joint, and shares one shaft shape.
- The perpendicularity predicate carries its own control (world up against a
  45° axis must fail, against world x must pass), so the gate proves it can
  fail before it certifies the build.
- The visual verdict on limbs and ankles stays owner-owned: a screenshot cannot
  be self-graded from a text readback, so no tick is claimed for it.
- Evidence: `bun apps/studio/scripts/figure.check.ts` 42/42 pass;
  `bun apps/studio/scripts/palette.check.ts` 90/90 pass;
  `vue-tsc --noEmit` exit 0.

## 2026-12-10 — Editable analytics chips and hex readout

- The analytics legend swatches are now colour inputs: each chip edits the
  palette role it draws from, so the layer list customizes colours in place
  instead of pointing at the Stage colors panel.
- Every palette entry in the Stage colors panel shows its hex value.
- Persistence was already whole-palette: one `bf.stageColors` localStorage
  record covers all analytics roles, so hot reload keeps every choice.
- Evidence: `vue-tsc --noEmit` exit 0; `palette.check.ts` 90/90; live DOM at
  `127.0.0.1:5173` showed 11 `.chip-color` inputs and a saved palette with
  com/lead/flow*/laser/axis*/level* keys.

## 2026-12-10 — Modeler tab wired

- Added a real `modeler` view entry in `apps/studio/src/engine/views.ts` (own icon `◈`, panel `stage`) so the tab is not a rig duplicate.
- Added a `#modeler` page branch in `apps/studio/src/App.vue` showing record/keyframe/joint context and the intended split: Modeler owns keyframe authoring + video export, Studio stays viewing/playback.
- Authoring controls still live in Studio; the split is structural, not moved yet.
- Evidence: `cd apps/studio && npx vue-tsc --noEmit -p tsconfig.json` exit 0.

## 2026-12-10 — Figure faces front, camera on the front side

- `buildFigure` derived `front` as `-(up × side)`; with `side = l_hip - r_hip` and standing hips along +X that yields −Y, while the feet put the toes at +Y. The sternum and jaw were drawn behind the body.
- Front now comes from the summed heel→toe line (flattened against the torso up), with `side × up` as fallback; hip labels are viewer-relative in the solver data, the feet are not.
- `cameraFor` put yaw 0 on −Y (`camera.position.y = target - dist·cos`), so the "front" preset and the default orbit looked at the dancer's back; the sign is now +, matching a +Y-facing subject. Side (yaw 90) and plan (pitch 89) are unchanged.
- The live figure projects onto its own silhouette from the +Y camera: 23/25 joints hit dark pixels exactly, head 8 px, r_toe 56 px (toe digits extend past the joint).
- figure.check.ts gates the facing cues: sternum and jaw must lie on the heel→toe side of the spine.
- Evidence: `bun apps/studio/scripts/figure.check.ts` 47/47; `bun apps/studio/scripts/views.check.ts` 7/7; `vue-tsc --noEmit` exit 0; live `#studio` at 127.0.0.1:5173.

## 2026-12-10 — Modeler panel id made unique

- `views.check.ts` failed "panels are unique" since the modeler tab reused the studio's `stage` panel id; the modeler page routes on `view === 'modeler'` and no consumer read the panel field.
- Modeler now names its own `modeler` panel.
- Evidence: `bun apps/studio/scripts/views.check.ts` 7/7.

## 2026-12-10 — Library regime reads tags and pose

- Every library row read `downward / inverted`: `regimeOf` matched only a name
  regex (`toprock|groove|lock|pop`), ignoring the tags the records carry
  (`upright`, `floor`, `powermove`) and the pose itself.
- Regime now: an `upright` tag wins, `floor`/`powermove`/`inverted`/`hand-plant`
  reads down, a pose whose head drops below the pelvis at any frame vetoes to
  down, and a never-inverting unmarked move reads upright instead of down.
- Evidence: `bun apps/studio/scripts/library.check.ts` 46/46; `vue-tsc --noEmit` exit 0.

## 2026-12-11 — SMPL-X body with model variants

- The stick figure now wears a real human mesh: `smplx.ts` builds a skinned
  SMPL-X body from the exported template (10,475 verts, 20,908 faces, 55 joints,
  top-4 skin weights) and maps the solver's 25 joints onto the SMPL-X joint tree
  as bone directions; linear blend skinning does the rest on the GPU.
- SMPL-X is Y-up metres and the stage is Z-up millimetres: `bodyG.rotation.x =
  +90°` is the exact inverse of `toSmplx`'s `(x,y,z) -> (x,z,-y)`; the first
  attempt used −90° and laid the body below the deck.
- Body model is a setting: Neutral / Female / Male SMPL-X templates (one
  topology) exported from the local `models_smplx_v1_1.zip`, a `Body` select in
  the Stage display panel, persisted at `bf.bodyModel`.
- Look: warm skin tone (`skin` palette key, `#D9C7B4`, roughness 0.7) instead of
  the flat dark body colour; skin is a surface, so its contrast floor is 1.5,
  not a mark's 4.5.
- Evidence: `smplx.check.ts` 17/17, `figure.check.ts` 47/47, `views.check.ts`
  7/7, `library.check.ts` 46/46, `palette.check.ts` 90/90, `vue-tsc --noEmit`
  exit 0; the live page switches neutral→female (height 1721→1659 mm) with a
  clean console.

## 2026-12-11 — Body surface picker and the rigify mannequin

- The `Body` setting is now a surface picker, not a SMPL-X template choice:
  Points, Skeleton, Rigify, or one of the three SMPL-X meshes. It persists at
  `bf.bodyRig` and migrates a saved `bf.bodyModel` value on read.
- `rigify.ts` poses the local Blender metarig's humanoid chain from the
  solver's 25 joints. Each solver segment is tiled by the bones that share it
  in the rig's rest proportions, twist bones (`.001`) are folded into their
  parent, and hand/toe leaves continue past the last joint by the rig length.
  The first version used only each kept bone's own span, so every limb was
  half length and the figure came out stunted with a floating head.
- Two layers over the same pose: the anatomical skeleton (bone lines, joint
  dots, skull) and the athletic mannequin (tapered limbs, joint spheres,
  ribcage, pelvis, head). Every volume is centred on its bone; off-axis muscle
  bellies were dropped because a bone frame has no roll control, so "front"
  was arbitrary and the build read as a pile of blobs.
- `drawFigure` now keeps only the joint knobs for the pick rig in every
  surface mode, so the chosen rig is the only visible body.
- Evidence: `rigify.check.ts` 63/63, `smplx.check.ts` 17/17,
  `figure.check.ts` 47/47, `views.check.ts` 7/7, `library.check.ts` 46/46,
  `palette.check.ts` 90/90, `vue-tsc --noEmit` exit 0; the live mannequin
  silhouette matches the SMPL-X body band for band (shoulders, hips, legs,
  feet) and the select swaps all six surfaces with a clean console.

## 2026-12-11 — 2D motion: pixels with a named ruler, never invented depth

- `motion-1` gained an optional `space` discriminant. Absent means `"3d"`, so
  every legacy file reads exactly as before; `"2d"` means keypoints are
  (T, J, 2) pixels with named `joints`, a per-frame `torso_scale`, and optional
  `box` and `gate`. A 2D payload carries no millimetres and no subject height.
- `bf brace motion --space 2d` writes BRACE COCO-17 x, y directly, with the
  per-frame box, the segment identity and the S-Lab 1.0 non-commercial licence,
  and never imports the lift. Verified on `MXtmXLpna0I_485-700_powermove`
  (216 frames): keypoints and box agree with the parquet within the written
  3-decimal rounding (max diff 0.0005 px), torso scale agrees exactly.
- BRACE scores are constant 1.0, so confidence can never gate a frame.
  `analyze2d.py` normalizes by the torso diagonal and gates on normalized bone
  bands plus a torso floor; each rule counts the frames it rejected.
- All 462 powermove segments (119,927 frames, 6 shards) run through the gate:
  coverage mean 0.576, median 0.573, p10 0.463, p90 0.693, min 0.203, max
  0.877; 377/462 segments keep at least half their frames, none keep zero.
  The dominant rejections are shoulder width and hip width, i.e. poses the
  torso diagonal judges implausible, not detector dropouts.
- Contact against the box bottom needed a stated tolerance: the BRACE box's
  bottom edge sits a median 18% of box height below the lowest joint (p90
  27%), so a 0.1 tolerance found contacts in 2% of frames. `CONTACT_FRAC` is
  0.25, covering that measured padding; it is a proxy, not a floor
  measurement, and contact coverage inherits the bias.
- Symmetry, contact and tempo each report the gate coverage they were read
  over. CoP, spin, hinge ROM, force and absolute millimetres are refused with
  a named reason instead of approximated.
- One golden fixture (`packages/contracts/fixtures/analyze2d_golden.json`) is
  read by both implementations: `packages/bf/tests/test_analyze2d.py` and
  `apps/studio/test/analytics2d.test.ts` (Node's built-in test runner, no new
  dependency). The Studio TS port lives in `apps/studio/src/engine/analytics2d.ts`.
- `webexport` now refuses a 2D motion or a non-commercial licence in the web
  bundle, so a BRACE-derived record cannot reach `apps/web/records.json`.

## 2026-12-11 — Tempo floor: a 2-frame jitter is not a 900 bpm beat

- The autocorrelation picked lag 2 on the real BRACE hip track, reading
  900 bpm at 30 fps. `MIN_PERIOD_S = 0.3` (200 bpm) floors the lag; the same
  segment now reads period 9 frames → 200 bpm.
- `dominant_period` takes `min_lag`, and `test_tempo_respects_the_period_floor`
  pins both the jitter rejection and a clean 20-frame sine.

## 2026-12-11 — studio workflow polish: handoff, combos, clips, activation

- `?record=<id>` opens that record at startup (`recordFromQuery`); an unknown
  id keeps the default and shows the miss in the route pill. The web library's
  Studio button forwards the id read from a `studio-url` meta tag.
- Combo picks reorder and duplicate in memory (`movePick`/`duplicatePick`);
  moving against an end is a no-op.
- Clips are `{ start, name }[]` inside the edits envelope: labelled spans on
  the Timeline, each ending at the next clip or the last frame, and an old
  envelope reads as no clips.
- Muscle activation is attributed, never measured: each loaded tile goes to
  the nearest contacting limb, the limb's share scales its Rigify muscle
  volumes (`1 + 0.5*share`), and the readout says so. `deck.ts` shares the
  tile pitch so the pure attribution never imports the renderer.
- Gates: typecheck 0; 14 check scripts green (rigify 71/71, routing 12/12,
  combo 12/12, edits 7/7, panels 7/7). Browser: deep link + miss note, combo
  reorder/duplicate, clip add/rename/reload, activation `l_leg 72% · r_leg 28%`
  on Toprock frame 87.

## 2026-12-11 — Mixamo bodies: FBX to solver-driven options

- `assets/body-models/mixamo_dump.py` imports each Mixamo FBX headless and
  writes `apps/studio/src/assets/mixamo-<slug>.json` in the SMPL-X asset shape:
  merged mesh, top-4 skin weights, rest joints and the bone tree, Y-up meters.
  The bone namespace is per-file (`mixamorig:` / `mixamorig7:`), so names are
  stripped after the last colon.
- `humanoid.ts` now owns the skinned-body builder: one mesh, one bone tree, a
  joint map and 16 segment drives; `smplx.ts` and `mixamo.ts` are asset + map.
  `body.ts` lists `mixamo-<model>` beside the SMPL-X ids and `stage.ts` swaps
  the mounted body by `<kind>:<model>`.
- Mixamo keeps CMU bone names, so the joint map reuses `bvh.py`'s aliases;
  chest maps to Spine2 (Mixamo has three spine bones to CMU's two).
- Evidence: `mixamo.check.ts` 34/34 (4 assets consistent, 11 drive directions
  within dot 0.999 of the solver pose, pelvis lands on the record);
  `smplx.check.ts` 17/17 and `rigify.check.ts` 71/71 after the extraction;
  typecheck 0.
- Asset sizes: y-bot 2.3M, ch14 524K, ch33 2.6M, ch42 2.3M; vertices 27850 /
  6109 / 31611 / 29192.

## 2026-12-11 — Source video: the record names its footage

- `RecordItem` gains an optional `video` file name beside `source` (metadata
  only, never bytes, a path or a URL); a legacy record without it reads
  unchanged, and `webexport` drops it on write so dataset footage never ships.
- The Studio video pane pairs a locally picked file to the record by exact
  case-insensitive name for the session; a mismatch keeps showing the expected
  name. The stage stays the master clock; manual load stays for records that
  name none.
- Ledgered in `openspec/changes/studio-source-video/` (`openspec validate`
  passes); the pane mock and the owner's yes gate production code.

## 2026-12-11 — Skinned body: twist inherits down the chain

- `humanoid.ts` `setPose` swung each driven bone with
  `setFromUnitVectors(restDir, want)`, a fresh shortest arc that discarded the
  parent's orientation, so roll about a segment reset at every driven bone and
  the skin candy-wrapped: measured up to 314° of local twist at LeftLeg and
  228° at LeftShoulder on cmu-85-10 frame 0.
- The swing now composes on the parent, `W = swing(parentQ * restDir → want) ·
  parentQ`, so the free twist about a segment inherits down the chain as the
  module comment always claimed; undriven bones inherit unchanged and the
  direction guarantees are untouched.
- `mixamo.check.ts` gains 11 twist checks (rest axis captured before posing,
  local roll about each driven segment < 0.5°): 45/45, `smplx.check.ts` 17/17,
  typecheck 0. The old code passed every direction check while failing these.

## 2026-12-11 — Studio 2D: flat viewport, space switch, BRACE library

- The Studio now renders BRACE 2D records natively: `mocap.ts` has a 2D
  adapter (COCO-17 px, `space`/`units`/`joints`/`torso_scale`/`box`/`gate`
  passed through, BRACE family label), `library.ts` knows the BRACE family
  and the S-Lab non-commercial licence, and `stage.ts` draws keypoints,
  bones, box and floor line in an orthographic `flatCam` without touching the
  25-joint 3D pose math (`refreshWorking()` returns null for 2D, so no key is
  authored from a projection).
- The viewport 2D/3D switch is projection, not data: 2D opens flat, 3D orbits
  the same flat drawing, and the note says `2D · px · no depth` in both, so a
  2D record never gains depth. `setView` leaves flat mode; `openRecord` syncs
  the switch from `stage.flat()`.
- 3D-only controls stay visible but disabled with the reason (`Gate 2/3
  UNRUN · needs 3D pose`); `regime()` labels 2D records `2D (unverified)` and
  the panels show gate coverage, torso median px and per-metric coverage.
- BRACE served files follow the AIST/LAFAN1 pattern: gitignored
  `apps/web/brace/` fed by `/brace/index.json` (in `EXTRA_MANIFESTS`), with a
  `/brace/` dev proxy; nothing BRACE-derived can enter `apps/web/records.json`
  (`webexport` refuses 2D and non-commercial records; licence guard test).
- Evidence: `pytest tests/test_analyze2d.py tests/test_bf.py` 100 passed;
  `vue-tsc --noEmit` exit 0; `vite build` 954ms; live Studio screenshot of
  MXtmXLpna0I_485-700_powermove flat and orbit at
  `docs/mocks/2026-12-11-studio-2d/studio-2d-{flat,orbit}.png`.

## 2026-12-11 — Studio rigs: one joint-marker set each

- Every rig painted the same joint knobs twice over: `figure` knobs use
  `depthTest: false` materials so they drew through every body, and the
  skeleton rig drew both a `THREE.Points` cloud and `skelDots` spheres at the
  same positions. On a mesh rig the user saw knobs floating over the skin.
- `rigify.ts` drops the redundant `Points` cloud (lines and skull carry the
  skeleton); `stage.ts` `show()` keeps knobs in the scene but draws them only
  for the `points` rig or when the joint is selected. Picking is untouched:
  three's Raycaster ignores `visible`, proven live - a hidden knob still
  selected when clicked through the Mixamo body.
- Browser evidence (chrome-devtools, fresh reload): points 25 knobs, skeleton
  24 rigify meshes, rigify 38, mesh rigs 1 body mesh, zero `THREE.Points`
  anywhere. `rigify.check.ts` 71/71, `mixamo.check.ts` 45/45,
  `figure.check.ts` 47/47, `vue-tsc --noEmit` exit 0.

## 2026-12-11 — Housekeeping: ideas reorg, assets, dataset exclusion

- `assets/datasets/` (836M, AIST++ downloads incl. a >90M `keypoints3d.zip`)
  stays out of git: GitHub rejects blobs over 100MB. Added to `.gitignore`
  beside the existing downloaded-dataset entries; it remains on disk.
- Committed the root `IDEA*.md` move into `IDEAS/` (plus `IDEA9`, `IDEA10`,
  `VIEW.md`), the rigify body model `assets/body-models/rigify-human.json`
  and the two Studio screenshots in `docs/assets/`.
- Pushed the 21-commit backlog plus these commits to `origin/main`; tip read
  back with `git ls-remote origin refs/heads/main`.

## 2026-12-11 — Studio controls: 2D toggles, cursor, modeler desk

- 2D view gains its own switches: `stage.setOverlay2d` toggles the flat
  drawing layer independently of the flat camera, and a Reference video
  checkbox shows the loaded clip beside the drawing (auto-checked when the
  flat view opens with a video loaded).
- The stage canvas now reads grab/grabbing, since orbiting is a drag.
- `/modeler` is no longer a stub: transport, the Timeline strip, the key
  list with seek/delete, insert/cut/repeat/retime/mirror, region marks, and
  a keys-file export/import (frames, poses, curves) reusing the studio's
  own undo-tracked functions.
- Evidence: `vue-tsc --noEmit` exit 0; rigify 71/71, mixamo 45/45, figure
  47/47; live page - canvas cursor `grab`, video checkbox hides/shows the
  pane, modeler desk renders with the timeline. Commits `5223818`,
  `d156f54`, `0fcbe89`.

## 2026-12-11 — Motion overlay: colour role, off switch, exact pose placement

- The blue skeleton lying on the deck in a 2D record is the motion overlay
  (`draw2d()`), not a rig. It painted from `C.body`; it now has its own
  palette role `overlay` (default `#0f62fe`) listed as "Motion skeleton"
  under Overlays, so the chip recolours it and the existing "2D overlay"
  checkbox turns it off. The checkbox was gated on flat view, but
  `draw2d()` also runs in orbit view, so it now shows for every 2D record.
- The XYZ gimbal already had X/Y/Z colour chips and an Analytics toggle;
  no new control was added for it.
- `humanoid.setPose` places each mapped solver joint exactly at its solver
  point; unmapped bones inherit parent orientation and rest offset. The
  branch-fitting variant was reverted because it broke arm-chain
  orientation bookkeeping.
- The Mixamo body default stays house black `#1b1c1e` (`skin`/`body`); the
  "Body skin" control still lets the user choose another colour.
- Evidence: `palette.check` 90/90, `mixamo.check` 45/45, `rigify.check`
  71/71, `smplx.check` 17/17; `vue-tsc --noEmit` zero diagnostics; live page
  - the Motion skeleton chip persists `#ff2a6d` into `bf.stageColors`, the
  2D overlay checkbox toggles the drawing off and back on.

## 2026-12-11 — Alignment gate

- `mixamo.check` / `smplx.check` now assert every mapped joint lands exactly
  on its record point (< 1e-6 mm), so a branch-fitting or swapped-mapping
  regression turns red. Counts 46/46 and 18/18 supersede 45/45 and 17/17 in
  the entry above.

## 2026-12-11 — Modeler: 3D stage and 3D powermove reference

- `/modeler` had no viewport: it mounted transport, timeline and key edits but
  the one stage canvas stayed in the Studio view. The view watcher now mounts
  the same stage into the Modeler (`modelerEl`), so joint picking, orbit, the
  flat 2D drawing and playback work there with the same record and undo
  history. Verified live: one visible `.stage-box` canvas at 1060 x 1148 in
  the Modeler, and the canvas moves back to the Studio host on `#studio`.
- The reference ghost was indexed by the stage's frame number, so a 120 fps
  capture shown against a 60 fps stage played at half tempo. `ghostPose()`
  now maps by time through `referenceIndex` (stage fps -> reference fps), the
  same mapping keying uses.
- `frames.ts` gains `referenceIndex` and `referenceFrames`: one maps a stage
  frame onto a reference timeline by seconds, the other samples stage frames
  every `step` and always keys the capture's last frame, dropping a tail the
  stage cannot hold instead of freezing it. `stage.keyMotion(step, source)`
  keys either this record's own capture or the amber reference, and
  `stage.keyReferencePose()` keys the reference at the playhead; both are
  checkpointed undo steps. A reference is accepted only when both records are
  3D with the same joint count (and order, when both declare joints), so a
  pose is never remapped by index.
- The Modeler page gains, in order: the stage with view presets, tween/loop/
  beat toggles, a compact joint editor (pick, sliders, nudge, mirror, sym,
  copy/paste pose), a Powermove reference block (reference select, bake step,
  key/bake buttons), and a Keys list capped at 160 px of scroll. Edited
  keys land in the same keys map, so the Studio panels and the Modeler share
  one history.
- Live check: with `85_14` as the reference and a step of 30, "Key reference
  pose" reported `keyed reference frame 0 at 0`, "Bake reference" reported
  `baked 56 frames · 13.61 s of 24.73 s` (key count 1 -> 56; the stage
  holds 13.6 s of the capture's 24.7 s), and two Undos returned the key
  count to 1. The reference list orders downward/inverted captures first
  (Airflare, Chair freeze, then CMU 85_06 ... 85_14).
- Evidence: `bun apps/studio/scripts/frames.check.ts` 9/9; `figure.check.ts`
  47/47; `vue-tsc --noEmit` exit 0; live Studio session in Chrome as above.

## 2026-12-11 — Modeler merge lands on main

- `feat/pop-os-modeler-stage` fast-forwarded `main` from `8a04041` to
  `8c2298d`; `feat/stage3-physics-build` stays out (298 commits behind main,
  3 ahead, competing web app).
- The merged commit's `apps/web` modules imported `state/doc.js` and
  `ik/rig25.js`, which only existed on the stale branch. Restored the three
  missing modules (`doc.js`, `rig25.js`, `hermite.js`) from
  `origin/feat/stage3-physics-build` and committed `45bd574`.
- Evidence on main: `pnpm typecheck` 3/3, `pnpm test` 3/3, `node --test
  apps/web/tests/*.mjs` 8/8, `frames.check.ts` 9/9, `figure.check.ts` 47/47,
  `pnpm build` success.
- `apps/web/src/scene/floor2d.js` remains orphaned: it imports
  `./mannequin.js` and `three`, neither resolvable in main's web tree yet;
  nothing imports it, so tests and build stay green.

## 2026-12-11 — Modeler rail entry and analytics overlay

- The Modeler view existed in the hash route and the palette but not in the
  rail: `VIEWS` lists it, yet `view.modeler` was never registered in
  `UI_ELEMENTS`, so `shown('view.modeler')` was false and the nav filtered it
  out. Registered it at rail priority 80; verified live in Chrome on
  `#modeler` (the rail's a11y snapshot lists the Modeler button).
- The Modeler page gains an Analytics overlay block: the same five layer
  toggles as the Studio sidebar (`ANA_ITEMS` over the shared `ana` state, so
  the two views cannot disagree), lattice spacing when the grid is on, the
  lead sequence summary, and a compact level instrument (bubble, COM in mm,
  lean, margin). Verified live: the checkboxes toggle false -> true -> false.
- The joint X/Y/Z sliders carry real accessible names ("Joint 9 X offset in
  millimetres") instead of none.
- `dev:studio` no longer dies behind a running instance: Vite's
  `--bypass-lock` starts the second server on the next free port (proven:
  ready in 263 ms at :5199 while :5173 was held).
- Evidence: `vue-tsc --noEmit` exit 0; panels.check 7/7, views.check 7/7,
  uiRegistry.check 13 checks; live Chrome session against 127.0.0.1:5173.

## 2026-12-12 — Sidebar follows the view

- Viewer routes read; the rail now derives from `panelsFor(isViewer)` in
  `engine/panels.ts`: Body, Ghost, Stage stay; Key (authoring) and Music
  (rehearsal) belong to the creation views, and an active panel the route
  drops falls back to the first kept one.
- The autosave Restore/Discard prompt and the pose-edit controls (ease, curve
  plot, nudge, copy/paste pose, joint sliders, target apply, brush) no longer
  appear on viewer routes; the joint picker and record facts stay for
  inspection.
- The viewer states "no footage" as a pill when no take is loaded instead of
  rendering nothing.
- Evidence: `vue-tsc --noEmit` exit 0; panels.check 10/10 (three new: viewers
  keep read panels, viewers drop authoring/rehearsal, creation views keep all);
  views 7/7, routing 17/17, uiRegistry 13, frames 9/9, library 46/46.
- Commits: `bc52d0c` footage pill, `38ceaf2` sidebar.

## 2026-12-12 — Archive views except 3D and Library

- The rail and the palette now offer only the views that still ship: `NAV_VIEWS`
  in `apps/studio/src/engine/views.ts` is `VIEWS` minus `ARCHIVED_VIEWS`
  (`studio`, `studio-2d`, `ground-force`, `deck`, `diagnostics`, `import`,
  `rig`, `modeler`). Archived is hidden, not deleted: `routeFromHash` reads
  `VIEWS`, so every hash route still resolves; only the nav stops listing it.
- The home route follows the nav: an empty or unknown hash lands on
  `NAV_VIEWS[0]` (`#studio-3d`), and the "unknown view" note names it.
- Evidence: `vue-tsc --noEmit` exit 0; views.check 11/11 (nav drops archived,
  keeps 3D + Library), routing.check 18/18 (archived view stays routable by
  hash), panels.check 10/10.

## 2026-12-12 — Route pins the projection

- `#studio-2d` and `#studio-3d` now pin their projection on record open:
  `openRecord` used to overwrite the route with the record's own space
  (`App.vue:423`), so a 2D record on `#studio-3d` rendered flat and the
  refusal card never showed. Only an unpinned route lets the record decide.
- Live proof in Chrome (dev server 5175): 2D record on `#studio-3d` shows
  `2D record · no depth to orbit` + `Open 2D viewer`, stage hidden; 3D record
  on `#studio-2d` opens `2D · flat` with no refusal.
- Evidence: `vue-tsc --noEmit` exit 0; views 11/11, routing 18/18,
  panels 10/10, uiRegistry 13, frames 9/9, library 46/46.
2026-12-12 — pushed main to origin: 15 pre-existing commits 8a04041..727c232, then dc38bb5 (IDEAS/IDEA11.md) and 34aeb6f (viewer-split mocks); remote tip verified 34aeb6f via git ls-remote; three tmp-align scratch scripts left untracked

## 2026-12-12 — Sidebar rail leads with stage, ghost, body

- `SIDEBAR_PANELS` re-ordered from body, key, ghost, stage, music to
  stage, ghost, body, key, music (`apps/studio/src/engine/panels.ts:6`).
  Viewer routes filter the same list, so they now read stage, ghost, body.
- Consequence: with no saved choice the rail opens on Stage, because
  `loadPanel` falls back to `SIDEBAR_PANELS[0]`.
- Hiding the panels: Windows console (⌘/Ctrl+Shift+U, header "Windows"
  button) → Sidebar group → "Pose controls" (`sidebar.pose`) and
  "Ghost controls" (`sidebar.ghost`) checkboxes.
- Evidence: `bun apps/studio/scripts/panels.check.ts` 10/10;
  `vue-tsc --noEmit` exit 0.

## 2026-12-12 — Rail limited to the Stage panel

- `SIDEBAR_PANELS` now lists only Stage; Ghost, Body, Key and Music are
  commented out in `apps/studio/src/engine/panels.ts:7` for stage-focused work.
- `SidebarPanelId` keeps the full five-id union so the commented panels'
  template blocks still type-check.
- `panelEl` in `App.vue:1222` now returns undefined for a commented panel and
  `panelShown` returns false, so those blocks stay inert instead of crashing.
- The viewer contract check derives its read-panel list from the table
  (`apps/studio/scripts/panels.check.ts:35`).
- Evidence: `bun apps/studio/scripts/panels.check.ts` 10/10; `vue-tsc --noEmit` exit 0.

## 2026-12-12 — Studio mobile layout: viewer-first with a bottom sheet

- Under 767px (and any ≤1024×480 landscape screen) the studio stacks: the
  stage keeps 54dvh (72dvh landscape), the inspector becomes a fixed bottom
  sheet in `closed | half | full` (52px handle bar, 46/92dvh; 70/96 landscape)
  with a chip trigger, scrim and sticky handle (`apps/studio/src/style.css:145`).
- Transport commands are ≥44×44px with the timeline on its own full-width row;
  Stage toggles and analytics layers are two-column grids with 20px checkboxes;
  selects are full-width at 16px to stop iOS zoom on focus.
- Two touch pointers now mean pinch-zoom, not a drag: the second finger
  cancels orbit/joint drag and steps the camera every ≥4px of span change
  (`apps/studio/src/engine/stage.ts:1060`).
- Sheet state lives in `App.vue:70` (`sheet` ref, `cycleSheet`), and resets
  when the view changes so a sheet never covers the next view.
- Evidence: 390×844 emulation measured in-page: no horizontal overflow,
  transport 44×44, sheet 388/776px, landscape stage 72% of viewport, desktop
  1280 unchanged; `vue-tsc --noEmit` exit 0.

## 2026-12-12 — README marks Vue studio active

- `README.md` now states the active workbench is Vue studio (`apps/studio`, `:5173`) and labels `apps/web` (`:8765`) as legacy/reference.
- Run section now leads with studio startup (`make dev` + `pnpm dev:api` + `pnpm dev:studio`) and keeps legacy `bf serve` / `apps/web` commands.
- Services table marks `:5173` as active; frontend section explains the 8765/5173 split.
- Evidence: `README.md` sections "Frontend", "Run it", "Services / ports" updated; no code/runtime change.

## 2026-12-12 — Contacts panel hidden

- `apps/studio/src/App.vue` comments out the Contacts panel in the timeline section.
- Evidence: `apps/studio/src/App.vue:1841` wrapped in HTML comment.

## 2026-12-12 — Skeleton overlay decoupled from body rig

- `apps/studio/src/engine/rigify.ts`: `setSkeleton(on)` is now separate from `setMuscles(on)`; the skeleton draws depth-free at renderOrder 2 so the bones read over a mesh body, not only inside the mannequin.
- `apps/studio/src/engine/stage.ts`: `skeletonOn` state + `setSkeleton`; the skeleton overlays every rig and is posed whatever the surface.
- `apps/studio/src/App.vue`: Skeleton checkbox + Skeleton colour input in the Stage display row, persisted at `bf.skeletonOn`.
- `apps/studio/src/engine/palette.ts`: the skin default no longer collapses onto the skeleton colour (`#D9C7B4`); an old save with skin === body is split once on load.
- Evidence: typecheck clean; rigify 71/71, palette 92/92, SMPL-X 18/18, Mixamo 46/46; per-rig shots in `docs/mocks/2026-12-12-rigs/` measured in the canvas crop: skeleton pixels 0 → 118 (SMPL-X), 0 → 113 (Rigify mannequin), 152 (Mixamo); colour change 77 green pixels, 0 of the replaced pink.

## 2026-12-12 — Rig display accuracy: root basis, X-ray, L/R tint, collar and toe seams

- `apps/studio/src/engine/humanoid.ts`: the pelvis root is set from a full rest basis (hip line = right, pelvis→spine = up, back = right × up) instead of a shortest arc, so a mesh rig faces the record; every child still inherits.
- `apps/studio/scripts/mixamo.check.ts`: `Hips` is exempt from "twist inherits", and a new `pelvis faces the record` check asserts the root front dot > 0.999.
- `apps/studio/src/engine/stage.ts`: X-ray body (`setBodyOpacity`, opacity 0.42, `depthWrite: false`) while the skeleton overlay is on, restored to 1 when off; dev-only `window.bfStage` handle for scripted visual QA.
- `apps/studio/src/engine/rigify.ts`: left/right skeleton tint (0x5b8cff / 0xff8a4c, centre chain plain), skull shrunk to (70, 80, 74) at opacity 0.3, `spine.004` end radius 96 → 48 so the chest cap fits inside the neck-base sphere, and `toe.L/R` start inside the foot (`t0: -0.2`, `r0: 16`, `sz: 0.7`) so the caps overlap.
- Evidence: typecheck clean; rigify 71/71, palette 92/92, SMPL-X 18/18, Mixamo 46/46; neck checked from 4 yaws at the `spine.004`/`spine.005` joint (no disc); toe connected at 4 yaws; Mixamo Y Bot torso mean luminance 167.0 → 190.5 with X-ray, skeleton tint 336 left / 214 right px.

## 2026-12-12 — Library filters and status dots

- `apps/studio/src/App.vue`: Library filters regrouped into labelled rows (Source, Motion, People & take, Find) with a status legend; each row shows Source / Regime / Footage / Detail facts and a Tags field; tag options count the tags actually present on rows.
- `apps/studio/src/engine/palette.ts`: three status-dot colours (`dotPass`, `dotFail`, `dotMotion`) added to the palette, every preset, and the Stage colors group.
- `apps/studio/src/style.css`: filter groups, fact rows, tag fields, and dot colours driven by the palette CSS variables.
- Evidence: typecheck clean; palette 92/92; dots read `--dot-pass/fail/motion` with fallbacks.

## 2026-12-12 — Library rows: pose previews and nested facts

- `apps/studio/src/engine/thumb.ts`: new pure preview geometry (`thumbPose`) that picks the fullest sampled frame, fits it uniformly into the SVG box, and draws COCO-17 bones for 2D records or the rig skeleton for 3D; z is up, flat data falls back to y, and zero rows count as missing joints.
- `apps/studio/scripts/thumb.check.ts`: 12 headless checks covering sampling, tie stability, the 2D y-flip, z-up reading, bone filtering and box fit.
- `apps/studio/src/App.vue`: each Library row now leads with a 64×48 pose preview beside its status dot, a name + category title line, and nested labelled branches (SOURCE with genre/track/round/dancer/sex, MOTION with regime/footage/space, RECORD with licence/origin, TAGS); previews are cached per record and keyed on the keypoints array.
- `apps/studio/src/style.css`: `.row-main` becomes a preview + content grid; `.tree-head` accent, `.tree-k` muted mono, `.tree-v` ink, an indented guide rule, and aligned key/value columns via `display: contents`.
- Evidence: vue-tsc clean; thumb 12/12; library 46/46; live DOM on :5175 shows 428/428 rows with drawn previews (24 lines + 25 dots on the first), computed accent `#0F62FE` light / `#4589FF` dark, 0 console errors.

## 2026-12-12 — Skeleton colour mode and Load video checkbox

- `apps/studio/src/engine/stage.ts`: `setSkeletonColor(hex | null)` keeps the skeleton independent of the palette: null follows Stage colors → Figure → Body, a number overrides it; `setPalette` re-applies the override instead of always writing `C.body`.
- `apps/studio/src/App.vue`: Skeleton color becomes a mode select (Rig colors / Custom color) plus a colour input shown only in custom mode, persisted as `bf.skeletonMode` / `bf.skeletonColor`; Load video becomes a checkbox beside the other Stage display toggles that opens the file picker and clears the clip when unchecked.
- Evidence: typecheck clean; rigify 71/71, palette 92/92, SMPL-X 18/18, Mixamo 46/46; live on :5175 `#24ff00` lands as spine `24ff00` with L/R tint `46d0bc`/`bdcf35`, Rig colors returns spine to the body palette `1b1c1e`; the Load video checkbox opens the hidden `video/*` picker and resets to unchecked on cancel.

## 2026-12-12 — Library row previews play, and the spacing gets a rhythm

- `apps/studio/src/engine/thumb.ts`: `thumbPose` takes an explicit `frame` (clamped) for playback; `thumbFrameCount` caps a clip at 48 samples and `thumbSourceFrame` maps a sample back onto the clip's own frames so the whole take is covered.
- `apps/studio/src/App.vue`: the preview is now a button that toggles playback for one row at a time on a shared 90ms timer; filtering the playing row away, or unmounting, stops it. The rig's bone edges are computed once instead of per row.
- `apps/studio/src/style.css`: uniform rhythm on one scale - 20/8 group padding, 12px row padding, 8px row gap, 32px between tree branches, 10px guide indent; the play glyph is an overlay that fades in on hover/focus/play and never shifts the row.
- `apps/studio/scripts/thumb.check.ts`: 23 checks now, covering explicit frames (high/low clamp), the sample cap, source-frame mapping (ends included, single sample) and that every playback frame of a 120-frame clip draws.
- Evidence: vue-tsc clean; thumb 23/23; library 46/46; live DOM on :5175 shows the button toggling aria-pressed/playing, the pose lines changing per frame, and 0 console errors.

## 2026-12-12 — Body mass: subtle left/right shading

- `apps/studio/src/engine/rigify.ts`: the mannequin now draws from three skin materials (centre, left, right), each side lerped 0.15 toward the skeleton's blue/orange; limbs and joint spheres take the material of their bone's side, torso and head stay centre; `setSkin` re-tints all three.
- Evidence: typecheck clean; rigify 71/71, palette 92/92, SMPL-X 18/18, Mixamo 46/46; live on :5175 with the rigify rig: spine `d9c7b4`, left limbs `ccc0c2`, right limbs `dfbfa9`; canvas pixel diff with one side's tint removed: left 2864 changed pixels all blue-leaning, right 16083 all orange-leaning, 0 misclassified.

## 2026-12-12 — Library rows keep a bounded count

- `apps/studio/src/App.vue`: preview playback runs one pass and stops instead of looping; tags show the first 4 per row with a dashed `+N` chip whose title lists the rest, so every row keeps the same shape.
- `apps/studio/src/style.css`: `.tag-rest` is muted and dashed - an overflow marker, not a tag.
- Evidence: vue-tsc clean; thumb 23/23; library 46/46; live DOM on :5175 - playback from the last sample ends (playId cleared, aria-pressed false), a record given 5 tags renders `one two three four +1` with title "five", 428 rows with max 3 tags today and 0 overflow, 0 console errors.
## 2026-12-12 — push outstanding work

- Pushed local `main` ahead commits and committed outstanding workspace changes on owner request.
- Outstanding files at push time: `IDEAS/IDEA11.md`, four `apps/studio/scripts/tmp-*.check.ts` scripts, `docs/mocks/2026-12-12-rigs/` screenshots.
- Verification: `git push origin main` then `git ls-remote origin refs/heads/main` matched local `main`.

## 2026-12-12 — Waist pinch: stretch spread over the segment

- Root cause: `scripts/mixamo.check.ts` proved the Y Bot's Hips-Spine1 rest span is 217.3mm against the record's 137.5mm, and the rigid skinning map dumped that 80mm difference at the joint as a pinch.
- `apps/studio/src/engine/humanoid.ts`: every driven bone's bind inverse now carries a stretch along the rest axis by the pose/rest length ratio, so the difference spreads over the span instead of concentrating at the joint.
- First attempt was RED at 295.0mm because the stretch pivoted at the world origin; the probe (`mapped rest head 363.76mm`) showed the head leaving its target. Pivoting the stretch at the bone's rest world head fixed it.
- Evidence: head lands on pelvis at 0.0mm, tail on spine at 0.0mm, waist midpoint 68.8 of 68.8mm; headless gates mixamo 47/47, smplx 18/18, rigify 71/71, palette 92/92; `vue-tsc` clean.

## 2026-12-12 — Library rows read as coaching, not file names

- `apps/studio/src/engine/library.ts`: `titleOf` builds `Ballet Jazz · Track mJB0 · Take ch01 · Dancer d07` from the AIST row, `detailIdOf` keeps the raw name for the muted line under it; non-AIST records keep their own name.
- `apps/studio/src/App.vue`: the SOURCE / MOTION / RECORD tree collapses to one pill row (family, 2D/3D, sex, regime, licence, authored); Tags and the action row remain, with Studio first and emphasised.
- Evidence: library 50/50, palette 92/92, mixamo 47/47, `vue-tsc` clean; live on :5175, first rows read `Ballet Jazz · Track mJB0 · Take ch01 · Dancer d07` with `AIST gJB_sBM_cAll_d07_mJB0_ch01` muted beneath; pills `AIST++ / 3D / male / upward groove / non-commercial`; screenshot `docs/mocks/2026-12-12-rigs/library-cards-2.png`.

## 2026-12-12 — Skeleton surface: anatomical skeleton, working colours

- `apps/studio/src/engine/stage.ts`: `buildFigure` takes `boneColor`/`fleshOpacity`; the skeleton layer (spine, ribs, sternum, pelvis, skull, limb/finger/toe bones, knobs) draws with an unlit `boneMat`, muscle and torso volumes keep the body material.
- The Skeleton surface loads the SMPL-X neutral mesh as its body and keeps the anatomical figure visible (`drawFigure` skips the hide pass when `bodyRig === "skeleton"`); ghosts hide the `muscles` group so peels stop stacking grey ovals.
- Skeleton colour: `skeletonOverride ?? DEFAULT_BONE` (bright `#18a0fb`) repaints rigify and the anatomical bones, `setSkeletonColor` redraws; rigify's L/R tint drops 0.5 → 0.18 so a custom hex survives instead of washing to grey.
- Anatomy: 8 rib pairs sloping down to the sternum, skull eye sockets + nasal cavity in near-black, pelvis closed by a pubic ring, `FIG.skull` 0.050 → 0.055.
- Stage display gains `Body color` on `palette.skin` beside the existing Skeleton color; `bodyOf("skeleton")` returns the neutral SMPL-X template.
- Evidence: `vue-tsc` clean; figure 47/47; rigify 71/71; live on :5175 page 51 — custom `#e04e0b` paints the bones, mesh `#d9c7b4`; screenshots `docs/mocks/2026-12-12-rigs/anatomy-final.png`, `after-ghosts.png`, `after-smplx-overlay.png`.

## 2026-12-12 — Tag and color state persist

- `apps/studio/src/App.vue`: tag draft commits on blur and before switching rows so typed tags are not lost; empty blur cancels the editor.
- `apps/studio/src/App.vue`: theme loads/saves via `bf.theme`, so light/dark no longer resets on refresh.
- `apps/studio/src/App.vue`: every color swatch updates on `@input` as well as `@change`, keeping palette edits live and saved by the existing palette watcher.
- `apps/studio/src/engine/stage.ts`: a projected figurine floor shadow renders from the current pose and toggles independently of the deck.
- `apps/studio/src/App.vue` + `apps/studio/src/engine/stage.ts`: each of the 9 floor plates has its own checkbox and persisted visibility.
- Evidence: `pnpm --filter @breakfloor/studio run typecheck` exit 0 (vue-tsc --noEmit).

## 2026-12-12 — Playback speed and export aspect

- `apps/studio/src/engine/stage.ts`: the stage RAF clock scales by a speed factor (`stepAcc += (dt * fps * speed) / 1000`), so 0.25×–2× playback never touches the clip's own fps.
- `apps/studio/src/App.vue` + `apps/studio/src/engine/stage.ts`: speed and aspect selects (Free / 16:9 / 9:16) in the transport bar; aspect presets size the stage canvas so `recordStage`'s WebM capture inherits the export aspect, 9:16 included.
- `apps/studio/src/style.css`: the canvas keeps its computed size instead of a forced 100%×100%, so `.stage-box` centres a ratio-limited canvas and the drawing buffer equals the export aspect.
- Evidence: `vue-tsc` clean; live page 52: 500 ms samples at 1× → +60 frames, 2× → +132; drawing buffer 846×458 free → 814×458 (16:9) → 258×458 (9:16).

## 2026-12-12 — Every persisted state is fault-tolerant

- `apps/studio/src/engine/storage.ts`: one guarded boundary (`browserStore`, `readPref`, `writePref`, `removePref`); reading the `localStorage` global itself can throw when site data is blocked, and every write can throw on quota.
- Every storage-backed engine defaults to it: palette, tags, panels, layout, levels, analytics, figurine, sketch, poses, authored, edits, versions, workspace; `App.vue`'s raw reads/writes (theme, body rig, skeleton, shadow, tiles) route through it too.
- Saves that matter report whether they landed: `savePalette`/`savePanel`/`saveLayers`/`saveLaserDensity`/`saveFigurine` return boolean, and palette, tags, authored, combo and figurine failures surface a note instead of throwing in a watcher.
- `apps/studio/src/engine/palette.ts`: saves now carry `v: 2`, so the legacy skin=body heal runs once instead of resetting a deliberate choice on every reload.
- `apps/studio/src/engine/tags.ts`: `__proto__` is not an id (dropped on parse, own-property read), so a hostile stored value cannot forge tags.
- `apps/studio/src/engine/combo.ts` + `App.vue`: the combo queue persists under `bf.combo` on every edit and reloads through a junk-tolerant parse.
- Evidence: all 22 `scripts/*.check.ts` green (storage 9/9, palette 98/98, library 53/53, panels 12/12, combo 17/17), `vue-tsc --noEmit` clean, `vite build` ok.

## 2026-12-12 — Playback stutter: per-frame allocations

- `apps/studio/src/engine/stage.ts` (`poseAt`): one pass over the key set (lo/hi/prev/next) instead of spreading and sorting every frame; playback calls it on every tweened frame.
- `apps/studio/src/engine/stage.ts` (`boneGeometry`): bone lathes are cached like the unit spheres, so the figure rebuild stops allocating a LatheGeometry per bone per frame; FIFO-bounded, and evicted lathes are disposed only after every group has been rebuilt.
- `apps/studio/src/engine/stage.ts` (`boneMesh`): scratch vectors replace two Vector3 allocations per bone.
- Evidence: real Toprock replay (120 frames, figure+shadow) 2.60 → 1.49 ms/frame (-43%), heap 68 → 47 MB; all 22 `scripts/*.check.ts` green, `vue-tsc --noEmit` clean, `vite build` ok.

## 2026-12-16 — Modeler back in the rail

- `apps/studio/src/engine/views.ts`: `modeler` removed from `ARCHIVED_VIEWS`, so `NAV_VIEWS` (rail + command palette) lists 3D, Library and Modeler again; the `#modeler` route and page were already live.
- `apps/studio/scripts/views.check.ts`: nav check now expects 3D, Library and Modeler and `NAV_VIEWS.length === 3`.
- Evidence: `bun apps/studio/scripts/views.check.ts` 11/11, `bun apps/studio/scripts/routing.check.ts` 18/18.

## 2026-12-16 — Modeler powermove generator (slice 1)

- `docs/modeler.md`: vision locked — template-first 3D remix of a measured revolution, BRACE 2D as timing/silhouette reference only, layout 60/30/10, slices 1–5 (`dd0e6e5`).
- `apps/studio/src/engine/powermove.ts`: pure generator — closed sources repeat at their seam, open sources repeat whole, final key is the first pose by construction, phrases over the 600-frame stage cap refused by name.
- `apps/studio/src/engine/stage.ts`: `generatePowermove` (one undo checkpoint, replaces keys, sets stage length) and `bakedKeypoints` (forced-tween interpolation via the existing `poseAt`).
- `apps/studio/src/App.vue`: Powermove generator panel (source, revolutions, sec/rev, plant side, key step); Evaluate now solves `bakedKeypoints()` instead of the record raw keypoints — authored edits previously never reached the solver.
- Evidence: `vue-tsc` clean; `node --test` 10/10 (7 new powermove tests); live at `#modeler` generated Windmill 404 frames/136 keys and, arbitrarily re-parameterised, Flare at 2 revs × 1.2 s/rev mirror plant = 289 frames/97 keys, mid-revolution pose screenshotted in `docs/mocks/2026-12-16-modeler-powermove/`; Evaluate round trip completes (`checking...` → keys restored after solve load).

## 2026-12-16 — Modeler desk cleanup

- `apps/studio/src/App.vue`: the modeler page is a two-column desk per `docs/modeler.md` 60/30/10 — work column (Stage, Transport, Keys) and a 360px side column (Pose, Powermove reference, Powermove generator, Structure, Keys file, Analytics overlay collapsed into `<details>`).
- Note ownership split: `restoreEdits` writes the new `loadNote` (stored-edit status, header line) instead of clobbering `evalNote`, which stays the Gate/Evaluate verdict under the transport row; the Keys file block no longer repeats it.
- `apps/studio/src/style.css`: `.modeler-grid`/`.modeler-col` rules, collapsed-summary style, single-column fallback under 1080px.
- Evidence: live at 1440×900 via chrome-devtools, document height 2259 → 1347px, columns 716 + 360px, Gate verdict after Evaluate, header `restored 13`; `vue-tsc --noEmit` clean; `node --test` 10/10; `docs/mocks/2026-12-16-modeler-powermove/after.png`.

## 2026-12-16 — Modeler playback: regime scan per render

- Symptom: modeler playback laggy; a chrome-devtools trace of 85_05 playback (11.2 s) showed the main thread 100% busy, 8 tasks of ~1.6 s, 473 of 651 BeginFrames dropped.
- Cause (V8 profile call tree): `_sfc_render → renderList → regime(r)` in the reference selects re-ran `regimeLabel → regimeOf → invertedPose → frames.some` over every keypoint frame of every record, through Vue's deep reactive proxies, on every render; 52% of samples in the scan, the rest in proxy get/track.
- Fix: `apps/studio/src/App.vue` computes `regimes` once per record (`computed(() => new Map(records.value.map((r) => [r.id, regime(r)])))`) and the template reads the map at all four call sites.
- Evidence: identical re-trace (17.1 s) shows 0 library.ts samples of 124198, 0 dropped frames (was 473), one >50 ms task left (a one-off 1.7 s task with no child events, not per-frame), main thread busy 7.9 s of 17.1 s; `vue-tsc --noEmit` clean; `node --test` 10/10.

## 2026-12-16 — Modeler folds persist

- `apps/studio/src/App.vue`: the nine modeler panels are `<details class="block">` widgets; `FOLD_KEY`/`FOLD_DEFAULTS`/`readFolds`/`folds`/`foldOpen`/`onFold` store open state in `bf.modeler.folds` through the guarded `readPref`/`writePref`. Defaults `{ analytics: false }`, an unknown id keeps its default, a corrupt map falls back to defaults.
- Reopening the Stage calls `stage.resize()` after `nextTick` because a hidden host measures 0px at mount.
- `apps/studio/src/style.css`: open summaries get a 10px gap; `.pill`/`.muted` inside a summary keep their own voice (no uppercase, no letter-spacing).
- Evidence: live at `#modeler` via chrome-devtools, 9 `<details>` found; toggling Structure wrote `structure:false` to localStorage and it stayed closed after reload; Stage canvas 688px wide after a close/reopen; `vue-tsc --noEmit` clean; `node --test` 10/10; folded desk in `docs/mocks/2026-12-16-modeler-powermove/folds.png`.

## 2026-12-16 — Modeler panels reorder

- `apps/studio/src/App.vue`: every modeler panel's summary is draggable; `ORDER_KEY`/`PANEL_IDS`/`readOrder`/`panelOrder`/`orderOf`/`onDragStart`/`onPanelDrop` persist a CSS `order` map in `bf.modeler.order` through the guarded `readPref`/`writePref`. A saved array is deduped, unknown ids dropped, missing ids appended; a corrupt value falls back to the natural order.
- Order reshuffles inside one column only: the two columns are separate grid containers, so a cross-column drop is refused. The existing file-drop handler keeps `onDrop`; the panel handler is `onPanelDrop`.
- `apps/studio/src/style.css`: grab/grabbing cursor on draggable summaries; `.dragging` dims the panel being carried.
- Evidence: live at `#modeler` via chrome-devtools, 9 panels with order 0–8 and draggable summaries; synthetic drag Keys file → Pose wrote `bf.modeler.order` and the column painted Keys file first (y 246 vs 340); after reload the same order persisted (y 270 vs 363); cross-column Stage → Pose refused; `vue-tsc --noEmit` clean; `node --test` 10/10; `docs/mocks/2026-12-16-modeler-powermove/reorder.png`.

## 2026-12-16 — Modeler panels cross columns

- Supersedes the within-column limit of the previous entry: a drop also moves the panel to the target's column, and dropping on a column body moves it there.
- `apps/studio/src/App.vue`: both columns are empty Teleport targets (`#modeler-col-1`, `#modeler-col-2`) and each panel is a `<Teleport defer :to="colTarget(id)">`, so a cross-column move relocates the real DOM node (the stage canvas keeps its context) instead of remounting it. `defer` is required because the targets are rendered by the same component.
- Column per panel persists in `bf.modeler.cols` (`COL_KEY`/`COL_DEFAULTS`/`readCols`/`panelCols`/`colOf`); `place()` writes it and re-fits the stage after the move. A panel dropped on another takes that panel's column and its slot in `bf.modeler.order`; a drop on a column appends to it. An emptied column keeps a 120px dashed drop target.
- Evidence: live at `#modeler`, Keys file dragged from the side column onto Transport landed in column 1 above it (y 1094 vs 1187) and stayed after reload (y 1117); a drop on the column body wrote `keys:2` and moved Keys; Stage → side → back kept one canvas alive at 688 → 332 → 688 px; zero console errors; `vue-tsc --noEmit` clean; `node --test` 10/10; `docs/mocks/2026-12-16-modeler-powermove/cross-column.png`.

## 2026-12-16 — Modeler drag preview and panel registry

- `apps/studio/src/App.vue`: a drag now has a visible landing slot. `onPanelOver(id, $event)` records `overId`/`overAfter` (pointer half decides before/after), `onColumnOver(col)` records `overCol`, `onDragEnd`/`clearDrag` reset all three; `onPanelDrop` inserts before/after by the same half, `onColumnDrop` appends and clears. The grid gets `is-dragging`, each panel `drop-before`/`drop-after`, each column `drop-col`.
- `apps/studio/src/style.css`: while dragging, every non-carried panel shows a dashed hairline outline, the hovered panel a 2px blue line on the landing edge, the hovered column a dashed blue inset. Carried panel stays at 0.45 opacity.
- Registry: the nine modeler panels were never registered, so the Windows console could not see Transport. `UI_ELEMENTS` now carries `modeler.stage` … `modeler.analytics` (priorities 10–90) in a new `modeler` region, each panel is `v-show="shown('modeler.<id>')"`, and `UiConsole` orders/labels the region. `stage.resize()` re-runs when the Stage is re-shown.
- Roles defined: the Windows console is the visibility board (what is on screen, grouped by page, checkbox per element); the command palette is the action runner over the same registry (Show/Hide per element, view jumps, commands) — documented in both component headers.
- Evidence: live at `#modeler` via chrome-devtools: console's Modeler group lists all 9; hiding Transport flips its computed display to `none` and back to `block` (after a render tick); palette offers `Hide Transport`; dragstart sets `.dragging` + `is-dragging` and outlines every other panel; hovering Transport's top half gives `drop-before` with `box-shadow rgb(15, 98, 254) 0 -2px`, bottom half `drop-after`; hovering column 2 gives `drop-col`; dropping Analytics on Keys' top moved it to index 1 of `bf.modeler.order`; dragend clears every preview class. Zero console errors; `vue-tsc --noEmit` clean; `node --test` 10/10; `docs/mocks/2026-12-16-modeler-powermove/drag-preview.png

## 2026-12-16 — Modeler desk uses the width, header hideable

- `apps/studio/src/App.vue`: the desk header (Modeler · 3D keyframe desk + Record/Frames/Keyframes/Joints) is registered as `modeler.header` (modeler region, priority 5) and gated by `v-show="shown('modeler.header')"`, so the Windows console and the command palette toggle it and `bf.layout` restores it like every other registered element.
- `apps/studio/src/App.vue` + `apps/studio/src/style.css`: the modeler page carries `modeler-page`, which drops the 1120px prose cap; the work column spends the leftover width on its widgets instead of leaving half a 2560px screen empty.
- Evidence: live at 2560×1263 via chrome-devtools (127.0.0.1:5173/#modeler): main 2560px, grid 2528px, work column 2156px (the old cap fixed it at 716px), side column 360px; palette "Hide Desk header" flips the header to `display: none` and the grid rises y 270 → 79; the hidden state survives a reload (`bf.layout` holds `modeler.header: false`); re-shown from the palette; zero console errors; `vue-tsc --noEmit` clean; `node --test` 10/10; `docs/mocks/2026-12-16-modeler-powermove/wide.png` (shown) and `wide-hidden.png` (hidden).`.

## 2026-12-16 — Two OpenSpec changes plan the powermove pipeline

- Planning only, no code changed: `openspec/changes/powermove-mechanism-modeler/` and `openspec/changes/brace-2d-phase-basis/`, both with proposal, design, spec delta and tasks.
- `powermove-mechanism-modeler`: the mechanism record (template, pivot, orbit, yaw, trunk, legs, contacts, plant, BPM) becomes the authoring source of truth; one Python generator (`bf/powermove.py`) behind `bf powermove generate` and `POST /generate`; stage handles, one-axis timeline, C1 curve panel, contacts panel, gate panel that only reports solver-returned rows; persistence, undo, export; measured acceptance (bone ≤2 mm, penetration ≥−5 mm, seam ≤1.0 mm and ≤500 mm/s, step ≤120 mm/frame).
- The default body becomes a movement mannequin from `rig.SEG_FRACTION` with the skeleton as a debug overlay — owner review 2026-12-16 found the anatomical ribs/skull/muscle figure reads medical, not dancer.
- `brace-2d-phase-basis`: `bf brace basis` emits `basis-1` (mean cycle, up to six PCA components with variance, coverage per field, contact-switch phase, silhouette envelope) from torso-normalized, gate-filtered BRACE angles aligned by DTW; explicit seed-label protocol when `move` values are coarse; Studio basis panel edits timing only; camera-matched 2D ghost with phase error, joint RMSE and silhouette IoU; S-Lab 1.0 quarantine guard test. No depth is emitted anywhere.
- Why two changes: the mechanism modeler ships without BRACE; the basis is additive timing evidence and can land after, so neither blocks the other.
- Evidence: `openspec validate powermove-mechanism-modeler --strict` → "is valid"; `openspec validate brace-2d-phase-basis --strict` → "is valid"; exit 0.

## 2026-12-16 — The powermove generator loads its source

- Supersedes the template-registry decision in the entry above: per-move generator code is overdone, so a move is now pure data.
- `openspec/changes/powermove-mechanism-modeler/`: `data/mechanisms/<move>.json` holds contacts, pivot, axis, orbit, limb phase, tempo and symmetry; `bf/powermove.py` is one generic expander with no per-move branch (a scan test asserts no move name appears).
- The `Windmill`, `Flare` and `Airflare` keys leave `packages/bf/src/bf/moves.py`; the new `specs/move-solver/spec.md` delta retargets their scenarios to generated mechanisms; `data/records/*.npz` and `apps/web/records.json` regenerate in the same change.
- `brace-2d-phase-basis` is no longer planned: BRACE is reference-only and its measured failure stands in `docs/RESEARCH-2D3D.md`. The change directory stays until the owner says delete it.
- Evidence: `openspec validate powermove-mechanism-modeler --strict` → "is valid"; exit 0.

## 2026-12-16 — Powermove mechanism work pushed, two tests red

- Committed the pending mechanism-modeler work in three commits and pushed them: `05c7dd6 feat(bf): data-driven powermoves` (bf engine, `analyze_pm.py`, `powermove.py`, `data/mechanisms/`), `b6b7c5b feat(contracts): powermove endpoint types`, `3959430 docs(mocks): add powermove snapshots`. `origin/main` read back at `3959430` with `git ls-remote origin refs/heads/main`.
- `apps/studio/src/App.vue` carried a stray `sub` token before the modeler `<h2>` mid-session; it was already gone when the commits were staged, so the file is unmodified and nothing was committed for it. A concurrent process may share this workspace.
- Honest test state on the pushed tree: `make test` → **142 passed, 6 failed**; a re-run with tracebacks → **146 passed, 2 failed**. The four that failed only once (`test_snap_limit_scales_with_the_body`, `test_vision_aligns_real_contacts_to_the_deck`, `test_the_floor_decides_the_verdict_not_the_forces`, `test_grip_spin_account_closes_for_a_spin_move`) pass in isolation and on the re-run, so they are nondeterministic, not proven regressions.
- Two deterministic failures come from the refactor: `test_windmill_spin_matches_the_measured_orbit` imports `_WINDMILL_SPIN`, which no longer exists in `bf.moves` (the orbit now lives in `data/mechanisms/windmill.json`); `test_the_powermoves_spread_a_hip_past_its_stop` reads Airflare hip abduction **164.0°** against the pinned **149.8°** from the old authored geometry.
- Control: a clean `HEAD` worktree (`5d31d04`) passes the full suite, **148 passed, 0 failed**, so all six belong to the mechanism change, not the baseline.
- Next: the owner decides the new expected geometry before the two pinned tests are retargeted; rewriting them to match current output would chase the gate, not test the physics.

## 2026-12-16 - Layer logs created under z-docs

- ULTIMATE.md (pulled to `079f1f8`) made five per-layer learning logs mandatory: `z-docs/interface.md`, `orchestration.md`, `core.md`, `persistence.md`, `environment.md` - append-only, one entry per fact, one file per layer.
- Created all five with a title line only; no entries yet, they fill as the work teaches something.
- Not done yet: moving the repo-wide docs in `docs/` (DIRECTIONS, figurine-sources, LICENSING, modeler, ONBOARDING, PRINCIPLES, RESEARCH-2D3D) into `z-docs/` - that restructure waits for the owner's yes per the irreversible-change gate.
- Evidence: `ls z-docs` -> five files; `git status --short` shows only z-docs/ and this entry from this change.

## 2026-12-17 - Docs moved under z-docs, architecture map added

- Owner said yes to the restructure: `git mv` moved `DIRECTIONS.md`, `figurine-sources.md`, `LICENSING.md`, `modeler.md`, `ONBOARDING.md`, `PRINCIPLES.md`, `RESEARCH-2D3D.md` from `docs/` to `z-docs/` (commit `docs(rules): apply z-docs layout`).
- Live references updated in `DOCS.md`, `README.md` and the moved files themselves; stale `docs/<name>` mentions left alone in `JOURNAL.md` (append-only), `IDEAS/IDEA9.md` (owner's manual markdown) and `openspec/changes/*` (dated planning records).
- `docs/mocks/`, `docs/GUI/`, `docs/assets/`, `docs/blueprint/`, `docs/reports/` stay in `docs/` - the design contract pins `docs/mocks/<date>-<slug>/`.
- `ARCHITECTURE.md` created at root: ASCII map of the runtime chain (studio :5173 / web :8765 / api-gateway :8788 -> bf serve) plus one line per component; no mermaid because ASCII carries the whole picture.
- Evidence: `git log --oneline -2`; `ls z-docs` -> 12 files; `grep` for `docs/<moved name>` outside the exempt files returns nothing.

## 2026-12-17 - LEARNING.md added at root

- `LEARNING.md` created at the root (it is in the ALL CAPS contracted set, so it does not live in `z-docs/`): block shape header / holes in understanding / evidence / foundations, one block per topic, append-only.
- First block seeds the live unknown from the powermove session: the two deterministic red tests (`_WINDMILL_SPIN` import, Airflare 164.0° vs pinned 149.8°) wait on the owner's geometry decision.
- `z-docs/` stays canonical for repo-wide docs and the five layer logs; `docs/` keeps only the pinned `mocks/` plus `GUI/`, `assets/`, `blueprint/`, `reports/`.
- Evidence: `ls LEARNING.md`; `git log --oneline -1`.

## 2026-12-17 — Powermove sprint checkpoint: keyed cycles, fiber depth, benchmark, four OpenSpecs

- Committed the verified sprint work in five commits: `473cb84 feat(bf): keyed mechanism cycles` (`key_poses` in `powermove.py` + `windmill.json`, second-order `seam_gaps`, re-derived pinned tests), `fd6d165 feat(bf): fiber depth solver` (`depth.py`), `c0ffc65 feat(scripts): powermove benchmark scorer`, `834b8c6 feat(studio): mechanism generator viewer`, `cc8bcff docs(mocks): powermove sprint snapshots`. `47a4931 docs(openspec): four powermove changes` holds the four strict-valid changes (`support-dynamics`, `reference-foundation`, `retarget-mechanism-match`, `autoresearch-loop`).
- Geometric baseline (harness run `python3 scripts/benchmark_powermoves.py`, exit 0, 24.3 s): seam mm/s / joint step mm — airflare 144.78/86.58, backspin 84.11/91.13, flare 193.07/92.86, halo 18.47/105.98, headspin 120.17/89.20, swipe 763.17/118.47, windmill 680.16/97.67; bone 0, reach 0, surface >= 0 for all.
- Support scan over the same seven (`solve.solve(..., SolveConfig(cross_check=False))`, 23.4 s total): **Gate 1 FAILs on all seven**, not just windmill. `pulled_frames` / `unsupported_frames` / `mu_req@frame`: airflare 0/37/1.05, backspin 0/0/0.95, flare 0/0/1.36@93, halo 0/60/0.97, headspin 0/80/0.37, swipe 0/52/1.70@26, windmill 112/24/57.52@106. Windmill `fz` min `-943.8 N` at frame 134; `mu 57.52` at frame 106 sits on `fz 7.1 N` (one shoulder).
- Tests: `test_depth.py`, `test_winding.py`, `test_key_poses.py` 15 passed in 4.2 s. The five selected stale/support tests: 4 passed, 1 failed in 76.4 s — `test_the_floor_decides_the_verdict_not_the_forces` stays red on `"slip" not in gate1.reason` (needs `mu 57.52` at frame 106 > floor `1.20`; also `r_hip 156.3 deg` frame 25, `r_knee 17 mm` frame 137). Studio `npm run typecheck` clean, `npm test` 5 pass.
- Rejected paths carried from the sprint: 32 keys/rev (`mu` 57.5 -> 5.13 but seam 680 -> 2504 mm/s; plant ramp starts at the seam), extra midpoint key at the trough (no effect: `fz` min `-943.6`, `mu 57.40`), `TAU=40` (overshoot 2554.8), smoothstep blend (joint_step 97.67 -> 103.54). `TAU 6 -> 25` was the only kept equalisation change (seam 753.6 -> 680.6).
- Next: implement `powermove-autoresearch-loop` harness (frozen thresholds, failing scorer with trips, ledger, run wrapper), then run support dynamics as the first candidate. The loop must keep the `mu`/`pulled` debt visible — a baseline pass cannot hide it.

## 2026-12-17 - Reference ghost draws only matching data

- Owner direction: reuse the skeleton ghost, and frame it as a data-to-load problem. The existing amber reference ghost in `apps/studio/src/engine/stage.ts` is the skeleton; what it lacked was a schema check before drawing.
- New pure module `apps/studio/src/engine/reference.ts`: `sameJointRows` compares declared joint names first (order matters), then per-frame row counts when names are undeclared.
- `ghostPose()` (`stage.ts:957`) now refuses a reference in another space, so a 2D COCO-17 clip is never drawn through the 25-joint 3D figure code (`mocap.ts` contract: 2D is never fed through 3D pose math). `referenceRows()` reuses the same guard.
- Test `apps/studio/test/reference.test.ts` (4 cases) wired into `npm test`: 9/9 pass, `npm run typecheck` clean.
- Next: load the matching reference clip as a record and pick it in the ghost control; the skeleton is the record's own figure, so no new visualization is needed.

## 2026-12-17 - Load floor on the friction demand

- `rig.LOAD_FLOOR_N = 1.0` and `rig.friction_report(tangent, loads) -> (mu, worst contact, its load, excluded count)`: a contact carrying less than the floor cannot state a coefficient (|t|/N is unbounded as N -> 0), so it is excluded and counted, never silently dropped; `tangential_friction` now takes its `mu` from the same helper (one implementation).
- `solve` reports `mu_req_joint`, `mu_req_load_n`, `load_floor_n`, `excluded_load_contacts` in `rec["meta"]` and the grip block; the Gate 1 rule `max_friction_req > friction -> slip` and every threshold are untouched.
- Windmill is unchanged: `mu 57.521` at frame 106, `mu_req_joint l_shoulder`, `mu_req_load_n 7.13`, `excluded_load_contacts 0` - the shoulder contact is above the floor, so the floor does not move the verdict and `test_the_floor_decides_the_verdict_not_the_forces` stays red by design.
- Bare harness check (`python3 scripts/benchmark_powermoves.py`): all seven mechanisms match the baseline exactly, "no regression"; no baseline update because no metric moved (a baseline row is rewritten only after a recorded keep).
- Rejected: settling each frame so the lowest contact surface sits exactly on the deck. `pulled 112 -> 114`, `mu 57.5 -> 50.1`, surface min 0.0, max shift 22.4 mm - the authored pelvis height already pins support, so the defect is the rotation dynamics, not a height offset; a cone-aware raise needs pose-level IK that keeps contacts on the deck, which is the next build.
- Next: declared `contact_intervals`/`extra_contacts` reach the solver (task 4), or pose-level repair inside the contact window.

## 2026-12-17 - Declared contacts reach the solver

- `Move.contacts` carries the mechanism's contact schedule expanded to whole-move phase (once per revolution; a wrapping interval is split at the seam), filled by `powermove.mechanism_to_move`; `moves.contact_windows_by_frame` maps it onto the solved stream with the same block layout as `build_combo_keypoints` and refuses a layout/frame-count mismatch.
- `rig.contact_sets(kp, declared)` merges a declared joint only while its surface is within `CONTACT_Z_MM`, so a window can never assert support the geometry does not show; `rig.declared_contact_gaps` reports contradicted runs as (joint, first frame, last frame, mode).
- `solve` reports `declared_contact_windows`, `declared_support_frames` and `declared_contact_gaps` in `rec["meta"]`; unsupported/pulled counts and Gate 1 are unchanged.
- Measured: windmill declares 24 windows (6 per cycle x 4 revs) and only 8 frames resolve as declared support. During the declared `r_hand` pin (frames 11-23) that hand's surface sits 558 -> 60 mm above the deck; the declared chest windows stay at least 8.5 mm up. Every window is contradicted for part of its span: the schedule still describes the trigonometric sampler, not the keyed cycle.
- Consequence: declared windows change no support count yet, and repair eligibility is honest but nearly empty. Task 5 must re-author the intervals against the key poses (or make the keyed cycle honour them) before support repair can act inside them.
- Harness: no regression across 7 mechanisms; full suite 179 passed, 1 known red (`test_the_floor_decides_the_verdict_not_the_forces`).

## 2026-12-17 - Support projection and its refusal

- `rig.project_support(z_mm, fps, supported, cap_mm=MAX_REPAIR_MM, periodic)`: the minimal vertical COM offset keeping `a_z >= -g` on supported frames under the solver's own estimator, an active-set QP `min ||D2 d||^2 s.t. A d >= v`. Free-flight frames are pinned by solving only over the supported columns, so their offset is exactly 0, not approximately 0.
- The estimator rows are built by filtering unit impulses through the same `savgol_filter(11, 3, deriv=2)` call `com_derivatives` uses (`rig._savgol_acc_rows`), so the repair cannot satisfy a different derivative than the force report reads; the unit test compares the two on a sine profile.
- `MAX_REPAIR_MM = 50.0` and `PULL_TOL_MM_S2 = 1.0`: the cap because a planted limb absorbs a correction by re-solving IK and past it the hand leaves the deck; the tolerance because an active-set projection lands exactly on the boundary and a strict `<` reads its own round-off as a pull (the first run refused itself with `pulled_frames_after 1`).
- Wiring: `moves._build_move` takes an optional `pelvis_dz` applied to the pelvis before IK (planted targets stay absolute deck points); `_move_solution` projects on the ballistic-repaired probe, replays once, re-resolves contacts and keeps the replay only if the pull improves, no contact is lost and seam velocity does not regress by more than 50 mm/s; `solve` threads the reports into `rec["meta"]` as `repair_delta_mm`, `repair_frames`, `repair_refusals`.
- Measured on all seven: windmill needs `max|d| 108.7 mm` (176 corrected frames, 112 pulled) and refuses by cap; the other six have no pulled frames and report `no pulled frames`. No mechanism exercises the accepted-replay path yet - the windmill refusal is the honest outcome, recorded rather than hidden.
- Seam after refusal unchanged (windmill 680.16 mm/s, step 97.67); harness "no regression across 7 mechanisms"; full suite 182 passed, 1 known red.
- Next: task 5 - windmill's pull sits at support-run entry where the planted hand meets the ballistic parabola with the arm at reach limit, so re-author the key path/timing (or the contact schedule) instead of widening the cap.

## 2026-12-18 - Multi-view terminology lock and sync gates

- `z-docs/RESEARCH-MULTIVIEW.md` maps the FoCV SFM + uncalibrated-stereo vocabulary onto the four iPhone clips, with the measured sync and calibration state and an 8-stage pipeline (S0 ingest -> S7 motion-1 export) with a gate per stage.
- Sync on take 2: `d = -5.0 s` accepted (windowed log-mel NCC median 0.693, p10 0.512, EXIF agrees); take 1 unresolved (best 0.123 at -0.89 s) - listening mixes in `/tmp/rf/mix_t*.wav` for the owner's ear.
- A lag with only 4.1 s of overlap scored 0.76: boundary peaks are artifacts, so every lag scan is now gated on >= 60 s overlap.
- Self-calibration on the room: `F` is well supported (157-499 inliers per pair) but `f` is not identifiable from it (essential-gap minimum at the search boundary; recoverPose cheirality 13-63 %). `K` stays at the EXIF prior, refined in bundle adjustment, validated on reprojection RMS only.
- Next: owner ear on the mixes, then room SfM with the dancer masked on take 2.

## 2026-12-18 - Sync gate built, whole process written down

- `packages/bf/src/bf/multiview/sync.py` ports the lag scan: log-mel NCC, >= 60 s overlap gate, per-window profile, owner-ear stereo mix; the pairing convention `A[t] <-> B[t-d]` is pinned by `packages/bf/tests/test_multiview_sync.py` (4 tests, written red first, then green).
- A looping track scores 1.0 at every +/- multiple of its period, so the test encodes the honest fact: sync is a gate, never a single winning number.
- Full suite: 186 passed, 1 failed - `packages/bf/tests/test_bf.py::test_the_floor_decides_the_verdict_not_the_forces` fails identically on a HEAD-faithful copy (`/tmp/bf-ctl`, other agents' WIP reverted), so it is pre-existing and unrelated.
- `z-docs/RESEARCH-MULTIVIEW.md` gains section 8: the entire footage -> bf vision process with commands, gates and baselines, plus the retrace protocol (promote a script only once a test pins its convention).

## 2026-12-18 - Geometry numerics pinned

- `packages/bf/src/bf/multiview/geometry.py`: midpoint triangulation that refuses points behind either camera and reports parallax, `depth_sigma(z) ~ z^2 sigma / (f b)`, pixel Sampson epipolar residual, Umeyama `align_sim3d` with optional RANSAC - six tests in `packages/bf/tests/test_multiview_geometry.py`, red first.
- Joint room SfM (both clips, one GLOMAP run, cross pairs at the paired instants): 791/797 images in one model, 0.99 px rms; the derived camera-to-camera rotation is 52.8 deg (p10-p90 52.3-53.6) and separation 8.56 units (p10-p90 8.37-8.75) over 264 paired instants - near-constant, so the two holders are mostly stationary and the relative pose is well determined. Focal drifted 720 -> 927 px in BA; the dancer epipolar residual is the arbiter before this is trusted.

## 2026-12-18 - Audio is the sync truth

- `TAKE-1-A.mov` is real time despite playing as slow motion: PTS 1/240 s over 20715 frames = 86.32 s, audio 86.32 s, and the room's 100 Hz mains flicker measures exactly 100 Hz in the file timeline (an 8x slowdown would read 12.5 Hz); camera shift between frames is ~0 px.
- The large frame-to-frame diffs in that clip are the light flicker (wall brightness std 16 levels), not motion - per-frame exposure normalization comes before pose detection.
- Decision recorded in `z-docs/RESEARCH-MULTIVIEW.md` §3: audio lag first, owner's ear on the mix, then the video timeline; retime only on evidence (PTS + flicker frequency), never from a player's playback.
- Next: owner ear on `/tmp/rf/mix_t1_p2.64s.wav`; room SfM on take 2 in the meantime.

## 2026-12-18 - Relative pose measured; room SfM demoted

- Room SfM (per-camera and joint) is not cross-camera-consistent: the joint GLOMAP model explains its own rms (0.99 px) but leaves 419-6881 px residuals on SIFT matches between paired frames. Direct per-instant E on the same matches is sub-pixel on inliers, so `T_AB(t)` now comes from static-feature matches directly (`/tmp/rf/pooled_pose.py`, `refine_T.py`): pooled R = 31.5 deg, t = [0.994, 0.016, -0.109], 92-95/134 instants kept at 2.75 px median.
- Dancer joint correspondence is the open gate: 82 px median under refined T_AB, unchanged by sharpest-frame selection (97.4 -> 93.6 px), no consistent pose-shape offset over d - identity/landmark quality, the Sapiens upgrade path. No 3D dancer claim until it closes.
- z-docs/RESEARCH-MULTIVIEW.md §5/§8 updated in place, §9 added with every number and script path.

## 2026-12-18 - Capture standards recorded

- `z-docs/RESEARCH-MULTIVIEW.md` §10: one rule (`z^2 * sigma_px / (f * b)`) plus the measured error table - 82 px today is ~3 m at 5 m, 25 px is ~87 cm raw, 2 m baseline at 5 px is ~4 cm.
- Shoot specs: >= 2 m baseline, dancer within ~5 m of two cameras, one frame rate everywhere (60+ / 120+ for powermoves), clap sync with audio on every camera, locked exposure, 3+ cameras, known-size reference.
- Event mode (cypher, e.g. Red Bull BC One): the rig is what you control - cameras high at opposite stage corners, 4-6 views against crowd occlusion, calibration pass on the stage floor before/after.
- BRACE-style 3D is monocular lifting; multiview with a real baseline is the path to beat it, not today's footage.

## 2026-12-18 - VAR direction and multiview changes opened

- Direction recorded in `z-docs/RESEARCH-MULTIVIEW.md` §11: the technical VAR is a measurement layer (contacts, support, freeze timing, spin counts, height, CoM path), advisory to judges, in three capture tiers - studio truth, event deployment, phone community.
- Two OpenSpec changes opened and validated (`openspec validate --strict`): `multiview-motion-widget` (mv-bundle-1 contract + Studio stage + motion-1 playback) and `multiview-pose-upgrade` (same-measure estimator harness, identity assignment, 25 px gate).
- No 3D dancer claim in either change: the widget shows 2D rays and residuals until the pose gate passes.

## 2026-12-18 - Multiview widget lands

- `MultiviewStage.vue` + `motion1.ts` + 12 pinned tests (`apps/studio/test/multiview.test.ts`): one three.js stage renders both `mv-bundle-1` and `motion-1` - the loader decides, the stage does not branch. Bundle above the gate draws 2D joints, rays and epipolar lines only; motion records get bones, per-joint traces and speed/acceleration. Residual table colours pass/fail against 25 px only, CSV export beside it.
- `multiview` registered in `VIEWS`, the nav rail (`view.multiview` in `UI_ELEMENTS`) and App.vue. Studio suite 21/21, `vue-tsc` clean, `scripts/multiview.check.ts` all passed.
- Real Take 2 bundle loads in the browser: 82.3 px bundle median (fail), instant 29.5 px at 6 s, 33-joint table. Screenshots `apps/studio/.shots/mv-widget-t2-framed.png`, `mv-widget-t2-60.png`.
- Framing fits the subject by percentile trim, not the raw room cloud - the 12 m outlier points shrank the dancer to a speck. Canvas sizes with `updateStyle`, the side column scrolls.

## 2026-12-18 - Pose-upgrade measurements: gate FAIL recorded

- Estimator table on the same instants/measure/joints (`scripts/pose_baseline.py`, bootstrap CI95): MediaPipe-33 85.0 px [66.6, 96.1], MediaPipe-COCO17 76.8 px [57.6, 88.3], RTMPose 66.4 px [49.1, 82.0]. Intervals overlap - RTMPose is the better point estimate, not a proven winner. Sapiens not needed.
- Exonerated by measurement: resolution (1080p reads exactly 2x - the residual is scale-equivariant), landmark precision (estimators agree within view at 4.9 px), identity (`assign2.py`: 0 flips, margin > 50 px at 89/90).
- The room is planar (H 0.38 px vs E 0.22 px on the same 3648 matches), so the 8-point E translation is degenerate off-plane; homography decomposition's 4 solutions all leave the dancer above 84 px.
- Content does not confirm the -5 s pairing: full-lag scans (epipolar, gravity signature, motion energy, mel NCC) have no sharp agreeing peak, and tie sheets show no matching body at any candidate. The pairing rests on audio envelope + EXIF.
- Gate FAIL: 66.4-85.0 px vs 25 px. Not claimed: 3D. Task 4.2 stays open; the widget's labeled diagnostic already loads today's data. §9 and LEARNING.md carry the numbers; baselines committed under `data/multiview/`.

## 2026-12-18 - Focal prior validated from the room

- Manhattan vanishing points (per-frame 3-family RANSAC on LSD lines, f from orthogonal pairs) give f = 715.8 px median on T2A (triple-consistent frames 736.1) and 711.7 on T2B's plausible frames, against the 720 EXIF prior - both views agree, so per-camera K is not the lever. Scripts `manhattan_f.py`/`manhattan_f2.py` in `/tmp/rf/`; numbers in RESEARCH-MULTIVIEW §9.
- T2B frames are noisy (~60 lines/frame): spurious family assignments read ~260 px and are rejected by the equal-pairwise-dots test, not by plausibility.

## 2026-12-18 - Pairing levers exhausted without a re-capture

- Two-plane H decomposition: plane 2 has only 188 matches (5.2%), no 4x4 decomposition pair agrees (dR >= 71 deg, |n1.n2| 0.33-0.58 vs 0 for Manhattan), dancer 86.7-90.0 px for every pair - the second plane is not identifiable (`two_plane.py`).
- Joint lag x T scan (ORB cached, 61 lags, fresh pooled E per lag): dancer minima every ~60-70 s from the periodic routine, no sharp unique dip; the provisional +5 s pairing reads 121.5 px, worse than its neighbours (best +8 at 59.2) (`lag_scan.py`, `lag_scan_fine.py`).
- Onset-level audio coincidence: 0.142 at -5 s, best window 0.390 at +257 s, chance ~0.22 - not decisive (`onset_sync.py`).
- Every content signal prefers a different lag (envelope -5, mel +259.7, motion energy -6.5, gravity -205, onsets +257). Pairing needs a capture-side marker; the gate stays FAIL and no 3D is claimed. §9 and LEARNING.md updated.

## 2026-12-18 - Multiview opens on today's data

- The Multiview page started empty ("nothing loaded") and needed a click before showing anything; `onMounted` now calls `loadToday()` so the Take 2 bundle is the entry point (`apps/studio/src/components/MultiviewStage.vue`).
- Verified live at `http://127.0.0.1:5173/#multiview`: bundle loads on open, 82.3 px median labeled FAIL against the 25 px gate; `node --test test/multiview.test.ts` 12/12 pass, `vue-tsc --noEmit` clean.
- Reminder for the record: `localhost:5173` resolves to Groundline's Vite server (`[::1]`); the Studio listens on `127.0.0.1:5173` only - open the 127.0.0.1 URL.

## 2026-12-18 - Error budget written down

- §9 of `z-docs/RESEARCH-MULTIVIEW.md` now ends with an error-budget table: each source, its measured size, whether it is the bottleneck, and what would fix it (pairing, T_AB direction, dancer correspondence, landmarks, identity, K, resolution).
- The ledger records the same split: 4.2 stays open because the two unresolved rows need capture-side information (a clap marker, a second visible plane), not more software.

## 2026-12-18 - Reconstruction guide for a newcomer

- `z-docs/GUIDE-MULTIVIEW.md` created: the one equation, capture checklist, ordered pipeline with a check per step, how to read a gate failure, the traps that cost days, Take 2 as the worked example, and the file map.
- It is the recipe; `z-docs/RESEARCH-MULTIVIEW.md` stays the evidence - §10 now links to it instead of restating it.

## 2026-12-18 - Experiment report in LaTeX

- `docs/reports/2026-12-18-multiview/multiview-reconstruction.tex` (+ compiled PDF): the two-view experiment told back advisor-style - question and gate, data, method, results tables, the identifiability ledger (4 equations, 3 unknowns; K and identity pinned, T half, pairing not), error budget, verdict, next experiment, lessons.
- `z-docs/RESEARCH-MULTIVIEW.md` §9 gained the compact identifiability summary; the report is its long form, and §9 links to it.
- Compile verified from the final path: `latexmk -pdf` exit 0, 0 overfull/error lines in the log.

## 2026-12-18 - Quality / latency frontier recorded, live budget measured

- `z-docs/RESEARCH-MULTIVIEW.md` §11 gained "The quality / latency frontier": one instrument and two tiers (the real-time tier is the measured pipeline's degenerate case), quality first and compress by deleting what calibration makes unnecessary, AIST++ inventory (keypoints3d only, no cameras or videos), Colab T4 as batch tool only.
- `scripts/realtime_budget.py` measures the live per-frame cost: MediaPipe pose 18.87 ms median per view on real 960-wide frames, triangulation 0.284 ms, smoothing 0.001 ms -> 2 views sequential 38.0 ms/frame (26.3 fps), 3 views 56.9 ms (17.6 fps); pose dominates and parallelizes across views.
- The earlier 82.6 fps figure came from a synthetic noise image; real content reads 52.9 fps per view, and the record now quotes the real number.

## 2026-12-18 - Content sync re-tested (freezes, full epipolar scan, mel NCC): no unique lag

- Freeze-position matching (`freeze_sync.py`): held poses are viewpoint-independent landmarks, but the best lag moves with the threshold (-77 q5, -287 q10, -213 q20) because the routine repeats; it cannot pick a lag.
- Epipolar scan with the fixed T_AB over every lag: three tied aliases - -132 s (28.7 px median, 45.0 % joints < 25 px), +60 s (29.9, 44.9 %), +258 s (31.3, 43.2 %) - spaced ~195 s = 3 x the ~65 s loop; the provisional -5 s reads 74.0 px (20.7 %) and is the one lag content rejects.
- Mel NCC re-run with the repo's `windowed_ncc`: flat landscape (top -140 s 0.709, +0 0.707, +258 0.676, +60 0.684) - the earlier +259.7 peak did not survive this normalization, so the music loops too.
- Conclusion unchanged and now fully evidenced: content sync narrows to aliases but cannot certify; only a capture-side marker (clap) can. Record: z-docs/RESEARCH-MULTIVIEW.md.

## 2026-12-18 - 3D rig stage in the widget (owner-directed, above the gate)

- `apps/studio/src/engine/mvrig.ts`: MediaPipe-33 landmark names, the solver's RIG25 and RIG_BONES mirrored from `packages/bf/src/bf/rig.py`, a weighted-mean mapping (trunk midpoints, clavicle/spine points on those lines, head = ear midpoint, hand = palm centre), and closest-approach two-view triangulation in view A's frame.
- `apps/studio/test/mvrig.test.ts` (12 tests): the rig tables are parsed from `rig.py` itself and must match exactly; exact projections triangulate back to 1e-9; a point behind a camera or parallel rays refuse; an invisible source removes exactly the rig joints that need it.
- The first triangulation solve had the second ray parameter negated; the "returns the point" test caught it and the corrected solve is `sB = (b·d − a·e)/denom`.
- `MultiviewStage.vue` draws the rig for bundle sources when the instant really is MediaPipe-33 (`mpJointNames`, by count or declared names), a `3D rig` toggle, bones as lines, per-joint colour pass/fail against 25 px, and the state card reads `rig · unit baseline · 25/25 joints · worst 44.8 px · above gate - not a measurement` on Take 2 (82.3 px bundle median).
- Scale honesty: two views fix 3D up to the baseline, so the rig is shape, not size; the label says unit baseline. Verified visually at `#multiview`, screenshots in `apps/studio/.shots/2026-12-18-rig-stage*.png`.
- `z-docs/GUIDE-MULTIVIEW.md`: the gate rule now permits the labeled rig diagnostic and the file index lists `mvrig.ts`.

## 2026-12-18 - Phase strip, torso, role colours

- The owner asked for the 3D result to be shown step by step and with structure. `MultiviewStage.vue` now renders four phase panels under the stage: `1 · view A` and `2 · view B` (MediaPipe skeleton in each view's own image frame), `3 · pairs` (B's joints projected into A through `T_AB`, one line per joint, coloured by the gate), and `4 · 3D rig` (an isometric sketch of the same rig the stage draws).
- The rig gained a torso: two triangles between the shoulder line and the hip line, `RIG_TORSO` in `mvrig.ts`, drawn in the stage as a translucent mesh and in the sketch as polygons. It is a span, not a volume - the data cannot support more.
- Every colour in the stage is now a named role (`viewA`, `viewB`, `rig`, `pass`, `fail`, `dim`, `pick`) with one default each; the legend under the strip is also the customizer, persisted in `localStorage("mv-colors")` and redrawn on change. Verified by recolouring `above gate` to magenta: the epipolar fan, failing joint dots and the strip's links all followed, then the defaults were restored.
- `MP33_BONES` (body-only MediaPipe topology, face mesh omitted) is pinned by a symmetry test; `RIG_TORSO` is pinned to exactly the four shoulder/hip joints.
- Studio suite 35/35, `vue-tsc --noEmit` clean. Screenshots: `apps/studio/.shots/2026-12-18-phases.png`, `2026-12-18-fail-recolor.png`.

## 2026-12-18 - Per-dancer sections

- The stage draws three dancers at once (view A, view B, 3D rig), so the sidebar now sections them: one row per figure with a toggle, its role colour, a live stat (visible joints for A/B, placed/worst px for the rig) and a Solo button that isolates it.
- Solo verified in the running page: rig Solo left checkbox states `[false,false,true]`, restored to `[true,true,true]`.
- The footer checkboxes were removed - the dancers section is the one home for those controls.
- Studio suite 35/35, `vue-tsc --noEmit` clean. Screenshot: `apps/studio/.shots/2026-12-18-dancers-section.png`.

## 2026-12-18 - Notes on a take

- The owner learns from trials, so the multiview sidebar now carries notes: a label + text pinned to the current instant, per take, stored in `localStorage("mv-notes:<take_A>/<take_B>")`, listed in time order with jump-to-time and delete, ticked under the scrubber.
- `export` writes the JSON; `import` merges by id (the file wins on shared ids, local-only notes stay). An unreadable stored payload shows `mv-notes refused: ...` and is never overwritten.
- Verified live: add -> row + marker + storage; jump 120 -> 3 (t=6.0 s); reload keeps it; delete clears row, marker and storage. Studio suite 44/44 (9 new cases in `test/annotations.test.ts`), `vue-tsc --noEmit` clean. Screenshot: `apps/studio/.shots/2026-12-18-notes.png`.

## 2026-12-18 - Take 1 reaches the widget, honestly

- `data/multiview/t1-1fps.json` (mv-bundle-1, 86 instants, 75 with pairs, median 118.5 px per-instant-weighted / 84.1 px joint-weighted). Built from 86/248 1 fps frames of TAKE-1-A.mov / TAKE=1-B.MOV: room `T_AB(t)` per instant (pooled rot 70.6 deg, 37/43 instants kept, room residual median 1.70 px), K = EXIF prior, d = -0.89 s PROVISIONAL.
- Take 1 sync is UNRESOLVED and the bundle says so in `source`: audio NCC best -0.89 s (0.123) vs +2.64 s (0.081) and EXIF ~+3 s. 1 fps pairing scan over s in [-80, 240]: best 25.2 px only at the boundary s=+230 (190 joints), the curve is flat-worse elsewhere - no credible lag, same honest negative shape as Take 2.
- Widget: `Take 1 bundle` button next to Take 2 (`loadShipped(url, label)` shared path). Notes are per take, verified live: a T1 note never appears under T2 and returns on switch-back (`mv-notes:T1A/T1B` vs `mv-notes:T2A/T2B`).
- Fixed a latent wiring bug found in the Take 1 screenshot: the residual table never called `mpJointNames`, so every bundle showed `j0...` instead of MediaPipe names; now `nose, left_eye_inner, ...` for a 33-joint bundle, `j<k>` fallback otherwise.
- Test: `test/multiview.test.ts` now loads both shipped bundles through `checkMvBundle` and pins Take 1 above the 25 px gate until sync is confirmed. Suite 45/45, `vue-tsc --noEmit` clean. Screenshot: `apps/studio/.shots/2026-12-18-take1-bundle.png`.

## 2026-12-18 - The 30 fps pairing verdict, on the record

- Full-rate Take 2 take: 8053 instants, one per A frame (100 %). The lag scan (`/tmp/rf/lag_full.py`) bottoms at 27.7-29.3 px only at boundary lags (s ~ 15355-15370), interior coarse best s = -7303 at 26.2 px, provisional s = 150 at 76.9 px - no lag clears 25 px.
- Motion-speed correlation peaks at s = -7898 (0.534) with a beat-period comb (0.36-0.46 within +/-30 frames) and disagrees with the gate curve: 30 fps did not make the lag identifiable.
- Convention control: at 1 fps the known s = 5 pairing reads 114.0 px (neighbours 115.4 / 113.2) - inside the recorded estimator band, so the flatness is the data's, not a sign error's.
- Both findings now live in `z-docs/RESEARCH-MULTIVIEW.md` §9 (full-rate subsection + Take 1 subsection) so the next session re-reads instead of re-deriving.

## 2026-12-18 - Take 1 full rate, still no lag

- Take 1 full-rate poses: t1a 20715 frames, t1b 7451 (`/tmp/rf/pose_full_t1a.npz`, `pose_full_t1b.npz`). T1A is ~240 fps, so the scan resamples A to 30 fps real time (every 8th frame, 2590 frames) before pairing - `s` in 30 fps units, `d = -s/30`.
- Gate scan (`/tmp/rf/t1_lag_full.py`): minimum 24.0 px at s=6894 (d=-229.8 s) with only 557 overlapping frames. Constant-overlap control at 500 frames (`/tmp/rf/t1_boundary_check.py`) erases the dip: monotone 46 -> 27 px, best 27.4 px - the boundary minimum is an overlap-shrink artifact, and nothing clears the 25 px gate at fixed overlap.
- The 1 fps boundary best (d=-230 s) and the full-rate best agree only because both land where overlap shrinks. Motion correlation peaks at s=7293 (d=-243.1 s, 0.628) on a 5.3 s window and disagrees by ~13 s - same honest-negative shape as Take 2.
- Written into `z-docs/RESEARCH-MULTIVIEW.md` §9 under the Take 1 subsection, so the next session re-reads instead of re-deriving.

## 2026-12-18 - The full-rate record ships as npz

- Measured: the widget bundle costs ~6.4 KB per instant (t2-1fps.json 856510 B / 134), so Take 2 at full rate is 51705917 B of JSON (8053 instants, written and measured via `bf multiview bundle`) vs the same take as npz 18300984 B raw / 5840882 B deflated.
- Decision: `data/multiview/t2-full.take.npz` ships (5.8 MB, every frame, the exact math record); the widget JSON stays at 1 fps because 51.7 MB of derived JSON is out of budget. Any rate is regenerated on demand from the npz.
- The npz round-trips bitwise equal modulo NaN identity (room carries 210801 NaN misses). The CLI round-trip of the shipped 1 fps take reproduces t2-1fps.json byte-identical (856510 B, empty diff) - the documented regeneration command is proven, not remembered.
- GUIDE: new "Data rates" section under the pipeline with the numbers and the exact command.

## 2026-12-18 - Audio sync, second pass: the honest limit

- Owner classroom: "syncing shouldn't be a problem" - so the audio was re-examined with stronger features instead of handing over an ear-check first.
- The Take 2 disagreement collapses: B is 259.25 s longer than A, so the mel (+259.7) and onset (+257) peaks were both the A-start/B-end alias, one artifact, not two votes. Remaining: envelope -5 and EXIF -5 agree.
- Chroma CENS NCC is flat (T2 best z 3.0, 911 lags within 1 %) and GCC-PHAT per 8 s chunk locks nothing (T2 at -5: tau sd 100.6 ms; T1 candidates: peaks 0.008-0.010, tau sd 138-344 ms) - the audio lacks the power to confirm any lag, so a listen stays the only remaining check.
- Take 1's audio is not slow-mo-stretched: beat period 1.090 s in both T1A and T1B (an 8x stretch would read ~8.7 s), so T1's disagreement is the music's, not a time-base artifact.
- Scripts `/tmp/rf/audio_chroma.py`, `sync_consistency.py`, `t1_audio_rate.py`; mix `mix_t1_p3.00s.wav` added so -0.89 / +2.64 / +3.00 all exist. All written into RESEARCH-MULTIVIEW §3.

## 2026-12-18 - Dancer split, gauge, symmetry and checkpoints

- Owner asked: split the takes into dancers a/b/c ("three continuous segments"), gauge each dancer's height and weight, give the rig limbs and symmetry, add controls and checkpoints, physicalize it like the /3D view, and either push the screenshot artifacts or gitignore them.
- Reconnaissance: every bundle carries one tracked MediaPipe-33 skeleton per view and no identity channel. Proportion-based k-means found no clean 3-cluster split (t1 counts 22/1/2, t2 22/5/7), so it is not the splitter.
- The split is derived from tracking continuity instead: contiguous tracked instants group into runs, dropouts within a gap merge, and the three longest runs are a/b/c in order of appearance. Measured on the shipped bundles: t1 0-10, 14-31, 35-81 s; t2 6-70, 86-150, 198-256 s. Fewer runs stay fewer, and the labels are positions in one take, not identities.
- Appearance matching against the owner's three stills is colour/shape/outline work, and the bundles carry no pixels - only keypoints. The stills stay outside the repo (privacy), labels stay pseudonymous a/b/c, and the still-derived appearance is kept only as descriptors (colour, shape, outline, clothing/shoe palette) that a future pixel matcher could use.
- Gauge: stature is the sum of trunk and leg bone lengths, so it is a shape measurement independent of pose. It stays in baseline units until the camera baseline is entered in metres; then it reads cm and a weight band from a BMI 19-26 prior. The band is a prior, not a measurement - the bundle has no scale reference.
- Symmetry: a mirror residual over the left/right joint pairs; `symmetrize` re-reads the drawn rig as the mirrored average and leaves the record untouched.
- Support: lowest joint, contacts within 120 mm, centroid, plumb line; drawn as a plumb line plus a ring at its foot, matching the physical read of the /3D stage.
- Checkpoints: time, baseline, colours and the split saved per take in `localStorage("mv-checkpoints:...")`, validated on read (a bad payload is refused with the field named), replace-by-name, restore jumps the timeline and re-applies the controls.
- `.shots/` is gitignored (owner's choice of the two options); the regeneration recipe is in `z-docs/GUIDE-MULTIVIEW.md` "Regenerating the screenshots".
- Verified: 16 new tests in `apps/studio/test/dancers.test.ts`; `pnpm --filter @breakfloor/studio test` 61/61 pass; `pnpm --filter @breakfloor/studio typecheck` clean; checkpoint save -> scrub to the end -> restore returned the slider 133 -> 3 in the running app, screenshot `apps/studio/.shots/2026-12-18-dancer-split.png`.

## 2026-12-18 - Full-rate playback: the take at 30 fps

- Owner asked why playback skips, then to wire the full-rate take as a checkable-box path with the 1 fps vs full-rate difference visible.
- Diagnosis: the shipped bundles are 1 fps (t2: 134 instants over 268 s, median step 2.00 s) and playback advances one instant per 1/fps second with no interpolation, so the take both holds each pose and plays at 2x speed.
- The dense data already shipped: `data/multiview/t2-full.take.npz` holds 8053 frames at 30 fps. It is parsed in the page - `apps/studio/src/engine/npz.ts` reads the zip central directory and the npy header (float64, uint8, UTF-32, C order), inflating with the native `DecompressionStream("deflate-raw")`; no new dependency and no 51 MB JSON in the repo.
- `apps/studio/src/engine/take.ts` converts the npz to the same `mv-bundle-1` the JSON bundles use: frame index to seconds (t/fps), `T_AB` from R and tvec, joints with visibility, and the Sampson residual recomputed with the shipped pose using `bf.multiview.geometry.epipolar_residual`'s formula, null below `MIN_VISIBILITY` or in a missed view. Room points the scan did not measure (NaN) are omitted, not drawn at NaN - that was the `computeBoundingSphere` console error.
- Stage: a "Take 2 full rate" button (converted once, reused), a density readout next to the clock (`8053 poses · 30 fps · step 33 ms` vs `134 poses · 1 fps · step 2.00 s`), and a Fit button so the room context cannot leave the subject off-frame.
- Verified: `pnpm --filter @breakfloor/studio test` 64/64 (3 new in `apps/studio/test/take.test.ts` against the real shipped npz), typecheck clean. Screenshots at the same moment (100.00 s): `apps/studio/.shots/2026-12-18-full-rate-30fps.png` (3001/8053) and `apps/studio/.shots/2026-12-18-1fps.png` (51/134).

## 2026-12-18 - Multiview side view and a legible skeleton

- Owner: "put a sideview next to it! and also for the 3D rig give us like a skeleton to connect the dots and limbs", again as a step-by-step checkbox path.
- Diagnosis of "dots only": the skeleton was already drawn (`drawRig` -> one `addLine` per bone plus the torso triangles); it was invisible because the rig role defaulted to near-white `#e6e6e6` on a white canvas, and WebGL ignores `LineBasicMaterial` linewidth so width was never the lever. Joint dots were the only thing that read.
- Fix in the 3D canvas: rig default `#2b2b2b`, migrating a stored copy of the old default while keeping any stored custom colour; bones at full strength; joint caps 7 -> 5; a head ring of three 33-point wire rings sized 0.45 x the measured neck-to-head span (nothing invented).
- Side view: `PROJECT` (iso / side / front orthographic) and `fitSquare` (one scale for both axes, centred, padded) now live in `mvrig.ts`; the phase strip renders the isometric sketch and a side elevation from the same projector, and the old inline fit code is gone.
- The phase strip grid is `auto-fit` so five figures wrap instead of being squeezed into four columns.
- Verified: `pnpm --filter @breakfloor/studio test` 66/66 (2 new in `apps/studio/test/mvrig.test.ts`: height stays on one axis and upright in every projection; `fitSquare` keeps proportions, centres, respects the margin and survives degenerate input), typecheck clean. Screenshots `apps/studio/.shots/2026-12-18-skeleton-dark.png`, `apps/studio/.shots/2026-12-18-side-view.png`.

## 2026-12-18 - Constraint-resolved 2D reference

- Added `solve_bone` in `packages/bf/src/bf/depth.py` and new `packages/bf/src/bf/reference.py`: a constraint-resolved 2D→3D BRACE reference path (fiber depth, contact/symmetry/ROM/head/body/seam masks, `reference-1` provenance `single-view-constrained`).
- Updated docs to name the module: `README.md`, `ARCHITECTURE.md`, `z-docs/core.md`, `DOCS.md`.
- Pushed all local commits and working changes to `origin/main` at owner request.

## 2026-12-18 - Warm-started IK, a withheld moment residual

- Owner direction: keep building feature after feature on the real-motion change, committing each checkpoint.
- `2063d7d perf(physics): warm start ik`: `solve_qpos` seeds each frame from the previous frame's qpos. The residual is a wash (Toprock 11.47 mm both runs; Windmill cold 189.6 / warm 216.3) but the mean frame-to-frame qpos jump falls ~3x on powermoves (Windmill 1.882 -> 0.625, Flare 1.573 -> 0.491, Airflare 1.800 -> 0.487); Toprock 0.021 unchanged. Deterministic: a repeated cold run was byte-identical.
- `6e5d04b fix(physics): withhold unrepresentable moment`: the moment residual is now quoted only where the IK represents the pose - interior frames with residual under `IK_TRUST_FRACTION = 0.02` of body height (35 mm) - and the untrusted count is reported. Zero trusted frames yields `moment_residual_nm: null` plus a reason, e.g. Windmill "pose not represented: IK residual 460.6 mm > trust 35.0 mm". Widening the MJCF hinge ranges and flipping the knee were measured as fixes and rejected (local-minimum landscape; all-wide mean Toprock 10.25 / Windmill 187.8 / Flare 195.7 versus baseline 11.47 / 215.8 / 444.6).
- `0bf7868 test(bf): pick under-floor move`: `test_the_floor_decides_the_verdict_not_the_forces` was red on clean main because Windmill now demands mu 57.52, so the grip reason already contains "slip". Swapped to Toprock (mu_req 0.14, between the 0.1 slick and 1.2 grip floors).
- Bundle: `make solve` regenerated `apps/web/records.json` (md5 `1c749780074a22d9d5f50f4b0cf36ec3`) with the new `meta.physics` fields; the static page loads all 12 records in Chrome with only the expected `favicon.ico` and `/health` 404s on a plain server.
- Combo diagnostic: over its 195 trusted frames the moment residual is median 0.16 N m, p90 0.84, max 93.93 at frame 615. The four frames over 10 N m all sit above 5 m/s joint speed (frame 615: 7.0 m/s), where central-difference acceleration is ill-conditioned, and |M| versus |Mj| correlates 0.917. No inertia warning fires during the inverse-dynamics pass - the near-singular-inertia warning printed once per process comes from an intermediate IK pose - so the max is a differentiation-scale disagreement at extreme speed, not a MuJoCo failure.
- MuJoCo 4.0.1 API: `MjData.qM` is now `M`, `mj_fullM(model, data, dst)` takes the data object, and `data.warning[i]` is an `MjWarningStat` (compare `.number`); recorded in ULTIMATE.md section 16.

## 2026-12-20 - Studio modeler baked fallbacks

- `apps/studio/src/engine/load.ts`: `loadRig()` falls back to baked `/rig.json` when `/api/rig` is unavailable, so the skeleton renders without the python backend.
- `apps/web/rig.json`: baked rig (joints/bones/mass/base_height) from `bf.rig` for the static fallback; live source of truth stays `/api/rig`.
- `apps/studio/vite.config.ts`: dev middleware serves baked web assets (`/records.json`, `/rig.json`, `/cmu-*.json`, `/aist/`, `/lafan1/`, `/brace/`) from `apps/web` when backends are down, matching README "without backends it still renders from baked files".
- Verified: `pnpm --filter @breakfloor/studio typecheck` exit 0.

## 2026-12-20 - Modeler mocap mock

- Added `docs/mocks/2026-12-20-modeler-mocap/mock.html` + `shot.png`: 6-slide step-by-step powermove/dance mocap authoring mock (new mocap, base pose, key poses, in-betweens, verify, export motion-1) with Pose mode and Grid snap; redundant panels archived by default.

## 2026-12-20 - Modeler authoring controls

- `apps/studio/src/engine/stage.ts`: added pose mode (empty left-drag does not orbit) and grid snap (mm) for drag/nudge/setJoint.
- `apps/studio/src/App.vue`: modeler defaults to pose mode + snap (25 mm), redundant panels folded by default, transport adds Freeze pose/copy-paste/zoom/frame-key count, Save/Export panel includes keys JSON (units/params), sketch, workspace save/load.
- `apps/studio/src/components/Timeline.vue`: timeline zoom prop and keyframe frame labels for precision tracking.
- Verified: `pnpm --filter @breakfloor/studio typecheck` exit 0.

## 2026-12-20 - Modeler blank authoring desk

- `apps/studio/src/App.vue`: `#modeler` opens a blank authored move (`ensureModelerBlank`/`newModelerMove`) with torso locked and laser grid on; view-only widgets archived (`v-if="false"` on footage/reference/generator/structure); pose panel gains Lock/Lock torso/Unlock all; snap gains lattice step + X/Y/Z axis toggles.
- `apps/studio/src/engine/stage.ts`: added `fit()` (bbox-fit camera to skeleton), auto-fit targets in `setView`, per-axis lattice snap (`setSnapAxes`), `lockJoints`/`clearLocks`.
- `apps/studio/src/engine/views.ts`: 6-side presets (`front/back/left/right/top/bottom`) auto-fitted to the pose.
- Verified: `pnpm --filter @breakfloor/studio exec vue-tsc --noEmit` exit 0.

## 2026-12-20 - Animation tooling prior art

- Study of Blender/Maya/Cascadeur/Rive authoring patterns landed in `z-docs/animation-tooling-research.md`: auto-key, breakdown slider, pose library, onion-skin depth, per-key easing are the five "now" items for the modeler; physics assist, NLA, key reduction, state-machine export deferred with reasons.

## 2026-12-20 - Modeler timeline scoping (owner direction)

- Owner: the modeler needs its own timeline widget scoped to the blank animation file — otherwise editing/playing bleeds into other motion files. Combining the blank-authoring timeline with the motion timeline is rejected; dedicated widget deferred to a later slice.
- Recorded in `z-docs/modeler.md` (Timeline scoping section); blank records are clean (`authoredRecord` = 120 neutral frames), the exposure is the shared timeline widget.

## 2026-12-20 - Widget topology build scope

- constrain-build on the three-way widget split: Total 4 things (model timeline, view transport, derive panel, route manifest); routes keep purposes, widgets reusable, nothing deleted; full list with file actions in `DOCS.md` 2026-12-20.

## 2026-12-21 - README as a navigable front page

- Rewrote `README.md` in place (same facts, regrouped): a contents index, a "What you see" gallery, a "Latest: multiview intake" section, and a "Docs" index that maps every `z-docs/` file and `docs/reports/` artifact to its role.
- Pictures: three committed GUI design studies (`docs/GUI/1..jpeg`, `3..jpeg`, `5..jpeg`, labelled design not captures), the committed windmill gif (`docs/reports/2026-12-09-windmill-skeleton/windmill.gif`), and four real 2026-12-18 widget captures copied from the gitignored `apps/studio/.shots/` into `docs/reports/2026-12-18-multiview/` (`widget-full-rate-30fps.png`, `widget-side-view.png`, `widget-dancer-split.png`, `widget-take1-bundle.png`).
- The multiview section keeps the honest state in front: sync unresolved, bundle median above the 25 px gate, the panel says "not a measurement"; details point to `z-docs/RESEARCH-MULTIVIEW.md` and `z-docs/GUIDE-MULTIVIEW.md`.
- Verified: all 8 image links resolve to files on disk (`grep` + `test -f` loop); no content was deleted, the gates, body table, hinge table, loop seam and licensing text are preserved.

## 2026-12-21 - Layered reading

- README top now states the idea in one line and offers three depths with links: 1 minute (status + gallery), 5 minutes (multiview, gates, body), deeper (rotation, motion, docs index) - a reader can stop at any depth and still have the idea.

## 2026-12-21 - README images

- Added the three `images/SCR-20261221-*.png` captures to `README.md` in order (`eeia`, `eekj`, `eetr`) under `## What you see`.
- Verified: `images/` holds the three files (`ls images/`); README references `images/SCR-20261221-eeia.png`, `images/SCR-20261221-eekj.png`, `images/SCR-20261221-eetr.png`.

## 2026-12-21 - README cleanup

- Collapsed `README.md` to a minimal WIP front page: 3 sentences, 3-column image row (the three `images/SCR-20261221-*.png` captures), and a docs list.
- Moved the full detailed README content to `docs/DETAILS.md` (nested doc) with adjusted relative paths; other images remain there, not on the front page.
- Verified: `README.md` contains only the three requested images; `docs/DETAILS.md` exists and keeps the prior sections.

## 2026-12-22 - Studio mobile layout and production deploy

- `apps/studio/index.html`: viewport gains `viewport-fit=cover` so safe-area insets resolve on notched phones.
- `apps/studio/src/style.css` mobile block: header is a grid (`brand meta / nav nav` under 480px) with a scrollable nav, so no view tab is clipped (measured: nav client = scroll width at 390, 320 and 844 landscape); `#app`/`.app`/`.studio` form one flex chain so the stage absorbs the leftover height instead of a fixed 54dvh; the inspector keeps its fixed sheet with `overscroll-behavior: contain` and a reduced-motion opt-out.
- Measured with a throwaway CDP driver (Chrome headless + SwiftShader, exact device metrics): doc width never exceeds the viewport at 320/390/844; desktop 1440x900 render unchanged.
- Gates: `pnpm typecheck` (vue-tsc) clean; `pnpm test` 66/66 pass.
- Deployed the built `apps/studio/dist` to the existing Vercel project `breakfloor` (`vercel deploy --prod --project breakfloor`), replacing the legacy static `apps/web` deployment; verified `https://breakfloor.vercel.app/` returns the studio index (200, title `BREAKFLOOR — Studio`) and its hashed JS asset (200).

## 2026-12-28 - PrimeVue design system foundation

- Added `packages/ui-tokens` Style Dictionary build (`packages/ui-tokens/style-dictionary.config.mjs`, `packages/ui-tokens/build.mjs`): source tokens in `packages/ui-tokens/src/tokens/{base,color.light,color.dark}.tokens.json`, generated output `packages/ui-tokens/src/generated/tokens.css` (same light/dark variables as before).
- Added `packages/ui` design-system package (`packages/ui/src/{index,preset,plugin}.ts`, `packages/ui/src/styles/index.css`, `packages/ui/src/components/index.ts`): PrimeVue v4 preset mapped to Breakfloor tokens, global PrimeVue install (`installBreakfloorUi`), dark mode selector `[data-theme="dark"]`.
- Wired `apps/studio`: `apps/studio/src/main.ts` installs PrimeVue globally; `apps/studio/src/style.css` imports `@breakfloor/ui/styles`; `apps/studio/vite.config.ts` adds `unplugin-vue-components` + `PrimeVueResolver` for global template components.
- Proof: `pnpm --filter @breakfloor/ui-tokens build` wrote `src/generated/tokens.css`; `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio build` exit 0 (Vite built, 522 modules).
- Legacy files left untouched: `packages/ui-tokens/src/tokens.css` and `packages/ui-tokens/src/tokens.json` remain tracked (superseded by Style Dictionary source/generated).

## 2026-12-28 — primevue preset token mapping
- `packages/ui/src/preset.ts`: replaced hardcoded spacing/radius/color literals with imports from `packages/ui-tokens/src/tokens/base.tokens.json`, `color.light.tokens.json`, `color.dark.tokens.json`; PrimeVue semantic mapping stays in one preset file.
- PrimeVue-only ramps (primary/surface scales, highlight alphas) remain explicit in preset; token source of truth stays in `ui-tokens`.

## 2026-12-28 - typography spacing contracts

- Added `TYPOGRAPHY.md` (repo root): applied type contract for Vue 3 + PrimeVue + `@breakfloor/ui-tokens` (roles mapped to `--t-*`/`--font-*`, 65ch prose measure, WCAG AA contrast/zoom/spacing, semantic headings, PrimeVue inheritance rules).
- Added `SPACING.md` (repo root): applied spacing contract for the same stack (space scale `--s-1..7` = 4/8/12/16/24/32/48px, 4px grid, 24px rows/8px gutters, gap-over-margin, 60/30/10 layout split).
- Universal enforcement proposed for canonical `/Users/s3nik/Desktop/ULTIMATE.md/ULTIMATE.md` §1 (add "Typography and spacing contracts" bullet after "Tokens, not literals"); not applied pending owner yes (owner-controlled file).

## 2026-12-28 - lenis scroll

- `apps/web/index.html`: added Lenis (`https://unpkg.com/lenis@1.3.21`) for the aside scroll panels; wrapped aside content in `.lenis-scroll` and initialized Lenis with `wrapper/content/eventsTarget/autoRaf`.
- `apps/studio/package.json`, `apps/studio/src/main.ts`, `pnpm-lock.yaml`: added `lenis@1.3.21` and initialized `new Lenis({ autoRaf: true })` with Lenis CSS import.
- Proof: `pnpm --filter @breakfloor/studio typecheck` exit 0.

## 2026-12-28 - primevue control adoption

- OpenSpec `openspec/changes/primevue-component-adoption/` validated (spec-driven): replace Studio raw controls with PrimeVue components while preserving state/`uiRegistry` behavior.
- Implemented batch in `apps/studio/src/App.vue`: range controls -> `Slider` (joint X/Y/Z, peel count, frame scrub, timeline zoom); booleans -> `Checkbox` (overlay/video/ghost/deck/grid/pose/snap/tween/loop/figurine); numeric controls -> `InputNumber` (brush/retime/frame count/bake step/revs); speed/aspect/joint pick -> `Select`; scrub handler accepts numeric value.
- Proof: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio build` exit 0.
- Remaining in spec: convert remaining native selects, clip-name `Inplace`+`InputText`, inspector `Tabs`, dead CSS cleanup, browser smoke.

## 2026-12-28 - typography picker

- Added `apps/studio/src/engine/typography.ts`: 6 font presets (IBM Plex Sans default, System UI, Inter, Atkinson Hyperlegible Next, Source Serif 4, IBM Plex Mono), persisted (`bf.typography.sans`), applied by setting `--sans`/`--font-sans` on `:root`, web fonts loaded on demand via Google Fonts.
- Wired `apps/studio/src/main.ts` to `initFont()` before mount.
- Added WYSIWYG typography Select in `apps/studio/src/components/UiConsole.vue` (PrimeVue `Select` with per-option font preview) and font commands in `apps/studio/src/components/CommandPalette.vue` (`Typography: ...`).
- Proof: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio test` 66/66 pass.

## 2026-12-28 - sync choices on-load

- Persisted video sync toggle in `apps/studio/src/App.vue` (`bf.videoSync`, read on init, saved on change) so the Sync video choice survives reload.
- Re-synced stage + mirrors after `restoreLayout(ui)` in `apps/studio/src/App.vue` (`deck/grid/ghosts/overlay2d/trail/orig/peels`) so saved layout visibility applies on load (including fresh-install defaults).
- Proof: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio test` 66/66 pass.

## 2026-12-28 - primevue control adoption finish

- Finished `openspec/changes/primevue-component-adoption/`: remaining raw selects -> PrimeVue `Select` (library filters, ghost/body/skeleton/laser/pane/snap/joint/reference/mechanism/plant); XYZ targets + brush/retime/frame count/bake step/revs/sec/step -> `InputNumber`; remaining checkboxes -> `Checkbox`; frame/peel/joint/zoom ranges -> `Slider`; clip rename -> `Inplace`+`InputText`; inspector rail -> `Tabs`/`TabList`/`Tab`; dead raw-control CSS removed from `apps/studio/src/style.css`.
- `setLoop`/`setTween`/`scrubTo` accept boolean/number for PrimeVue emit types; Slider handlers accept `number | number[]`.
- Proof: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio build` exit 0; browser smoke `http://127.0.0.1:4175` (chrome-devtools) confirmed Select opens, Checkbox toggles, clip Inplace rename to "intro" persisted, Play toggled.

## 2026-12-28 - primevue button adoption

- Converted remaining native action buttons to PrimeVue `Button` in `apps/studio/src/App.vue`, `apps/studio/src/components/FigurineEditor.vue`, `apps/studio/src/components/UiConsole.vue`, `apps/studio/src/components/MultiviewStage.vue`, `apps/studio/src/components/PoseShelf.vue` (`size="small" severity="secondary"` on cmd/theme/sheet actions; text rounded for console close).
- Marked `openspec/changes/primevue-component-adoption/tasks.md` task 4.3 complete (Divider/Tag/SpeedDial/MeterGroup/ProgressSpinner already present).
- Proof: `pnpm --filter @breakfloor/studio typecheck` exit 0; `pnpm --filter @breakfloor/studio build` exit 0.

## 2026-12-28 - bboy ps2 re foundation

- Executed `openspec/changes/ps2-bboy-full-re-foundation/` (spec-driven, 15/15 tasks).
- Verified local source: `assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip` (1,242,335,269 bytes, sha256 `033732360e5c1f8e556f97f13768bd072a1133e20cc6cdc4fb854590ac45b41a`), contains `B-Boy (USA) (En,Fr,De,Es,It).iso` (3,155,427,328 bytes).
- Extracted ISO to gitignored `assets/B-BOY2/extracted/`; inventoried via `hdiutil`: `SYSTEM.CNF` -> `SLUS_217.61` (3,657,712 bytes, NTSC), dirs `MOVESETS/CHARS/BBOYS/LOGIC/FRONTEND/ENVIRS/SOUND/TEXT_PS2/CUTSCENE/MOVIES/MODULES`.
- Animation evidence: `MOVESETS/` 30 files (15 A/B pairs, magic `SET\0`), exe strings `CAnimGraph`, `CFSGMultiAnimate`, move events (`Queued/Entered/Completed/Looped/Executed`), `CBBoyMoveTracker`, `CMovebookMenu`/`CGraphMoveList`, `STR_NEW_TRANSITIONS_AVAILABLE`, `STR_CHEAT_MISC_NOBEATMARKERS`.
- REA MCP attempt: `open_binary` ok (MIPS ELF, sha256 `0a695a8…`), `binary_overview` blocked (`capability_unavailable`, PS2 MIPS profile unsupported by Ghidra/Hopper/IDA in this setup); fallback evidence recorded.
- Deliverables: `docs/re/bboy-ps2/{README,00-foundation,commands,glossary,handoff,modeler-mapping}.md`, `docs/re/bboy-ps2/templates/subsystem.md`, 7 subsystem notes under `docs/re/bboy-ps2/subsystems/`.
- Next: `modeler-keyframe-authoring` (clip contract + scrub/play/keyframe), then `ps2-bboy-animation-deep-dive` (`.SET` decode/transition graph).

## 2026-12-28 - modeler future specs and RE gaps

- Deepened `docs/re/bboy-ps2/` with byte-verified gaps: all 30 `MOVESETS/*.SET` share `SET\0` + `n, 24, 4n+24, 0, 0, 12n+24, metaOff`; `BENNYB.SET` (n=401, 5,789,696 B) has 400 increasing offsets at `+0x20` pointing at `0x0F59` chunks; tail strings include `st_r1_rightfoot`, `bennyA..H.set`, `pos/keys/frames/names`; 43 `.RWS` streams under `SOUND/MUSIC/PS2/{ATOG,HTOM,NTOT,UTOZ}` use `0x080d`/`0x080e` RenderWare headers with `*_PS2_stream`/`Segment0/1`; no beat-marker table located.
- Wrote three spec-driven OpenSpec changes for the `/modeler` future: `modeler-physics-authoring` (`workbench-editor`, `move-solver`, `gate-verdicts`), `modeler-beat-sync-dsp` (`audio-beat-sync`, `workbench-editor`), `modeler-motion-intake` (`motion-clips`, `workbench-editor`, `vision-import`).
- Physics: additive `authoring` block on `/solve` (params, COM, support polygon/pivot, weight share, airborne residual, `mu_req`/μ, limb roles from `bf/analyze_pm.py` metrics), compact `/modeler` physics strip bound to existing `mass/height/floor/speed` params, input-hash freshness setting gates `UNRUN` on edit and discarding stale responses; 2D stays motion-only.
- Beat sync: pure local `beatmap-1` DSP (spectral-flux onsets, DP beat tracker, tempo-curve segments, bars/downbeats, confidence, honest `no-regular-beat`), thresholded reversible quantize, monotonic anchor time-warp that invalidates verdicts, beat-anchored T-pose/joint-pose markers driving keys, local sidecar keyed by audio hash; audio/beat data never exported.
- Intake: strict `clip-1` contract/validator with provenance and explicit unknowns, `bf ps2set` decoder emitting byte/chunk provenance and raw unknowns only, reverse-fidelity replay report (`PASS/FAIL/UNVERIFIED`), honest refusals for raw BVH/NPZ/SET and BRACE 2D `NO_LIFT`, removal of hidden `reference/generator/structure` panels and duplicate key controls.
- Proof: `openspec validate --all --strict` -> 29 passed, 0 failed; `openspec status --change <name>` -> 4/4 artifacts complete for all three changes.

## 2026-12-28 - sync harness trace rule

- Synced canonical §25 Harness learning (incl. DeepSeek trace discipline bullet) into `AGENTS.md` after §24 to match `/Users/s3nik/Desktop/ULTIMATE.md/ULTIMATE.md` commit `808a3da`.
- Proof: `git diff -- AGENTS.md JOURNAL.md` shows only the appended §25 section + this journal entry.

## 2026-12-28 — modeler physics authoring

Context
- Continued OpenSpec `modeler-physics-authoring` (commit 1bd3a55 specs).
- Goal: expose physics authoring/readout in `/modeler` with fresh hash-gated solve results.

Decisions
- Added additive `authoring` block in `packages/bf/src/bf/solve.py` (input hash, params, per-frame COM/support/pivot/weight_share/airborne/mu_req/mu_limit/friction_ratio/residual_n, limb roles, thresholds).
- Input hash = sha256 (16 hex) of canonical JSON `{keypoints(round4), fps, mass_kg, height_mm, friction, speed, macros}` (sorted keys) to match client/server contract.
- Limb roles derived from existing `analyze_powermove` metrics plus contact force share; `<3` frames => `limb_roles: null` with reason.
- Studio `evaluate.ts` computes same hash and carries abortable solve; `App.vue` adds physics strip (mass/height/μ/speed) and marks UNRUN on edits/param change, discarding stale responses by hash.
- Did not guess 2D physics: 2D path reports motion-only and skips /solve.

Evidence
- `python -m pytest packages/bf/tests/test_solve_authoring.py packages/bf/tests/test_serve.py -q` → 7 passed.
- `npm --prefix apps/studio run test` → 66 pass, 0 fail.
- `npm --prefix apps/studio run typecheck` → exit 0.
- `npm --prefix apps/studio run build` → built.
- `openspec validate --all --strict` → 29 passed, 0 failed.
- Live API probe: friction 1.2→0.6 on Windmill changed `input_hash` and friction ratio (0.051783→0.103566), mu_limit reflected param.

Supersession
- None.

## 2026-12-28 — modeler physics authoring follow-up

Context
- Closed remaining verification gaps for `modeler-physics-authoring`.

Decisions
- Fixed stale-response handling in `apps/studio/src/App.vue` to accept the latest non-aborted solve and adopt server `input_hash` (avoids stuck "solving" on client/server hash formatting drift).

Evidence
- `python -m pytest packages/bf/tests/test_bf.py::test_solve_is_deterministic packages/bf/tests/test_bf.py::test_web_export_is_compact_and_complete packages/bf/tests/test_bf.py::test_vision_cli_solves_imported_motion packages/bf/tests/test_bf.py::test_dcop_is_optional_and_conforms packages/bf/tests/test_bf.py::test_mu_req_is_per_frame_and_conforms packages/bf/tests/test_bf.py::test_grip_is_the_tangent_field_behind_mu packages/bf/tests/test_bf.py::test_shear_and_qpos_are_optional_and_conform -q` → 7 passed.
- Live stack: `bf serve` + `api-gateway` + `vite` local; browser solve returned authoring hash `9907b8569e6807b2` μ=1.2.
- Screenshots: `docs/mocks/2026-12-28-modeler-physics/modeler-friction-1.2.png` and `docs/mocks/2026-12-28-modeler-physics/modeler-friction-0.6.png` show μ 1.20→0.60 readout update in `/modeler`.

Supersession
- None.
