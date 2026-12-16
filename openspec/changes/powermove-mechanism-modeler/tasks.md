## 1. Contract

- [ ] 1.1 Add `PowermoveMechanism`, `ContactInterval`, `GeneratedKeys`, and `PowermoveAnalysis` types to `packages/contracts/src/index.ts`
- [ ] 1.2 Add the matching dataclasses plus JSON read/write in `packages/bf/src/bf/powermove.py`; unknown fields are ignored on read
- [ ] 1.3 Test: a mechanism JSON round-trips Python → TypeScript → Python with identical values; a keys file without `meta.modeler.mechanism` still reads
- [ ] 1.4 Delete the hand-coded `Windmill`, `Flare` and `Airflare` spline builders from `packages/bf/src/bf/moves.py`; wire `bf/powermove.py` so `MOVES`, `bf web`, `bf serve`, `data/records/*.npz`, and `apps/web/records.json` serve all general powermoves from `data/mechanisms/*.json`

## 2. Python generator & general powermoves catalog

- [ ] 2.1 Write `packages/bf/src/bf/powermove.py` as one generic expander with no per-move branches: load a mechanism source → phase curves & contact intervals → Pose keys → IK joint keys, closed seam by construction
- [ ] 2.2 Author `data/mechanisms/<move>.json` for the general powermove catalog (`windmill`, `flare`, `airflare`, `backspin`, `swipe`, `halo`, `headspin`): contacts, pivot, orbit, yaw, trunk, limb phases, tempo range, symmetry; no Python file names a move in a branch
- [ ] 2.3 Refusals by name with no partial keys: >600 frames, tempo outside the representation's declared range, orbit target outside IK reach, invalid contact interval — each returns `{ok: false, reason, frame?, joint?}`
- [ ] 2.4 Expose `GET /mechanisms` and `POST /generate` on `bf serve`, and `bf powermove list` / `bf powermove generate` on the CLI
- [ ] 2.5 Tests in `packages/bf/tests/test_bf.py`: closed-seam equality, mirror-plant seam, over-cap refusal names the frame count, CLI and HTTP output byte-identical after JSON normalization, and an AST/source scan proving no move name branches in `bf/powermove.py`

## 3. Studio viewer list, engine, and mechanism panel

- [ ] 3.1 Surface a quick move/powermove picker in the `3D` viewer (`#studio-3d`) and `Powermoves` visibility in `Library`, with multi-rev powermoves ready to select and play immediately
- [ ] 3.2 New `apps/studio/src/engine/mechanism.ts`: per-move defaults read from `/api/mechanisms`, validation, `toRequest()` / `fromKeys()`; headless `scripts/mechanism.check.ts`
- [ ] 3.3 Replace the slice-1 panel body in `apps/studio/src/App.vue` with the mechanism panel (mechanism source, plant side, revolutions, seconds/rev, BPM, key step, orbit radius/height/plane tilt, trunk tilt/roll, leg straddle/tuck, optional 3D reference remix); delete `apps/studio/src/engine/powermove.ts`
- [ ] 3.4 Debounced generate at 120 ms with last-request-wins against `/api/generate`; a refused request keeps the last good keys on stage and shows the named reason; fix panel select/input width overflow

## 4. Stage handles

- [ ] 4.1 Orbit ring, plant pivot, yaw ring and trunk arc handles in `apps/studio/src/engine/stage.ts` with mm/degree readouts
- [ ] 4.2 Hand and foot target handles with deck snapping where the representation allows
- [ ] 4.3 A refused drag leaves the previous parameter in place and names the joint and frame

## 5. Timeline

- [ ] 5.1 Beat grid at BPM, key diamonds, phase bands, contact intervals, loop-seam marker, and clickable gate failure ticks on one axis
- [ ] 5.2 Playhead scrub pauses playback and shows the exact frame; clicking a failure marker jumps to that frame
- [ ] 5.3 Headless test: 120 BPM at 60 fps places a beat tick every 30 frames; a marker click lands on its frame

