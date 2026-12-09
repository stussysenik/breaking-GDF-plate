## ADDED Requirements

### Requirement: The deck plane is fixed
The floor plane SHALL be the deck plane z = 0. Contact tests MUST measure against it, and it MUST NOT be refitted per frame to chase the dancer. A motion source with no known floor MAY be fitted once for the whole clip, and that fit MUST be recorded with its residual.

#### Scenario: Contacts measure against the fixed plane
- **WHEN** a clip is played
- **THEN** every joint's contact height is its distance to z = 0, and the plane does not move as the dancer moves

#### Scenario: One fit for an unknown floor
- **WHEN** a source arrives without floor points
- **THEN** one plane is fitted from the clip's contacts, its residual is reported, and every frame is tested against that same plane

### Requirement: Every joint is a contact candidate
Contact SHALL be decided per joint against the deck, using that joint's own radius, and each contact MUST carry the joint's real mass from the rig. The limb summary rows (hands, heels/toes) MAY remain as a reading of that set, never as its truth.

#### Scenario: A knee takes load
- **WHEN** a knee is within its radius of the deck
- **THEN** it is reported as a contact with its rig mass, and the limb rows do not hide it

#### Scenario: Whole-skeleton mass
- **WHEN** the contacts of a frame are summed
- **THEN** the masses are the rig's declared joint masses, and no contact is invented for a joint above the deck

### Requirement: The plate is gated by contact
The plate's reaction readout SHALL be active only when the frame has at least one contact. A frame with no contact MUST show no reaction, and MUST NOT show the previous frame's load.

#### Scenario: Airborne frame has no reaction
- **WHEN** a frame has no joint within contact of the deck
- **THEN** the tile loads and CoP are shown as empty, not as stale values

#### Scenario: Contact turns the plate on
- **WHEN** the first contact appears
- **THEN** the plate shows that frame's own reaction from the record

### Requirement: The plate is sized from the neutral stance
The plate extent SHALL come from the neutral stance projected orthogonally onto the deck plane. The projection MUST be the footprint of the neutral pose, and the plate MUST NOT be sized from an arbitrary frame or from motion extremes.

#### Scenario: Footprint from the neutral pose
- **WHEN** the plate is laid out for a record
- **THEN** its extent equals the orthogonal projection of the record's neutral stance onto z = 0, with the margin stated

#### Scenario: Motion does not resize the plate
- **WHEN** the dancer extends far outside the neutral footprint
- **THEN** the plate keeps its size and the contacts outside it are still reported
