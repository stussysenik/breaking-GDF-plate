## 1. Package and contract

- [x] 1.1 Create `packages/bf/src/bf/` with `pyproject.toml`, console script `bf`, version `0.1.0`
- [x] 1.2 Write `record.py`: schema constants, units, quadrant order, `write_record`, `read_record`
- [x] 1.3 Write `record.py` validation with one named violation per line
- [x] 1.4 Wire `bf validate <file>` with exit 0 / non-zero
- [x] 1.5 Property tests: shape, units, axis, quadrant order, negative force, bad fps

## 2. Rig and moves

- [x] 2.1 Write `rig.py`: 25 joints, 16 bones, segment mass fractions, two-bone IK
- [x] 2.2 Write `moves.py`: six authored moves as pelvis/tilt/yaw/hand/foot curves
- [x] 2.3 Solve targets to keypoints at 60 fps; assert hand target within 2 mm
- [x] 2.4 Combo stitching: concatenate moves, blend 4 frames at the seam
- [x] 2.5 Test: `T = 120` for a 2 s move; IK residual under 2 mm

## 3. Solver

- [x] 3.1 COM from segment masses and keypoints; differentiate to `a_COM`
- [x] 3.2 Total ground reaction `m(a_COM + g)`; zero when airborne
- [x] 3.3 Split over planted cells by inverse-square distance; compute CoP
- [x] 3.4 Gate 1 evaluation: residual %, CoP error mm, peak BW, offending cell
- [x] 3.5 `mujoco_check.py`: MJCF deck + 9 tiles, `mj_inverse`, `mj_contactForce`, per-frame delta
- [x] 3.6 `bf solve <move>` writes one record; repeat solve is element-wise identical
- [x] 3.7 Tests: static support within 2 %, free flight zero, CoP on single cell within 1 mm

## 4. Editor

- [x] 4.1 `studio/app.py`: GLFW window, GL context, ImGui backend, ModernGL context
- [x] 4.2 `studio/viewport.py`: FBO, orbit/pan/zoom camera, deck, grid, rig, trails, force vectors, CoP
- [x] 4.3 `studio/theme.py`: monochrome chrome, state colour only, 11/12/14 px type, 24 px rows
- [x] 4.4 Layout: left combo stack, centre viewport, right inspector and gates, bottom DAW timeline
- [x] 4.5 Timeline: beat grid, playhead, move diamonds, contact markers, play/pause/step/loop/scrub
- [x] 4.6 Inspector: mass, speed, friction sliders; debounce; worker thread; latest request wins
- [x] 4.7 Tile heatmap with value labels and selection
- [x] 4.8 Gate panel: PASS / FAIL / UNRUN with the numbers and the missing input named
- [x] 4.9 `bf studio` entry point; screenshot at 1440×900 and verify paint

## 5. Web player

- [x] 5.1 `bf export-web <record>` writes `record.web.json`
- [x] 5.2 `apps/web/index.html`: Three.js scene, deck, rig, heatmap, transport, gates
- [x] 5.3 Load a record by URL parameter and by drop
- [x] 5.4 Verify in Chrome: scrub, heatmap, UNRUN gates, no console error

## 6. Documentation and gate

- [x] 6.1 Root `README.md` with the run table and the four commands
- [x] 6.2 `DOCS.md` active state and task ledger updated
- [x] 6.3 `JOURNAL.md` dated entry: why analytic primary, why one package
- [x] 6.4 Verification run: `bf validate`, `bf solve`, tests, editor screenshot, web screenshot

## 7. Second pass — motion fidelity and the world-facing workbench

The first pass produced correct numbers from motion that stalled at every key,
and a viewer that could only show one record at a time. This pass fixes both.

- [x] 7.1 Replace per-segment smoothstep with a C1 cubic Hermite fit (Catmull-Rom
      tangents) on all 21 authored channels, so velocity crosses a key instead of
      stopping at it; test pins speed at Toprock's interior keys
- [x] 7.2 Stop wrapping a non-looping trajectory: `rig.closes()` decides
      periodicity, and the MuJoCo cross-check takes the same flag. The combo seam
      fell from 51 BW of invented force to a plausible peak
- [x] 7.3 `bf web`: solve all six moves plus the combo and write one `web-2`
      bundle (`apps/web/records.json`) with shared geometry and mass fractions
- [x] 7.4 Workbench surface: move library with verdict dots, force bars per
      loaded cell, CoP cross, 26-sample ghost trails, COM marker, five views,
      gate and method panels, live mass/speed derivation from the solved record
- [x] 7.5 Vendor three.js into `apps/web/vendor/` so the page needs no CDN
- [x] 7.6 Fix the studio capture: ImGui framebuffer scale is set after the GLFW
      backend exists, so the Retina render is no longer drawn into one quarter
- [x] 7.7 `bf web` bundle plus both surfaces re-verified; 18 tests green
