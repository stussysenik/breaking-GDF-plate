## 1. Contract

- [ ] 1.1 Add `PowermoveMechanism` and `GeneratedKeys` types to `packages/contracts/src/index.ts`: move name, optional reference motion, plant pivot, orbit (radius, height, plane tilt), yaw (revolutions, direction, tempo curve), trunk (tilt, roll, twist), legs (tuck/extend phase, straddle), contacts, plant side, BPM, key step, frame count
- [ ] 1.2 Add the matching dataclasses plus JSON read/write in `packages/bf/src/bf/powermove.py`; unknown fields are ignored on read
- [ ] 1.3 Test: a mechanism JSON round-trips Python → TypeScript → Python with identical values; a keys file without `meta.modeler.mechanism` still reads
- [ ] 1.4 Delete the `Windmill`, `Flare` and `Airflare` key builders from `packages/bf/src/bf/moves.py`; update every caller and test that names them and regenerate `data/records/*.npz` and `apps/web/records.json`; the `move-solver` delta in this change retargets their scenarios to generated mechanisms

## 2. Python generator

- [ ] 2.1 Write `packages/bf/src/bf/powermove.py` as one generic expander with no per-move branches: load a mechanism source → phase curves → Pose keys → IK joint keys, closed seam by construction
- [ ] 2.2 Author `data/mechanisms/<move>.json` for the moves being finished first (windmill, flare, backspin): contacts, pivot, axis, orbit, limb phase, tempo, symmetry; no Python file names a move
- [ ] 2.3 Refusals by name with no partial keys: >600 frames, tempo outside the representation's declared range, orbit target outside IK reach, contact schedule leaving no support — each returns `{ok: false, reason, frame?, joint?}`
- [ ] 2.4 Expose the same function as `POST /generate` on `bf serve` and `bf powermove generate` on the CLI
- [ ] 2.5 Tests in `packages/bf/tests/test_bf.py`: closed-seam equality, mirror-plant seam, over-cap refusal names the frame count, CLI and HTTP output byte-identical after JSON normalization, and a scan proving no move name branches in the generator source

## 3. Studio engine and panel

- [ ] 3.1 New `apps/studio/src/engine/mechanism.ts`: per-move defaults read from the mechanism source, validation, `toRequest()` / `fromKeys()`; headless `scripts/mechanism.check.ts`
- [ ] 3.2 Replace the slice-1 panel body in `apps/studio/src/App.vue` with the mechanism panel (move, plant side, revolutions, seconds/rev, BPM, trunk, legs); delete `apps/studio/src/engine/powermove.ts`, whose measured-reference remix becomes the optional `reference` input of a mechanism
- [ ] 3.3 Debounced generate at 120 ms with last-request-wins against `/generate`; a refused request keeps the last good keys on stage and shows the named reason

## 4. Stage handles

- [ ] 4.1 Orbit ring, plant pivot, yaw ring and trunk arc handles in `apps/studio/src/engine/stage.ts` with mm/degree readouts
- [ ] 4.2 Hand and foot target handles with deck snapping where the representation allows
- [ ] 4.3 A refused drag leaves the previous parameter in place and names the joint and frame

## 5. Timeline

- [ ] 5.1 Beat grid at BPM, key diamonds, phase bands, contact intervals and loop-seam marker on one axis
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

- [ ] 8.1 Evaluate bakes the current keys and calls the existing `/solve`; render the Gate 1 rows exactly as returned
- [ ] 8.2 Every failure names joint, frame and limit; an unreachable solver reads UNRUN with the reason
- [ ] 8.3 Prove no client-computed PASS path exists (grep test over `apps/studio/src/engine`)

## 9. Movement mannequin

- [ ] 9.1 Replace the default anatomical body with a volume mannequin built from `rig.SEG_FRACTION`; joint centres and a facing marker; no ribcage, skull detail, eyes or muscle volumes
- [ ] 9.2 Skeleton becomes a debug overlay (joint centres, bone axes, left/right tint); toggling it changes nothing else
- [ ] 9.3 Proportion check at 1500, 1750 and 2050 mm within 5 % of the Python fractions (`scripts/body.check.ts`)
- [ ] 9.4 Owner visual gate: screenshot the mannequin on the real stage before production styling is called done

## 10. Persistence, undo, export

- [ ] 10.1 Mechanism and panel layout persist through `apps/studio/src/engine/storage.ts`; a blocked store shows a note and never throws
- [ ] 10.2 One undo checkpoint per generate and per committed handle or curve edit
- [ ] 10.3 Export keys JSON and `motion-1` with optional `meta.modeler.mechanism`; round-trip test proves identical keys and ignored unknown metadata

## 11. Acceptance

- [ ] 11.1 Generate a four-revolution Windmill at 0.84 s/rev from `data/mechanisms/windmill.json` on the 1750 mm, 70 kg subject; record bone ≤2 mm, floor penetration ≥−5 mm, seam ≤1.0 mm pose and ≤500 mm/s velocity, step ≤120 mm/frame
- [ ] 11.2 Run Gate 1 and report its status as returned, FAIL included; no row is relabelled
- [ ] 11.3 Screenshot at `docs/mocks/<YYYY-MM-DD>-powermove-mannequin/` and a `JOURNAL.md` entry carrying the measured numbers
