# Gameplay / State

## Purpose
- Controls match flow, mode rules, scoring/combo/throwdown state, and move execution gating.

## Status
- `partial`
- Confidence: medium for modes/entities, low for state machine internals.

## Key files / containers
- `LOGIC/BATTLE.DFF`, `LOGIC/PRACTICE.DFF`, `LOGIC/TUTORIAL.DFF` (mode logic assets).
- `SLUS_217.61` strings (logic/state symbols).
- `TEXT_PS2/GAME/GAMEUS.TXT` (mode/UI strings).

## Evidence
- ISO: `LOGIC/` contains `BATTLE.DFF`, `CUTSCENE.DFF`, `PRACTICE.DFF`, `TUTORIAL.DFF`.
- Executable strings: `CBattleLogic`, `CTutorialLogic`, `CBBoyManager`, `CMoveLevelWatcher`, `CGameEventFilterBehaviour_Move*`, `CBBoyThrowdownOver`.
- Text strings: `Throwdown`, `Final Throwdown!`, `End Of Throwdown`, `Practice Paused`, `Battle Paused`, `Continue Battle`, `Restart Battle`, `Show Move List`.

## Findings
- Multiple play modes exist: Battle, Practice, Tutorial (confirmed).
- Throwdown is a distinct battle event/state (confirmed by strings).
- Move progression/watching exists (`CMoveLevelWatcher`) - likely gating/unlock/level (hypothesis).
- Move events are usable as state-machine hooks (confirmed by event filter names).

## Unknowns / blockers
- Actual state graph/transitions not recovered.
- Scoring/combo formulas not recovered.
- Conditions for throwdown/cancel windows unknown.

## Next RE step
- Analyze `CBattleLogic`/`CTutorialLogic`/move event handlers in REA.
- Map strings/UI actions to state transitions.

## Apply to /modeler (or other feature)
- Modeler preview should simulate move states: queued/entered/looping/completed/canceled.
- Transition rules need explicit gates (timing/window/state) before gameplay integration.
