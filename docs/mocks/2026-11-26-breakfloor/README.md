# Mock — BREAKFLOOR-3×3 engineering blueprint

Target: web app, desktop-first. Light theme is base; dark is a proved variant.

Open `mock.html` in a browser. No server, no dependencies, no build step.

## Views
- **Plan** — 3×3 deck, 4 load-cell seats per cell, camera frusta and true distances, 904 / 302 / 300 mm dimensions
- **Section** — A-A through the deck stack, 6/32/8/110 mm layer dimensions
- **Cell** — single cell, load-cell centres at ±85 mm, CoP equations
- **Iso** — axonometric of the full rig, camera masts and callouts

## Controls
- `1`–`4` switch view; buttons do the same
- **Dims On/Off** toggles dimension geometry
- **Dark** toggles the proved dark variant
- **Rev A · 9 cells** / **A0 · 4 cells** switches geometry and cost
- **Phones in BOM** toggles three LiDAR iPhones at $750 each
- Click any balloon or callout row for part spec, quantity and extended cost

## Cost states (verified in-browser, 2026-11-26)
- Rev A, phones owned: **$3086.60**
- Rev A, phones purchased: **$5336.60**
- A0, phones owned: **$1493.60**
- A0, phones purchased: **$2243.60**

## Screenshots
- `shot-plan.png` — Rev A plan, light
- `shot-iso.png` — Rev A isometric, light
- `shot-A0-dark.png` — A0 plan, dark variant

## Approval gate
Nothing beyond this folder is built until the owner approves a screenshot. Approval fixes:
1. cell count and deck envelope (9 cells / 904 mm vs 4 cells / 604 mm)
2. load-cell topology (4 vertical beams per cell; shear inferred vs Rev B direct shear)
3. camera geometry (3 positions, heights, distances)
4. drawing set scope (plan / section / elevations / cell detail / exploded / electrical)
5. whether the full vector sheets and 3D render are generated now

Undo = delete this folder. Nothing here is imported by production code.
