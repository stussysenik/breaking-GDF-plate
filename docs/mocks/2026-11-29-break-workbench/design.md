# BREAKFLOOR workbench mock — design record

Question answered: what should the move-design surface look like, and can one
record drive every view? Target: desktop web app, 1440 × 900 reference.

- Ratio 60/30/10: stage / controls / state. Sidebar holds controls above, gates below.
- Palette: project paper `#fbfaf7`, ink `#17181a`, hair `#e4e0d8`, oxide red `#a6402c`.
  Monochrome carries the surface; red marks state only — contacts, CoP, FAIL, selected tile.
- Type: one monospace family, 11 caption / 12 body / 14 brand. 24 px rows, 8 px gutters,
  1 px hairlines, 3 px radii. Light base; dark variant proved against it.
- Voice: nouns and values. "Add move", "Clear", "Track", "Force". No second person.
- Five perspectives on one record: Track (3/4), Front, Side, Plan, Force.
  Each re-projects the same 25 joints, 36 cells and gate values; nothing is drawn twice.
- Moves are design handles: pelvis, tilt, yaw, hand targets, foot targets.
  A two-bone IK solves elbows and knees from those handles, so the figure is a rig, not a sprite.
- Contact trails come from the live wrist and ankle positions; the CoP comes from
  planted contacts; the load model distributes Fz over 36 cells by inverse-square distance.
- Gates 2 and 3 are grey and labelled UNRUN. The mock never presents a model
  result as validation (`IDEA2.md:6`, `DOCS.md:16-17`).
- Fake by design: force numbers are synthetic, moves are authored curves, not mocap.
  Real by design: the layout, the trial contract, the gate semantics, the view switching.

Owner yes needed before any of this moves into `packages/editor`.
