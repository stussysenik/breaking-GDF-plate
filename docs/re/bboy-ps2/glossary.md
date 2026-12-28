# Glossary

- **A/B SET pair**: Two per-character files in `MOVESETS/` (`NAMEA.SET`, `NAMEB.SET`). A is small, B is large; likely metadata/index + animation payload (hypothesis).
- **AnimGraph**: `CAnimGraph` string in executable; likely animation graph/state machine (hypothesis, name-based).
- **BBoy / BBOY**: In-game breaker character/content domain.
- **DFF**: 3D/model container extension seen in ISO (`CHARS/*.DFF`, `LOGIC/*.DFF`, `ENVIRS/*.DFF`); RenderWare-era DFF naming is plausible but not confirmed here.
- **Evidence**: A verifiable fact (path, hash, size, string, offset, screenshot, URL). No evidence = hypothesis.
- **IRX**: PS2 IOP module (e.g. `MCMAN.IRX`, `PAD2`, `LIBSD.IRX`).
- **Movebook**: In-game move list/menu (`CMovebookMenu`, `STR_*MOVE*` strings); player-facing move catalog.
- **Move tracker**: `CBBoyMoveTracker` string; likely tracks move execution/state (hypothesis).
- **SET**: Container file in `MOVESETS/` with magic `SET\0`.
- **SLUS_217.61**: Main NTSC US executable (BOOT2 target from `SYSTEM.CNF`).
- **Throwdown**: Battle mode label seen in text resources.
- **Transition**: Link between moves (`STR_NEW_TRANSITIONS_AVAILABLE`, move event filters); core for modeler graph.
