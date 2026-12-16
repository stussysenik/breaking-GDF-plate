## Context

The modeler (`#modeler`, `apps/studio/src/App.vue`) is the surface where a powermove is designed before it reaches the deck. Slice 1 shipped a generator that remixes one measured 3D revolution by revolutions, seconds/rev, plant side and key step (`apps/studio/src/engine/powermove.ts`). Everything that makes the move a powermove — the plant pivot, the pelvis orbit, the yaw about vertical, the trunk attitude, the leg tuck phase and the contact switches — is frozen inside the source capture. The remaining authoring controls are joint sliders, so quality depends on hand-posing 25 joints. The stage also renders an anatomical skeleton with ribs, a skull and muscle volumes; owner review on 2026-12-16 found it reads as a medical model rather than a dancer and distracts from the motion.

The Python core already owns the numbers: `bf/rig.py` builds an anthropometric 25-joint body, `bf/moves.py` authors Pose keys (pelvis, yaw/tilt/roll, hand/foot targets) and IK expands them, `bf/solve.py` differentiates the motion, and `bf/gates.py` returns Gate 1. The three authored powermove keys in `bf/moves.py` fail Gate 1 and read wrong; they are deleted, not tuned. The modeler must use the core, not duplicate it.

## Goals / Non-Goals

**Goals:**

- Make the powermove mechanism — not individual joints — the primary editable state.
- Generate closed, gate-ready keys from a mechanism with one implementation in Python.
- Give the modeler a complete quality loop: generate → drag handles / edit curves / edit contacts → Evaluate → click the failing frame → fix → re-evaluate.
- Make the stage read as a dancer: a neutral movement mannequin with human proportions, with the skeleton as a debug overlay.
- Keep every number honest: the gate is computed by the solver, failures are named, and no source is labelled PASS before physics runs.

**Non-Goals:**

- 2D→3D lifting or any use of BRACE (its measured failure stays evidence in `docs/RESEARCH-2D3D.md`).
- A template registry or any per-move generator code: a move is data in `data/mechanisms/`.
- A new physics solver, MuJoCo simulation, muscle solve, or OpenSim.
- Anatomical realism, muscle volumes, facial detail, or a renderer upgrade.
- Automatic move recognition or a learned motion model.
- Multi-dancer or combo authoring beyond the existing combo queue.

## Decisions

1. **The mechanism record is the source of truth; keys are derived.**
   `PowermoveMechanism` holds the move name, plant pivot, orbit (radius, height, plane tilt), yaw (revolutions, direction, tempo curve), trunk (tilt, roll, twist), legs (tuck/extend phase, straddle), contact schedule, plant side, BPM and key step. Generate expands it to keys. Joint edits are a working-copy trim; “Regenerate” replaces them and takes one undo checkpoint. Alternative: keep keys as the only state and infer parameters. Rejected because the invariants (seam, contacts, orbit) would be implicit and silently violable.

2. **The generator lives in Python, not TypeScript.**
   New `packages/bf/src/bf/powermove.py` reuses `rig.Pose`, IK and the seam rules. `bf serve` gains `POST /generate`; `bf powermove generate` exposes the same function. The Studio calls the endpoint and renders the returned keys. Alternative: port the math to TypeScript for live preview. Rejected because two IK implementations drift and the Python core already owns bone lengths and limits. Preview is the last generated key set; parameter drags debounce, last request wins.

3. **A move is data; the generator is one generic expander.**
   Every move lives in `data/mechanisms/<move>.json` as a representation: contact topology, pivot, axis, orbit, limb phase, tempo, symmetry. `bf/powermove.py` loads it and expands it with no per-move branch: mechanism → phase curves → Pose keys → IK keys. A new move is a new JSON file; adding one never edits Python. The generator is a thin interpreter of the source, not a template registry. Alternative: a code registry parameterized per move (`windmill`, `flare`, …). Rejected as overdone: move-specific code duplicates what the data already says, drifts from the record, and makes every new move a code change. Alternative: freehand keyframing from an empty stage. Rejected because a powermove is a cyclic mechanism; freehand violates the invariants silently.

4. **Mechanism → Pose keys → IK joint keys, with the seam closed by construction.**
   The final key is the first pose, exactly; a closed representation owns its seam frame once. This reuses the slice-1 seam rule and the existing `Pose` shape, so generated keys export as today's keys JSON and `motion-1`.

5. **The contact schedule is first-class.**
   Each contact interval names the joint, start/end phase, pin/slip and load share. The mechanism source provides defaults; the user edits them on the timeline and stage. The solver keeps its current input; the schedule is compared by the gate and stored in optional metadata, not forced into the record contract.

