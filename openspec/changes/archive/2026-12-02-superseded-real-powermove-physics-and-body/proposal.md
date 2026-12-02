## Why

The six authored moves in `bf/moves.py` fail to resemble real breaking powermoves visually or biomechanically. In the current 25-joint rig, `Windmill`, `Flare`, and `Airflare` lock the trunk to two Euler angles (`yaw` and `tilt` — no `roll`, no spinal twist/bend), run single cycles in `2.0–2.4 s` (~25–30 RPM instead of `~0.75–0.90 s` real powermove tempo), keep the pelvis hovering over empty air for `45–69` unsupported frames, drag elbows through the ribcage (`4.3–23.5 mm` trunk clearance), fold hips past `150°`, ignore shoulder/upper-back/forearm ground contacts, cross-check MuJoCo with a single floating sphere instead of an articulated body, and draw thin wireframe lines without volume or 3D ground reaction vectors.

Additionally, the working tree already contains uncommitted solver additions (`hip` `0–150°` gating, `ankle` reporting, `bone_lengths`, `trunk_clearance`, and per-frame `mu_req` tangential friction bounds) that diverge from `openspec/specs/move-solver/spec.md`. Both the spec drift and the root kinematic/physics/visual limitations must be resolved together so the workbench produces, validates, and renders real breaking powermoves.

## What Changes

- **Articulated trunk, sweep-frame authoring, and surface contacts (`bf/rig.py`, `bf/moves.py`)**: Add trunk `roll`, `spine_pitch`, and `spine_twist`, body/sweep-plane leg straddle coordinates, anatomical elbow/knee pole planes, and segment contact radii so palms, forearms/elbows, shoulders, upper back, head, heels, and toes resolve against `z = 0` cleanly. Re-author `Windmill`, `Flare`, and `Airflare` at realistic breaking tempo (`0.75–0.90 s` per cycle) with real weight transfer, shoulder-to-back rolling, pelvis counter-orbit, and parabolic ballistic flight.
- **22-capsule MuJoCo humanoid, Jacobian QP IK, and closed-loop simulation (`bf/mjcf.py`, `bf/mujoco_check.py`, `bf/physics_solve.py`, `bf/solve.py`)**: Replace the single-sphere COM proxy with an articulated MuJoCo MJCF mannequin on the 9-tile Coulomb-friction deck. Solve joint trajectories through bounded MuJoCo Jacobian IK (enforcing joint limits and capsule self-clearance) and support two solver modes:
  - *Projected inverse-dynamics* (default fast mode): enforces deck contact pinning and exact ballistic free-flight (`a_COM = (0, 0, -g)` when airborne), then recovers 3D contact forces (`Fz` + tangential shear `Fx, Fy`) via articulated `mj_inverse` / constrained distribution so `dH/dt = Σ r × F_3D` closes.
  - *MuJoCo forward PD simulation (`mujoco_sim`)*: runs `500 Hz` `mj_step` tracking with floor friction `μ`, joint stiffness (`kp`), and an optional `0–100%` assist slider (`assist > 0` explicitly invalidates Gate 1).
- **Reconcile specs with working-tree biomechanical guards (`bf/gates.py`, `bf/record.py`)**: Codify `bone_lengths` (`<= 2.0 mm`), `trunk_clearance` (`>= 45.0 mm`), `mu_req` (`(T,)`), optional per-cell tangential `shear` (`(T, 9, 4, 2)`), `assist_pct` Gate 1 honesty guard, ballistic horizontal-acceleration free-flight check, and resolve the `hip` ROM policy (replace rigid-spine angle cap with pelvis-frame anatomical hip cone / flexion-extension limits).
- **Volumetric capsule mannequin and 3D powermove readability (`apps/web/index.html`, `bf/studio/viewport.py`, `bf/serve.py`)**: Render a lit capsule-and-torso mannequin matching the MuJoCo collision volumes (plus wireframe toggle), tilted 3D ground reaction arrows (`Fx, Fy, Fz`), active contact surface glow (hands, shoulders, back, feet), end-effector velocity ribbons, airborne ballistic indicator, and sandbox physics controls (`Solver mode`, `Assist %`, `Stiffness kp`) in `bf serve` / `bf studio`.
- **Retargeting path for external breaking motion (`bf/vision.py`)**: Route `bf vision` posed-joint imports (including BVH/NPZ mocap adapters alongside JSON joints) through the same bounded MuJoCo Jacobian IK + physics projection pipeline so imported clips obey bone lengths, hinge limits, and ground clearance without floor sliding.

