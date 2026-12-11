# Viewer split · design answer

Date: 2026-12-11. Record of the answer the mock proposes
(`mock.html`, `shot.png`). Not production; undo = delete this folder.

## The split

- `#studio-2d` is the 2D viewer: only records with `space: "2d"`. Flat
  orthographic analysis (support, CoP, force arrows, gates). No orbit.
- `#studio-3d` is the 3D viewer: only records with `space: "3d"` and a bone
  rig. Spatial playback (body, deck, floor volume, contacts). No force bars
  as the primary readout.
- `#ground-force` is the sensor instrument: the 3 × 3 plate, per-cell Fz,
  CoP, total force, mu required vs mu floor, Gate 1.
- `#modeler` is the only creation surface: keys, clips, poses, Evaluate,
  export. The viewers never edit.

## The mismatch rule

A viewer never fakes the data it was given.

- 2D record in the 3D viewer: refuse, name the reason, offer one action
  (open in 2D).
- 3D record in the 2D viewer: refuse, name the reason, offer one action
  (open in 3D).
- 3D record without a bone rig: joints only, labelled "joints, no bones",
  or the same refusal card.
- Motion file with no force channel in `#ground-force`: "no force data",
  draw nothing.

The space tag already exists in the contract (`spaceOf()`,
`packages/contracts/src/index.ts`), so the rule is enforced at read time,
not guessed per view.

## Open questions (grill continues)

1. Is a 3D record allowed in the 2D viewer as a labelled projection, or is
   the match strict both ways? The mock shows strict.
2. Does the URL carry `?record=&frame=` for shareability, or only the route?
   Owner: design for shareability, payload depends on the data.
3. Where does the shared playhead live: one transport actor across routes,
   or one per route?
