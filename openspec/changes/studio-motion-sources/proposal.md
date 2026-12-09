## Why

Real breakdancing should be the first thing the Studio shows, and real 3D data should come from every source we can legally use. CMU Subject 85 breaking captures are already converted and local, AIST++ annotations are downloaded, and LAFAN1/100STYLE/Motorica are candidates. One contract keeps this simple: any source that yields `frames × 25 joints × [x,y,z]` in millimetres animates the same skeleton, with its provenance and licence travelling alongside.

## What Changes

- **One motion contract**: a source adapter turns a capture into a `motion-1` record (25 named joints, mm, fps, source, licence). CMU JSON, AIST++ SMPL, BVH and future datasets all pass through it; the Studio never knows which source it plays.
- **CMU breaking opens the Studio**: the five local Subject-85 captures load at startup and the first one is selected; a missing file drops that clip only.
- **AIST++ retarget**: the downloaded annotations (motions, 3D keypoints, cameras in `.data/aist/`) are converted through the existing `bf.aist` retargeter; the research-only licence tag travels in metadata and derived clips never enter `apps/web/records.json`.
- **fps honesty**: captures carry their own fps (CMU 120, AIST++ 60, records 60) and playback uses it; nothing is silently resampled.
- **More sources as adapters**: LAFAN1 BVH (free, already supported by `bf.bvh`), 100STYLE and Motorica only when their download and licence are confirmed.
- **Provenance chips**: the Studio shows the record's source and licence next to its name.

## Capabilities

### New Capabilities

- `studio-motion-sources`: the adapter contract from 3D capture formats to Studio records, which sources are bundled and how they are licensed, and how the Studio selects and plays them.

### Modified Capabilities

<!-- none -->

## Impact

- **App code**: `apps/studio/src/engine/mocap.ts` (adapter + loader), `apps/studio/src/App.vue` (startup selection), `apps/studio/vite.config.ts` (dev proxy for capture files), `.gitignore` (`.data/`).
- **Python core**: `packages/bf/src/bf/aist.py` (existing retargeter), `bvh.py` (existing converter), a CLI entry to run them.
- **Data**: `.data/aist/` (motions 75 MB zip, keypoints3d 836 MB zip, cameras) is local and gitignored; `.data/` never ships.
- **Licences**: CMU is free with attribution; AIST++ is research-only (AIST-research).
