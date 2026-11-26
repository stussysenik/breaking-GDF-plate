"""Gate for the six CAD models: clean and commented variants.

Run: /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd check_models.py
Pass: exit 0 with 32/32 checks. Fail: exit 1 with each failed assertion listed.

Each clean model is compared with its recorded baseline; each commented model
must carry the same geometry plus a one-line Comment on every solid.
"""

import json
import os
import sys

import FreeCAD as App
import Part

HERE = os.path.dirname(os.path.abspath(__file__))

PAIRS = [
    ("BF-A-01.FCStd", "BF-A-01-commented.FCStd", "baseline.json"),
    ("BF-VisionRig.FCStd", "BF-VisionRig-commented.FCStd", "vision-baseline.json"),
    ("BF-SignalChain.FCStd", "BF-SignalChain-commented.FCStd", "signal-baseline.json"),
]

checks = []


def ok(label, condition):
    checks.append((label, bool(condition)))


def measure(doc):
    parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]
    bb = Part.makeCompound([o.Shape for o in parts]).BoundBox
    counts = {}
    for o in parts:
        k = o.Name.split("_")[0]
        counts[k] = counts.get(k, 0) + 1
    return parts, [round(bb.XLength, 3), round(bb.YLength, 3), round(bb.ZLength, 3)], counts


for clean, commented, baseline_file in PAIRS:
    ref = json.load(open(os.path.join(HERE, baseline_file)))
    doc = App.openDocument(os.path.join(HERE, clean))
    parts, bbox, counts = measure(doc)
    ok(clean + " exists", os.path.exists(os.path.join(HERE, clean)))
    ok(clean + " solids == baseline", len(parts) == ref["solids"])
    ok(clean + " bbox == baseline", bbox == ref["bbox"])
    ok(clean + " counts == baseline", counts == ref["counts"])
    ok(clean + " has no Comment", not any("Comment" in o.PropertiesList for o in parts))
    App.closeDocument(doc.Name)

    doc = App.openDocument(os.path.join(HERE, commented))
    cparts, cbox, ccounts = measure(doc)
    ok(commented + " exists", os.path.exists(os.path.join(HERE, commented)))
    ok(commented + " solids == clean", len(cparts) == len(parts))
    ok(commented + " bbox == clean", cbox == bbox)
    ok(commented + " counts == clean", ccounts == counts)
    ok(commented + " all solids commented",
       all("Comment" in o.PropertiesList and o.Comment and " · " in o.Comment for o in cparts))
    ok(commented + " comments carry material",
       all(any(m in o.Comment for m in ("6061-T6", "steel", "FR4", "PU", "EPDM",
                                        "datum proxy", "LiDAR iPhone")) for o in cparts))
    App.closeDocument(doc.Name)

for step in ("BF-VisionRig.step", "BF-SignalChain.step"):
    ok(step + " exported", os.path.getsize(os.path.join(HERE, step)) > 1000)

failed = [label for label, passed in checks if not passed]
print("%d/%d PASS" % (len(checks) - len(failed), len(checks)))
for label in failed:
    print("FAIL " + label)
if failed:
    sys.exit(1)