## 6. Curves panel

- [ ] 6.1 Channels: pelvis XYZ, yaw, tilt, roll, contact targets, each with C1 tangent handles
- [ ] 6.2 Kink detection above the solver step tolerance, named by channel and frame, with no auto-smooth
- [ ] 6.3 An applied tangent edit reaches the generated keys and the next Evaluate uses them

## 7. Contacts panel

- [ ] 7.1 Interval list (joint, start phase, end phase, `pin`/`slip`, load share) seeded from the mechanism source
- [ ] 7.2 Add, remove and retime intervals on the timeline; each interval gets a stage marker
- [ ] 7.3 Pin reports zero horizontal slip or names the slipping frame; slip reports measured displacement

## 8. Gate panel

- [ ] 8.1 Evaluate bakes the current keys and calls the existing `/api/solve`; render the Gate 1 rows exactly as returned
- [ ] 8.2 Every failure names joint, frame and limit; an unreachable solver reads UNRUN with the reason
- [ ] 8.3 Prove no client-computed PASS path exists (grep/check over `apps/studio/src/engine`)

## 9. Human digital twin & debug skeleton

- [ ] 9.1 Default stage body to the clean opaque skinned human digital twin (`smplx-neutral`, with `smplx-male`, `smplx-female`, `mixamo-*`, and `rigify` selectable); remove anatomical ribs, skull eye sockets, vertebrae, and flattened anatomical floor shadow from the default render
- [ ] 9.2 Skeleton becomes an off-by-default debug overlay (joint centres and L/R-tinted bone axes only); toggling it changes nothing else
- [ ] 9.3 Proportion check at 1500, 1750 and 2050 mm within 5 % of the Python `SEG_FRACTION` (`scripts/body.check.ts`)
- [ ] 9.4 Owner visual gate: screenshot the digital twin on the real stage before production styling is called done

## 10. Powermove biomechanical analysis

- [ ] 10.1 Add `packages/bf/src/bf/analyze_pm.py` and `apps/studio/src/engine/powermoveAnalysis.ts` computing limb flows, bilateral/phase symmetries, central points (COM, dCoP, pivot, spin axis), torque budget, inertia modulation, and initiating vs offsetting angular momentum decomposition ($H = \sum_\ell H_\ell$)
- [ ] 10.2 Add unit tests proving $\sum_\ell H_\ell = H$ exactly and verifying initiating vs offsetting limb identification on Windmill and Backspin
- [ ] 10.3 Expose the analysis panel and 3D stage vectors/central-point markers in both `3D` viewer and `Modeler`

## 11. Persistence, undo, export

- [ ] 11.1 Mechanism and panel layout persist through `apps/studio/src/engine/storage.ts`; a blocked store shows a note and never throws
- [ ] 11.2 One undo checkpoint per generate and per committed handle or curve edit
- [ ] 11.3 Export keys JSON and `motion-1` with optional `meta.modeler.mechanism`; round-trip test proves identical keys and ignored unknown metadata

## 12. Acceptance

- [ ] 12.1 Generate a four-revolution Windmill at 0.84 s/rev from `data/mechanisms/windmill.json` on the 1750 mm, 70 kg subject; record bone ≤2 mm, floor penetration ≥−5 mm, seam ≤1.0 mm pose and ≤500 mm/s velocity, step ≤120 mm/frame
- [ ] 12.2 Verify all seven general powermoves (`windmill`, `flare`, `airflare`, `backspin`, `swipe`, `halo`, `headspin`) generate cleanly within geometry bounds and play in the 3D viewer and Modeler
- [ ] 12.3 Run Gate 1 and report its status as returned, FAIL included; no row is relabelled
- [ ] 12.4 Screenshot the updated Viewer and Modeler in `docs/mocks/2026-12-16-powermove-sprint/` and append a `JOURNAL.md` entry carrying all measured numbers
