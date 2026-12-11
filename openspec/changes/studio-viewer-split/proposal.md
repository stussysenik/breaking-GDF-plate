# Studio viewer split

## Why

The Studio is one surface doing every job: 2D and 3D records share one projection switch, the force instrument has no route of its own, and the creation strip (Add key, Copy key, Paste key, Evaluate) sits under a stage that is supposed to be playback. Mixing spaces produces nonsense: `Rig contract unavailable: rig 404 (figure draws joints without bones)` is a 3D figure drawn from a 2D record. The annotated mock at `docs/mocks/2026-12-11-viewer-split-annotated/` is the agreed shape.

## What Changes

- **Four named routes** in the one view table: `#studio-2d`, `#studio-3d`, `#ground-force`, `#modeler`. Rail and palette read the same table.
- **Each viewer matches its space**: the 2D route forces the flat projection, the 3D route forces orbit, and a 2D record opened on a 3D route refuses with a named card instead of drawing depth it does not have.
- **`#ground-force` is the force instrument's home**: it opens in the force camera with the floor plate on and the tile loads visible. No force channel is an empty state, never a zero plate or a fake CoP.
- **Source footage beside every route**: the original camera video splits the stage in every viewer and in the modeler, follows the same playhead, and stays session-only (never in the URL).
- **Creation only in the modeler**: viewers keep transport and timeline; Add key, Copy key, Paste key and Evaluate move out of the viewer strip. The modeler already carries them.
- **Share links are explicit**: `?record=<id>&frame=<n>` selects the record and playhead; a missing or invalid value falls back to the route default with a note.

## Capabilities

### New Capabilities

- `studio-viewers`: the route map, per-route space matching, the ground-force home, the footage split, the viewer/modeler write boundary, and the share-link contract.

### Modified Capabilities

- `workbench-editor`: the Studio shell gains the three viewer routes and loses the creation strip from its playback surface.

## Impact

- **Studio**: `apps/studio/src/engine/views.ts` (route table), `routing.ts` (`?frame=`), `App.vue` (viewer guard, per-route projection, footage element sync, strip visibility).
- **Checks**: `apps/studio/scripts/views.check.ts`, `routing.check.ts`, `panels.check.ts`, `uiRegistry.check.ts`.
- **No contract or Python change**: this is shell structure, not motion data.
