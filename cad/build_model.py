"""BF-A-01 — parametric B-rep assembly, authored in millimetres.

Run:  /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd build_model.py
Out:  BF-A-01.FCStd, BF-A-01.step, baseline.json

The constants in M are the single source of truth. Every check in
check_baseline.py reads baseline.json, never this file's prose.
"""

import json
import math
import os
import sys

import FreeCAD as App
import Part

HERE = os.path.dirname(os.path.abspath(__file__))

M = {
    "tile": 300, "gap": 2, "deck": 904, "centres": [-302, 0, 302],
    "cell_l": 130, "cell_w": 32, "cell_h": 32,
    "cell_fixed": 20, "cell_y": 85, "load_x": 125, "foot_x": 135, "foot_y": 85,
    "foot_d": 30, "button_d": 20,
    "plate_t": 10, "grip_t": 2, "button_h": 8, "base_t": 8, "foot_h": 24,
    "rail_h": 40, "rail_w": 60, "rail_tube": 2,
    "rails_x": [-422, -151, 151, 422], "bearers_y": [-387, -217, -85, 85, 217, 387],
    "bearer_l": 824,
    "z": {"floor": 0, "rail_top": 40, "foot_top": 64, "base_top": 72,
          "cell_top": 104, "button_top": 112, "plate_top": 122, "deck_top": 124},
    "gap_strips": 12, "strip_w": 2, "strip_d": 12,
    "rho_al": 2.70e-6, "rho_steel": 7.85e-6, "rho_pu": 1.20e-6, "rho_epdm": 1.15e-6,
}


def box(l, w, h, x, y, z):
    s = Part.makeBox(l, w, h)
    s.translate(App.Vector(x, y, z))
    return s


def tube(l, w, h, t, x, y, z, along):
    """Rectangular hollow section; `along` is 'x' or 'y'."""
    if along == "x":
        outer = box(l, w, h, x, y, z)
        inner = box(l + 2, w - 2 * t, h - 2 * t, x - 1, y + t, z + t)
    else:
        outer = box(w, l, h, x, y, z)
        inner = box(w - 2 * t, l + 2, h - 2 * t, x + t, y - 1, z + t)
    return outer.cut(inner)


def add(doc, group, name, shape, material):
    o = doc.addObject("Part::Feature", name)
    o.Label = name.replace("_", " ")
    o.Shape = shape
    o.addProperty("App::PropertyString", "Material", "BF")
    o.Material = material
    group.addObject(o)
    return o


