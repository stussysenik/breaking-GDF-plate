## Context

`ModelerTimelines.vue` renders three rows (`Music`, `Motion`, `Keyframes`) inside a `128px + 1fr` CSS grid (`apps/studio/src/components/ModelerTimelines.vue`). Currently `pct(f)` maps `[0 .. total-1]` onto `[0% .. 100%]` of `.mt-track`, causing `frame = 0` (`margin-left: -13px`) and `frame = last` diamonds to clip past the rounded track boundaries, while `.mt-span` sits inside `.mt-keys` directly behind 17px diagonal diamonds (`rotate(45deg)` on `12px` squares) and `.mt-mark` places unlabelled `●` dots on `top: -5px` of the track border. Meanwhile, `.mt-motion-bar` is a single solid fill (`width: pct(last)%`) that conveys neither clips nor gaps, and `Timeline.vue` (`apps/studio/src/components/Timeline.vue`) has its `.timeline-key-label` (`top: -14px`) hidden by `.timeline { overflow: hidden }` in `apps/studio/src/style.css:193` while `App.vue:3468-3470` displays non-functional `Add clip` / `Append clip` (`appendSpanClip`) annotation chips on `#studio-3d`.

```mermaid
flowchart LR
    Ruler[Frame & Time Ruler] --> Rail[Shared Inset Rail: pad..width-pad]
    Music[Row 1: Music Beat & Downbeat Ticks] --> Rail
    Motion[Row 2: Motion Sequencer - Clip Blocks & Clickable Gap Bridges] --> Rail
    Keys[Row 3: Keyframes Dope Sheet - Adaptive Diamonds & Range Box] --> Rail
    Rail --> Playhead[Single Continuous Vertical Playhead Across Ruler + All 3 Rows]
```

## Goals / Non-Goals

**Goals:**
- Exact 1px vertical alignment across Ruler, Music, Motion/Clips, and Keyframes using one shared inset horizontal rail (`pad` >= half diamond/handle hit radius) so zero glyphs clip at frame `0` or `total - 1`.
- Complete visual separation between clip/gap metadata (Row 2: Motion Sequencer) and keyframe diamonds (Row 3: Keyframes Dope Sheet) so clip names, indices, durations, and gaps stay 100% legible at any key density.
- Adaptive dense-key rendering (smaller crisp diamonds or slim vertical key ticks when neighbor spacing < `8px` at current zoom) so dense mocap/sampled clips never turn into overlapping black blocks.
- Consistent `SPACING.md` (`4/8/12/16px`, `24px` rows, `1px` hairlines) and `TYPOGRAPHY.md` (`11/12px`, `tabular-nums`, neutral UI voice with zero instruction prose walls) across light and dark themes.
- Removal of the confusing `#studio-3d` annotation-only `Add clip` / `Append clip` strip (`timeline.clips` / `appendSpanClip`) and fix of `Timeline.vue` overflow clipping.

**Non-Goals:**
- Changing the underlying clip sequencing logic or gap data model (owned by sibling change `sequential-clip-append-and-gaps`, though `ModelerTimelines.vue` props accommodate its `ClipSpan` / `GapSpan` inputs cleanly).
- Adding multi-track audio editing or curve-graph spline handles inside the timeline rows.

## Decisions

### 1. Shared pure rail coordinate math (`frameToPct` / `clientXToFrame` with rail inset)
- **Decision:** Extract pure rail geometry helpers (`insetPct(frame, total, trackWidthPx, insetPx)` or CSS `--rail-pad: 12px` inner track container shared by Ruler, Music, Motion, and Keyframes) so every tick, diamond, clip edge, gap edge, and playhead sits inside `[inset .. width - inset]`, and pointer hit-testing (`frameAt`) projects against the same inset inner rect.
- **Rationale:** Using `calc(var(--rail-pad) + ...)` on an inner `.mt-rail` shared across the ruler and all three tracks guarantees zero border clipping at frame `0` and frame `last` and prevents sub-pixel drift between rows regardless of zoom (`1x`–`8x`).
- *Alternative rejected:* Only adding `overflow: hidden` or shifting frame-0 diamonds right — breaks alignment between the playhead, ruler ticks, and actual frame center.

### 2. NLE Clip & Gap lane (Row 2) vs pure Dope-Sheet Keys lane (Row 3)
- **Decision:** Upgrade Row 2 (`Motion`) from a single `100%` bar into the **Clip & Gap Sequencer** displaying discrete clip blocks (index, name, category badge, frame range, clickable selection border) and discrete gap regions (subtle diagonal hatch / dashed bridge + duration badge, clickable selection state), while Row 3 (`Keyframes`) contains strictly keyframe markers, box-selection highlight, and the active playhead. Remove `.mt-span` from `.mt-keys` and remove `.mt-mark` border dots from `.mt-track`.
- **Rationale:** Separating clips from keys matches Maya Time Editor / MotionBuilder Story / Blender NLA and directly solves the unreadable overlap shown in Image 3.

### 3. Adaptive keyframe marker geometry for dense sampling
- **Decision:** Render keyframe diamonds at `9px` (`8px` on mobile) with a `1px` `--surface` halo outline so adjacent keys read as distinct facets, and automatically switch individual diamonds to slim `3px × 14px` pill ticks whenever adjacent key spacing in pixels falls below `10px` (based on track width × zoom and neighbor distance), restoring full diamonds when zoomed in (`timelineZoom > 1`).
- **Rationale:** With `bakeStep = 6` on a `242`-frame clip at `1x` zoom (~800px track), keys sit every `~20px`, and at `step = 2` or `500` frames they sit `< 6px` apart. Adaptive density keeps the track readable at `1x` while preserving crisp diamond grabbing when zoomed.

### 4. Neutral, uncluttered chrome and viewer cleanup
- **Decision:** Replace the multi-clause prose hint line (`.mt-info` / `.mt-hint`) and icon-text legend wall beneath `ModelerTimelines` with compact `11px` `tabular-nums` selection/source chips and a compact hover/popover shortcut reference (`?` button or concise token chips); fix `Timeline.vue`'s `.timeline` clipping (`overflow: visible` on wrapper, labels inside a dedicated ruler strip above the bar) and remove the redundant annotation-only `Add clip` / `Append clip` (`appendSpanClip` / `timeline.clips`) controls from `#studio-3d`.
- **Rationale:** Eliminates the dead/confusing second `Add clip` / `Append clip` concept shown in Image 1 and enforces `ULTIMATE.md` §1 neutral UI voice (`11/12px`, `24px` rows, `8px` gutters).

## Risks / Trade-offs

- **Props compatibility with `sequential-clip-append-and-gaps`** → Keep `ModelerTimelines.vue` accepting optional structured `clips` and `gaps` props alongside `keys` and `keyLabels`, falling back cleanly when only `keys` is supplied (e.g., standalone story/unit tests).
- **Zoom horizontal scroll sync** → Keep the new Frame Ruler inside the same `.mt-scroll` / `.mt-rows` flex/grid wrapper as `Music`, `Motion`, and `Keyframes` so ruler and tracks scroll together as one rigid sheet.
- **Visual subjective quality** → Gate production edits on a throwaway HTML mock (`docs/mocks/`) reviewed against `SPACING.md` and `TYPOGRAPHY.md` in light and dark themes before touching `ModelerTimelines.vue`.
