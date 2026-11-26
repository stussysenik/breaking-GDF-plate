# Instagram Story set — 2026-11-26

First generation 13:24, second generation 14:09. Source:
`_source/BF-STORY.html` + `story.js` + `story.css` + `cad_views.js`.
Destination: 1080×1920, 9:16, exact Story upload size.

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
| `BF-STORY-13.png` | ASSEMBLED — four views with the sensor map on one frame | 14:09 |

`BF-STORY-contact.png` is a 5×3 proof sheet regenerated at 14:09 from the
thirteen frames. `story-render.sh` reproduces all thirteen; the contact sheet is
composed from its output. `STORY-PHILOSOPHY.md` (13:24) records the visual brief.

`OPENED` and `APART` are real regroupings of the TechDraw paths, not
illustrations. `SENSORS` places red dots at ±85 mm from each tile centre, the
load-cell offsets in `docs/blueprint/DESIGN.md`. Essential content stays inside
x 72…1008, y 248…1580 so the profile and reply bars cannot cover it.
