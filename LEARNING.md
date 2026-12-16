# LEARNING.md

The learning log - the not-yet-settled. Append-only: one block per topic, never rewritten;
an answered question keeps its line and gains `[explained]`.
The five layer logs in `z-docs/` hold settled system facts; this file holds what is still open.

## 2026-12-17 - Powermove pinned-test geometry - open

Status: open - the owner decides the new expected geometry before the pins move.

### Holes in understanding (live)
- `test_windmill_spin_matches_the_measured_orbit` imports `_WINDMILL_SPIN`, which no longer exists in `bf.moves` (the orbit now lives in `data/mechanisms/windmill.json`) - the test needs retargeting to the data source. Tried: nothing yet.
- `test_the_powermoves_spread_a_hip_past_its_stop` reads Airflare hip abduction 164.0° against the pinned 149.8° from the old authored geometry - is 164.0° the honest number? Tried: nothing; rewriting the pin to match current output would chase the gate, not test the physics.

### Evidence / sources
- JOURNAL.md, "Powermove mechanism work pushed, two tests red": clean HEAD worktree 148 passed 0 failed; pushed tree 146 passed 2 failed.

### Foundations reference
- A failing pre-existing test is a spec for the branch, not an obstacle to delete.
