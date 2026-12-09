## Context

`packages/bf` already owns the physics: `solve.py` computes floor penetration, per-tile reactions and a CoP that is NaN when airborne; `rig.py` declares joint masses and render radii; `vision.py` fits a floor once per clip when the source has none. The Studio's `contacts.ts` reads only four limb rows (hands, heels/toes) and `stage.ts` draws a fixed deck. The owner's direction: the plate belongs to the skeleton's real mass, turns on at contact, and is sized by the neutral stance projected orthogonally onto a plane that does not move.

## Goals / Non-Goals

**Goals**

- One contact definition: per joint, against z = 0, with the joint's radius and mass.
- The plate readout is contact-gated: no contact, no reaction.
- Plate extent from the neutral pose's orthogonal projection, measured and stated.
- Python stays the source of truth; the Studio only draws.

**Non-Goals**

- No new solver model, no new force field in the record.
- No per-frame plane fitting.
- No change to `rig.py` proportions.

## Decisions

**1. The deck plane is z = 0, always.** `vision.py`'s one-shot fit stays for sources without floor points; it aligns the clip to the deck and is recorded with its residual. Per-frame fitting is rejected: it would move the plane under the dancer and make contact self-fulfilling.

**2. Contact is per joint: `z <= radius` against the deck.** The joint's own `JOINT_R` (or rig-declared radius) is the test, not a single band for four limbs. The limb rows remain a derived summary in `contacts.ts`, so the existing UI does not break while the truth widens.

**3. The plate gate is `contacts.length > 0` at that frame.** The record already carries NaN CoP when airborne; the Studio renders empty tiles instead of carrying the last value forward. This is display state, not a new record field.

**4. Plate extent = orthogonal projection of the neutral stance.** Take the first frame (or the record's declared neutral pose), project every joint to (x, y), take the min/max extent, add a stated margin. Motion never resizes it; contacts outside are still reported.

## Risks / Trade-offs

- **A knee or shoulder contact changes the mass sum** → masses come from the rig, so the sum is auditable against `mass_fraction`.
- **The neutral first frame may not be a stance** → use the record's declared neutral pose when present, else the frame with the lowest total kinetic spread, and state which was used.
- **Plate too small for inverted moves** → the plate is a reference, not a clipping mask: outside contacts are reported, only the plate drawing is bounded.

## Migration Plan

1. Whole-skeleton contact set in Python with the rig masses; test on one CMU clip.
2. Gate the Studio readout on contact; verify an airborne frame shows empty.
3. Measure the neutral footprint and draw the deck from it; compare against the current 904 mm.
4. Each step is a commit; reverting one leaves the others working.

## Open Questions

- Does the neutral footprint come from frame 0 or from a declared rest pose? Measure both on the CMU clips before choosing.
