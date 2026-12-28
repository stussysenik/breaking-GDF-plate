## Context

`apps/studio/src/engine/music.ts` is deliberately pure and local: `detectTempo(samples, sampleRate)` builds a 10 ms RMS-energy flux envelope, autocorrelates lags for `70–180 bpm`, and picks the best comb phase; `beatFrames(bpm, phase, trackDur, frames, fps)` repeats that constant grid every track loop; `snapFrame` finds the nearest grid frame; `waveformPeaks` buckets min/max per column. `App.vue` holds `music`, `snapToBeat`, `onMusicFile`, `beatGrid` and passes `snapFrame` into `scrubTo`/`scrubSeek`. Saved poses live in `poses.ts` (`SavedPose`, `loadPoses`, `poseDeltas`) and persistence goes through `storage.ts`. What is missing is the musical structure a breaker edits against: beats that survive tempo drift, bars/downbeats, subdivision snapping, retiming to beats, and pose markers that turn a beat into an actual keyframe.

```mermaid
flowchart LR
    File[Local audio file] --> Decode[Web Audio decodeAudioData]
    Decode --> DSP[beatmap.ts: STFT onset, tempo curve, DP beats, bars]
    DSP --> Map[beatmap-1 + status grid or no-regular-beat]
    DSP --> Wave[waveform peaks]
    Map --> Sidecar[local sidecar keyed by audio hash]
    Map --> Quantize[quantize keys and markers]
    Map --> Warp[time-warp motion to beat anchors]
    Map --> Markers[T-pose / joint-pose markers]
    Quantize --> Keys[motion keyframes]
    Warp --> Keys
    Markers --> Keys
    Keys --> Unrun[gate status UNRUN until fresh solve]
    Map -.never.-> Record[RecordItem / Bundle / export]
```

## Goals / Non-Goals

**Goals:**
- Accurate enough local beat/bar/tempo-curve structure for rehearsal authoring, computed in TypeScript with no upload and no new dependency.
- Deterministic pure timing operations (snap, quantize, time-warp, beat-anchored markers) that are unit-testable headlessly.
- Honest failure: no regular beat yields `no-regular-beat`, not a fabricated grid; missing/changed audio makes the sidecar stale.

**Non-Goals:**
- Source separation, stem transcription, lyric alignment, chord/key detection, or audio editing.
- Storing audio in records, syncing music to a server, or exporting beat metadata in `RecordItem`/`Bundle`/`.npz`.
- Automatic choreography generation; markers only place and move keys the author chose.

## Decisions

### 1. Pure DSP in `beatmap.ts`, compatibility kept in `music.ts`
- **Decision:** Keep `detectTempo`, `beatFrames`, `snapFrame`, `waveformPeaks` exported with unchanged signatures for existing callers. Add `analyzeBeatMap(samples, sampleRate, opts?)` in a new pure module `apps/studio/src/engine/beatmap.ts`: mono mix, radix-2 FFT frames (~2048 samples, 512 hop, Hann window), log-magnitude multi-band spectral flux onset envelope with adaptive threshold, autocorrelation tempo candidates over ~60–200 BPM, dynamic-programming beat tracker (Ellis-style) with tempo prior and tightness, tempo curve via windowed autocorrelation plus change-point segmentation, downbeat/bar phase from low-band + onset periodicity across `beatsPerBar` (default 4, user override).
- **Rationale:** `detectTempo`'s broadband RMS flux and constant loop grid cannot represent breakbeats, tempo drift or bars. A pure module keeps headless tests and allows the old single-tempo path to remain a fast fallback.

### 2. `beatmap-1` contract with measured confidence and honest refusal
- **Decision:** Result shape: `{ schemaVersion: "beatmap-1", audioHash, durationSec, sampleRate, status, beatsPerBar, beats: [{t, strength, beatIndex, barIndex, beatInBar}], bars: [{t, index}], downbeats: [t...], tempoSegments: [{startSec, endSec, bpm, confidence}], confidence, method }`. Status is `grid` only when at least two consistent beats and tempo confidence clear the documented floor; otherwise `no-regular-beat` with empty `beats`/`bars`. `audioHash` is SHA-256 of the file bytes; analysis is deterministic for the same samples/options.
- **Rationale:** Downstream snap/warp must know whether a grid exists; confidence and tempo segments expose uncertainty instead of hiding it behind one BPM number.

### 3. Quantize is reversible and thresholded
- **Decision:** `quantizeFrame(frame, gridTiming, { subdivision, thresholdFrames, mode })` snaps to the nearest grid point at `1`, `1/2`, `1/4` or `1/8` beat only when distance `<= thresholdFrames`; otherwise returns the original frame plus `{snapped: false, distance}`. Returned edits include `originalFrame` so toggling snap or changing grid restores the pre-snap time. With `no-regular-beat` the function is an identity no-op.
- **Rationale:** Snapping that always jumps turns intentional off-beat phrasing into a magnet; a threshold and stored original keep both groove and control.

