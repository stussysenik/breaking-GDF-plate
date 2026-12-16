## 1. Inventory and labelling

- [ ] 1.1 Inventory the BRACE `move` values across the parquet shards and record the counts in `data/basis/INVENTORY.md`
- [ ] 1.2 Label a seed set of powermove segments for windmill, flare and airflare; record the protocol, counts and uncertainty
- [ ] 1.3 Mark any cluster-derived family with `labelled: "cluster"` and name the confusion risk

## 2. Python extractor

- [ ] 2.1 Write `packages/bf/src/bf/basis.py`: reuse `analyze2d.py` normalization, gate and contact runs; build torso-normalized joint-angle trajectories per segment
- [ ] 2.2 DTW-align cycles per family, compute the mean cycle and up to six PCA components with variance explained
- [ ] 2.3 Emit `basis-1` JSON with format, family, source, licence, labelling mode, segment/frame counts, coverage per field, contact-switch phase, tempo statistics and silhouette envelope
- [ ] 2.4 Hold out one cycle per family and score reconstruction at ≤ 8° mean joint-angle error at 95 % variance, or record the measured target
- [ ] 2.5 Expose `bf brace basis` on the CLI; test that the path never calls `bf.lift` and never writes a `motion-1` record

## 3. Contract and loader

- [ ] 3.1 Add the `Basis` type to `packages/contracts/src/index.ts` with format, licence and provenance fields required
- [ ] 3.2 Add `apps/studio/src/engine/basis.ts` loader that refuses a missing format or licence and flags weak components
- [ ] 3.3 Headless `scripts/basis.check.ts`: a valid file loads, a licence-less file is refused, weak flags surface

## 4. Studio basis panel

- [ ] 4.1 Panel with coefficient sliders for the exposed components, phase offset, tempo scale, coverage and reconstruction error
- [ ] 4.2 Wire coefficient edits to the mechanism’s phase curves, contact-switch phase and tempo only; prove geometry fields are untouched
- [ ] 4.3 Show provenance: family, labelling mode, segment/frame counts, licence

## 5. BRACE 2D ghost

- [ ] 5.1 Camera-matched, scrub-synced ghost pane in `apps/studio/src/engine/stage.ts`
- [ ] 5.2 Readouts: phase error, joint-angle RMSE, silhouette IoU
- [ ] 5.3 Prove the solve request contains only 3D keys when the ghost is visible; the ghost draws no depth

## 6. Licence guard

- [ ] 6.1 Gitignore `data/basis/`; assert every emitted file carries `S-Lab-1.0-noncommercial` and `BRACE`
- [ ] 6.2 Guard test: no served record references a basis path or BRACE-derived artifact; the failure names the record and path

## 7. Acceptance

- [ ] 7.1 Run the extractor on the seed set; record coverage, variance explained and the held-out reconstruction number
- [ ] 7.2 Generate one mechanism with and without the basis; prove orbit, pelvis height and pivot are identical and phase curves differ
- [ ] 7.3 Screenshot at `docs/mocks/<YYYY-MM-DD>-brace-basis/` and a `JOURNAL.md` entry with the measured numbers
