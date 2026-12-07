## MODIFIED Requirements

### Requirement: Gate 1 checks Newton, CoP and cell limit
Gate 1 SHALL pass only when all physical and structural checks hold on every frame:
- Newton residual `<= 5 %` against articulated MuJoCo `mj_inverse`;
- Dynamic CoP (`dcop` from `Σ r × F = dH/dt`) lies inside the convex hull of active deck contacts within `10 mm` on sustained loaded frames (`fz > 0.2 BW`), replacing the tautological convex-average `cop_err` gate;
- No cell exceeds `5 BW` and no cell records tension `< -1.0 N`;
- Target reach residual `<= 2.0 mm` and height-scaled joint step `<= 120 * (height_mm / 1750) mm/frame`;
- Unplanted free-flight frames (`idx.size == 0`) have both vertical demand `<= 0.05 BW` and horizontal acceleration demand `<= 0.05 BW`;
- Required friction `max(mu_req) <= floor_mu`;
- Anatomical ROM violations `== 0`, bone length deviation `<= 2.0 mm`, and limb-to-trunk clearance `>= 45.0 mm` (excluding pelvic joints `l_hip` and `r_hip` from the spine chord test);
- Physics assist `assist_pct == 0.0`.

#### Scenario: All physical checks hold
- **WHEN** residual is `1.8 %`, `dcop_err` is `4 mm`, peak is `3.4 BW`, ROM and clearance hold, `mu_req <= floor_mu`, and `assist_pct == 0`
- **THEN** Gate 1 reports `PASS` and displays those numbers

#### Scenario: Tipping trajectory cannot falsely pass
- **WHEN** a move's contact-mean `cop_err` is `0.15 mm` while its Newtonian `dcop_err` exceeds `10 mm` on sustained loaded frames (such as `340.1 mm` on `Six-step`)
- **THEN** Gate 1 reports `FAIL` naming `dcop` and the worst error and frame

#### Scenario: Cell over limit
- **WHEN** one cell reaches `5.6 BW`
- **THEN** Gate 1 reports `FAIL` and names the tile and channel

## ADDED Requirements

### Requirement: Physics assist disqualifies a Gate 1 pass
Whenever stabilizing external assist (`assist_pct > 0`) is enabled, Gate 1 SHALL report `FAIL` naming `assist` and its percentage.

#### Scenario: Assisted solve cannot pass
- **WHEN** a simulation runs with `assist_pct = 20.0`
- **THEN** Gate 1 status is `FAIL` with `assist 20% active (must be 0% for Gate 1)`
