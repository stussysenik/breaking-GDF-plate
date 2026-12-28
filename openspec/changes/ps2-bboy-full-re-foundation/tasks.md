## 1. Foundation workspace

- [x] 1.1 Create `docs/re/bboy-ps2/` notebook skeleton (`README.md`, `00-foundation.md`, `commands.md`, `glossary.md`, `templates/subsystem.md`, `subsystems/`).
- [x] 1.2 Add/update `.gitignore` for local RE extracts (e.g. `assets/B-BOY2/extracted/`) and keep only evidence/docs committable.
- [x] 1.3 Verify source archive/ISO identity (path, size, hash) and record in `docs/re/bboy-ps2/README.md`.

## 2. ISO inventory and executable map

- [x] 2.1 Extract `B-Boy (USA) (En,Fr,De,Es,It).iso` locally to gitignored folder and inventory top-level files (`SYSTEM.CNF`, `SLUS_*`, modules, data containers).
- [x] 2.2 Identify main executable/modules and capture strings/symbol clues relevant to subsystems.
- [x] 2.3 Document container/format map and tool limitations in `00-foundation.md`.

## 3. Full subsystem map (first pass)

- [x] 3.1 Create subsystem notes for animation/motion, gameplay/state, input/controls, UI/movebook, audio/music, rendering/models/textures, save/config/data.
- [x] 3.2 For each subsystem, record purpose, key files, evidence, unknowns, and next RE step.
- [x] 3.3 Add a reusable "apply to /modeler or other feature" section to the template and all subsystem notes.

## 4. Animation-first deep dive

- [x] 4.1 Collect public-source evidence (CGW/GameFAQs/PCSX2/wiki/BRACE parallels) and mark hypotheses vs confirmed facts.
- [x] 4.2 Use REA MCP on candidate binaries/data to locate animation-related strings/functions/tables (move names, transitions, timing/state logic) where supported.
- [x] 4.3 Write `subsystems/animation-motion.md` with move taxonomy, transition rules, timing/blend/cancel observations, data-format clues, and evidence.
- [x] 4.4 Write a `/modeler` mapping note: required clip schema fields, editor controls, and import/validation constraints.

## 5. Handoff

- [x] 5.1 Summarize findings/unknowns and propose next OpenSpec changes (modeler-keyframe-authoring, modeler-mocap-import, per-subsystem deep dives).
- [ ] 5.2 Update `JOURNAL.md` and `DOCS.md` with the change record and evidence links when executed.
