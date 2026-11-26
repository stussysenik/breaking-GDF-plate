"""BF-A-01 — TechDraw page from the verified B-rep.

Run: /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd build_sheet.py
Out: BF-A-01-TechDraw.FCStd, views/*.svg, techdraw.json

The page holds the real projections; the SVG files are the line work the
final A1 sheet composes with photos, BOM and notes.
"""

import json
import os

import FreeCAD as App
import Part
import TechDraw

HERE = os.path.dirname(os.path.abspath(__file__))
VIEWS = os.path.join(HERE, "views")
os.makedirs(VIEWS, exist_ok=True)

doc = App.openDocument(os.path.join(HERE, "BF-A-01.FCStd"))
parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]

tpl_root = os.path.join(App.getResourceDir(), "Mod", "TechDraw", "Templates")
tpl_dir = os.path.join(tpl_root, "ISO")
tpl = os.path.join(tpl_dir, "A1_Landscape_ISO5457_advanced.svg")
if not os.path.exists(tpl):
    candidates = [f for f in os.listdir(tpl_dir) if f.startswith("A1") and f.endswith(".svg")]
    if not candidates:
        raise RuntimeError("no A1 ISO template found in " + tpl_dir)
    tpl = os.path.join(tpl_dir, sorted(candidates)[0])

page = doc.addObject("TechDraw::DrawPage", "Page_A1")
template = doc.addObject("TechDraw::DrawSVGTemplate", "Template_A1")
template.Template = tpl
page.Template = template

def slice_at(x0, x1, y0, y1, z0, z1, name):
    """Thin slab intersection: a true section outline when projected along Y."""
    cutter = Part.makeBox(x1 - x0, y1 - y0, z1 - z0, App.Vector(x0, y0, z0))
    shapes = []
    for o in parts:
        try:
            s = o.Shape.common(cutter)
            if not s.isNull() and s.Volume > 1e-9:
                shapes.append(s)
        except Exception:
            pass
    if not shapes:
        return None
    o = doc.addObject("Part::Feature", name)
    o.Shape = Part.makeCompound(shapes)
    return o


sec = slice_at(-181, 181, 85, 85.01, -1, 140, "Section_Slab")
det_b = slice_at(140, 165, 85, 85.01, 100, 130, "DetailB_Slab")
det_c = slice_at(95, 155, 85, 85.01, 60, 130, "DetailC_Slab")

specs = [
    ("Plan", parts, App.Vector(0, 0, 1), 0.10, 150, 420),
    ("Front", parts, App.Vector(0, -1, 0), 0.10, 150, 160),
    ("Isometric", [o for o in parts if o.Name.startswith(("Rail_", "Bearer_", "Foot_", "Top_", "Grip_"))],
     App.Vector(1, -1, 1), 0.20, 530, 330),
    ("Tile_T22", [o for o in parts if "_T22" in o.Name], App.Vector(0, 0, 1), 0.50, 530, 120),
    ("Tile_Open", [o for o in parts if "_T22" in o.Name and not o.Name.startswith(("Top_", "Grip_"))],
     App.Vector(0, 0, 1), 0.50, 530, 120),
    ("Detail_Cell", [o for o in parts if o.Name.startswith(("Cell_T22", "Button_T22", "Base_T22", "Top_T22"))],
     App.Vector(0, -1, 0), 2.0, 690, 120),
]
if sec:
    specs.append(("Section_A_A", [sec], App.Vector(0, -1, 0), 0.5, 590, 200))
if det_b:
    specs.append(("Detail_B", [det_b], App.Vector(0, -1, 0), 5.0, 280, 370))
if det_c:
    specs.append(("Detail_C", [det_c], App.Vector(0, -1, 0), 2.0, 430, 370))

made = {}
for name, source, direction, scale, x, y in specs:
    if not source:
        continue
    v = doc.addObject("TechDraw::DrawViewPart", "V_" + name)
    v.Source = source
    v.Direction = direction
    v.ScaleType = "Custom"
    v.Scale = scale
    if name in ("Plan", "Tile_Open", "Tile_T22"):
        v.HardHidden = True
    v.Caption = ""
    page.addView(v)
    v.X = x
    v.Y = y
    made[name] = v

doc.recompute()

exported = {}
for name, v in made.items():
    svg = TechDraw.viewPartAsSvg(v)
    path = os.path.join(VIEWS, name + ".svg")
    with open(path, "w") as f:
        f.write(svg)
    exported[name] = {"path": path, "bytes": len(svg), "scale": v.Scale}

doc.saveAs(os.path.join(HERE, "BF-A-01-TechDraw.FCStd"))

report = {
    "template": tpl,
    "page": "A1 ISO 5457 / ISO 7200",
    "views": exported,
    "note": "TechDraw page is editable in FreeCAD; exported view SVGs feed the final BF-A-01 sheet"
}
with open(os.path.join(HERE, "techdraw.json"), "w") as f:
    json.dump(report, f, indent=2)
print(json.dumps(report, indent=2))
