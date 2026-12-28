## ADDED Requirements

### Requirement: Reproducible B-Boy RE workspace
The project SHALL define a reproducible local reverse-engineering workspace for the B-Boy PS2 ISO that records source path, hashes, extraction steps, tools, and command log without committing copyrighted extracted assets.

#### Scenario: Workspace is reproducible
- **WHEN** a contributor follows the RE notebook setup steps on a machine with the legal ISO present
- **THEN** they can locate the ISO/zip, verify its identity, extract to a gitignored local folder, and reproduce the same inventory commands

#### Scenario: Copyrighted assets stay local
- **WHEN** RE extraction produces ISO contents, binaries, or media assets
- **THEN** only small evidence (paths, hashes, offsets, short snippets, notes) is committed and large/copyrighted extracted assets remain gitignored

### Requirement: Full-game subsystem inventory
The RE system SHALL produce a full-game subsystem map covering animation/motion, gameplay/state, input/controls, UI/movebook, audio/music, rendering/models/textures, and save/config/data.

#### Scenario: Subsystem map exists
- **WHEN** the foundation pass is completed
- **THEN** `docs/re/bboy-ps2/` contains an index that lists each subsystem, key files/containers, evidence, unknowns, and next RE steps

#### Scenario: Unknowns are explicit
- **WHEN** a subsystem cannot be fully mapped with available tools
- **THEN** the notebook records the blocker, attempted method, and the next tool or evidence needed

### Requirement: Animation-first deep dive for modeler
The RE system SHALL prioritize an animation/motion deep dive that translates B-Boy findings into `/modeler`-relevant rules.

#### Scenario: Animation system mapped
- **WHEN** the animation-first pass is completed
- **THEN** the notes document move taxonomy, movebook/transition structure, timing/blend/cancel observations, skeleton/clip/asset format clues, and evidence references

#### Scenario: Findings map to modeler
- **WHEN** animation findings are recorded
- **THEN** each major finding includes an "apply to /modeler" note (clip schema field, editor behavior, import rule, or validation constraint)

### Requirement: Learning notebook system
The RE system SHALL be reusable as a learning notebook for future RE tasks.

#### Scenario: New subsystem uses template
- **WHEN** a contributor starts a new B-Boy subsystem or another RE target
- **THEN** they can copy the template and follow the same evidence/command/glossary/apply format

#### Scenario: Evidence is traceable
- **WHEN** a claim is added to the notebook
- **THEN** it includes evidence (file path, string, offset, function id/name, screenshot, or source URL) or is marked as a hypothesis
