"""Bundle the exploded TechDraw SVGs for the Story renderer.

Run: python3 build_exploded_bundle.py
Out: ../docs/mocks/2026-11-26-breakfloor/_source/exploded_view.js

The combined view and one SVG per layer come from build_exploded.py into
`cad/exploded_layers/`. Each layer
view is centred on its own geometry, so this script recovers the offset that
places it back into the combined view by matching translation-invariant path
signatures, then writes the layers as absolute path data.
"""

import json
import os
import re
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(HERE, "..", "docs", "mocks", "2026-11-26-breakfloor", "_source", "exploded_view.js")
LAYER_DIR = os.path.join(HERE, "exploded_layers")


def paths(s):
    return re.findall(r'd="([^"]+)"', s)


def nums(d):
    return [float(x) for x in re.findall(r"-?\d+\.?\d*", d)]


def sig(d):
    n = nums(d)
    pts = list(zip(n[0::2], n[1::2]))
    return tuple((round(pts[i + 1][0] - pts[i][0], 2),
                  round(pts[i + 1][1] - pts[i][1], 2)) for i in range(len(pts) - 1))


def shift(d, ox, oy):
    n = nums(d)
    return "M " + " L ".join("%.4f %.4f" % (n[i] + ox, n[i + 1] + oy)
                            for i in range(0, len(n) - 1, 2))


def bbox(ds):
    pts = []
    for d in ds:
        n = nums(d)
        pts += list(zip(n[0::2], n[1::2]))
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return {"x0": min(xs), "x1": max(xs), "y0": min(ys), "y1": max(ys),
            "cx": (min(xs) + max(xs)) / 2, "cy": (min(ys) + max(ys)) / 2}


combined = paths(open(os.path.join(HERE, "views", "Exploded.svg")).read())
cs = defaultdict(list)
for d in combined:
    cs[sig(d)].append(d)

report = json.load(open(os.path.join(HERE, "exploded.json")))
labels = {r["label"]: r for r in report["layers"]}
# The load cell is anchored inside the tile (x=20..150), not at the foot point.
manual = {"M03 CELL": (37.56, -44.19)}

layers = []
for fn in sorted(os.listdir(LAYER_DIR)):
    if not fn.endswith(".svg"):
        continue
    name = fn[:-4].replace("X_", "").replace("_", " ")
    label = name.upper().replace("M08 ", "M08 ").replace("M06 ", "M06 ")
    # Match the report label exactly: "M08 RAIL", "M03 BUTTON", ...
    label = next((k for k in labels if k.replace(" ", "_") == fn[2:-4]), name)
    ds = paths(open(os.path.join(LAYER_DIR, fn)).read())
    votes = Counter()
    for d in ds:
        for cd in cs.get(sig(d), []):
            a, b = nums(d), nums(cd)
            votes[(round(b[0] - a[0], 2), round(b[1] - a[1], 2))] += 1
    off = manual.get(label, votes.most_common(1)[0][0])
    layers.append({"label": label, "source": labels[label]["source"],
                   "offset": off, "paths": ds, "bbox": bbox(ds)})

layers.sort(key=lambda L: -L["bbox"]["cy"])
js = "// Generated from cad/views/Exploded.svg by cad/build_exploded_bundle.py\n"
js += "// One entry per real layer; `paths` are in the combined view's coordinates.\n"
js += "const EXPLODED = " + json.dumps(layers, indent=1) + ";\n"
with open(DEST, "w") as f:
    f.write(js)
print("wrote", DEST, len(layers), "layers")
for L in layers:
    print(" ", L["label"], L["offset"], round(L["bbox"]["cy"], 1), len(L["paths"]))
