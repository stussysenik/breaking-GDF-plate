"""BF — exploded isometric of one tile, from the verified B-rep.

Run:  /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd build_exploded.py
Out:  BF-Exploded.FCStd, views/Exploded.svg, exploded_layers/*.svg, exploded.json

One representative instance of each layer is separated along world Z. The
TechDraw isometric direction (1,-1,1) turns that separation into the diagonal
stack of a conventional exploded assembly drawing. No geometry is drawn by
hand; every path in the SVG comes from the solid model.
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
src = {o.Name: o for o in doc.Objects if o.isDerivedFrom("Part::Feature")}


def cut(name, box, label):
    """Segment a long member so the exploded view stays compact."""
    x0, x1, y0, y1, z0, z1 = box
    s = src[name].Shape.common(
        Part.makeBox(x1 - x0, y1 - y0, z1 - z0, App.Vector(x0, y0, z0))
    )
    o = doc.addObject("Part::Feature", "X_" + label.replace(" ", "_"))
    o.Label = label
    o.Shape = s
    return o


# (label, source name or cut box, target Z)
LAYERS = [
    ("M08 RAIL", ("cut", "Rail_L3", (120, 185, -70, 70, 0, 40)), 0),
    ("M08 BEARER", ("cut", "Bearer_B4", (-80, 80, 55, 115, 0, 40)), 40),
    ("M06 FOOT", ("part", "Foot_T22_PP"), 120),
    ("M02 BASE", ("part", "Base_T22"), 200),
    ("M03 CELL", ("part", "Cell_T22_PP"), 280),
    ("M03 BUTTON", ("part", "Button_T22_PP"), 360),
    ("M01 TOP", ("part", "Top_T22"), 440),
    ("M07 GRIP", ("part", "Grip_T22"), 520),
]

exploded = []
for label, spec, z_target in LAYERS:
    if spec[0] == "cut":
        o = cut(spec[1], spec[2], label)
    else:
        o = doc.addObject("Part::Feature", "X_" + label.replace(" ", "_"))
        o.Label = label
        o.Shape = src[spec[1]].Shape.copy()
    shape = o.Shape.copy()
    dz = z_target - shape.BoundBox.ZMin
    shape.translate(App.Vector(0, 0, dz))
    o.Shape = shape
    exploded.append({"label": label, "object": o, "source": spec[1] if spec[0] == "part" else spec[1] + " segment", "z": z_target})

tpl_root = os.path.join(App.getResourceDir(), "Mod", "TechDraw", "Templates")
tpl = os.path.join(tpl_root, "ISO", "A1_Landscape_ISO5457_advanced.svg")
page = doc.addObject("TechDraw::DrawPage", "Page_Exploded")
template = doc.addObject("TechDraw::DrawSVGTemplate", "Template_Exploded")
template.Template = tpl
page.Template = template

v = doc.addObject("TechDraw::DrawViewPart", "V_Exploded")
v.Source = [e["object"] for e in exploded]
v.Direction = App.Vector(1, -1, 1)
v.ScaleType = "Custom"
v.Scale = 0.5
v.Caption = ""
page.addView(v)
v.X = 300
v.Y = 300

doc.recompute()
svg = TechDraw.viewPartAsSvg(v)
with open(os.path.join(VIEWS, "Exploded.svg"), "w") as f:
    f.write(svg)

# One view per layer. build_exploded_bundle.py uses these to keep each part a
# separate callable group in the Story frame.
layer_dir = os.path.join(HERE, "exploded_layers")
os.makedirs(layer_dir, exist_ok=True)
for e in exploded:
    lv = doc.addObject("TechDraw::DrawViewPart", "V_" + e["object"].Name)
    lv.Source = [e["object"]]
    lv.Direction = App.Vector(1, -1, 1)
    lv.ScaleType = "Custom"
    lv.Scale = 0.5
    lv.Caption = ""
    page.addView(lv)
    lv.X = 300
    lv.Y = 300
doc.recompute()
for e in exploded:
    with open(os.path.join(layer_dir, e["object"].Name + ".svg"), "w") as f:
        f.write(TechDraw.viewPartAsSvg(doc.getObject("V_" + e["object"].Name)))

doc.saveAs(os.path.join(HERE, "BF-Exploded.FCStd"))

report = {
    "view": "Exploded",
    "direction": [1, -1, 1],
    "scale": v.Scale,
    "svg": os.path.join(VIEWS, "Exploded.svg"),
    "bytes": len(svg),
    "layers": [{"label": e["label"], "source": e["source"], "z_mm": e["z"]} for e in exploded],
}
with open(os.path.join(HERE, "exploded.json"), "w") as f:
    json.dump(report, f, indent=2)
print(json.dumps(report, indent=2))
