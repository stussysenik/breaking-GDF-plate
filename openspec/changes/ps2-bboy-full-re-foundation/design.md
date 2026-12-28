## Context

B-Boy (PS2, SLUS-21761 / USA EnFrDeEsIt) is available locally as `assets/B-BOY2/B-Boy (USA) (En,Fr,De,Es,It).zip` containing a 3,155,427,328-byte ISO. BREAKFLOOR currently has `/modeler` UI anchors but no animation authoring clip workflow. The goal is to learn B-Boy's full system (with animation first) and translate findings into `/modeler` follow-up specs.

Constraints:
- Planning only in this change; no product code changes.
- No copyrighted ISO/asset redistribution; extracted contents stay local/gitignored.
- Evidence-first: every claim cites file/string/offset/function/source URL.
- Use REA MCP where it helps binary analysis; fall back to local CLI tools when format support is limited.

## Goals / Non-Goals

**Goals:**
- Build a reproducible RE notebook + command log for B-Boy full-game study.
- Inventory ISO contents and identify main executable/data containers.
- Map all major subsystems, with animation/motion deep-dived first.
- Produce `/modeler` application notes (clip schema, transitions, timing, import/retarget constraints).
- Make the process reusable for other games/subsystems.

**Non-Goals:**
- Implementing `/modeler` animation features now.
- Perfect 100% decompilation of every binary in one pass.
- Modding, piracy enablement, or asset redistribution.
- Replacing existing BREAKFLOOR solver/physics work.

## Decisions

### 1) Notebook-first RE system in `docs/re/bboy-ps2/`
- **Decision:** Create an index, templates, glossary, command log, and per-subsystem notes.
- **Rationale:** The user wants a learning system reusable for future work; docs make evidence durable.
- **Layout:**
  - `docs/re/bboy-ps2/README.md` (index, status, source IDs/hashes)
  - `docs/re/bboy-ps2/00-foundation.md` (workspace, extraction, toolchain)
  - `docs/re/bboy-ps2/subsystems/*.md` (one per subsystem)
  - `docs/re/bboy-ps2/templates/subsystem.md`
  - `docs/re/bboy-ps2/commands.md` (repro command log)

### 2) Local extracted workspace, gitignored
- **Decision:** Extract zip/ISO into `assets/B-BOY2/extracted/` (gitignored) and record hashes/sizes only.
- **Rationale:** Keeps repo small/legal; still reproducible locally.
- **Alternatives:** commit extracts (rejected: bloat/copyright), external-only (rejected: loses project context).

### 3) Toolchain: REA + local CLI
- **Decision:** Use REA MCP for binary analysis (`open_binary`, `analyze_function`, `procedure_pseudo_code`, strings/xrefs as available) and local tools for inventory/extraction (`unzip`, `shasum`, `strings`, `file`, `7z`/`isoinfo`/`bchunk` equivalents if present).
- **Rationale:** REA gives structured reverse engineering; local tools handle container extraction and bulk evidence.
- **Gap rule:** if a PS2 format is unsupported by REA, record the limitation and use fallback tool; do not guess.

### 4) Full-game map, animation-first
- **Decision:** Build a full subsystem inventory first, then deep-dive animation/motion before other subsystems.
- **Rationale:** Honors "full game" while delivering the fastest `/modeler` value.
- **Animation evidence targets:** move names/tables, state/transition graphs, timing/cancel windows, skeleton/joint naming, animation containers, movebook UI strings.

### 5) Public-source cross-check
- **Decision:** Use public sources to seed hypotheses, then confirm/refute with ISO evidence.
- **Sources:** CGW Spotlight (Jan 2007), GameFAQs movebook/guide, PCSX2 wiki page, BRACE/SFU/AIST references for format parallels.
- **Rationale:** Reduces blind RE time and gives vocabulary for move systems.

## Risks / Trade-offs

- **[PS2 binary/tool support gaps]** -> Record unsupported format, capture strings/hex/file layout evidence, use fallback tools; mark hypotheses.
- **[Large scope (full game)]** -> Foundation + animation-first deep dive is the first deliverable; other subsystems become follow-up OpenSpec changes.
- **[Copyright sensitivity]** -> No asset redistribution; only tiny evidence snippets and metadata.
- **[Symbol loss in retail binaries]** -> Use strings, xrefs, structure patterns, and cross-source corroboration.
- **[Time sink]** -> Timebox each subsystem pass and keep command log/evidence so work resumes cleanly.

## Migration Plan

1. Create `docs/re/bboy-ps2/` notebook skeleton and templates.
2. Verify ISO zip/hash; extract locally to gitignored folder.
3. Inventory files/containers; identify main executable (`SLUS_*`, `SYSTEM.CNF`, IRX/modules).
4. Run REA/public-source evidence passes; write foundation + animation-first notes.
5. Open follow-up OpenSpecs per subsystem and for `/modeler` application slices.

Rollback: delete `docs/re/bboy-ps2/` notes and local extracted folder; no runtime code touched.

## Open Questions

- Which PS2-aware extractor/analyzer is available locally (`7z`, `isoinfo`, `binwalk`, `ghidra`, emulator debugger) if REA cannot parse a container?
- Is the primary animation data stored as packed files, script tables, or engine-native motion assets?
- What minimal clip schema in BREAKFLOOR maps best to B-Boy's observed move/transition model?
