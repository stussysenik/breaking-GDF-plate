## 1. Contract

- [x] 1.1 Add `MvBundle` to `packages/contracts/src/index.ts`: format `mv-bundle-1`, units, take ids, fps, instants with t/d/T_AB/K/room/joints/residuals
- [x] 1.2 Studio loader `apps/studio/src/engine/multiview.ts` refuses a missing format, units or joint-count mismatch and names the field
- [x] 1.3 Headless `scripts/multiview.check.ts`: valid fixture loads, malformed fixture refused, joints above 25 px flagged

## 2. Produce today's bundle

- [x] 2.1 `packages/bf/src/bf/multiview/bundle.py` writes `mv-bundle-1` from paired frames + refined T_AB + 2D joints
- [x] 2.2 CLI `bf multiview bundle <take> --out <path>` wired through `cli.py`
- [x] 2.3 Test: bundle round-trips; every stored residual recomputes from the stored pose within 1e-9
- [x] 2.4 Generate the Take 2 bundle from the real refined poses; commit it only if small, else document the command
  - `data/multiview/t2-1fps.take.npz` (302K) + `data/multiview/t2-1fps.json` (836K): 134 instants, 2441 paired joints, median 82.3 px
  - regenerate: `bf multiview bundle data/multiview/t2-1fps.take.npz --out data/multiview/t2-1fps.json` (byte-identical, `cmp` verified)

## 3. The widget

- [x] 3.1 `MultiviewStage.vue`: two frusta at T_AB, room cloud, 2D joints as rays, epipolar lines
- [x] 3.2 Timeline scrub over paired instants; per-view camera toggle
- [x] 3.3 Per-joint residual table with the 25 px gate; pass/fail colour only
  - Take 2 bundle loads: 82.3 px median shown as fail, instant 29.5 px, 33-joint table
- [x] 3.4 motion-1 loader plays 3D joints, traces and speed/acceleration readouts
  - demo motion: 90 frames, 25 joints, 30 fps, 1507 mm/s at joint j0
- [x] 3.5 Fixture motion-1 animates and the fixture bundle renders; one screenshot captured for the PR
  - `apps/studio/.shots/mv-widget-t2-framed.png` (real bundle), `mv-widget-t2-60.png` (scrubbed), demo bundle 0.4 px

## 4. Analysis

- [x] 4.1 Trajectory trace toggle per joint
  - checkbox per row in the motion table (`MultiviewStage.vue:573`), drawn from `traceAt`
- [x] 4.2 Speed / acceleration per joint for motion-1 records
  - per-row mm/s and mm/s² (`MultiviewStage.vue:542,572`) plus the selected-joint readout
- [x] 4.3 Export the residual table as CSV
  - `downloadCsv` (`MultiviewStage.vue:412`), button shown for bundles
