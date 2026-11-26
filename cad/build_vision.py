"""BF vision rig — three matched LiDAR phones on tripods, authored in mm.

Run:  /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd build_vision.py
Out:  BF-VisionRig.FCStd, BF-VisionRig.step, vision-baseline.json

Envelope geometry, not supplier part geometry. The deck plate is a datum
proxy: the purchased plate is defined by BF-A-01.FCStd and the BOM.
"""

import json
import math
import os

import FreeCAD as App
import Part

HERE = os.path.dirname(os.path.abspath(__file__))

M = {
    "deck": 904, "deck_t": 2,
    "aim_z": 600,
    "cameras": [
        ("C1", 1556, -1556, 1500),
        ("C2", 1556, 1556, 1500),
        ("C3", 2600, 0, 2300),
    ],
    "leg_r": 12, "spread": 420, "column_r": 16,
    "clamp_l": 60, "clamp_w": 40, "clamp_t": 12,
    "phone_l": 75, "phone_w": 12, "phone_h": 150,
    "rho_al": 2.70e-6, "rho_steel": 7.85e-6, "rho_pu": 1.20e-6,
}


def rod(a, b, r):
    v = b.sub(a)
    return Part.makeCylinder(r, v.Length, a, v)


def box(l, w, h, x, y, z):
    s = Part.makeBox(l, w, h)
    s.translate(App.Vector(x, y, z))
    return s


def add(doc, group, name, shape, material):
    o = doc.addObject("Part::Feature", name)
    o.Label = name.replace("_", " ")
    o.Shape = shape
    o.addProperty("App::PropertyString", "Material", "BF")
    o.Material = material
    group.addObject(o)
    return o


def build():
    doc = App.newDocument("BF_VisionRig")
    groups = {}
    for g in ("FloorProxy", "Legs", "Columns", "Clamps", "Phones"):
        groups[g] = doc.addObject("App::DocumentObjectGroup", g)

    add(doc, groups["FloorProxy"], "Floor_Datum",
        box(M["deck"], M["deck"], M["deck_t"], -M["deck"] / 2, -M["deck"] / 2, 0),
        "datum proxy")

    for tag, cx, cy, h in M["cameras"]:
        apex = App.Vector(cx, cy, h)
        for k, ang in enumerate((0, 120, 240), 1):
            a = math.radians(ang)
            foot = App.Vector(cx + M["spread"] * math.cos(a),
                              cy + M["spread"] * math.sin(a), 0)
            add(doc, groups["Legs"], "Leg_%s_%d" % (tag, k),
                rod(foot, apex, M["leg_r"]), "6061-T6")
        add(doc, groups["Columns"], "Column_" + tag,
            Part.makeCylinder(M["column_r"], h * 0.55,
                              App.Vector(cx, cy, h * 0.45)), "6061-T6")
        add(doc, groups["Clamps"], "Clamp_" + tag,
            box(M["clamp_l"], M["clamp_w"], M["clamp_t"],
                cx - M["clamp_l"] / 2, cy - M["clamp_w"] / 2, h), "steel")
        add(doc, groups["Phones"], "Phone_" + tag,
            box(M["phone_w"], M["phone_l"], M["phone_h"],
                cx - M["phone_w"] / 2, cy - M["phone_l"] / 2, h + M["clamp_t"]), "LiDAR iPhone")

    doc.recompute()
    parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]
    bb = Part.makeCompound([o.Shape for o in parts]).BoundBox
    rho = {"6061-T6": M["rho_al"], "steel": M["rho_steel"],
           "datum proxy": M["rho_pu"], "LiDAR iPhone": M["rho_pu"]}
    counts = {}
    for o in parts:
        k = o.Name.split("_")[0]
        counts[k] = counts.get(k, 0) + 1
    report = {
        "sheet": "BF-A-03", "model": "vision rig envelope",
        "bbox": [round(bb.XLength, 3), round(bb.YLength, 3), round(bb.ZLength, 3)],
        "solids": len(parts), "counts": counts,
        "mass_kg": round(sum(o.Shape.Volume * rho[o.Material] for o in parts), 3),
        "cameras": [(t, x, y, h) for t, x, y, h in M["cameras"]],
        "aim": [0, 0, M["aim_z"]],
        "note": "envelope geometry; not supplier part geometry or a calibrated rig"
    }
    doc.saveAs(os.path.join(HERE, "BF-VisionRig.FCStd"))
    Part.export(parts, os.path.join(HERE, "BF-VisionRig.step"))
    with open(os.path.join(HERE, "vision-baseline.json"), "w") as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))
    return report


build()
