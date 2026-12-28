## Why

B-Boy (PS2, 2006, FreeStyleGames/Sony) is a real reference for breakdance motion authoring: motion-captured moves, a movebook, and transition/blend logic. BREAKFLOOR needs that knowledge to make `/modeler` capable of creating breakdance animations. A full-game reverse-engineering study (code + data + assets) gives a reusable learning system and concrete rules we can apply to `/modeler` and later work.

## What Changes

- **RE foundation (this change)**: establish a reproducible, local RE workflow for the B-Boy PS2 ISO (`assets/B-BOY2/B-Boy (USA) (En,Fr,De,Es,It).zip` -> ISO) using public sources + REA MCP where applicable.
- **Full-game subsystem map**: inventory executable/files/containers and map subsystems: animation/motion, gameplay/state, input/controls, UI/menu/movebook, audio/music, rendering/models/textures, save/config/data.
- **Learning RE system**: create `docs/re/bboy-ps2/` as a notebook (index, per-subsystem template, glossary, evidence rules, command log, "apply to /modeler" sections). Extracted/large binaries stay local/gitignored (e.g. `assets/B-BOY2/extracted/`); docs commit only small evidence/snippets.
- **Animation-first deep dive**: first mapped subsystem is animation/motion (move taxonomy, skeleton/clip format hints, transitions, timing/blend/cancel windows, movebook/state graph) because it feeds `/modeler`.
- **Modeler application contract**: produce a translation from RE findings to `/modeler` needs (clip schema fields, keyframe/transition model, import/retarget constraints) for follow-up OpenSpecs.

## Capabilities

### New Capabilities

- `ps2-bboy-re-foundation`: full-game B-Boy PS2 RE workflow, subsystem inventory, evidence/learning notebook system, and animation-first findings mapped to `/modeler`.

### Modified Capabilities

<!-- none -->

## Impact

- **Docs/data**: `docs/re/bboy-ps2/` (new learning notebook/index/templates/subsystem notes), `JOURNAL.md`/`DOCS.md` updates when executed.
- **Local assets**: `assets/B-BOY2/B-Boy (USA) (En,Fr,De,Es,It).zip` (existing) and local extracted output (gitignored).
- **Tooling**: REA MCP (binary inspection/decompile/strings/xrefs), shell tools (`unzip`, `strings`, `7z`/`dd` as needed), optional PS2-aware tools if required (documented).
- **Follow-up OpenSpecs**: `modeler-keyframe-authoring`, `modeler-mocap-import`, and subsystem-specific RE deep dives (gameplay/UI/audio/rendering/save).
- **Out of scope**: no `/modeler` implementation in this change; no redistribution of copyrighted game assets; no circumvention guidance.
