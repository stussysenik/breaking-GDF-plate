## ADDED Requirements

### Requirement: Solve response exposes authoring physics and measured limb roles
`bf serve /solve` SHALL include an additive `authoring` block alongside the existing record fields, carrying `input_hash`, the active `params` (`mass_kg`, `height_mm`, `friction`, `speed`, `fps`, `g`), per-frame `com_mm`, loaded support geometry (`active_joints`, `polygon_mm`, `pivot_mm`), `weight_share`, `airborne` with residual, `mu_req`, `mu_limit`, friction ratio, and measured `limb_roles` derived from `bf/analyze_pm.py` (`LIMB_ORDER` metrics: `drive_impulse_n_m_s`, `spin_share_pct`, `offset_share_pct`, `transverse_cancel_pct`) plus contact force share.

A limb role SHALL be reported only when its measured contribution crosses a threshold echoed in the response (`thresholds`); otherwise the limb is `neutral`. When the record has fewer than the frames needed for analysis, `limb_roles` SHALL be `null` with `attribution_unavailable` naming the reason. The block SHALL NOT change v1 record fields or require new dependencies.

#### Scenario: Leading drive impulse names the driving limb
- **WHEN** `/solve` solves a 3D move where `arm.R` has the largest measured `drive_impulse_n_m_s` and `spin_share_pct` above the published threshold
- **THEN** the response's `limb_roles` marks `arm.R` as `driving` with the measured impulse, spin share and contact share, and every limb below threshold as `neutral`

#### Scenario: Contact support without drive is assistive
- **WHEN** a limb has measurable contact force share or `offset_share_pct` above threshold while another limb leads drive
- **THEN** the response marks that limb `assistive` with its measured basis and does not label it `driving`

#### Scenario: Insufficient frames omit roles instead of guessing
- **WHEN** `/solve` runs on a record with fewer than three frames
- **THEN** `limb_roles` is `null` and `attribution_unavailable` states that analysis needs at least three frames

#### Scenario: Support is absent in flight
- **WHEN** a solved frame has no loaded contact
- **THEN** its `support` reports no active joints and `pivot_mm` is `null`, while `airborne` and the COM residual are still reported