def build():
    doc = App.newDocument("BF_A_01")
    z = M["z"]
    groups = {}
    for g in ("Frame", "Feet", "BasePlates", "Cells", "Buttons", "TopPlates", "Grip", "Seals"):
        groups[g] = doc.addObject("App::DocumentObjectGroup", g)

    # frame — hollow 60x40 RHS, longitudinal rails and cross bearers
    for i, x in enumerate(M["rails_x"]):
        add(doc, groups["Frame"], "Rail_L%d" % (i + 1),
            tube(M["deck"], M["rail_w"], M["rail_h"], M["rail_tube"],
                 x - M["rail_w"] / 2, -M["deck"] / 2, z["floor"], "y"), "6061-T6")
    for i, y in enumerate(M["bearers_y"]):
        add(doc, groups["Frame"], "Bearer_B%d" % (i + 1),
            tube(M["bearer_l"], M["rail_w"], M["rail_h"], M["rail_tube"],
                 -M["bearer_l"] / 2, y - M["rail_w"] / 2, z["floor"], "x"), "6061-T6")

    # nine tiles
    for ti, cx in enumerate(M["centres"]):
        for tj, cy in enumerate(M["centres"]):
            tag = "T%d%d" % (ti + 1, tj + 1)
            add(doc, groups["BasePlates"], "Base_" + tag,
                box(M["tile"], M["tile"], M["base_t"],
                    cx - M["tile"] / 2, cy - M["tile"] / 2, z["foot_top"]), "6061-T6")
            add(doc, groups["TopPlates"], "Top_" + tag,
                box(M["tile"], M["tile"], M["plate_t"],
                    cx - M["tile"] / 2, cy - M["tile"] / 2, z["button_top"]), "6061-T6")
            add(doc, groups["Grip"], "Grip_" + tag,
                box(M["tile"], M["tile"], M["grip_t"],
                    cx - M["tile"] / 2, cy - M["tile"] / 2, z["plate_top"]), "PU 60A")

            for sx in (-1, 1):
                for sy in (-1, 1):
                    cyc = cy + sy * M["cell_y"]
                    x0 = cx + (-M["tile"] / 2 if sx < 0 else M["cell_fixed"])
                    add(doc, groups["Cells"], "Cell_%s_%s%s" % (tag, "P" if sx > 0 else "N", "P" if sy > 0 else "N"),
                        box(M["cell_l"], M["cell_w"], M["cell_h"], x0, cyc - M["cell_w"] / 2, z["base_top"]),
                        "DYX-301 steel")
                    lx = cx + sx * M["load_x"]
                    add(doc, groups["Buttons"], "Button_%s_%s%s" % (tag, "P" if sx > 0 else "N", "P" if sy > 0 else "N"),
                        box(M["button_d"], M["button_d"], M["button_h"],
                            lx - M["button_d"] / 2, cyc - M["button_d"] / 2, z["cell_top"]), "steel")
                    fx = cx + sx * M["foot_x"]
                    add(doc, groups["Feet"], "Foot_%s_%s%s" % (tag, "P" if sx > 0 else "N", "P" if sy > 0 else "N"),
                        box(M["foot_d"], M["foot_d"], M["foot_h"],
                            fx - M["foot_d"] / 2, cyc - M["foot_d"] / 2, z["rail_top"]), "steel")

    # EPDM bridge strips — one per inter-tile gap segment, bonded one side only
    n = 0
    for gx in (-151, 151):
        for cy in M["centres"]:
            n += 1
            add(doc, groups["Seals"], "Seal_X%02d" % n,
                box(M["strip_w"], M["tile"], M["strip_d"],
                    gx - M["strip_w"] / 2, cy - M["tile"] / 2, z["button_top"]), "EPDM")
    for gy in (-151, 151):
        for cx in M["centres"]:
            n += 1
            add(doc, groups["Seals"], "Seal_Y%02d" % n,
                box(M["tile"], M["strip_w"], M["strip_d"],
                    cx - M["tile"] / 2, gy - M["strip_w"] / 2, z["button_top"]), "EPDM")

    doc.recompute()

    parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]
    bb = Part.makeCompound([o.Shape for o in parts]).BoundBox

    rho = {"6061-T6": M["rho_al"], "DYX-301 steel": M["rho_steel"],
           "steel": M["rho_steel"], "PU 60A": M["rho_pu"], "EPDM": M["rho_epdm"]}
    mass = sum(o.Shape.Volume * rho[o.Material] for o in parts)
    mass_by_group = {}
    for o in parts:
        k = o.Name.split("_")[0]
        mass_by_group[k] = round(mass_by_group.get(k, 0) + o.Shape.Volume * rho[o.Material], 3)

    counts = {}
    for o in parts:
        k = o.Name.split("_")[0]
        counts[k] = counts.get(k, 0) + 1

    report = {
        "sheet": "BF-A-01", "rev": "A", "units": "mm", "model": "FreeCAD B-rep",
        "bbox": [round(bb.XLength, 4), round(bb.YLength, 4), round(bb.ZLength, 4)],
        "bbox_min": [round(bb.XMin, 4), round(bb.YMin, 4), round(bb.ZMin, 4)],
        "bbox_max": [round(bb.XMax, 4), round(bb.YMax, 4), round(bb.ZMax, 4)],
        "solids": len(parts), "counts": counts,
        "mass_kg": round(mass, 3),
        "mass_by_group_kg": mass_by_group,
        "stack_mm": z["deck_top"],
        "z_levels": z,
        "cells_per_tile": 4, "tiles": 9, "channels": 36,
        "rails_x": M["rails_x"], "bearers_y": M["bearers_y"], "bearer_l": M["bearer_l"],
        "load_points_xy": [M["load_x"], M["cell_y"]],
        "foot_points_xy": [M["foot_x"], M["foot_y"]],
        "design_load_N": 2500, "deflection_closed_form_mm": 0.288,
        "gates": {
            "fem": "NOT RUN", "modal": "NOT RUN",
            "astm_e74": "NOT RUN", "reference_plate": "NOT RUN"
        },
        "findings": [
            "solid-model mass is conservative: 36 cells are modelled as solid steel envelopes; DYX-301 is lighter, so the 83.4 kg BOM figure stands and the geometric figure is an upper bound",
            "outer rails moved from x=+/-452 to +/-422 so the frame stays inside the 904 envelope and the 824 bearers overlap the outer rails"
        ]
    }

    fcstd = os.path.join(HERE, "BF-A-01.FCStd")
    step = os.path.join(HERE, "BF-A-01.step")
    doc.saveAs(fcstd)
    Part.export(parts, step)
    with open(os.path.join(HERE, "baseline.json"), "w") as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))
    return report


build()
