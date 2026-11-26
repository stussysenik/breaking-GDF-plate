"""Commented variants of the three clean CAD models.

Run:  /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd build_comments.py
Out:  BF-A-01-commented.FCStd, BF-VisionRig-commented.FCStd,
      BF-SignalChain-commented.FCStd

One Comment property per solid: role, material, and the decision that fixed it.
Clean files are opened read-only in effect — the commented copy is saved under
a new name. Full reasoning stays in JOURNAL.md; the comment is the one-liner.
"""

import os

import FreeCAD as App

HERE = os.path.dirname(os.path.abspath(__file__))

ROLES = {
    "Rail": "longitudinal RHS rail; outer pair at +/-422 keeps frame inside 904",
    "Bearer": "cross RHS bearer; 824 long so it overlaps the outer rails",
    "Base": "cell seat plate; datum for four DYX-301 vertical beams",
    "Top": "walking plate; 10 mm held over 6 mm (0.288 vs 0.688 mm deflection)",
    "Grip": "PU 60A grip; bonded with VHB, no through bolts",
    "Cell": "DYX-301 beam; Fz + two moments, shear inferred not measured",
    "Button": "load button; spherical contact on an M12 stud",
    "Foot": "levelling foot; nine-tile coplanarity is the calibration baseline",
    "Seal": "EPDM gap bridge; bonded one side only, neighbours deflect alone",
    "Floor": "datum outline only; the purchased plate lives in BF-A-01.FCStd",
    "Leg": "tripod leg; envelope only, stiffness must be measured",
    "Column": "geared column; sets camera height, no supplier geometry",
    "Clamp": "phone clamp; portrait lock and counterweight required",
    "Phone": "LiDAR iPhone; matched model, locked iOS and firmware",
    "ADC": "ADS131M04; four simultaneous channels, no multiplex phase skew",
    "Input": "RC anti-alias near 482 Hz; 5 V excitation return, star ground",
    "MCU": "Teensy 4.1; SPI master with one common clock",
    "Host": "Pi 5 plus NVMe; raw binary log, no cloud dependency",
    "PSU": "5 V/10 A supply and bucks; ground star at the ADC boards",
    "LED": "visible sync cue; must sit inside all three camera frustums",
    "Enclosure": "DIN enclosure with e-stop; keeps 5 V wiring off the deck",
}

PAIRS = [
    ("BF-A-01.FCStd", "BF-A-01-commented.FCStd"),
    ("BF-VisionRig.FCStd", "BF-VisionRig-commented.FCStd"),
    ("BF-SignalChain.FCStd", "BF-SignalChain-commented.FCStd"),
]


def build():
    for src, dst in PAIRS:
        doc = App.openDocument(os.path.join(HERE, src))
        parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]
        missing = []
        for o in parts:
            prefix = o.Name.split("_")[0]
            role = ROLES.get(prefix)
            if not role:
                missing.append(prefix)
                continue
            if "Comment" not in o.PropertiesList:
                o.addProperty("App::PropertyString", "Comment", "Documentation",
                              "role, material and the decision behind this solid")
            material = o.Material if "Material" in o.PropertiesList else "unspecified"
            o.Comment = "%s · %s · %s" % (prefix, material, role)
        doc.recompute()
        doc.saveAs(os.path.join(HERE, dst))
        print("%s -> %s solids=%d unmapped=%s" %
              (src, dst, len(parts), sorted(set(missing)) or "none"))
        App.closeDocument(doc.Name)


build()
