# Instagram Story set — 2026-11-26

First generation 13:24, second 14:09, third 14:36, fourth 15:13, fifth 16:11. Source:
`_source/BF-STORY.html` + `story.js` + `story.css` + `cad_views.js` +
`exploded_view.js`. Destination: 1080×1920, 9:16, exact Story upload size.

The second generation removed the counter, brand name, big statistic, subtitle
and red decoration. Each frame now carries one noun and one drawing. The freed
space was redistributed so the drawing sits centred inside the safe area.

| File | Frame | Added |
|---|---|---|
| `BF-STORY-01.png` | FLOOR | 13:24 |
| `BF-STORY-02.png` | PLAN | 13:24 |
| `BF-STORY-03.png` | TILE | 13:24 |
| `BF-STORY-04.png` | STACK | 13:24 |
| `BF-STORY-05.png` | CELL | 13:24 |
| `BF-STORY-06.png` | JOINT | 13:24 |
| `BF-STORY-07.png` | VISION | 13:24 |
| `BF-STORY-08.png` | OPENED — exploded layers, now labelled with BOM IDs | 13:24 / 14:09 |
| `BF-STORY-09.png` | APART — nine separated force tiles | 13:24 |
| `BF-STORY-10.png` | TOGETHER — isometric plus three named views | 13:24 |
| `BF-STORY-11.png` | SENSORS — all 36 load-cell positions on the plan | 14:09 |
| `BF-STORY-12.png` | PARTS — tile, load cell and joint with BOM IDs | 14:09 |
| `BF-STORY-13.png` | ASSEMBLED — four views, sensor map, panels filling the safe area | 14:09 / 16:11 |
| `BF-STORY-14.png` | EXPLODED — one representative solid per layer, leader callouts | 14:36 |
| `BF-STORY-15.png` | ASSEMBLY — reticle hologram, build order 01→08, material and quantity callouts, seated ghost | 15:13 |
| `BF-STORY-15@2x.png` | ASSEMBLY hero, 2160×3840 | 15:13 |
| `BF-STORY-13-blueprint.png` | ASSEMBLED in cyanotype blue and white, 1080×1920 | 15:50 |
| `BF-STORY-13-blueprint@2x.png` | blueprint ASSEMBLED, 2160×3840 | 15:50 |
| `BF-STORY-13-klein.png` | ASSEMBLED in International Klein Blue and white, 1080×1920 | 16:00 |
| `BF-STORY-13-klein@2x.png` | IKB ASSEMBLED, 2160×3840 | 16:00 |

The blueprint is an alternative colour version of frame 13, not a new frame.
`draw.js` reads `?theme=blueprint` and swaps the four semantic roles; the field
`#00419f` and white linework are sampled from the high-contrast reference and
give about 9:1 contrast. Geometry, type scale and spacing are unchanged, and
the paper version is byte-identical to before. `blueprint-render.sh` exports
both sizes; the same query parameter works on any frame.

The International Klein Blue set is a full colour section, not a single frame.
`draw.js` adds `?theme=klein` with the `#002fa7` field and white linework —
the screen value Wikipedia, ColorHexa and the Centre Pompidou give for Yves
Klein's 1960 pigment. All fifteen frames live in `blue/` with a 5×3 contact
proof; `klein-render.sh` writes both the standalone frame 13 pair and the blue
set in one run. Geometry, type and spacing match the paper originals.

The fifth pass at 16:11 fixes legibility and the empty bottom of frame 13.
TechDraw paths were drawn at `0.45 × view scale`, so the small panels rendered
at about 0.5 px. `story.css` now applies `vector-effect:non-scaling-stroke` and
JS sets `--lw` to `max(1.2px, 0.45 × scale)`: large views keep their old weight,
small panels get a 1.2 px floor. `.thin`, `.hair`, `.acc` and `.dash` sit at
2.2 / 1.4 / 2.5 / 1.9 px. Frame 13's isometric sits at k=3.3, y=855; its
panels grew to 300×330 at y=1170 with labels at 1542, filling the safe area to
y=1580. Frame 15's inline `stroke-width` override was removed so the same rule
reaches the hologram. Every line is still a FreeCAD B-rep projection; no
annotations were added.

The sixth pass at 16:26 balances the weights. The 16:11 floor was 1.8 px and
the pre-pass panels were sub-pixel; 1.2 px is the common ground. The chrome
widths are the midpoints of the 2 / 1 / 2.4 / 1.6 and 2.4 / 1.8 / 2.6 / 2.2 px
sets. Geometry, type, spacing and colour are untouched; all three raster sets
and both contact sheets were re-exported.

`BF-STORY-contact.png` is a full 5×3 proof sheet regenerated at 16:26 from the
fifteen frames. `story-render.sh` reproduces all fifteen; `hero-render.sh` writes
the 2× ASSEMBLY export; the contact sheet is composed from that output.
`STORY-PHILOSOPHY.md` (13:24) records the visual brief.

`EXPLODED` is the third generation. Its eight parts are real TechDraw isometric
projections of solids from `cad/BF-A-01.FCStd`, separated in `cad/build_exploded.py`
and bundled per layer by `cad/build_exploded_bundle.py`. Each layer carries its
BOM identity on a leader line. No path is drawn by hand; only the on-screen
spacing is composed. `OPENED` and `APART` remain real regroupings of the
TechDraw paths. `SENSORS` places dots at ±85 mm from each tile centre.

`ASSEMBLY` is the fourth generation. It reuses the same eight measured solids,
but stages them on a dashed reticle with acquisition arcs, viewfinder corners, a
single build datum and numbered nodes 08→01. Each node carries its BOM identity,
material and installed quantity. A faint real isometric at the foot shows the
seated floor the layers collapse into. Small parts are enlarged for legibility;
only spacing and display scale are composed, never the projected linework.

Essential content stays inside x 72…1008, y 248…1580 so the profile and reply
bars cannot cover it.
