# Design

## Context

`App.vue` holds every view behind `v-show`/`v-if` on one `view` ref. `VIEWS` in `engine/views.ts` is the single route table feeding the rail, the hash and the palette. `flatView` is an independent toggle; nothing ties a route to a space. The source video is one `<video ref="videoEl">` inside the Studio stage and the creation strip lives in the same transport row.

## Goals / Non-Goals

**Goals**
- One route per reading job: 2D playback, 3D playback, the force instrument, the modeler.
- Impossible combinations refused, not drawn.
- Footage visible wherever analysis is read.
- Creation reachable only in the modeler.

**Non-Goals**
- New analysis math or force physics.
- Lifting 2D to 3D in the viewer (the measured lift stays a separate pipeline).
- A per-viewer transport (one playhead, one selection stays the contract).

## Decisions

1. **Routes are entries in `VIEWS`, not a second table.** The rail, the hash route and the palette already derive from it, so a route cannot exist in one place and be missing in another. `panel` names stay unique per entry because `views.check.ts` asserts it.

2. **Space is enforced on route entry, not as a watcher.** Entering `#studio-2d` calls the existing `setSpaceMode("2d")`; `#studio-3d` and `#ground-force` call `setSpaceMode("3d")`. A user can still flip the projection afterwards; the route sets the honest default and never fights the next click.

3. **A 2D record on a 3D route refuses with the existing card pattern.** The route knows the record's `space` (`spaceOf`). When `is2d` and the projection is orbit, the stage is replaced by a refusal card naming the reason and linking `#studio-2d`. Nothing from the 2D record is drawn with depth.

4. **Ground-force reuses the force camera and the floor-plate toggles.** Entering the route calls `setView("force")` and turns the deck on through the existing `toggleDeck` path. The tile loads panel already exists in the sidebar; the route activates the `stage` panel. "Add sensor" is not faked: the sensor is the record's force channel, and the route states which channel it reads.

5. **Footage splits the stage in every route.** The single `<video>` element is marked `data-footage`; `videoFollow()` syncs every marked element to the playhead, so a second instance can live in the modeler without a second clock or a ref collision. The element remains session-only: an object URL over a local file, never serialized into the share link.

6. **The creation strip is hidden on viewer routes, not deleted.** `isViewer` gates the Add key / Copy / Paste / Evaluate buttons; the modeler page keeps its own copies. Transport, timeline and scrubbing stay in the viewers.

7. **Share links carry `record` and `frame`.** `routing.ts` parses both; App applies them after the bundle loads, clamping the frame to the record length and noting a bad value instead of failing.

## Risks

- Hiding the strip in viewers could surprise a user mid-edit; the modeler route is one click away and the journal records the move.
- The footage element in two places needs the sync loop, not a single ref; the change is small but touches playback.
- Route-forced projection could fight the 2D stage's own flat lock; the route always goes through `setSpaceMode`, which already calls `stage.setFlat`.
