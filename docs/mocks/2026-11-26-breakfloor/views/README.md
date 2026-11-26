# Consolidated views — 2026-11-26

Sources created 13:45, rasters rendered 13:48. Source: `_source/BF-VIEWS.html`
+ `views.js` + `cad_views.js`. This is the front sheet: one A1 page, six named
perspectives, no section numbers, no BOM, no statistics, no reading-order list.

| Perspective | Scale | Geometry source |
|---|---|---|
| PLAN | 1:4 | `cad/views/Plan.svg` |
| ISOMETRIC | NTS | `cad/views/Isometric.svg` |
| FRONT | 1:5 | `cad/views/Front.svg` |
| SECTION A-A | 1:2 | `cad/views/Section_A_A.svg` |
| TILE | 1:2 | `cad/views/Tile_Open.svg` |
| CELL | 2:1 | `cad/views/Detail_C.svg` |

| Output | Date | Size | Destination / use |
|---|---|---|---|
| `views-2400.png` | 13:48 | 2400×1695 | A1 visual proof; screen and print review |
| `views-16x9.png` | 13:48 | 1920×1080 | whole sheet letterboxed on warm paper, uncropped |

Added linework beyond the TechDraw projections: the 904 overall dimension, the
124 height dimension, and the A-A cutting plane on the plan that grounds the
section name. It supersedes the single-sheet exports in `sheets/` as the front
sheet; the four detail sheets stay the master for tolerances.
