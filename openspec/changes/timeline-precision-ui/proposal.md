## Why

Both timeline surfaces in `apps/studio` suffer from layout, clipping, and visual-collision defects visible across `ModelerTimelines.vue`, `Timeline.vue`, and `style.css`: frame `0` and end-frame key diamonds clip outside track borders (`margin-left: -13px` at `0%` / `100%`), `.mt-span` labels (`1 · appended · TopRock · ...`) sit directly behind `12px` rotated diamonds in the Keyframes row and become completely unreadable when keys occur every 6 frames, stray `●` dots (`mt-mark`) collide with the track top border, `Motion` draws one monolithic bar that hides clips and gaps, `Timeline.vue`'s `.timeline-key-label` (`top: -14px`) is clipped by `overflow: hidden` in `style.css`, and `App.vue` still renders redundant annotation-only `Add clip` / `Append clip` buttons (`appendSpanClip`) on `#studio-3d`.

## What Changes

- **Shared inset coordinate rail and aligned frame ruler (`ModelerTimelines.vue`, `Timeline.vue`)**: Define one horizontal track-rail coordinate mapping (`railInset` e.g. `12px` on both ends) shared by a new Frame Ruler row, `Music` row, `Motion / Clips` row, and `Keyframes` row so frame `0`, end frames, playhead, beat ticks, clip boundaries, and key diamonds align on the exact pixel column with zero edge clipping.
- **Separate Clips/Gaps NLE lane from Keyframes Dope Sheet (`ModelerTimelines.vue`)**: Render explicit **Clip Blocks** and selectable **Gap Bridges** in the `Motion / Clips` lane with readable labels (`1 · BENNYA clip 0 · 0–60`, `gap · 12 f`), and keep the `Keyframes` lane dedicated exclusively to keyframe diamonds, box selection, and range handles — never burying clip text beneath key diamonds.
- **Adaptive dense-key rendering & stray mark cleanup (`ModelerTimelines.vue`, `style.css`)**: Size keyframe diamonds cleanly (`9px` inside `22px` hit area, compact tick styling when zoomed out so adjacent keys within `< 8px` do not form a solid blob), remove stray border `●` `mt-mark` dots from `.mt-track` borders, and replace verbose instructional prose with compact neutral controls per `SPACING.md`, `TYPOGRAPHY.md`, and `ULTIMATE.md` §1.
- **Fix legacy `Timeline.vue` & remove conflicting `timeline.clips` annotation strip (`Timeline.vue`, `style.css`, `App.vue`)**: Fix `overflow: hidden` clipping on `.timeline-key-label`, apply the same inset coordinate rail and ruler clarity, and remove the misleading annotation-only `Add clip` / `Append clip` (`appendSpanClip`) controls from `#studio-3d` so clip sequencing lives unambiguously in one place.

## Capabilities

### New Capabilities

- `timeline-ui`: Shared inset frame-rail geometry, synchronized ruler across Music/Motion/Keyframes, NLE clip-and-gap lane separation from keyframe dope sheet, adaptive dense-key rendering, and token-compliant neutral chrome.

### Modified Capabilities

- `workbench-editor`: Replace the `/modeler` timeline and viewer scrubber layout with pixel-aligned ruler/track precision, remove misleading `timeline.clips` dummy `Add clip` / `Append clip` buttons in the viewer, and gate production changes on a throwaway HTML mock (`docs/mocks/`) + light/dark visual verification.

## Impact

- **Components & styles**: `apps/studio/src/components/ModelerTimelines.vue`, `apps/studio/src/components/Timeline.vue`, `apps/studio/src/style.css`, `apps/studio/src/App.vue`.
- **Engine helpers**: Pure coordinate mapping/density helper (e.g. `apps/studio/src/engine/timelineRail.ts` or export in `frames.ts`) testable with `node --test`.
- **Design tokens**: Uses existing `--s-*`, `--t-*`, `--font-*`, `--line`, `--hair`, `--surface*`, `--blue`, `--acc` from `packages/ui-tokens`; zero raw one-off font sizes or hardcoded theme colors.
- **Verification**: HTML mock (`docs/mocks/`), headless unit tests for coordinate math and dense tick clamping, and light/dark browser screenshots at desktop (`1440x900`) and mobile (`390x844`).
