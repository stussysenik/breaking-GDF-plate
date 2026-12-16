## Context

The modeler (`#modeler`, `apps/studio/src/App.vue`) and 3D viewer (`#studio-3d`) are the surfaces where general breaking powermoves are played, analysed, and authored. Slice 1 shipped a client-side resampler (`apps/studio/src/engine/powermove.ts`) that only copied frames from a loaded capture, while `bf/moves.py` kept stiff hand-coded splines (`Windmill`, `Flare`, `Airflare`) with 2-DOF look-no-roll trunks that failed Gate 1. Owner review on 2026-12-16 (`/Users/s3nik/Downloads/SCR-20261216-dbiv.png`) established four concrete requirements for this sprint:

1. **General powermoves list in the viewer**: selectable, multi-revolution powermoves (Windmill, Flare, Airflare, Backspin, Swipe, Halo, Headspin) ready to pick and play in the 3D viewer and as modeler sources.
2. **Reliable mechanism modeling & animation**: parametric mechanism authoring backed by `data/mechanisms/*.json` and `bf/powermove.py` (`11.1` Windmill 4 revs @ 0.84 s/rev and similar), with stage handles, unified timeline, C1 curves, contacts, and honest `/solve` Gate 1 evaluation.
3. **Human-resembling digital twin body**: eliminate the awful default anatomical skeleton (blue skull with eye sockets, ribcage, doubled bones, and flattened anatomical floor shadow) in favour of a clean, opaque skinned human digital twin (`smplx-neutral` default, with other SMPL-X / Mixamo / Rigify templates selectable), keeping the skeleton strictly behind an off-by-default minimal debug toggle.
4. **Powermove biomechanical analysis**: limb flows, symmetries, central points (COM, dynamic CoP, support pivot, spin axis), torque, and explicit decomposition of which limbs initiate versus offset angular momentum for every powermove.

## Goals / Non-Goals

**Goals:**

- Serve a general catalog of solved multi-revolution powermoves from `data/mechanisms/*.json` through `bf powermove`, `bf web`, `bf serve`, the 3D viewer move selector, and the Modeler source picker.
- Make `PowermoveMechanism` the single authoring source of truth, expanded in Python by one branch-free generator (`bf/powermove.py`).
- Give the modeler a complete authoring loop: pick/edit mechanism or drag stage handles / edit curves / edit contacts → debounced `/generate` → Evaluate via `/solve` → click failing frame → refine → re-evaluate.
- Default the stage to a clean, human-resembling skinned digital twin (`smplx-neutral`) with zero anatomical skull/ribs/muscle clutter.
- Compute and display per-powermove limb flows, bilateral/phase symmetries, central points, torque budget, and initiating vs offsetting angular momentum decompositions.
- Keep every gate honest: verdicts come from `/solve` only; failures name joint, frame, and limit; no fake greens.

**Non-Goals:**

- 2D→3D lifting or any use of BRACE (stays evidence in `docs/RESEARCH-2D3D.md`).
- Per-move generator branches in Python: every move is pure data in `data/mechanisms/<move>.json`.
- A new physics solver, MuJoCo forward PD training loop, or OpenSim Moco muscle solve (Gate 2 remains `UNRUN`).
- Anatomical skull, ribcage, or muscle-volume rendering in the default stage.
- Multi-dancer scenes beyond the existing combo builder.

## Decisions

1. **The mechanism record is the source of truth; keys are derived.**
   `PowermoveMechanism` holds move name, summary, closed flag, plant side, revolutions, seconds per rev, BPM, key step, pivot, pelvis orbit (radius, height, vertical pump, plane tilt), yaw (direction, harmonic swing), trunk (tilt, roll, twist + cyclic amplitudes), per-limb phase programs (`hand_l`, `hand_r`, `foot_l`, `foot_r` hang offset, harmonic amplitudes, contact intervals), and extra trunk/surface contact hints. Generate expands it to Pose keys and 25-joint IK keys. Joint edits remain a working-copy trim; Regenerate replaces them in one undo checkpoint.

2. **One generic Python expander owns the numbers.**
   `packages/bf/src/bf/powermove.py` discovers `data/mechanisms/*.json` dynamically and expands every move through one shared harmonic-phase + contact-interval + `rig.Pose` + `moves.build_move_keypoints` pipeline (`two_bone_ik`, `rest_trunk`, `floor_bounded_ik`, parallel-transport seam holonomy, `ballistic_repair`). `bf serve` exposes `GET /mechanisms` and `POST /generate`; `bf powermove list` and `bf powermove generate` expose the same functions on CLI. No move name appears as a conditional branch anywhere in Python.

