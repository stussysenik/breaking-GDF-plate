## ADDED Requirements

### Requirement: Modeler beat strip synchronizes pose keys to local beats
`/modeler` SHALL integrate beat-sync controls into its existing timeline and transport region: a local audio picker, waveform with beat/bar/downbeat ticks, tempo and confidence readout, snap toggle with subdivision, `T-pose` and `Joint` marker actions, a time-warp action, and honest `no regular beat` and `stale map` states. It SHALL reuse the existing music hooks (`onMusicFile`, `beatGrid`, `snapToBeat`) and keyframe commit path, SHALL add no new top-level panel, and SHALL keep audio playback local.

#### Scenario: Loading a track shows its grid and waveform
- **WHEN** the author loads a local `120 BPM` track in `/modeler`
- **THEN** the timeline shows the waveform, beat ticks, bar/downbeat ticks and tempo/confidence readout, and snapping is enabled at the chosen subdivision

#### Scenario: Beatless track disables snapping with a reason
- **WHEN** the loaded track analyzes to `no-regular-beat`
- **THEN** the beat strip reads `no regular beat`, snapping is disabled, and no beat ticks are drawn

#### Scenario: Beat strip edits invalidate stale physics
- **WHEN** the author applies a time-warp or moves a beat-anchored pose key from the beat strip
- **THEN** the keyframe edit commits through the normal edit path and the physics gate display changes to `UNRUN` until a fresh solve returns
