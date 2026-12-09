## 1. Whole-skeleton contact

- [x] 1.1 Add a per-joint contact set in `packages/bf` (`z <= joint radius` against the deck) carrying each joint's rig mass; test it against a hand-authored frame where a knee touches
- [x] 1.2 Keep the four limb rows in `apps/studio/src/engine/contacts.ts` as a derived summary of the wider set
- [x] 1.3 Report the contact mass sum per frame and compare it with the rig's declared mass fractions

## 2. Contact-gated plate

- [x] 2.1 Gate the Studio's tile load and CoP readout on `contacts.length > 0`; an airborne frame shows empty, never stale values
- [x] 2.2 Verify on a CMU clip: find a frame with no contact and one with contact, and show both in the browser probe

## 3. Neutral footprint

- [x] 3.1 Measure the neutral stance: orthogonal projection of every joint onto z = 0, min/max extent, from frame 0 and from a declared rest pose when present
- [x] 3.2 Draw the deck at the measured extent with a stated margin; motion never resizes it
- [x] 3.3 Record which neutral source was used and the measured size against the current 904 mm deck

## 4. Verification

- [x] 4.1 `packages/bf` tests pass; `pnpm --filter @breakfloor/studio typecheck` and `build` pass
- [x] 4.2 Browser probe: airborne frame empty, contact frame loaded, plate size equals the measured footprint
- [ ] 4.3 Owner visual pass on the plate and the contact set
