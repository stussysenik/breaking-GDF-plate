## MODIFIED Requirements

### Requirement: Gate 1 checks Newton, CoP and cell limit
Gate 1 SHALL pass only when all physical and structural checks hold on every frame:
- Newton residual `<= 5 %` against articulated MuJoCo `mj_inverse`;
- CoP lies inside the convex hull of loaded cells within `10 mm`;
- No cell exceeds `5 BW` and no cell records tension `< -1.0 N`;
- Target reach residual `<= 2.0 mm` and height-scaled joint step `<= 120 * (height_mm / 1750) mm/frame`;
- Unplanted free-flight frames (`idx.size == 0`) have both vertical demand `<= 0.05 BW` and horizontal acceleration demand `<= 0.05 BW` (`ballistic flight`);
- Required friction `max(mu_req) <= floor_mu`;
- Anatomical ROM violations `== 0`, bone length deviation `<= 2.0 mm`, and limb-to-trunk clearance `>= 45.0 mm`;
- Physics assist `assist_pct == 0.0`.

#### Scenario: All physical checks hold
- **WHEN** residual is `1.8 %`, CoP error is `3 mm`, peak is `3.4 BW`, ROM and clearance hold, `mu_req <= floor_mu`, and `assist_pct == 0`
- **THEN** Gate 1 reports `PASS` and displays those numbers

#### Scenario: Cell over limit or non-ballistic horizontal flight
- **WHEN** one cell reaches `5.6 BW` or an airborne frame accelerates horizontally (`> 0.05 BW`)
- **THEN** Gate 1 reports `FAIL` and names the offending cell or non-ballistic flight frame count

## ADDED Requirements

### Requirement: Physics assist disqualifies a Gate 1 pass
Training-wheel assist (`assist_pct > 0`) injects non-physical external wrenches into the simulation and MUST NEVER produce a passing physical verdict. Whenever `assist_pct > 0`, Gate 1 SHALL report `FAIL` (or `UNRUN`) with a reason explicitly naming `assist` and its percentage.

#### Scenario: Assisted simulation cannot pass Gate 1
- **WHEN** a move is simulated with `assist_pct = 20.0` even if CoP and loads look nominal
- **THEN** Gate 1 status is NOT `PASS` and the reason states `assist 20% active (must be 0% for Gate 1)`
