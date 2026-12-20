# Modeler — virtual powermove workbench (locked 2026-12-16)

Role: the modeler page (`#modeler`, `apps/studio/src/App.vue`) is where a
powermove is designed on screen before anyone risks it on the real deck.
This file is the vision contract; `DOCS.md` carries the task ledger and
`JOURNAL.md` the dated record.

## The decision

Easiest quality movement is **template-first 3D, hand-tweaked after** —
not 2D→3D lifting and not freehand joint posing.

- A powermove is a cyclic mechanism: one plant pivot, the pelvis orbiting
  that plant, yaw turning a full revolution about vertical, the trunk near
  horizontal, legs tucking/extending in fixed phase, contacts switching
  hand→shoulder→back. A parametric template encodes those invariants by
  construction; freehand keyframing violates them silently.
- The Python core already proves the pattern: `bf/moves.py` authors
  Windmill/Flare/Airflare as Pose keys (pelvis, yaw/tilt/roll, hand/foot
  targets) and IK expands them to joint poses with exact bone lengths.
- The frontend works in joint poses today. Slice 1 therefore remixes a
  **measured 3D powermove reference** (tempo, revolutions, plant side)
  into keys — measured geometry in, parameters on top, nothing invented.

## Where 2D BRACE fits — reference only, never the source

BRACE arrives as single-view COCO-17 points: no pixels, no depth, no
floor. Measured on this machine (`DOCS.md` 2026-12-07, `RESEARCH-2D3D.md`):

- lift MPJPE 14.94% of stature; depth-sign agreement 0.41–0.77 (coin flip)
- 95% unsupported frames on BRACE 2013; snaps up to 1362 mm

So BRACE 2D is used only for what a single view proves: **tempo, phase of
leg tuck, contact-switch frames, joint-angle timing, and silhouette from
a matched camera**. Depth, pelvis height, yaw and floor contact come from
the template, the deck and the solver. BRACE stays licence-quarantined
(S-Lab-1.0) and is never baked into served records.

Source hierarchy, best first:

1. Real 3D mocap / `motion-1` capture (AIST++, CMU-85, GVHMR from video) —
   ghost it, bake it, or remix it here.
2. Parametric powermove template remixed from a validated 3D reference.
3. Hand-keyed Pose targets on the modeler stage.
4. BRACE 2D ghost — timing/silhouette reference only (slice 5).

## Layout — 60 work / 30 controls / 10 state

- **Stage (60)** — 3D orbit plus front/side/plan/camera-match presets,
  3×3 deck, COM + support polygon, onion-skin of neighbouring keys,
  amber ghost reference, pinned-contact markers.
- **Controls (30)** — generator panel (source move, revolutions,
  seconds/rev, plant side, key step), pose handles with mm/degree
  readouts, contacts panel, timeline with beat grid and loop-seam marker.
- **State (10)** — gate panel: bone error, floor penetration, joint
  limits, loop seam, μ required, spin needed vs supplied, per-frame FAIL
  markers that jump the playhead to the offending pose.

## Loop

pick source → generate or hand-key → tweak handles/curves → Evaluate
(`/solve` re-solves the motion, Gate 1 verdict) → click the failing frame
→ fix → re-evaluate. Export keys JSON or `motion-1`; repeat a passed
revolution to build combos. Authored records stay labelled MOTION until
physics runs — no fake greens.

## Gates a generated move must hold (1750 mm subject)

| Gate | Tolerance |
|---|---|
| Bone length | ≤ 2 mm from nominal |
| Floor penetration | ≥ −5 mm (no surface through the deck) |
| Loop seam | ≤ 1.0 mm pose, ≤ 500 mm/s velocity |
| Joint step | ≤ 120 mm/frame |
| Joints | elbow ≤150°, knee ≤160°, hip cone flex −35–155° / abd 0–120° |
| Support | dynamic CoP inside loaded cells; μ within floor |

## Slices

- [x] Slice 1 — powermove generator: remix a 3D reference by revolutions,
  seconds/rev, plant side (mirror), key step (`engine/powermove.ts`,
  stage `generatePowermove`, modeler panel). Loop seam closed by
  construction: the final key is the first pose again.
- [ ] Slice 2 — pelvis/plant handles as primary input (yaw/tilt/roll
  fields), joint sliders demoted to fine trim.
- [ ] Slice 3 — contacts panel + gate FAIL markers on the timeline,
  click-to-frame fixing.
- [ ] Slice 4 — curve panel (pelvis XYZ, yaw, tilt, roll, targets);
  a kink is a force spike, so curves are inspected before solving.
- [ ] Slice 5 — BRACE 2D ghost pane, camera-matched, scrub-synced.
- [ ] Slice 6 — widget topology split: model timeline / read-only view
  transport / derive panel over one shared stage (laws in Widget
  topology below).

Deferred, with reasons: learned 2D→3D lifter (needs a real-3D bench at
depth-sign ≥0.95 / MPJPE ≤3% stature first); GVHMR wiring (licence-gated
weights, not on this machine); orbit-radius/tilt parameters in the
generator (needs the Python Pose-key port, slice 2 territory).

## Timeline scoping (owner, 2026-12-20)

The modeler authors one blank file, so its timeline must be its own widget
scoped to that file's keys and frames. Today the timeline is shared: it
plays and edits whatever record is selected, so authoring and motion
review share transport state and you can edit or play another motion file
while working on the blank one. Combining the blank-authoring timeline
with the motion timeline is rejected; the dedicated file-scoped widget is
a later slice. The blank records themselves are clean — `authoredRecord`
is 120 frames of neutral pose (`engine/authored.ts`) — the exposure is
the shared timeline widget, not the record.

## Widget topology (owner, 2026-12-20)

Three jobs, three widgets, one shared stage:

1. **Model** — editing the working (blank) file: keys, locks, snap,
   tween. The only widget with a write path; its timeline is scoped to
   the working file (Timeline scoping above).
2. **View** — watching any past motion: transport + scrub only,
   read-only, no keys, no edit affordances. Opens a motion on the shared
   stage and cannot mutate it.
3. **Derive** — animating from a motion or combining motions: inputs are
   existing motions, output is a new working file (copy-on-write).
   Sources are immutable; a derive never edits in place.

Laws:

- Only Model writes keys; View has no write path; Derive writes only to
  its output file.
- One stage, one playhead: the active widget owns transport state, so a
  play in View cannot drive an edit in Model.
- Pipeline: derive → model (take motion, refine); view composes with
  nothing that mutates. This kills the bug class of editing or playing
  another motion file while modeling.

Routes keep their purposes and nothing is deleted: `#studio-3d`
inspects, `#library` browses, `#modeler` authors. Widgets are reusable
components mounted per route through a manifest, so views are not
polluted. Code today: the stage is already shared and moved between
containers; the timeline (`components/Timeline.vue`) is the widget that
must split. `keyMotion` (sample motion into keys), `duplicateMove` and
the reference ghost are the existing derive/view primitives to build on.

Build scope: 4 things (model timeline, view transport, derive panel,
route manifest), listed with file actions in `DOCS.md` 2026-12-20
(constrain-build).
