## Why

The floor plate currently assumes a fixed 904 mm deck and treats contact as four limb rows (hands, heels/toes), so nothing covers the whole skeleton and the plate is always "on". The owner's scenario is the real one: every joint carries its real mass, the plate activates only where the body actually touches, and the plate's size comes from the neutral stance projected orthogonally onto a plane that does not move.

## What Changes

- **Whole-skeleton contact**: every joint is a contact candidate, tested against the fixed deck plane with its own radius, and carrying its own mass from the rig. The four limb rows stay as a readable summary, not the source of truth.
- **Contact-gated plate**: the plate's reaction readout is active only on frames with at least one contact. Airborne frames show no reaction instead of stale load (the solver already emits NaN CoP when airborne).
- **Plate sized from the neutral pose**: project the neutral stance orthogonally onto the deck plane and size the plate to that footprint. The plane is fixed at z = 0 and is never fitted to the dancer frame by frame; a source with no known floor gets one fit per clip, not per frame.
- **Measured, never invented**: the footprint and contact set are computed by `packages/bf` (the source of truth) and the Studio only draws what they report.

## Capabilities

### New Capabilities

- `floor-contact`: the fixed deck plane, whole-skeleton contact with real joint masses, contact-gated plate reaction, and plate sizing from the orthogonally projected neutral stance.

### Modified Capabilities

<!-- none -->

## Impact

- **Python core**: `packages/bf/src/bf/solve.py` (contact set, plate gate), `rig.py` (joint masses/radii already declared), `vision.py` (one floor fit per clip stays).
- **Studio**: `apps/studio/src/engine/contacts.ts` (whole-skeleton rows), `stage.ts` (deck extent from the footprint), `force` view readout.
- **Contracts**: records keep the force grid unchanged; the gated readout is display state, not a new field.
- **Verification**: a CMU breaking clip with known airborne frames (no reaction) and floor frames (reaction), plus the neutral footprint measured from the same clip's first frame.
