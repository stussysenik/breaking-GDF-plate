## 1. Visual Mock (`docs/mocks/`) and Coordinate Rail Spec

- [ ] 1.1 Capture baseline screenshots of `#studio-3d` (`Timeline.vue`) and `#modeler` (`ModelerTimelines.vue` with single key and appended clip + gap), then author a throwaway HTML/CSS mock in `docs/mocks/` on real `--s-*` / `--t-*` tokens showing the aligned frame ruler, inset rail, separated `Music` / `Motion (Clips & Gaps)` / `Keyframes` lanes, and light/dark variants for owner sign-off.
- [ ] 1.2 Extract pure inset-rail math (`railPct`, `railFrameAt`, `denseKeyMode`) in `apps/studio/src/engine/timelineRail.ts` (or `frames.ts`) and cover edge alignment (`frame = 0`, `frame = total - 1`, `zoom = 1..8`) with `node --test`.

## 2. `ModelerTimelines.vue` Precision Redesign

- [ ] 2.1 Implement the synchronized Frame & Time Ruler row and shared inset rail inside `apps/studio/src/components/ModelerTimelines.vue` so frame `0` and end-frame markers never clip outside track borders and the vertical playhead aligns across all rows.
- [ ] 2.2 Move clip blocks and selectable gap bridges onto the `Motion` row, keep `Keyframes` strictly for adaptive diamond/tick markers + box selection, remove overlapping `.mt-span` text from `.mt-keys` and stray `●` `mt-mark` border dots, and replace the verbose inline instruction wall with compact token-compliant chips + shortcut toggle.

## 3. Viewer `Timeline.vue` & Cleanup (`Timeline.vue`, `style.css`, `App.vue`)

- [ ] 3.1 Fix `overflow: hidden` key-label clipping in `apps/studio/src/components/Timeline.vue` and `apps/studio/src/style.css`, align `Timeline.vue` on the same inset rail math, and clean up `.stage-dial` positioning so controls never float awkwardly over the transport bar.
- [ ] 3.2 Remove the conflicting annotation-only `Add clip` / `Append clip` (`appendSpanClip` / `timeline.clips`) controls from `#studio-3d` in `apps/studio/src/App.vue` (keeping persistence parsing backward-compatible if stored).

## 4. Verification

- [ ] 4.1 Capture before/after browser screenshots of `#modeler` and `#studio-3d` in light and dark themes at `1440x900` and `390x844`, verifying zero clipped diamonds, zero occluded labels, and clean gap/clip legibility.
- [ ] 4.2 Run `pnpm --filter @breakfloor/studio test`, `pnpm --filter @breakfloor/studio typecheck`, `pnpm --filter @breakfloor/studio build`, and `openspec validate --all --strict`.
