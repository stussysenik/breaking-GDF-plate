# Blue Story section — 2026-11-26

A complete colour set of the fifteen Instagram Story frames in International
Klein Blue. Generated at 16:00 from `_source/BF-STORY.html` with
`_source/klein-render.sh`. Field `#002fa7`, white linework. Destination:
1080×1920, 9:16, exact Story upload size.

## Source → output → destination

| Source | Output | Destination |
|---|---|---|
| `BF-STORY.html?v=final&p=1..15&theme=klein` | `BF-STORY-01.png` … `BF-STORY-15.png` | here, 1080×1920 |
| same | `BF-STORY-contact.png` | here, 1716×1800 proof sheet |
| `BF-STORY.html?v=final&p=13&theme=klein` | `../BF-STORY-13-klein.png` | story root, 1080×1920 |
| same at 2× | `../BF-STORY-13-klein@2x.png` | story root, 2160×3840 |

## Colour

`draw.js` holds three palettes: `paper` (default), `blueprint` (`#00419f`) and
`klein` (`#002fa7`). The IKB value is the screen stand-in most sources give
for Yves Klein's pigment — Wikipedia, ColorHexa and the Centre Pompidou all use
`#002fa7` / RGB (0, 47, 167). White-on-IKB contrast is about 10:1. Only colour
changes: every line is still the FreeCAD B-rep projection from `cad_views.js`
and `exploded_view.js`.

## Verification

- 15 frames plus one contact sheet, all 1080×1920 except the proof sheet
- Dominant pixel of frame 13 is exactly `#002fa7`
- DOM has zero `NaN` elements
- Theme fields unchanged: paper `#fbfaf7`, blueprint `#00419f`, IKB `#002fa7`

Reproduce the rasters with `cd _source && sh klein-render.sh`; the contact sheet
is composed from those fifteen frames as a 5×3 grid, same 1716×1800 size as the
paper proof in `../BF-STORY-contact.png`.
