## 1. CMU breaking default

- [x] 1.1 Add `apps/studio/src/engine/mocap.ts` (`motionRecord`, `loadMotion`) adapting any `motion-1` capture to a Studio record — `vue-tsc` passes
- [x] 1.2 Proxy `/cmu-` to `bf serve` on 8765 in `apps/studio/vite.config.ts` — `curl 127.0.0.1:5173/cmu-85-05.json` returns 200, 1160367 bytes
- [x] 1.3 Load the five captures at startup and select the first breaking clip — browser probe reports `HAS_CMU_85_05: True`
- [x] 1.4 Show the source and licence chip beside the record name

## 2. AIST++ breaking

- [x] 2.1 Add a CLI entry that runs `bf.aist` on an AIST++ motion `.pkl` and writes a `motion-1` JSON
- [x] 2.2 Convert one `gBR_*.pkl` and verify 25 joints, mm units, 60 fps, `source: smpl`, AIST-research licence
- [x] 2.3 Serve converted files from a gitignored `apps/web/aist/` and load them in the Studio alongside the CMU clips
- [x] 2.4 Convert all 37 `gBR` sequences and spot-check three in the browser
- [x] 2.5 Compare the SMPL retarget against the 17-joint COCO `keypoints3d` on one sequence; build the 17→25 adapter only if it is more faithful

## 3. More sources

- [ ] 3.1 Convert a LAFAN1 BVH through `bf.bvh` and confirm it plays
- [ ] 3.2 Confirm 100STYLE and Motorica licences before downloading; skip any that do not allow local use
- [x] 3.3 Record DanceNet3D as unavailable (dataset page 404s) and revisit only when a real download exists

## 4. Verification

- [x] 4.1 `pnpm --filter @breakfloor/studio typecheck` and `build` pass
- [x] 4.2 Browser probe: no page errors, CMU default selected, AIST++ record listed and playable
- [ ] 4.3 Owner visual pass on the breaking default and the provenance chips
