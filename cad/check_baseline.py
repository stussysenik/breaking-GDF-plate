"""Red/green gate for the BF-A-01 baseline. Plain Python, no FreeCAD needed.

Run: python3 check_baseline.py
Exit 0 when every assertion holds, exit 1 on the first failure.
"""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, "baseline.json")
if not os.path.exists(PATH):
    print("RED — baseline.json missing; run build_model.py first")
    sys.exit(1)
with open(PATH) as f:
    R = json.load(f)

checks = [
    ("sheet identity", R["sheet"] == "BF-A-01" and R["rev"] == "A"),
    ("units mm", R["units"] == "mm"),
    ("deck envelope X", abs(R["bbox"][0] - 904) < 1e-3),
    ("deck envelope Y", abs(R["bbox"][1] - 904) < 1e-3),
    ("stack height 124", abs(R["bbox"][2] - 124) < 1e-3),
    ("origin at floor", R["bbox_min"] == [-452.0, -452.0, 0.0] and R["bbox_max"] == [452.0, 452.0, 124.0]),
    ("9 tiles", R["counts"].get("Base") == 9 and R["counts"].get("Top") == 9 and R["counts"].get("Grip") == 9),
    ("36 cells", R["counts"].get("Cell") == 36),
    ("36 buttons", R["counts"].get("Button") == 36),
    ("36 feet", R["counts"].get("Foot") == 36),
    ("12 EPDM strips", R["counts"].get("Seal") == 12),
    ("4 longitudinal rails", R["counts"].get("Rail") == 4),
    ("6 cross bearers", R["counts"].get("Bearer") == 6),
    ("36 channels", R["channels"] == 36),
    ("load points 125/85", R["load_points_xy"] == [125, 85]),
    ("foot points 135/85", R["foot_points_xy"] == [135, 85]),
    ("rails inside envelope", all(abs(r) + 30 <= 452 for r in R["rails_x"])),
    ("bearers meet outer rails", R["bearer_l"] / 2 >= 422 - 30),
    ("mass plausible", 60 < R["mass_kg"] < 110),
    ("FEM unrun", R["gates"]["fem"] == "NOT RUN"),
    ("modal unrun", R["gates"]["modal"] == "NOT RUN"),
    ("calibration unrun", R["gates"]["astm_e74"] == "NOT RUN"),
    ("reference plate unrun", R["gates"]["reference_plate"] == "NOT RUN"),
]

failed = [n for n, ok in checks if not ok]
for n, ok in checks:
    print("%s %s" % ("PASS" if ok else "FAIL", n))
if failed:
    print("RED — %d failed: %s" % (len(failed), ", ".join(failed)))
    sys.exit(1)
print("GREEN — %d/%d baseline checks passed" % (len(checks), len(checks)))
