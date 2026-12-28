# Save / Config / Data

## Purpose
- Stores progression/configuration and loads packaged text/resources.

## Status
- `partial`
- Confidence: low-medium.

## Key files / containers
- `MODULES/MCMAN.IRX`, `MCSERV.IRX` (memory card)
- `TEXT_PS2/*` (localized/config-like text resources)
- `SYSTEM.CNF` (boot config)

## Evidence
- Memory card modules present: `MCMAN.IRX`, `MCSERV.IRX`.
- `SYSTEM.CNF` confirms boot executable and NTSC mode.
- `TEXT_PS2` has `GAME/FEM/RES/TUT` x language variants (US/E/F/G/I/ID/S).

## Findings
- Save system likely uses PS2 memory card services (confirmed by modules).
- Text/data is localized by suffix (confirmed by filenames).

## Unknowns / blockers
- Save file structure/slots/checksums unknown.
- Progression/unlock persistence format unknown.
- Config keys (vibration/screen/etc.) storage location unknown.

## Next RE step
- Trace MCMAN/MCSERV usage and save/load strings.
- Identify unlock flags for moves/transitions.

## Apply to /modeler (or other feature)
- Keep modeler clip/movebook metadata versioned and migratable (small JSON schema + version).
- Separate "source evidence" from "authored clip" data.
