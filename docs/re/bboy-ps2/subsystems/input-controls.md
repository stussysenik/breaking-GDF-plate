# Input / Controls

## Purpose
- Maps player input to move selection/execution, menus, and camera/control options.

## Status
- `partial`
- Confidence: medium for presence, low for mapping.

## Key files / containers
- `SLUS_217.61` (control/input symbols).
- `MODULES/PAD2`, `SIO2MAN.IRX`, `SIO2D.IRX` (controller stack).
- `TEXT_PS2/GAME/GAMEUS.TXT` (vibration/screen options).

## Evidence
- ISO modules include `PAD2`, `SIO2MAN.IRX`, `SIO2D.IRX`, `USBD.IRX`, `USBPSPCM.IRX`.
- Executable strings: `CControllerSettings`, `CPlayerAI`, `CCamera*` classes, `Controller Vibration On Off`.
- Cheats/debug indicate move autoplay/list reveal (indirect control/test hooks).

## Findings
- Standard PS2 pad input path is present (confirmed by modules).
- Controller settings exposed in UI (confirmed).
- AI/player control abstraction exists (`CPlayerAI` / `CBBoyAI`) (name evidence).

## Unknowns / blockers
- Button-to-move mapping not recovered.
- Rhythm/timing input windows not recovered.
- Practice/autoplay control flow not recovered.

## Next RE step
- Trace PAD2/controller reads to move selection logic.
- Correlate with `CBBoyMoveTracker` and move event filters.

## Apply to /modeler (or other feature)
- Authoring UI needs deterministic scrub/play/step controls before gamepad mapping.
- Later: add "preview input timeline" lane for transition/cancel testing.
