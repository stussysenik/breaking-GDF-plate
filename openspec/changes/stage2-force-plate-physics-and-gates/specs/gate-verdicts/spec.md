## MODIFIED Requirements

### Requirement: Gate 1 checks Newton, CoP and cell limit
Gate 1 SHALL pass only when the Newton residual is at most `5 %`, the CoP lies inside the convex hull of loaded cells within `10 mm`, no cell exceeds `5 BW`, required friction `mu_req <= floor`, all anatomical joint limits hold, `bone_dev_mm <= 2.0 mm`, `trunk_min_mm >= 45.0 mm`, `surface_min_mm >= -5.0 mm`, and `unsupported_frames == 0`.

#### Scenario: All three hold
- **WHEN** residual is `1.8 %`, CoP error is `3 mm`, peak is `3.4 BW`, and all biomechanical and friction checks hold
- **THEN** Gate 1 reports `PASS` and shows those numbers

#### Scenario: Cell over limit
- **WHEN** one cell reaches `5.6 BW`
- **THEN** Gate 1 reports `FAIL` and names the tile and channel

#### Scenario: Friction slip fails with frame number
- **WHEN** `mu_req` reaches `1.45` at frame `42` on a floor with `μ = 1.20`
- **THEN** Gate 1 reports `FAIL` naming `slip`, `1.45`, `42`, and `1.20`

#### Scenario: Floor penetration or ribcage clip fails Gate 1
- **WHEN** a contact surface drops below `-5.0 mm` or a limb passes `< 45.0 mm` from the spine axis
- **THEN** Gate 1 reports `FAIL` naming the joint, frame, measured distance, and limit
