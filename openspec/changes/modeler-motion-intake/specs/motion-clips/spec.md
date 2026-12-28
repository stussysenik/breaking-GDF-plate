## ADDED Requirements

### Requirement: Motion clip contract declares frame-based tracks, timing data and provenance
A motion clip SHALL use `schemaVersion: "clip-1"` and declare `id`, `name`, `source` (`game` optional, `file`, `ref`, `sha256`, optional `byteOffsets`), `character`, `category`, `fps`, `durationFrames`, `skeleton` (`id`, ordered `joints`), `tracks`, `events`, `transitions`, `markers`, and provenance.

Each track SHALL name a joint from the skeleton and hold keys `{t, pos, rot}` where `t` is a frame index at the declared `fps`, `pos` is a finite `[x, y, z]` in declared millimetres, and `rot` is a normalized quaternion `[w, x, y, z]`. Events SHALL use type `queued`, `entered`, `completed`, `looped`, `executed` or `marker`; transitions SHALL carry `to`, `window: {start, end}` and optional `condition`; markers SHALL carry frame `t` and a non-empty label. Every track, event and transition SHALL be covered by a `provenance` entry `{path, source, method}` with method `decoded`, `retargeted` or `authored`. Fields not understood SHALL live in a namespaced `extensions` object or raw `unknown` references with byte ranges; unknown top-level fields SHALL be rejected with their path.

#### Scenario: Valid clip with events and transitions validates
- **WHEN** a `clip-1` document carries a skeleton, two joint tracks with increasing in-range frames, an event chain `queued → entered → completed`, a transition to a known clip with a bounded window and provenance for every track/event/transition
- **THEN** validation succeeds and returns the clip unchanged with its `source.sha256` and frame order intact

#### Scenario: Missing joint map is rejected
- **WHEN** a clip has a track for joint `arm.L` that is absent from `skeleton.joints`
- **THEN** validation fails with the track's path and a reason naming the unknown joint

#### Scenario: Unknown top-level field is rejected
- **WHEN** a clip contains an undeclared top-level key `bpm`
- **THEN** validation fails naming `/bpm` and directs unknown data to `extensions` or `unknown`

#### Scenario: Decoded field without provenance is rejected
- **WHEN** a track has no matching `provenance` entry and the clip does not inherit provenance for it
- **THEN** validation fails with the track path and reason `missing provenance`

### Requirement: Clip validation rejects impossible timelines and dangling transitions
Clip validation SHALL verify a positive `fps` and `durationFrames`, strictly increasing key frames within `[0, durationFrames]`, finite numeric positions, quaternion norm within `±0.01` of unit, event frames in range, `queued <= entered <= completed` for events sharing an `id`, transition windows with `0 <= start <= end <= durationFrames`, and transition targets that resolve to a known clip id when a bundle/registry is supplied. Validation SHALL report every rejection with a JSON-pointer path and reason, and SHALL NOT partially load or mutate the clip.

#### Scenario: Completed before entered is rejected
- **WHEN** an event with `id: "handstand"` has `completed` at frame `20` and `entered` at frame `24`
- **THEN** validation fails with a path into the event and explains that `completed` precedes `entered`

#### Scenario: Transition to an unknown clip is rejected
- **WHEN** a transition names `to: "benny-b-missing"` and the known clip ids do not include it
- **THEN** validation fails naming the transition's `/to` path and the unknown id

#### Scenario: Inverted transition window is rejected
- **WHEN** a transition window has `start` `40` and `end` `30` on a `90`-frame clip
- **THEN** validation fails naming the window path and the inverted bounds

#### Scenario: Out-of-range key frame is rejected
- **WHEN** a key frame equals `durationFrames + 1`
- **THEN** validation fails naming the key's path and the valid frame range

### Requirement: PS2 .SET decode emits clips with byte provenance and explicit unknowns
`bf ps2set` SHALL parse the PS2 `.SET` container's proven `SET\0` header words, offset table and chunk headers (`type`, `size`, `version`), and emit a `clip-1` document carrying `source.sha256`, absolute `byteOffsets` for every consumed structure and every `0x0F59` chunk discovered. The decoder SHALL map only payload fields whose layout is proven by tests, SHALL map joints only through an explicit table, and SHALL preserve undecoded payload bytes as raw `unknown` references with offsets. It SHALL NOT invent clip names, events, transitions or joint values from strings or chunk names, and SHALL refuse truncated or malformed headers with a reason naming the failing field.

#### Scenario: Decode emits container and chunk provenance
- **WHEN** `bf ps2set decode` runs on a `.SET` fixture with a valid `SET\0` header, offset table and `0x0F59` chunks
- **THEN** the output is a valid `clip-1` fixture (or a clip shell with `unknown` refs) whose `source.sha256` matches the input and whose `byteOffsets` list each parsed header, offset, and chunk range

