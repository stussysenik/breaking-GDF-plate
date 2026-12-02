## MODIFIED Requirements

### Requirement: Provenance is recorded
The record SHALL carry a manifest naming the source of the motion (`authored`, `dance-doc-v1`, `mocap:<dataset>`, or `vision`), the solver version, optional `dance_doc_id`, and the date produced.

#### Scenario: Authored source
- **WHEN** a move is generated from the authored library
- **THEN** `meta["source"] == "authored"` and `meta["solver"]` names the version

#### Scenario: Compiled dance document provenance
- **WHEN** a `.breakfloor.json` (`dance-doc-v1`) file is compiled into `.npz`
- **THEN** `meta["source"] == "dance-doc-v1"` and `meta["dance_doc_id"]` matches the source document's `id`

### Requirement: The manifest states the angular accounting
`meta["angular"]` SHALL hold `h_peak_kg_m2_s`, `hz_peak_kg_m2_s`, `spin_torque_nm`, `tipping_torque_nm`, `vertical_torque_nm`, `shear_torque_nm`, `unmet_spin_torque_nm`, and the law, so a reader can check both vertical-only and horizontal-shear spin accounting without re-deriving them.

#### Scenario: Present on every solved record
- **WHEN** any move is solved
- **THEN** `meta["angular"]` exists and `vertical_torque_nm` is `0.0`

## ADDED Requirements

### Requirement: Optional 3D shear and per-frame friction demand arrays
A record MAY carry `shear`, shape `(T, 9, 4, 2)` in newtons `(Fx, Fy)` per deck load cell, and `mu_req`, shape `(T,)` holding required friction `>= 0`. When present, `bf validate` SHALL reject wrong ranks, mismatched frame counts against `keypoints`, or negative/non-finite `mu_req` values, while continuing to accept v1 records without them.

#### Scenario: Valid shear and friction demand
- **WHEN** a record carries `shear` with shape `(T, 9, 4, 2)` and finite `mu_req >= 0` with shape `(T,)`
- **THEN** `bf validate` exits `0`

#### Scenario: Malformed shear shape rejected
- **WHEN** a record carries `shear` with shape `(T, 8, 4, 2)`
- **THEN** `bf validate` exits non-zero and names `shear` and the observed shape
