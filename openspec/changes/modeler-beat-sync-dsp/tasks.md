## 1. Pure Local Audio DSP

- [ ] 1.1 Keep `apps/studio/src/engine/music.ts` exports (`detectTempo`, `beatFrames`, `snapFrame`, `waveformPeaks`) behavior-compatible and create `apps/studio/src/engine/beatmap.ts` with mono mix, windowed FFT spectral-flux onsets, tempo candidates, DP beat tracking, tempo-curve segmentation and bar/downbeat grouping (`beatsPerBar` default `4`).
- [ ] 1.2 Implement the deterministic `beatmap-1` result with `audioHash`, `status: "grid" | "no-regular-beat"`, beats/bars/downbeats, `tempoSegments`, confidence and documented thresholds; return empty grids for beatless input.
- [ ] 1.3 Add `node --test` coverage in `apps/studio/test/` for clean click tracks (90/120/174 BPM, `±2 BPM` and `±1/8 beat`), a 90→140 BPM ramp reporting multiple tempo segments, silence/steady-tone/noise returning `no-regular-beat`, and repeat-run determinism.
- [ ] 1.4 Add waveform-over-beat-grid peak extraction (or reuse `waveformPeaks`) and assert it does no allocation-heavy resampling on every render.

## 2. Quantize, Time-Warp and Pose Markers

- [ ] 2.1 Implement pure `quantizeFrame` in `beatmap.ts` with subdivisions `1`, `1/2`, `1/4`, `1/8`, frame threshold, `snapped`/`distance`/`originalFrame` result and identity no-op when `no-regular-beat`.
- [ ] 2.2 Implement pure `warpMotion` with monotonic anchor validation, piecewise-linear frame map, unchanged pose values, unanchored tails preserved, and a report of moved key times and resulting duration.
- [ ] 2.3 Implement pure beat-anchored marker resolution for `t-pose` (canonical or validated `SavedPose` via `poses.ts`) and `joint-pose` (explicit joint subset), including moving linked keys on re-resolution and `stale` marking when the grid is lost.
- [ ] 2.4 Add engine tests for threshold snap/no-snap/no-grid, crossing-anchor rejection, anchor compression (`60 → 48` at `0.8 s`, `60 fps`), pose preservation, joint-subset isolation and stale marker behavior.

## 3. Local Audio Loading and Sidecar

- [ ] 3.1 Wire local file selection to `AudioContext.decodeAudioData` (or an equivalently supported browser path) with no upload request; hash the file bytes with SHA-256 and keep audio samples in memory.
- [ ] 3.2 Persist `{ audioName, audioHash, beatMap, markers }` through `storage.ts` keyed by `audioHash`; report session-only persistence on write failure and mark prior map/markers stale when a different hash loads.
- [ ] 3.3 Add tests proving export/serialization paths never include audio hash, beat map, waveform, tempo or marker links; clearing the sidecar removes stored map and marker links.

## 4. Modeler Beat Strip

- [ ] 4.1 Integrate the beat strip into the existing `/modeler` timeline/transport region using `onMusicFile`, `beatGrid` and `snapToBeat`: local picker, waveform, beat/bar/downbeat ticks, tempo/confidence, snap toggle + subdivision, `T-pose`, `Joint`, and time-warp action.
- [ ] 4.2 Wire quantize, time-warp and marker actions to the existing keyframe commit path and route edits through physics invalidation so gate status becomes `UNRUN`.
- [ ] 4.3 Render honest states: `no regular beat` with snapping disabled, `stale map` after track replacement, session-only persistence note; add no new panel and keep 2D/3D stage behavior unchanged.
- [ ] 4.4 Verify manually in the browser with a local 120 BPM click track and a beatless tone: beats/bars visible, T-pose marker creates a beat-aligned key, joint marker edits only selected joints, time-warp moves keys and clears gate display; capture screenshots of grid, no-beat and marker states.

## 5. Verification

- [ ] 5.1 Run `npm --prefix apps/studio run test` (including new beatmap tests), `npm --prefix apps/studio run typecheck`, and `npm --prefix apps/studio run build`; record output.
- [ ] 5.2 Run `openspec validate --all --strict` and confirm the change status lists proposal, design, specs and tasks complete.
