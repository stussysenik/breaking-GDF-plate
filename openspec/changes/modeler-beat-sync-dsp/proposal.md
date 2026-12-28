## Why

Music is rehearsal context for breaking, but `/modeler`'s timing support stops at four helpers in `apps/studio/src/engine/music.ts`: `detectTempo` (10 ms energy-flux autocorrelation over `70–180 bpm`), `beatFrames` (one constant tempo looped per track duration), `snapFrame` and `waveformPeaks`. It has no onsets beyond broadband energy, no bar/downbeat detection, no tempo curve when a track speeds up or relaxes, no beat-quantize/time-warp of keys, and no way to anchor a T-pose or joint pose to a beat. The existing comment contract also requires music to stay local rehearsal context and never enter the exported record.

## What Changes

- **Local audio DSP (`music.ts` + pure `beatmap.ts`)**: decode audio in the browser only; compute multi-band spectral-flux onsets, tempo curve segments, beat grid, bar/downbeat grouping (default `4/4`, user override), confidence and waveform peaks with zero new dependencies and no network upload.
- **Honest beat map**: deterministic `beatmap-1` result with `status: "grid" | "no-regular-beat"`, audio hash, tempo segments, beats with beat/bar indices, and downbeats; constant-tempo and tempo-drift tracks both represented; silence or beatless audio refuses to invent a grid.
- **Quantize and time-warp**: snap/quantize keyframes and markers to the nearest beat/subdivision with a threshold and reversible unsnapped time; retime motion between monotonic motion-frame ↔ beat anchors so poses land on beats while key pose values stay unchanged; time-warp invalidates physics verdicts.
- **T-pose and joint-pose beat markers**: markers that capture a full-body T-pose (or saved pose) or a selected joint subset, anchor to a beat, and write/own keyframes at the resolved frame; moving the marker or replacing the grid moves linked keys; stale/unresolved markers stay visible and are never silently snapped.
- **Local sidecar only**: beat map, waveform and marker links are stored locally keyed by audio hash; exported records/bundles carry no audio, beat, waveform or tempo data; a changed track invalidates its map.

## Capabilities

### New Capabilities

- `audio-beat-sync`: local audio DSP, beat map contract, quantize, time-warp, beat-anchored pose markers, and local sidecar purity.

### Modified Capabilities

- `workbench-editor`: add the integrated beat strip and marker workflow on `/modeler`'s existing timeline and transport.

## Impact

- **Studio engine**: `apps/studio/src/engine/music.ts` (keep existing exports compatible), new pure `beatmap.ts`, `storage.ts` usage, existing `poses.ts` `SavedPose`/`poseDeltas`, `stage.ts`/`history.ts` key insertion, `App.vue` music hooks (`onMusicFile`, `beatGrid`, `snapToBeat`).
- **Specs**: new `openspec/specs/audio-beat-sync/spec.md`; delta on `workbench-editor`.
- **Dependencies & data**: no new library; audio never leaves the machine and never enters `RecordItem`, `Bundle` or `.npz` exports.
