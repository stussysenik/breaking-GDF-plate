## Context

BRACE is the largest openly usable breaking dataset: 334,020 COCO-17 frames, 119,927 labelled powermove, S-Lab 1.0 non-commercial. This repo measured why it cannot supply geometry: the 3D lift runs at 14.94 % of stature MPJPE, depth-sign agreement 0.41–0.77, and 95 % of frames fail support on BRACE 2013 (`docs/RESEARCH-2D3D.md`, `JOURNAL.md`). The 2D record path already exists (`motion-2d`, `analyze2d.py`): torso normalization, a geometric gate and contact runs. What does not exist is a way to use what BRACE genuinely contains — real tempo, phase, joint-angle trajectories, contact-switch timing and silhouette — as an input to the modeler.

The modeler (`powermove-mechanism-modeler`) generates geometry from a 3D template and 3D reference. Its timing and phase curves currently come from one measured 3D capture. BRACE can widen that evidence base without ever touching geometry.

## Goals / Non-Goals

**Goals:**

- Extract a `basis-1` artifact per move family: mean cycle, PCA components, variance explained, coverage, contact-switch phase and silhouette envelope.
- Keep every number torso-normalized, gate-filtered and coverage-reported.
- Give the Studio a basis panel (coefficients, phase offset, tempo scale) and a camera-matched BRACE 2D ghost with honest error readouts.
- Keep the licence quarantine mechanical: S-Lab 1.0 on every file, never in `apps/web/records.json`, guard test.

**Non-Goals:**

- Any 3D quantity from BRACE: no depth, no lift, no pelvis height, no yaw, no force.
- Automatic move classification as a silent step; labelling is explicit and recorded.
- Shipping basis files in the product; `data/basis/` is development-only.
- Replacing the 3D template reference; the basis tunes timing and style, not geometry.

## Decisions

1. **The basis is a derived artifact, not a motion record.**
   `basis-1` JSON holds the mean cycle, K PCA components, variance explained per component, coverage, contact-switch phase, tempo statistics and a silhouette envelope. It is never a `motion-2d` record and never enters a served record file. Alternative: extend `motion-2d` with basis fields. Rejected because a basis describes a family, not a performance; conflating them would let a consumer treat a mean cycle as observed motion.

2. **One extractor in Python.**
   New `packages/bf/src/bf/basis.py` reuses `analyze2d.py` normalization, gate and contact runs, and `bf brace basis` exposes it. The Studio reads the JSON; it does not reimplement DTW or PCA. Alternative: TypeScript extraction for live regeneration. Rejected: the 2D analysis already lives in Python and two implementations drift.

3. **Labelling is an explicit, recorded step.**
   First inventory the BRACE `move` values. If they are coarse (toprock / footwork / powermove), label a seed set of powermove segments per family (windmill, flare, airflare first) and record the protocol, the counts and the uncertainty in the basis file. Clustering is a fallback only, and its output is marked `labelled: "cluster"` with the confusion risk named. Alternative: assume segment labels are fine-grained. Rejected: an unverified assumption would silently pool different moves.

4. **Cycles align by DTW on joint angles, never on pixels.**
   Each gated segment becomes a torso-normalized joint-angle trajectory; DTW aligns cycles; the mean cycle and PCA components are computed in angle space. Pixels never enter the basis. Alternative: align on hip-centre trajectories in pixels. Rejected: pixel scale varies 6.6× at the median within a segment.

5. **Coverage travels with every number.**
   Each basis field carries the fraction of frames and segments it was computed over. A component below 50 % coverage is emitted but flagged `weak: true`. Alternative: drop weak fields. Rejected: a missing field hides why the basis is thin.

6. **The reconstruction target is honest and testable.**
   Acceptance: a held-out cycle reconstructs at ≤ 8° mean joint-angle error at 95 % variance. If the data cannot reach it, the measured target is recorded and named in the basis file — never silently relaxed. Alternative: no numeric target. Rejected: a gate that cannot fail is not a gate.

7. **The ghost is a reference, never a source.**
   The Studio draws the BRACE 2D keypoints camera-matched over the stage, scrub-synced to the timeline, with phase error, joint-angle RMSE and silhouette IoU readouts. It draws 2D only and has no depth column. Alternative: lift the ghost for a 3D overlay. Rejected by the measured lift failure.

8. **The mechanism consumes timing, not geometry.**
   The generator takes basis coefficients to set phase curves, contact-switch phase and tempo scale. Geometry stays template + 3D reference. Alternative: let basis coefficients drive joint targets. Rejected: it would smuggle 2D depth assumptions into the 3D body.

9. **Licence quarantine is a test, not a policy note.**
   Every basis file carries `licence: "S-Lab-1.0-noncommercial"` and `source: "BRACE"`; `data/basis/` is gitignored; a test asserts no basis path is referenced from `apps/web/records.json` or any served record. Alternative: rely on review. Rejected: the repo already has a guard-test pattern for exactly this.

## Risks / Trade-offs

- [Coarse move labels force a manual seed set] → start with three families and a documented protocol; report labelled counts and uncertainty in every basis file.
- [DTW on noisy 2D produces a blurred mean cycle] → gate first, align on angles, report reconstruction error per held-out segment, and flag weak components.
- [Basis overfits the seed segments] → hold out one cycle per family; the ≤8° target is measured on the held-out cycle only.
- [Users expect the ghost to be 3D truth] → the pane is labelled 2D reference, shows pixel units and licence, and offers no depth control.
- [Basis and 3D reference disagree on tempo] → the mechanism records which source set each parameter; a disagreement is a visible row, not an override.
- [Licence leak into a served record] → guard test fails the build; `data/basis/` is gitignored.

## Migration Plan

- Additive: new CLI command, new contract type, new panel and pane. No record or solver change.
- Rollback: hide the basis panel and ghost; delete `data/basis/`; nothing else depends on the artifact.
- Docs: `docs/modeler.md` slice 5 becomes the implementation contract; `docs/RESEARCH-2D3D.md` stays the evidence for why this is a basis, not a lift.

## Open Questions

- Which families first? Recommendation: windmill, flare, airflare — they match the three shipped templates.
- How many components by default? Recommendation: emit up to 6, expose the first 3, show variance explained so the user sees when a fourth matters.
- Where does the held-out cycle come from? Recommendation: one whole segment per family, chosen before fitting and named in the basis file.
