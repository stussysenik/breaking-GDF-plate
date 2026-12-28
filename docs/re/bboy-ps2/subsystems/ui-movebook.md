# UI / Movebook

## Purpose
- Presents moves, move lists, transitions, rewards, and battle/practice HUD.

## Status
- `partial`
- Confidence: medium.

## Key files / containers
- `FRONTEND/FRONTEND.DFF`, `FRONTEND/HUB.DFF`
- `TEXT_PS2/GAME/*`, `TEXT_PS2/FEM/*`, `TEXT_PS2/RES/*`, `TEXT_PS2/TUT/*`
- `SLUS_217.61` UI/menu symbols

## Evidence
- Executable strings: `CMovebookMenu`, `CMoveBookDiamondMenu`, `CMoveListMenu`, `CGraphMoveList`, `CMoveNameStacker`, `CBattleOptionsMenu`, `CBattleWinnerDisplay`.
- Text strings: `Show Move List`, `Move List`, `%1!u new transitions available`.
- FRONTEND assets exist (`FRONTEND.DFF`, `HUB.DFF`).

## Findings
- Movebook is a real subsystem with multiple views (list/diamond/graph) (name evidence).
- Transitions are surfaced to player as unlockable/available items (confirmed).
- Move naming/stacking UI exists (`CMoveNameStacker`) - useful for combo/sequence display.

## Unknowns / blockers
- Graph layout/data source for `CGraphMoveList` unknown.
- How transitions are unlocked/gated not recovered.
- Link between move IDs and localized names not mapped.

## Next RE step
- Trace `CGraphMoveList`/`CMovebookMenu` data loaders.
- Map text IDs in `TEXT_PS2` to move/mode strings.

## Apply to /modeler (or other feature)
- `/modeler` should expose a move graph view: nodes=clips, edges=transitions, edge labels=window/condition.
- Provide movebook-style list + sequence stack for authoring/debug.
- Keep "new transition available" as a validation hint concept (possible/blocked transitions).
