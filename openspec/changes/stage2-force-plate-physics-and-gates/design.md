## Context

Stage 1 gives the user a working pure-animation and file-export workbench (`dance-doc-v1` / `.breakfloor.json`). Stage 2 attributes **analytical + constrained-QP force-sensing plate physics** to any choreography without requiring heavy MuJoCo forward simulation yet. This separation ensures the 3×3 / 36-cell deck math (`Fz`, `CoP`, `Fx/Fy` shear, `dH/dt`, and Gate 1 honesty) is rock-solid and fast (`< 50 ms` per move in pure NumPy/SciPy) before Stage 3 introduces the 22-capsule MuJoCo body.

## Pre-Made Decisions (Retraceable from Grill-Me + Code Audit)

| ID | Decision | Chosen Contract | Rationale & Seam |
|---|---|---|---|
| **S2-D1** | Force-plate solve runs on SciPy/NumPy only | Use `scipy.optimize.lsq_linear` for constrained 3D contact wrenches (`(Fx, Fy, Fz)` per active contact) | Runs deterministically in `< 50 ms` across all platforms without needing C/MuJoCo wheel (`bf/solve.py`). |
| **S2-D2** | Explicit `pins` + geometric `z_surface` contacts | Active contact set per frame = union of `dance-doc-v1` `pins` active at phase `u` AND `z_surface <= CONTACT_Z_MM` | Choreographed floor pins explicitly tell the plate solver which limb carries load instead of guessing from a 12 mm threshold alone. |
| **S2-D3** | Pelvis-frame Hip ROM reconciliation | Measure hip flexion `[-35°, 155°]` and abduction `[0°, 120°]` in the **pelvis coordinate frame** (`rig.py`), replacing the broken `("spine","hip","knee")` chord | Fixes the working-tree spec drift (`move-solver` vs `rig.py`) while keeping real anatomical stops. |
| **S2-D4** | Honest single-contact spin boundary | When `<= 1` contact point touches the deck, `shear_torque_nm` from point-force distribution is capped and `unmet_spin_torque_nm` is reported explicitly | Never invents unphysical ground couples on a single point; preserves `vertical_torque_nm = 0.0` honesty. |
| **S2-D5** | Non-intrusive `Plate` drawer in Web Shell | All Stage-2 physics knobs (`Mass`, `Floor μ`, `Solve Plate`, `Gate 1/2/3`, `36-cell heatmap`, `H_z` & `μ_req` sparks) live inside `InspectorRail`'s `Plate` tab; `Pose` and `Camera` stay pure | Prevents Stage 1 UI regression back into a 9-block prose sidebar (`apps/web/src/components/PlateTab.js`). |

## Mathematical Contract (3D Contact Wrench Split)

For each supported frame `t` with `K >= 1` active deck contacts at positions `r_k = (x_k, y_k, 0)`:
1. Target net force: `F_net = m (a_COM + [0, 0, g])` (exact Newton II).
2. Target net moment about COM `c`: `M_net = dH/dt` (3D derivative of `H = Σ m_i (r_i - c) × v_i` with wrapped ends only when `meta["loop"] == True`).
3. Solve bounded linear least-squares (`scipy.optimize.lsq_linear`) for `f = [Fx_1, Fy_1, Fz_1, ..., Fx_K, Fy_K, Fz_K]`:
   - Equality/high-weight rows: `Σ F_k = F_net` and `Σ (r_k - c) × F_k = M_net`
   - Unilateral normal bounds: `Fz_k >= 0`
   - Regularizer: minimize `Σ (Fx_k^2 + Fy_k^2) + λ Σ (Fz_k - w_k F_net_z)^2` (minimum required friction effort while preferring COM-proximal load share `w_k`).
4. Required friction at frame `t`: `mu_req[t] = max_k (hypot(Fx_k, Fy_k) / max(Fz_k, eps))` over loaded contacts (`Fz_k > 1 N`).
5. Distribute each contact's `Fz_k` via the existing 4-tile lever rule into `force[t, 9, 4]` and its `(Fx_k, Fy_k)` proportionally into `shear[t, 9, 4, 2]`.
6. Record `shear_torque_nm = peak |Σ (r_k - c) × [Fx_k, Fy_k, 0]|_z` and `unmet_spin_torque_nm = max |dH_z/dt - tau_z_supplied|`.

## Risks / Trade-offs

- **Authored powermoves (`Windmill`, `Flare`, `Airflare`) still fail Gate 1 in Stage 2** → Expected and honest! Stage 2 builds the accurate measuring plate and Gate 1 referee; Stage 3 upgrades the kinematics/simulation (`mjcf` + `physics_solve` + re-authored powermoves) so those three pass honestly.
- **`dance-doc-v1` backward compatibility** → `.breakfloor.json` stores `compiled: {record_summary, web_bundle_ref_or_inline}` only after explicit solve; re-editing any pose key clears `compiled` cleanly.
