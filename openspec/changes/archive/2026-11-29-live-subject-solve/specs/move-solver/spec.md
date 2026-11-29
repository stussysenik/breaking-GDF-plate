## ADDED Requirements

### Requirement: A subject is mass and height, not a mass scale
The solver SHALL take `mass_kg` and `height_mm` for the whole body and treat both as physical inputs. Mass scales every force exactly; height scales segment lengths and therefore changes the keypoint trajectory itself. A caller MUST NOT be offered a way to derive one body from another by scaling.

#### Scenario: Mass scales the reaction exactly
- **WHEN** the same move is solved at `70 kg` and at `95 kg`
- **THEN** every force component is larger by `95/70` within `1 %`, and the bodyweight-normalised peak is unchanged

#### Scenario: Height changes the motion
- **WHEN** the same move is solved at `1750 mm` and at `2050 mm`
- **THEN** the pelvis sits higher by the height ratio and at least one joint tip travels further per frame, so the trajectory is not a scaled copy

### Requirement: The snap guard is a speed and scales with the body
The joint-step limit SHALL scale linearly with subject height, anchored at `120 mm` per frame for a `1750 mm` body, because the same joint rotation moves a longer limb further in the same frame. The failure text SHALL name the limit actually used.

#### Scenario: Same motion, same verdict
- **WHEN** one authored move is solved at `1500 mm`, `1750 mm` and `2050 mm`
- **THEN** no solve reports a snap, at every height, even though the absolute millimetres grow with the body

#### Scenario: Limit reported
- **WHEN** a move does exceed the guard
- **THEN** the reason states the measured millimetres, the limit, and the subject height it was scaled for