#### Scenario: Unknown payload stays raw
- **WHEN** a `0x0F59` payload contains bytes whose semantic field layout is not implemented
- **THEN** the decoder keeps those bytes in `unknown` with their byte range and does not emit guessed keyframes or events

#### Scenario: Malformed file is refused
- **WHEN** a `.SET` file lacks the `SET\0` magic or an offset points beyond the file size
- **THEN** the decoder exits non-zero naming the magic or offending offset and writes no clip

### Requirement: Reverse-fidelity replay measures clips against decoded source
The studio SHALL convert a loaded clip into keyframes, replay them through the existing stage/rig path, and compute a fidelity report comparing replay to decoded source joint samples. The report SHALL include `mode` (`roundtrip` or `retarget`), `framesCompared`, `maxJointErrorMm`, `meanJointErrorMm`, `maxBoneDeviationMm`, optional `loopSeamMm`, thresholds, per-frame/joint failures, and status `PASS`, `FAIL` or `UNVERIFIED`. `PASS` SHALL require at least one compared frame and all metrics within thresholds; `FAIL` SHALL name the worst joint and frame; `UNVERIFIED` SHALL carry a reason when source samples, joint mapping or frame comparison are missing. Reverse-fidelity status SHALL NOT be presented as a physics gate verdict.

#### Scenario: Roundtrip under threshold passes with measured numbers
- **WHEN** a decoded clip is converted to keyframes and replayed on its own skeleton with source joint samples present and maximum error `0.04 mm` under the `0.1 mm` default
- **THEN** the report status is `PASS`, `framesCompared` equals the compared frame count, and the metrics show `0.04 mm` max error

#### Scenario: Retarget bone deviation fails with location
- **WHEN** replay of a clip on the 25-joint rig exceeds the `2.0 mm` bone-deviation threshold at joint `r_wrist` on frame `37`
- **THEN** the report status is `FAIL` and names `r_wrist` at frame `37` with the measured deviation

#### Scenario: Missing joint map stays unverified
- **WHEN** a clip has no skeleton joint mapping or no decoded source samples to compare
- **THEN** the report status is `UNVERIFIED` with the missing-input reason and no fabricated error number

### Requirement: Clip intake supports bf-produced sources with honest refusals
The studio clip intake SHALL accept `clip-1` JSON, `motion-1` captures, served records/bundles, and bf-decoded clips, normalizing them to `clip-1` while preserving `source`, `license`, provenance labels and frame base. Raw `.bvh`, `.npz` and `.set` files SHALL NOT be converted in the browser; intake SHALL refuse them with a reason naming the bf command that produces the importable output (`bf vision`, `bf motion`, `bf ps2set decode`). BRACE 2D sources SHALL remain `2d` with `NO_LIFT` and SHALL NOT gain 3D tracks or physics verdicts. Unknown or corrupt inputs SHALL be refused with the detected kind and reason, never partially loaded.

#### Scenario: Served CMU record normalizes with provenance
- **WHEN** the author loads a served CMU record carrying `source` and `license` into clip intake
- **THEN** the normalized clip keeps the source/license fields, declares the 25-joint skeleton, and marks provenance method as retargeted or decoded rather than authored

#### Scenario: Raw BVH is refused with the exact command
- **WHEN** the author drops a `.bvh` file into clip intake
- **THEN** intake refuses with a message naming `bf vision <file.bvh>` and loads nothing

#### Scenario: BRACE 2D stays two-dimensional
- **WHEN** a BRACE 2D record is loaded into clip intake
- **THEN** the clip declares `space: "2d"`, shows the `NO_LIFT` note, and produces no 3D keyframes or Gate 1 physics status

#### Scenario: Raw .SET awaits decode
- **WHEN** the author loads a raw `.set` file without a decoded `clip-1`
- **THEN** intake refuses naming `bf ps2set decode <file.set>` and writes no clip

### Requirement: Clip events and transitions stay data during replay
The studio SHALL preserve decoded markers, events and transition windows as timeline data with their source frames and provenance, display them during replay, and SHALL NOT synthesize additional events or transitions from motion playback.

#### Scenario: Markers display at decoded frames
- **WHEN** a clip carries markers at frames `0`, `12` and `30` and an event `looped` at frame `48`
- **THEN** timeline replay shows exactly those markers/events at those frames and adds no others

#### Scenario: Transition window is inspectable but not executed without a target clip
- **WHEN** a clip carries a transition with a valid bounded window to another clip that is not loaded
- **THEN** replay shows the window as data and does not jump to or fabricate the missing target clip
