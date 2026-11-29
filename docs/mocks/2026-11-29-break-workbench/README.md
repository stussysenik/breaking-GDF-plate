# 2026-11-29 — break-workbench mock

Throwaway mock of the move-design workbench. Not imported, not production.
Undo = delete this folder.

| Path | Role |
|---|---|
| `mock.html` | source — single file, no dependencies |
| `design.md` | design answers for this mock |
| `shot.png` | Track view at 1440 × 900 |
| `shot-track.png`, `shot-front.png`, `shot-side.png`, `shot-plan.png`, `shot-force.png` | the five perspectives, same pose |

Open `mock.html` directly in a browser. Header switches view; move library selects
a move; transport plays, steps and scrubs; sliders change mass and speed; the
tile grid selects a contact tile. Gates 2 and 3 stay UNRUN by design.

Source → output → destination: mock → owner review → `packages/editor` after approval.
