"""Gate for the eight native A1 TechDraw pages.

Run: /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd check_pages.py
Pass: exit 0 with every check green. Fail: exit 1 with each failed assertion.

For each sheet the clean and commented page must reopen, carry the shipped A1
template, and hold the same projected views. Only the commented page may add
DrawViewAnnotation notes.
"""

import os
import sys

import FreeCAD as App

HERE = os.path.dirname(os.path.abspath(__file__))

EXPECTED_VIEWS = {1: 9, 2: 5, 3: 3, 4: 0}

checks = []


def ok(label, condition):
    checks.append((label, bool(condition)))


def inspect(path):
    doc = App.openDocument(os.path.join(HERE, path))
    pages = [o for o in doc.Objects if o.TypeId == "TechDraw::DrawPage"]
    views = [o for o in doc.Objects if o.TypeId == "TechDraw::DrawViewPart"]
    notes = [o for o in doc.Objects if o.TypeId == "TechDraw::DrawViewAnnotation"]
    templates = [o for o in doc.Objects if o.TypeId == "TechDraw::DrawSVGTemplate"]
    result = {
        "pages": len(pages), "views": len(views), "notes": len(notes),
        "template": bool(templates and os.path.exists(templates[0].Template)
                         and "A1" in os.path.basename(templates[0].Template)),
        "attached": bool(pages and pages[0].Template and len(pages[0].Views) == len(views) + len(notes)),
    }
    App.closeDocument(doc.Name)
    return result


for number, expected in EXPECTED_VIEWS.items():
    clean = "BF-A-0%d-TechDraw.FCStd" % number
    commented = "BF-A-0%d-TechDraw-commented.FCStd" % number
    c = inspect(clean)
    k = inspect(commented)
    ok(clean + " one page", c["pages"] == 1)
    ok(clean + " A1 template", c["template"])
    ok(clean + " views == %d" % expected, c["views"] == expected)
    ok(clean + " all objects attached", c["attached"])
    ok(commented + " one page", k["pages"] == 1)
    ok(commented + " A1 template", k["template"])
    ok(commented + " views match clean", k["views"] == c["views"])
    ok(commented + " has one annotation", k["notes"] == 1)
    ok(commented + " all objects attached", k["attached"])

failed = [label for label, passed in checks if not passed]
lines = ["%d/%d PASS" % (len(checks) - len(failed), len(checks))]
lines += ["FAIL " + label for label in failed]
print("\n".join(lines), flush=True)
if failed:
    sys.exit(1)