## Capabilities

### New Capabilities

- None — all changes extend and reconcile the six existing capabilities in `openspec/specs/` rather than creating overlapping specs.

### Modified Capabilities

- `move-solver`: Upgrade rig kinematics (trunk `roll`, spinal twist/pitch, anatomical poles, surface contact radii), replace the single-sphere MuJoCo check with an articulated 22-capsule MJCF + bounded Jacobian IK + forward PD / ballistic trajectory solver, account for horizontal shear in `dH/dt`, reconcile hip/bone/trunk guards, and re-author `Windmill`, `Flare`, and `Airflare` to look and behave like real powermoves.
- `trial-record`: Codify optional `mu_req (T,)`, optional `shear (T, 9, 4, 2)`, optional `qpos (T, NQ)`, and `meta["physics"]` (solver mode, `assist_pct`, stiffness, contact surfaces) while preserving full backward compatibility with contract v1 readers.
- `gate-verdicts`: Codify `bone_dev_mm <= 2.0 mm`, `trunk_min_mm >= 45.0 mm`, reconciled pelvis-frame hip limits, zero horizontal acceleration during zero-contact ballistic flight, and automatic Gate 1 non-pass (`UNRUN`/`FAIL`) whenever `assist_pct > 0`.
- `web-viewer`: Add volumetric capsule-mannequin rendering matching the MuJoCo body, 3D tilted `(Fx, Fy, Fz)` reaction arrows, surface contact rings, velocity ribbons, ballistic flight badge, and live sandbox solver controls (`mode`, `assist`, `kp`) when connected to `bf serve`.
- `workbench-editor`: Mirror volumetric mannequin rendering, 3D contact vectors, and sandbox solver controls (`mode`, `assist`, `kp`) in the native ModernGL + ImGui `bf studio` viewport and inspector.
- `vision-import`: Pass imported posed-joint / mocap sequences through the bounded MuJoCo Jacobian IK and contact-projection pipeline while preserving floor-plane alignment, stature scaling, and video refusal when extractors are absent.

## Impact

- **Python core (`packages/bf/src/bf/`)**: New modules `mjcf.py` (parametric 22-capsule humanoid + 9-tile MJCF builder) and `physics_solve.py` (bounded `mj_jac` IK, ballistic COM projection, `500 Hz` `mj_step` PD tracker, and 3D shear distribution); updates to `rig.py`, `moves.py`, `mujoco_check.py`, `solve.py`, `gates.py`, `record.py`, `webexport.py`, `vision.py`, `serve.py`, `cli.py`, and `studio/`.
- **Web & Desktop Surfaces (`apps/web/index.html`, `packages/bf/src/bf/studio/`)**: Three.js volumetric capsule rig + 3D vectors + ribbon trails + sandbox controls; matching ModernGL capsule/cylinder primitives and ImGui controls in `bf studio`.
- **Records & Tests (`data/records/*.npz`, `apps/web/records.json`, `packages/bf/tests/test_bf.py`)**: Regenerate all seven `.npz` records and the `records.json` bundle; expand test suite with articulated MuJoCo tests, ballistic Airflare validation, Windmill/Flare/Airflare Gate 1 pass tests at `assist = 0`, low-`μ` forward-sim slip failure test, and assist honesty guard test.
- **Dependencies**: Uses already-installed `mujoco 4.0.1`, `numpy 2.2.6`, `scipy 1.13.0`, `imgui-bundle`, `moderngl`, `glfw`, and vendored `three.module.js`; zero new mandatory external or licence-gated dependencies.
