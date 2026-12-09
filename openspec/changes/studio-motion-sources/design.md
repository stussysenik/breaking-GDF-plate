## Context

The Studio already plays `motion-1` records and the stage already ticks at `rec.fps`. Real captures differ only in packaging: CMU is served as per-subject JSON in `apps/web/`, AIST++ is SMPL parameters in `.data/aist/`, LAFAN1 is BVH. `packages/bf` already owns conversion (`bf.bvh`, `bf.aist`, `bf.motion`), so the browser gets finished records and no dataset logic.

## Goals / Non-Goals

**Goals**

- One `RecordItem` shape from every source, with fps, source and licence.
- CMU breaking as the opening record.
- AIST++ breaking playable locally without committing research data.
- A path for more datasets that costs one adapter each.

**Non-Goals**

- No dataset parsing in the browser.
- No resampling; playback follows the record's fps.
- No bundling of research-only data into the shipped record bundle.

## Decisions

**1. The adapter is a pure function in `engine/mocap.ts`.** `motionRecord(raw)` maps a `motion-1` payload to `RecordItem`; `loadMotion(urls)` fetches in parallel and drops failures. The Studio never learns the dataset name. Alternative: one loader per dataset (rejected: N branches forever).

**2. CMU files keep one home in `apps/web/`.** Vite proxies `/cmu-` to `bf serve` (8765) in development; a built Studio is served by `bf serve` itself, so the same URL resolves same-origin in production. Alternative: copy the JSON into `apps/studio/public` (rejected: two copies drift).

**3. AIST++ conversion stays in Python.** `bf.aist.load` retargets SMPL rotations onto the rig's T-pose and returns a `Motion` with the AIST-research licence in metadata. A CLI entry runs it over `.data/aist/motions/*.pkl`. Converted files are written to a gitignored served directory (`apps/web/aist/`), never to `records.json`. Alternative: convert in the browser (rejected: duplicates the solver's math and ships research data).

**4. fps is data.** The stage tick already divides by `rec.fps`; CMU's ~120 fps and AIST++'s 60 fps play correctly with no extra code. The transport shows the record's fps.

**5. The 17-joint COCO keypoints come second.** `keypoints3d` lacks the clavicles, neck, spine, pelvis, heels and toes; filling them is interpolation, not measurement. The SMPL retarget already produces all 25 joints from measured rotations, so the COCO path is only built if a comparison shows it is more faithful. Alternative: build a second 17→25 adapter now (rejected: speculative duplicate).

**6. Licences travel in the record and show in the UI.** CMU: free with attribution. AIST++: research-only. The chip beside the name is the honest surface, and exports keep the field.

**7. Dataset licences decide what may be kept locally.** Confirmed 2026-12-09 from the publishers' own pages: 100STYLE is CC BY 4.0 (credit "The 100STYLE Dataset - Ian Mason", cite the 2022 paper in academic work), so it may be used and redistributed with attribution; the Motorica Dance Dataset is non-commercial research use only with no redistribution, so conversions stay in gitignored `.data/` and are never committed; LAFAN1 is CC BY-NC-ND 4.0 (Ubisoft La Forge), so its converted material is produced and played locally but never shared or committed. All three allow local research use, so no source is skipped.

## Risks / Trade-offs

- **Large captures slow startup (5 × ~1 MB)** → parallel fetch, failures isolated, playback starts as soon as the first record is selected.
- **Research data leaking into the repo** → output directory is gitignored and `records.json` is written only by the solver's own flow.
- **Retarget loses the dancer's proportions** → documented in `aist.py`; the rig keeps Drillis & Contini proportions and the motion is preserved.
- **Dataset pages move or 404** → each source is one adapter; a dead source is skipped, never a blocker.

## Migration Plan

1. Ship the CMU default (done: adapter, proxy, startup selection, probe).
2. Add the AIST++ CLI and convert one sequence; load it in the Studio.
3. Batch-convert the 37 gBR sequences and spot-check.
4. Add LAFAN1 through the existing BVH converter.
5. Each step is a commit; reverting one leaves the others working.

## Open Questions

- Do the 17-joint COCO keypoints beat the SMPL retarget for fidelity? Measure on one sequence before building.
