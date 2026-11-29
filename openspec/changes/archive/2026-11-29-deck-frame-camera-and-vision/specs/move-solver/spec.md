## ADDED Requirements

### Requirement: A target is resolved in the frame that owns it
The rig SHALL resolve a hand or foot target in one of two frames, decided by what the target means and not by the subject's size:

- a **deck contact** — an authored `z` equal to that joint's ground height (`0 mm` for a hand, `90 mm` for an ankle, i.e. sole on the deck) — SHALL keep its authored `x` and `y` in deck millimetres, unscaled, and a NaN component SHALL follow the anchor computed at reference height;
- every **body-relative** target (a limb reach, a foot overhead, a blended hang) SHALL scale every axis from the pelvis with `height / 1750`.

The pelvis SHALL be authored as a deck position: `x` and `y` unscaled, `z` scaled.

#### Scenario: The plant path is height-invariant
- **WHEN** Windmill is solved at `1750 mm` and at `2050 mm`
- **THEN** the planted hand's x range is identical at both heights (`-381.6 … 180.0 mm`), while the pelvis is `17.1 %` higher

#### Scenario: The centre of pressure does not drift with the body
- **WHEN** Windmill is solved at `1750`, `1920` and `2050 mm`
- **THEN** the maximum CoP error is `0.15 mm` at each height, where resolving contacts in the body frame gave `0.15 / 33.65 / 62.00 mm`

#### Scenario: Nobody touches the deck off the deck
- **WHEN** any move is solved, at any height
- **THEN** every joint within the contact threshold of the floor lies within the deck footprint plus `1 mm`

### Requirement: Frame choice changes no threshold
Moving contacts into the deck frame MUST NOT be compensated for by relaxing a gate. The reach, snap, support and grip limits SHALL keep their values, and a powermove that failed before SHALL still fail, for its own reason.

#### Scenario: Verdicts at the reference body are unchanged
- **WHEN** the seven records are re-solved at `1750 mm` / `70 kg`
- **THEN** Toprock, Six-step and Chair freeze PASS; Windmill, Flare, Airflare and the combo FAIL, and each FAIL names support or grip — no failure is about reach