### 4. Time-warp uses monotonic anchor pairs and invalidates physics
- **Decision:** `warpMotion(frames, anchors, fps)` takes sorted anchor pairs `{motionFrame, beatSec}` (or beat index resolved to seconds), rejects duplicate/crossing anchors, builds a monotone piecewise-linear map from motion frame to target frame, applies it to keyframe times, and leaves key pose values untouched. Outside the first/last anchor, times stay unchanged (no extrapolation); new duration is the maximum mapped key plus the original tail. Warp output reports anchor pairs and before/after times; applying it routes through the editor edit path and sets gate verdicts `UNRUN` because velocities and forces changed.
- **Rationale:** Piecewise-linear maps are predictable, invertible per segment, and enough to land poses on beats; preserving pose values keeps choreography intact while physics honestly re-evaluates the new timing.

### 5. Beat-anchored T-pose and joint-pose markers
- **Decision:** A marker is `{ id, kind: "t-pose" | "joint-pose", beatIndex, offsetSec, joints, pose, resolvedFrame, stale }`. `t-pose` captures a full-body pose (canonical T-pose or a `SavedPose` from `poses.ts` validated with `poseDeltas`/joint order); `joint-pose` captures only selected joints and applies their values while other joints interpolate. Creating a marker writes key(s) at the resolved beat frame through the same keyframe commit path as `addKey`. Moving/re-resolving a marker moves its linked key(s); replacing the beat map re-resolves beat indices and moves linked keys. If the map becomes `no-regular-beat` or the anchor beat disappears, the marker becomes `stale` at its last resolved frame and is never silently moved or deleted.
- **Rationale:** A pose that is merely near a beat is not synced. Linking marker → beat index → keyframe makes beat changes mechanically move the authored pose, while `stale` preserves the author's work.

### 6. Local sidecar and export purity
- **Decision:** Persist `{ audioName, audioHash, beatMap, markers }` as a local sidecar through `storage.ts` (beat map and markers only; audio Blob and waveform samples stay in memory/re-decoded from the local file). The sidecar key is the audio hash: a newly loaded file with a different hash marks the old map/markers stale instead of applying them. `toRecord`/export paths never read the sidecar; tests assert exported JSON contains no `audioHash`, `beats`, `bars`, `tempoSegments`, `waveform` or `markers` fields.
- **Rationale:** Matches `music.ts`'s stated contract ("Music is rehearsal context, never part of the exported motion") and keeps records valid interchangeable animation.

### 7. Integrated beat strip, not a new panel
- **Decision:** Extend `/modeler`'s existing timeline/transport region with a compact beat strip: local file picker, waveform + beat/bar/downbeat ticks, tempo/confidence readout, snap toggle + subdivision, marker buttons (`T-pose`, `Joint`), time-warp action, and honest `no regular beat` / `stale map` messages. Reuse `onMusicFile`, `beatGrid`, `snapToBeat`; no hidden panel and no audio upload endpoint.
- **Rationale:** "Less is more" — beat sync is a property of the timeline, not a second workspace.

## Risks / Trade-offs

- **Hand-written DSP can mis-track live breakbeats** → Ship confidence, tempo segments and an explicit no-beat path; unit-test clean click tracks, tempo ramp, silence and noise; allow snap-off; never present low confidence as exact. If accuracy falls short on real tracks, worst case is an honest low-confidence map rather than wrong silent snapping.
- **Bar/downbeat ambiguity (e.g. 3/4 or half-time feel)** → Default 4/4 with user `beatsPerBar` override; bars carry confidence; downbeat error affects bar lines only, not beat snapping.
- **Time-warp changes motion physics** → Always invalidate Gate verdicts to `UNRUN` and require a fresh solve; expose original key times for single-step undo.
- **Browser storage limits** → Persist only beat map + markers (small JSON), never waveform arrays or audio bytes; if `storage.ts` write fails, report session-only persistence.
- **Coupled changes** → `gate-verdicts` freshness invalidation comes from `modeler-physics-authoring`; this change calls the same edit invalidation path rather than adding a second verdict contract.

## Migration Plan

1. Add pure `beatmap.ts` DSP with tests against synthetic click tracks (90/120/174 BPM), tempo ramp, silence/noise; keep `music.ts` legacy exports green.
2. Add quantize, time-warp and marker resolution pure functions with tests for thresholds, crossings, stale markers and pose preservation.
3. Wire local file decode, audio hash and local sidecar into studio with stale-map handling and export-purity tests.
4. Build the integrated beat strip in `/modeler`, capture screenshots of grid, no-beat and marker states; run studio tests/typecheck/build and `openspec validate --all --strict`.
