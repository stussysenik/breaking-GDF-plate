## Context

Currently `/modeler` tracks appended clips only indirectly via `keyLabels: Map<number, string>` (`App.vue:1898`), computing `segments` in `App.vue:934` and `ModelerTimelines.vue:42` by collapsing consecutive keys with identical label strings. Meanwhile `stage.appendMotion(items, frames)` (`stage.ts:2235`) appends at `offset = getTotal()` (`stage.ts:2238`), which on a newly opened blank move (`Authored N` = `120` frames, `1` key at `0`) leaves frames `1..119` empty before the appended clip, drops Clip 1 if `Open as keys` was off, mutates `tween = true` locally without keeping `App.vue` / `loopRange` aligned when clips stack, never persists `totalOverride` or clip instances in `edits.ts`, and offers zero concept of selecting, sizing, bridging, or closing a gap between clips.

```mermaid
stateDiagram-v2
    [*] --> BlankStarter: Open #modeler (Authored N, 120f)
    BlankStarter --> ClipSequence: Append Clip 1 (replaces blank scaffold at frame 0)
    ClipSequence --> ClipSequence: Append Clip N (starts at end + appendGap, unique uid)
    ClipSequence --> GapSelected: Click gap on track or Segments & Gaps chip
    GapSelected --> ClipSequence: Resize gap (ripple shift) / Close gap (0f) / Insert bridge key
    ClipSequence --> PlayingAll: Play (continuous 0..total-1 across clips and gaps)
```

## Goals / Non-Goals

**Goals:**
- Make `Append clip` -> `Append clip` -> `Append clip` work predictably end-to-end from frame `0`, keeping every appended clip as a distinct named instance even when the same clip is appended multiple times.
- Make every empty span (`0..firstClip-1` when `firstClip > 0`, or `clip[i].end + 1 .. clip[i+1].start - 1`) an explicit, selectable, editable **Gap** in both the timeline track and the `Segments & Gaps` strip.
- Preserve smooth animation across clips and gaps (synchronized `tween`, continuous sequence playback, optional `(x, y)` pelvis continuation across seams, and selectable transition curve across gaps).
- Keep all edits atomic in `history.ts` undo/redo and durable across reloads in `edits.ts` and `keysfile.ts`.

**Non-Goals:**
- Changing the underlying 25-joint solver IK/physics algorithms (`packages/bf`); physics authoring continues to consume `stage.bakedKeypoints()` and report `UNRUN` on sequence edits until re-solved.
- Adding overlapping cross-fade audio mixing or multi-track parallel video layers.

## Decisions

### 1. Explicit `SequenceClip[]` + derived `SequenceGap[]` in pure `sequence.ts`
- **Decision:** Add `apps/studio/src/engine/sequence.ts` owning immutable transforms over `{ total: number, clips: SequenceClip[] }` where `SequenceClip = { uid: string; index?: number; sourceId: string; name: string; category?: string; start: number; end: number; transition?: GapEase }`. Gaps are derived deterministically by `sequenceGaps(clips, total)`: any contiguous uncovered range `[0, clips[0].start - 1]` (only when `clips[0].start > 0` and either a leading key exists or `clips[0].start > 0`) and `[clips[i].end + 1, clips[i+1].start - 1]` whenever `clips[i+1].start > clips[i].end + 1`. Keep `keyLabels` synced for compatibility with legacy tools while `ModelerTimelines.vue` and `Segments & Gaps` read `clips` + `gaps` directly.
- **Rationale:** Storing clip bounds (`start`, `end`) with unique `uid` prevents two consecutive appends of `BENNYA clip 0` from collapsing into one span, preserves exact clip durations past the last sampled key, and makes gap detection exact (`O(N)` over clips).
- *Alternative rejected:* Encoding instance IDs into `keyLabels` string prefixes — fragile string parsing and fails to distinguish trailing empty frames of a clip from a gap.

