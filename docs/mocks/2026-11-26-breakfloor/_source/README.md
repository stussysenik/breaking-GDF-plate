# Sources — all files dated 2026-11-26

All rasters in the sibling folders are produced from files here by headless
Chrome. Run `sh render.sh`, `sh story-render.sh` and `sh hero-render.sh` from this folder. Paths in
the scripts resolve against this folder's parent.

| File | Created | Role | Output destination |
|---|---|---|---|
| `mock.html` | 01:23 | earliest interactive mock | `../archive/prototypes/mock-*` |
| `engineering.html` | 01:37 | interactive engineering canvas | `../archive/prototypes/engineering-*` |
| `cad_views.js` | 03:18 | generated from `cad/views/*.svg`; never hand-edit | all sheets and slides |
| `BF-A-01.html` | 03:18 | general arrangement | `../sheets/BF-A-01-*` |
| `draw.js`, `draw.css` | 03:47 | shared primitives, type scale, line weights | all of the above |
| `BF-A-02.html`, `sheet-02.js` | 04:02 | tile & cell interface | `../sheets/BF-A-02-2400.png` |
| `BF-A-03.html`, `sheet-03.js` | 04:02 | system & parts | `../sheets/BF-A-03-2400.png` |
| `BF-A-04.html`, `sheet-04.js` | 04:02 | parts list & validation | `../sheets/BF-A-04-2400.png` |
| `sheet-01.js` | 04:02 | general arrangement composition | `../sheets/BF-A-01-*` |
| `BF-DECK.html`, `deck.js` | 04:02 | twelve 16:9 pages | `../deck/` |
| `render.sh` | 04:02 | reproduces views, sheets, deck | `../views/`, `../sheets/`, `../deck/` |
| `BF-STORY.html`, `story.js`, `story.css`, `story-render.sh` | 13:24 / 15:13 | fifteen 9:16 frames | `../story/` |
| `hero-render.sh` | 15:13 | 2160×3840 ASSEMBLY hero | `../story/BF-STORY-15@2x.png` |
| `blueprint-render.sh` | 15:50 | blueprint ASSEMBLED at 1× and 2× | `../story/BF-STORY-13-blueprint*.png` |
| `klein-render.sh` | 16:00 | IKB frame 13 pair and all fifteen IKB frames | `../story/BF-STORY-13-klein*.png`, `../story/blue/` |
| `draw.js` | 13:24 / 16:00 | `?theme=paper\|blueprint\|klein` swaps the four colour roles | all rendered surfaces |
| `BF-VIEWS.html`, `views.js` | 13:45 | one A1 sheet, six named perspectives | `../views/` |
| `exploded_view.js` | 14:36 | eight separated solids from `cad/exploded_layers/` | `BF-STORY-14.png` |
| `README.md` | 13:59 | this index | — |

`engineering.html` and `mock.html` are stand-alone: their CSS and JS are inline.
Every other HTML file loads `draw.css`, `cad_views.js`, `draw.js` and its own
sheet script from this folder. `FILE-DATES.md` in the parent folder lists every
file with its last commit.