6. **One time axis.**
   Keys, phase bands, contact intervals, the loop seam and gate failures all render on the same timeline. A failure marker is a button that jumps the playhead to that frame.

7. **Curves are C1 and are never auto-smoothed.**
   The curve panel exposes pelvis XYZ, yaw, tilt, roll and contact targets with tangent handles. A kink is a force spike, so the panel warns before solving. Alternative: auto-smooth on edit. Rejected because it hides the defect the solver will turn into force.

8. **The default body is a movement mannequin, not an anatomy model.**
   The stage draws a neutral, volume-bodied mannequin from `rig.SEG_FRACTION` proportions, with joint centres and a facing marker. The skeleton overlay shows bones and axes only. Ribcage, skull detail and muscle volumes move behind a debug toggle. Alternative: keep the anatomical figure as the default. Rejected on owner review: it reads wrong and spends attention on anatomy instead of motion.

9. **One evaluate path.**
   Evaluate bakes the current keys (`bakedKeypoints()`), calls `/solve`, and renders the returned Gate 1 record. The panel never computes a verdict in the client. If the solver is unavailable, the gate reads UNRUN with the reason.

10. **Persistence goes through the guarded boundary.**
    Mechanism, panel layout, folds and order use `apps/studio/src/engine/storage.ts`. A blocked or full store shows a note; it never throws in a watcher. Undo/redo is the existing stage history, one checkpoint per generate or edit.

11. **Refusals are named.**
    Over 600 frames, a tempo outside the representation's declared range, an orbit that puts a target out of IK reach, or a contact interval that leaves no support each returns a specific reason and the frame or joint that caused it. No silent clamp.

12. **Export stays additive.**
    Keys JSON and `motion-1` are unchanged. The mechanism is written as optional `meta.modeler.mechanism` for reproducibility; readers that do not know it ignore it.

## Risks / Trade-offs

- [Parameter explosion makes the panel unusable] → cap the primary set at twelve parameters, put the rest under an advanced fold, and ship per-move defaults from the mechanism JSON.
- [IK cannot reach an orbit the user dials] → preview refuses with the offending joint and frame, the parameter shows its safe range, and the gate keeps the failure visible.
- [Contact schedule disagrees with the solver's detected contacts] → the mechanism contacts are compared with the solved record; a mismatch is a named gate row, not a silent override.
- [A mechanism JSON grows a special case the generator has to branch on] → a new field must expand through the same generic path; if it cannot, it is a design change reviewed in the mechanism schema, never a move-name branch.
- [Generator latency breaks dragging] → the endpoint is pure math with no solve; debounce at 120 ms, cancel the in-flight request, and keep the last good keys.
- [Solver latency hides the edit] → last-request-wins, a visible “checking” state, and the previous record stays on stage.
- [Mechanism and hand-edited keys diverge] → the mechanism is the generator input, the keys are the working copy; Regenerate warns that it replaces keys and takes one undo checkpoint.
- [The mannequin still reads wrong] → the proportion check is mechanical (`rig.SEG_FRACTION` ratios), and the final read is an owner visual gate, never self-graded.
- [Generated motion passes geometry but fails Gate 1] → that is a result, not a bug; the failure is named and the loop continues.

## Migration Plan

- Additive at the record level: the mechanism record, generator endpoint and panels ship; the slice-1 remix module (`apps/studio/src/engine/powermove.ts`) is replaced by the mechanism panel, and its measured-reference remix becomes the optional `reference` input of a mechanism.
- The `Windmill`, `Flare` and `Airflare` authored keys are deleted from `bf/moves.py`; `data/records/*.npz`, `apps/web/records.json` and the tests that name them are regenerated in the same change.
- Contracts: mechanism and generated-key types are additive; `motion-1` and keys JSON stay compatible.
- Rollback: hide the mechanism panel and keep the slice-1 generator; no record or solver migration is needed.
- Docs: `docs/modeler.md` slices 2–4 become the implementation contract; `JOURNAL.md` and `DOCS.md` record measured results.

## Open Questions

- Which mechanism parameters are safe to expose first? Recommendation: pivot, orbit radius/height, yaw revolutions/direction, seconds/rev, trunk tilt, leg phase, plant side; hold plane tilt and straddle under advanced until the Python port proves their ranges.
- Should the contact schedule be passed into the solver or only compared? Recommendation: compare first, pass only after a measured mismatch justifies it.
- Does the modeler need a BPM field, or is seconds/rev enough? Recommendation: keep both, with BPM deriving seconds/rev, because the timeline beat grid already speaks BPM.