### 2. Clean append placement, blank-starter replacement, and XY seam continuity
- **Decision:** In `appendRecordToMove()`:
  1. If the stage is an **unedited blank starter** (`isAuthored(selected)` and `clips.length === 0` and `keyframes.length <= 1` and `historyDepth[0] === 0` and unedited neutral pose at `0`), replace the 120-frame scaffold so Clip 1 starts at **frame `0`** (`total = clip1.frames`), avoiding the 119-frame dead gap seen in Image 3.
  2. If the active record has motion frames but zero clip instances (`keyframes.length <= 1` on a non-authored record, e.g. `Open as keys` was off), materialize the open record into Clip 1 keyframes `[0 .. recTotal-1]` first before appending Clip 2.
  3. Place the newly appended clip at `offset = occupiedEnd + 1 + appendGapFrames` (default `appendGapFrames = 0`, user-adjustable `0..60` f), with an optional `Continue XY` toggle (default `true` for sequential append, `false` when matching exact world coords) that shifts the appended clip's `(x, y)` coordinates by `(prevEndPelvis.x - nextStartPelvis.x, prevEndPelvis.y - nextStartPelvis.y)` while leaving `z` unchanged so floor contacts stay at `z = 0`.
  4. Sync `setTween(true)`, clear stale `loopRange` sub-bounds so playback spans `[0 .. total - 1]`, and optionally seek to `offset` or keep playback continuous (`Play sequence` starts cleanly from `0` if playhead was past end).
- **Rationale:** Fixes every failure mode in the `Append clip` -> `Append clip` workflow while keeping `ui-recipes/modeler-segments-beat.json` (`appendGapFrames = 0` exact frame counts `51 -> 134`) 100% deterministic.

### 3. Atomic gap operations (`resizeGap`, `closeGap`, `insertGap`, `setGapEase`, `bridgeGap`)
- **Decision:** Implement pure sequence + keyframe ripple operations in `sequence.ts` and expose them via `stage.ts` (one `checkpoint()` per operation, restoring `keys`, `clips`, `labels`, `curves`, `gaps`, and `total` together on undo/redo):
  - `resizeGap(gapId, newFrames)`: shifts all clips, keys, labels, and region handles at or after `gap.to + 1` by `delta = newFrames - gap.frames` (refusing cleanly if `total + delta > 3600` or `< 2`).
  - `closeGap(gapId)`: equivalent to `resizeGap(gapId, 0)`.
  - `insertGap(afterClipUid, frames)`: opens a `frames`-long gap right after `afterClipUid`, shifting downstream clips/keys right.
  - `gapEase`: stores the interpolation curve (`auto` | `smooth` | `linear` | `hold`) applied by `poseAt()` for frames inside `[gap.from .. gap.to]`, plus `playOnce(Math.max(0, gap.from - 6), Math.min(total - 1, gap.to + 6))` for one-click transition preview.
- **Rationale:** One atomic transform keeps `clips[]`, `keys`, `keyLabels`, and `total` mathematically locked together so undo/redo can never desynchronize clip blocks from keyframes.

### 4. Persistence & backward compatibility (`edits.ts`, `keysfile.ts`)
- **Decision:** Extend `StoredEdit` (`edits.ts`) and `KeysFile` (`keysfile.ts`) with optional `clips?: SequenceClip[]`, `gaps?: GapEaseEntry[]`, and `total?: number`. Old envelopes without `clips` still parse cleanly and reconstruct fallback spans from `keyLabels` on load.
- **Rationale:** Switching records or reloading the browser preserves the full multi-clip sequence, gap durations, and total frame length.

## Risks / Trade-offs

- **Existing `ui-recipes/modeler-segments-beat.json` expectations** → Keep `appendGapFrames` defaulting to `0` and `continueXY` explicit/non-breaking on key-frame indices (`51` -> `134` stays exact); update `ui-recipes` only if intentionally adding new gap steps.
- **Pelvis XY continuation when Clip 1 ends rotated 180°** → Translate XY at the pelvis seam cleanly without altering Z height, and offer a simple `Match position` checkbox (`Continue XY`) so authors can toggle between world-origin alignment and continuous floor travel without unexpected yaw flips.
- **Stage 3600-frame limit on long chains** → Refuse appends or gap expansions past `3600` frames with a clear named status note rather than clipping keys silently.
