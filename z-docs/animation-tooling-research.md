# Animation tooling prior art — what makes animating easy

Role: research. What established animation tools do to make authoring intuitive, and which of those patterns the Studio `/modeler` should absorb. Feeds `z-docs/modeler.md`; the modeler slices decide what lands.

Date: 2026-12-20

## Sources

- Blender 5.3 manual — animation editors, auto keyframe, actions/slots, NLA, pose library, F-curve interpolation/easing (docs.blender.org/manual/en/latest/animation/)
- Autodesk Maya — auto key, Ghosting Editor, motion trails, Tween Machine (open source, The-Maize/tweenMachine), animBot Tweener, Graph Editor Key Reducer
- Cascadeur (cascadeur.com) — AutoPosing, Inbetweening, AutoPhysics, Ragdoll, retargeting
- Rive vs Spine comparison (rive.app/rive-vs-spine) — state machines, inputs and transitions shipping inside the animation file

## The patterns, one per line

1. **Auto-key on change** — Blender's record button and Maya's Auto Key write a key at the current frame whenever a transform changes; the animator never stops to press a key button.
2. **Breakdown slider (Tween Machine)** — one slider at the playhead favors the pose toward the previous or next key (±100%, overshoot to ±150% for anticipation/overlap); creates breakdown poses in one gesture instead of retiming curves by hand.
3. **Interpolation + easing per segment** — Blender: constant (blocking) / linear / bezier, plus easing (ease in/out) and dynamic effects (back, bounce, elastic). The blocking→splining workflow is the default mental model.
4. **Onion skin / ghosting** — Maya Ghosting Editor: echoes before/after the playhead, custom frame sets, key-frame mode, opacity ramp near→far. Reads timing and spacing without playing.
5. **Motion trails** — Maya editable motion trails; animBot color-codes the trail by speed so slow/fast spacing reads at a glance.
6. **Pose library** — Blender pose library: a one-frame action per pose in the asset browser, applied or blended interactively (blend %, extrapolate >100%, subtract). Maya character-set poses live in the Visor.
7. **Segment reuse (NLA actions)** — Blender: named actions (run cycles, jumps) reused as NLA strips on layered tracks with blending; animation is organized as reusable named data, not one flat key list.
8. **Key reduction** — Maya Graph Editor Key Reducer thins a baked curve (122 keys → 30) while keeping its shape; the cleanup pass after mocap import.
9. **Keying sets / character sets** — a named group of attributes keyed together (Maya character sets, Blender keying sets); "key the whole character" in one press.
10. **Physics assist** — Cascadeur AutoPosing (few control points → natural pose), Inbetweening (AI interpolation), AutoPhysics (secondary motion), Ragdoll.
11. **State machines as data** — Rive: named states, transitions and inputs ship inside the file; the runtime drives interaction, not the key list.
12. **Retargeting** — Cascadeur/Rive reuse motion across rigs regardless of skeleton structure.

## Studio today (evidence)

| Pattern | Studio today | Evidence |
|---|---|---|
| Auto-key | none | no `autoKey` hit; keys set only via `toggleKeyframe` (`stage.ts:2232`) |
| Breakdown slider | none | `tween` is a display toggle only (`App.vue:1027`, `stage.setTween`) |
| Onion skin | yes, prev/next key peels | `ghostPrev`/`ghostNext` (`stage.ts:945-949`), `ghostKeys` (`stage.ts:702`) |
| Motion trail | yes, dots only | trail dots (`App.vue:2542`) |
| Pose library | no — single-key clip only | `copyKey`/`pasteKey` (`stage.ts:118-119`) |
| Segment reuse | duplicate move + saved versions | `duplicateMove` (`App.vue:~579`) |
| Keying sets | lock groups only | `lockTorso` name group (`App.vue`, modeler pose panel) |
| Easing | smooth toggle only | `setCurve` (`App.vue:1990`) |
| Key reduction | none | — |
| Physics assist | analytics/balance overlays only | `engine/levels.ts` |
| State machine | none — export is keys JSON | keys JSON export in modeler Save/Export |
| Retargeting | reference ghost + key-motion sampling | `keyMotion` (`App.vue:1144`) |

## Now — five

All five land in the Model widget; the topology that decides where
anything lands is `z-docs/modeler.md` (Widget topology).

1. **Auto-key record state** — a record button that keys the current frame on every joint drag release; biggest single speedup, matches Blender/Maya muscle memory.
2. **Breakdown slider** — Tween Machine pattern: slider at the playhead favors prev/next key, one gesture per breakdown.
3. **Named pose library** — save the current pose under a name, apply it to the selection with a blend %; lifts the one-key clip into a library.
4. **Onion-skin depth + trail spacing color** — frame-step count for the prev/next peels; color trail dots by speed (animBot read).
5. **Per-key easing** — step / linear / smooth per segment so blocking and splining are one click apart (Blender constant→bezier).

## Not now

- Cascadeur-style physics assist — needs a solver pass the studio does not own yet.
- NLA layering — `duplicateMove` + saved versions already cover reuse at this scale.
- Key reduction — only pays off after a baked-curve import path exists.
- Rive-style state machine export — the export contract is keys JSON; states can come later as an authoring layer on top.
- Retargeting — reference ghost + key-motion sampling covers the near-term need.