3. **Solved general powermoves feed both the Viewer and Modeler.**
   Hand-coded `Windmill`, `Flare`, and `Airflare` spline builders leave `bf/moves.py`. `bf web` and `bf serve` load every `data/mechanisms/*.json` alongside the foundational library moves (`Toprock`, `Drop`, `Six-step`, `Chair freeze`) so `apps/web/records.json` and the `3D` viewer present a clean, playable general powermoves list out of the box.

4. **Human-resembling digital twin by default (`smplx-neutral`).**
   `bodyRig` defaults to `"smplx-neutral"` (opaque `1.0`, multi-light shading so limb depth and facing read clearly), with `"smplx-male"`, `"smplx-female"`, `"mixamo-*"` and `"rigify"` available in Body settings. `skeletonOn` defaults to `false`; when toggled on, it draws minimal joint centres and L/R bone lines only (never anatomical skull eye-sockets, ribcages, or vertebrae). The ground shadow renders clean bone-line projection + COM contact ring rather than a flattened anatomical figure.

5. **Newtonian decomposition for initiating vs offsetting angular momentum.**
   `packages/bf/src/bf/analyze_pm.py` and `apps/studio/src/engine/powermoveAnalysis.ts` decompose whole-body angular momentum $H(t) = \sum_\ell H_\ell(t)$ and torque $\tau_\ell(t) = dH_\ell/dt$ across limbs (`arm.L`, `arm.R`, `leg.L`, `leg.R`, `torso`, `head`) using `MASS_FRACTION`. Projecting onto the dominant spin unit vector $\hat{H}_{\text{dom}}$ separates **initiating limbs** (positive spin share and positive drive torque impulse during spin-up) from **offsetting / counter-balancing limbs** (opposing axial moment or transverse moment cancelling tipping torque), alongside principal inertia modulation $I_{\max}/I_{\min}$ (tuck-vs-extend spin pump), limb path/speed flows, bilateral pose & phase symmetry, and central points (COM orbit, dynamic CoP, support pivot & margin, spin axis).

6. **Unified timeline, C1 curves, contacts, handles, and one Evaluate path.**
   Stage handles edit `pivot`, `orbit.radius_mm`, `yaw`, `trunk.tilt_deg`/`roll_deg`, and limb targets directly with mm/degree readouts. The timeline displays BPM beat grid, phase bands, key diamonds, contact intervals, loop seam, and clickable Gate 1 failure ticks. The curve panel exposes C1 channels (`pelvis` XYZ, `yaw`, `tilt`, `roll`, limb targets) with kink warnings and zero auto-smoothing. Contacts panel tracks `pin`/`slip` intervals and measured horizontal slip. Evaluate bakes `bakedKeypoints()`, calls `/api/solve`, and renders the server verdict honestly.

7. **Guarded persistence and additive export.**
   Mechanism state, panel layout, folds, and order persist via `apps/studio/src/engine/storage.ts`. Export writes keys JSON and `motion-1` with optional `meta.modeler.mechanism`.

## Risks / Trade-offs

- [Some authored mechanisms may fail Gate 1 on friction or airborne impulse] → Keep Gate 1 honest (`FAIL` with exact joint/frame/limit); tune mechanism parameters for clean geometry (bone <= 2 mm, floor >= -5 mm, seam <= 1.0 mm & <= 500 mm/s, step <= 120 mm/frame, trunk clearance >= 45 mm, anatomical ROM) and report dynamic verdicts as computed.
- [Continuous spinning moves at fast tempo can strain IK reach or joint step] → Keep `tempo_range` and IK reach guards active so impossible parameter combinations return named `{ok: false, reason, frame, joint}` refusals and preserve the last good keys.
- [Default SMPL-X skin mesh hides internal joint centers during fine editing] → Toggling Skeleton debug overlay or selecting a joint reveals joint pick targets and minimal bone axes without reviving anatomical rib/skull clutter.
- [Running `bf serve` on a different port or stale `records.json`] → Regenerate `apps/web/records.json` and `data/records/*.npz` deterministically from `bf web` / `bf solve` and verify against live `bf serve`.
