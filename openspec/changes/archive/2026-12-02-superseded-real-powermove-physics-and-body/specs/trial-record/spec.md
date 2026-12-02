## MODIFIED Requirements

### Requirement: The manifest states the angular accounting
`meta["angular"]` SHALL hold `h_peak_kg_m2_s`, `hz_peak_kg_m2_s`, `spin_torque_nm`, `tipping_torque_nm`, `vertical_torque_nm`, `grip_torque_nm`, `shear_torque_nm`, `unmet_torque_nm`, and the law, so a reader can verify both vertical-only force limits and 3D horizontal shear torque without re-deriving them.

#### Scenario: Present on every solved record
- **WHEN** any move is solved
- **THEN** `meta["angular"]` exists, `vertical_torque_nm` is `0.0`, and `shear_torque_nm` reports the z-moment supplied by the recorded horizontal shear field

## ADDED Requirements

### Requirement: `mu_req` is an optional, frame-aligned array
A record MAY carry `mu_req`, shape `(T,)`, float32, holding the minimum friction coefficient demanded by horizontal acceleration and spin torque at each frame. When present, `bf validate` SHALL reject wrong rank, frame mismatch against `keypoints`, non-finite values, or negative values below `-1e-6`.

#### Scenario: Valid and invalid `mu_req`
- **WHEN** `mu_req` has length `T` and all values `>= 0`
- **THEN** `bf validate` passes; if any value is `-0.5` or length disagrees with `T`, `bf validate` fails naming `mu_req`

### Requirement: `shear` and `qpos` are optional, frame-aligned physics arrays
A record MAY carry `shear`, shape `(T, 9, 4, 2)` float32 (horizontal floor reaction `(Fx, Fy)` in newtons per tile and cell channel), and `qpos`, shape `(T, NQ)` float32 (generalized coordinates of the 22-capsule MuJoCo model per frame). When present, `bf validate` SHALL require finite values and exact leading frame dimension `T == keypoints.shape[0]`, and older readers that ignore optional fields MUST continue to accept contract v1 records without them.

#### Scenario: Shear and qpos round-trip and mismatch check
- **WHEN** a solved record includes `shear (T, 9, 4, 2)` and `qpos (T, NQ)`
- **THEN** `bf validate` passes; if `shear.shape[1:] != (9, 4, 2)` or `shear.shape[0] != T`, `bf validate` fails naming `shear`

### Requirement: Manifest declares physics solver mode and assist state
`meta["physics"]` SHALL record `mode` (`"projected"` or `"mujoco_sim"`), `assist_pct` (`0.0–100.0`), `stiffness_scale` (`float`), `substeps` (`int`), and `contact_surfaces` (`list[str]`) so every viewer and gate evaluates provenance without guessing.

#### Scenario: Assist metadata travels with record
- **WHEN** a trial is solved with `mode = "mujoco_sim"` and `assist_pct = 25.0`
- **THEN** `meta["physics"]["mode"] == "mujoco_sim"` and `meta["physics"]["assist_pct"] == 25.0`
