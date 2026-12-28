## ADDED Requirements

### Requirement: Local audio DSP produces a beat map with confidence and tempo structure
The studio SHALL decode a user-chosen audio file locally in the browser and run pure DSP without uploading audio or adding a network/DSP dependency. The result SHALL be a deterministic `beatmap-1` object carrying `audioHash`, `durationSec`, `sampleRate`, `beatsPerBar` (default `4`), `status`, `beats` with `beatIndex`/`barIndex`/`beatInBar`, `bars`, `downbeats`, `tempoSegments` with per-segment `bpm` and `confidence`, and overall `confidence`.

`status` SHALL be `"grid"` only when a regular beat exists above the documented confidence floor; otherwise it SHALL be `"no-regular-beat"` with empty `beats`, `bars` and `downbeats`. On clean constant-tempo click tracks the detected median tempo SHALL be within `±2 BPM` of truth and beats within `±1/8 beat` of the click positions; a tempo-ramp track SHALL report more than one tempo segment whose BPMs follow the ramp.

#### Scenario: Constant-tempo track yields a beat and bar grid
- **WHEN** the studio analyzes a clean `120 BPM` `4/4` click track
- **THEN** the beat map has `status: "grid"`, median tempo within `120 ± 2 BPM`, beats spaced at `0.5 s ± 1/8 beat`, and `barIndex` advancing every four beats with downbeats on the bar starts

#### Scenario: Tempo drift is represented as tempo segments
- **WHEN** the studio analyzes a click track that ramps from `90 BPM` to `140 BPM`
- **THEN** the beat map reports at least two `tempoSegments` whose BPMs bracket the ramp and whose beats stay phased to the clicks

#### Scenario: Beatless audio refuses to invent a grid
- **WHEN** the studio analyzes silence, a steady tone, or noise with no periodic beat
- **THEN** the result has `status: "no-regular-beat"`, empty `beats`/`bars`/`downbeats`, and a low confidence value

### Requirement: Beat quantization is thresholded and reversible
The studio SHALL snap keyframes and markers to the nearest beat grid point at subdivision `1`, `1/2`, `1/4` or `1/8` beat only when the distance is within a caller-supplied threshold in timeline frames. Each snap result SHALL report `snapped`, the target frame when snapped, the distance, and the original frame so the edit can be reverted or re-evaluated against a new grid. When the beat map is `no-regular-beat` or the threshold is not met, quantization SHALL return the original frame unchanged.

#### Scenario: Key inside threshold snaps to the beat
- **WHEN** a beat falls on frame `24`, a key sits on frame `26`, the subdivision is `1` and the threshold is `4` frames
- **THEN** quantization returns frame `24` with `snapped: true` and preserves `originalFrame: 26`

#### Scenario: Distant key keeps its off-beat time
- **WHEN** the same grid is used for a key on frame `30` with threshold `4` frames
- **THEN** quantization returns frame `30` with `snapped: false` and the distance

#### Scenario: No beat map means no snap
- **WHEN** the active beat map has `status: "no-regular-beat"`
- **THEN** quantization is an identity no-op for every frame and marker

### Requirement: Time-warp retimes motion onto beat anchors without changing poses
The studio SHALL retime motion keyframes from monotonic anchor pairs linking motion frames to beat times (or beat indices resolved to times), producing a monotone piecewise-linear motion-frame → target-frame map. It SHALL reject anchors that are duplicate, out of order or crossing with a reason; SHALL preserve every keyframe's pose values and key order; SHALL leave frames outside the anchored range unchanged; and SHALL report the affected key times and resulting duration so the edit is inspectable and undoable. Applying a time-warp SHALL invalidate existing physics verdicts to `UNRUN` until a fresh solve runs.

#### Scenario: Anchors compress motion onto beats
- **WHEN** a `60 fps` clip with keys at frames `0` and `60` is warped with anchors `motion 0 → beat 0.0 s` and `motion 60 → beat 0.8 s`
- **THEN** the key at frame `60` lands on frame `48`, the pose arrays are unchanged, the mapped order is preserved, and gate verdicts read `UNRUN`

#### Scenario: Crossing anchors are refused
- **WHEN** anchors map motion frame `30` to `1.0 s` and motion frame `40` to `0.8 s` (non-monotone)
- **THEN** the warp is rejected with a reason naming the anchor pair and no keyframe changes

### Requirement: Beat-anchored T-pose and joint-pose markers drive keyframes
The studio SHALL support motion markers anchored to beat indices with kinds `t-pose` and `joint-pose`. A `t-pose` marker SHALL carry a full-body pose (canonical T-pose or a validated saved pose whose joint order matches the rig) and write keys for all joints; a `joint-pose` marker SHALL carry pose values for an explicit joint subset and write keys only for those joints so other joints interpolate. Creating, moving or re-resolving a marker SHALL place or move its linked keyframes at the resolved beat frame through the normal keyframe edit path. When the beat map changes, beat-anchored markers SHALL re-resolve and move linked keys; when the grid becomes `no-regular-beat` or the anchor beat disappears, markers SHALL become `stale` at their last resolved frame without moving or deleting keys.

#### Scenario: T-pose marker places a key on a beat
- **WHEN** the author creates a `t-pose` marker on beat `8` of a `120 BPM` grid at `60 fps`
- **THEN** a key for every rig joint is written at beat 8's frame (`240` at 4.0 s), linked to the marker, and edits to the marker move that key

#### Scenario: Joint-pose marker edits only selected joints
- **WHEN** the author creates a `joint-pose` marker for `l_elbow` and `r_elbow` on a beat
- **THEN** only those joints receive keys at the resolved frame and every other joint keeps interpolating from its existing keys

#### Scenario: Losing the beat keeps the work honestly stale
- **WHEN** the loaded beat map changes to `no-regular-beat` while markers exist
- **THEN** each beat-anchored marker is flagged `stale` at its last resolved frame and its keyframes remain in place

### Requirement: Music and beat metadata stay local sidecar data outside exports
Audio bytes, waveform samples, beat maps, tempo segments and marker-to-beat links SHALL remain local to the machine and SHALL NOT be written into `RecordItem`, `Bundle`, `.npz` records or any motion export. The local sidecar SHALL be keyed by `audioHash`; loading audio with a different hash SHALL mark the prior map and its beat-anchored markers stale instead of applying them. Clearing the sidecar SHALL remove the stored beat map and marker links.

#### Scenario: Export contains no music metadata
- **WHEN** a motion with an active beat map and beat-anchored markers is exported as a record or bundle
- **THEN** the exported payload contains no `audioHash`, `beatmap`, `beats`, `bars`, `tempoSegments`, `waveform` or marker-link fields, only the motion keys and existing record fields

#### Scenario: Replacing the track invalidates its beat map
- **WHEN** the sidecar holds a beat map for audio hash `A` and the author loads a track with hash `B`
- **THEN** the old map is marked stale, snapping is disabled, and beat-anchored markers are flagged stale until audio `B` is analyzed

#### Scenario: Storage failure is reported, not hidden
- **WHEN** saving the local sidecar fails because browser storage is unavailable or full
- **THEN** the studio reports session-only persistence and keeps the in-memory beat map usable for the current session
