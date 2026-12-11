## 1. Contract

- [x] 1.1 Add the optional `space` discriminant (`"3d" | "2d"`) plus the 2D keypoint, torso-scale, box and gate-flag fields to `packages/contracts/src/index.ts`; default to `"3d"` on read
- [x] 1.2 Extend the Python motion schema in `packages/bf/src/bf/motion.py` to read and write `space`, keeping legacy files valid as 3D
- [x] 1.3 Add a round-trip test: a 3D record without `space` reads as 3D, a 2D record keeps pixels, torso scale and licence

## 2. BRACE 2D intake

- [x] 2.1 Add `--space 2d` to `bf brace motion` in `packages/bf/src/bf/cli.py`; emit COCO-17 `x, y`, the per-frame box, segment identity and the S-Lab 1.0 licence, with no lift
- [x] 2.2 Assert in a test that the 2D path never calls `bf.lift` and that the licence tag is present
- [x] 2.3 Run it on one powermove segment and check the record against the parquet values

## 3. Normalization and gate

- [x] 3.1 Implement torso scale (shoulder midpoint to hip midpoint) and the geometric gate (normalized bone ratio band, torso floor) in `packages/bf/src/bf/analyze2d.py`
- [x] 3.2 Port the same formulas to `apps/studio/src/engine/analytics2d.ts` (the 2D module; the `space` dispatch happens at the panel call site in 6.1, so no dead switch ships first)
- [x] 3.3 Add the shared golden-vector fixture and tests in both languages that read it
- [x] 3.4 Prove the no-confidence rule: a record with constant scores gates on geometry only

## 4. 2D analytics

- [x] 4.1 Implement symmetry about the hip midpoint, contact runs against the box bottom, tempo in frames, and DTW to a reference in `analyze2d.py`
- [x] 4.2 Emit the analysis sidecar JSON with coverage next to every metric
- [x] 4.3 Refuse 3D-only quantities (CoP, spin, hinge ROM) with a named reason
- [x] 4.4 Run the analysis over all 462 BRACE powermove segments and record the coverage distribution in `JOURNAL.md`

## 5. Studio flat view

- [x] 5.1 Mock the flat 2D view and the 2D panel set against real BRACE output; screenshot to `docs/mocks/<date>-studio-2d/` and take the owner's yes
- [x] 5.2 Add the 2D adapter to `apps/studio/src/engine/mocap.ts` and group 2D records beside 3D families with a space label
- [x] 5.3 Lock the stage camera to orthographic when the selected record is 2D, drawing keypoints, box and floor line
- [x] 5.4 Keep the shared transport: play, pause, scrub and fps work identically for 2D
- [x] 5.5 Add the viewport 2D/3D switch: it names the record's space, 2D records open flat (orthographic) and 3D records open in perspective; a 2D projection stays available for 3D records, and the 3D orbit stays available for 2D records with the no-depth reason stated (owner ask 2026-12-11)
- [x] 5.6 Load BRACE 2D records in the Studio library: a gitignored `apps/web/brace/` folder fed by its manifest, the BRACE family filter, a space chip, and the non-commercial licence chip (owner ask 2026-12-11)

## 6. Panels

- [x] 6.1 Declare each panel's space and render coverage next to every 2D metric
- [x] 6.2 Disable 3D-only panels for 2D records with the reason shown, never an empty or fabricated value
- [x] 6.3 Label 2D records `2D (unverified)` and keep Gate 2 / Gate 3 UNRUN with the 3D-data reason

## 7. Verification

- [x] 7.1 Run `pytest` for the Python changes and `vue-tsc --noEmit` plus the Studio build
- [x] 7.2 Add the licence guard test: no BRACE-derived 2D record can be written into `apps/web/records.json`
- [x] 7.3 Play one real BRACE 2D record in the Studio and capture the before/after screenshot for the PR
