#!/usr/bin/env python3
"""Export the SMPL-X neutral model to the studio's compact JSON asset.

The npz is a local input (assets/body-models/models/smplx/SMPLX_NEUTRAL.npz);
the studio only ever loads the exported file. Keeps what Linear Blend Skinning
needs at runtime -- template vertices, faces, top-4 skin weights, rest joints,
the joint tree -- and drops the shape/pose blendshapes (beta=0, no pose
correctives), so the asset stays small.

Run: python3 apps/studio/scripts/export-smplx.py [path-to-npz] [out.json]
"""
import json
import sys

import numpy as np

NPZ = sys.argv[1] if len(sys.argv) > 1 else "assets/body-models/models/smplx/SMPLX_NEUTRAL.npz"
OUT = sys.argv[2] if len(sys.argv) > 2 else "apps/studio/src/assets/smplx-neutral.json"

d = np.load(NPZ, allow_pickle=True)
verts = d["v_template"].astype(np.float64)
faces = d["f"].astype(np.int64)
weights = d["weights"].astype(np.float64)
parents = d["kintree_table"][0].astype(np.int64)
regressor = d["J_regressor"].astype(np.float64)
joints = regressor @ verts

names = [None] * len(parents)
for name, i in d["joint2num"].item().items():
    if 0 <= int(i) < len(names):
        names[int(i)] = name
names = [n or f"joint_{i}" for i, n in enumerate(names)]

# Top-4 influences per vertex, renormalised; the rest of the tail is < 1%.
top = np.argsort(-weights, axis=1)[:, :4]
skin_index = top
skin_weight = np.take_along_axis(weights, top, axis=1)
skin_weight /= skin_weight.sum(axis=1, keepdims=True)

r = lambda a, n: np.round(a, n).tolist()
out = {
    "up": "y",
    "units": "m",
    "joint_names": names,
    "parents": parents.tolist(),
    "joints": r(joints, 5),
    "vertices": r(verts, 5),
    "faces": faces.reshape(-1).tolist(),
    "skin_index": skin_index.astype(int).reshape(-1).tolist(),
    "skin_weight": np.round(skin_weight, 4).reshape(-1).tolist(),
}
with open(OUT, "w") as fh:
    json.dump(out, fh, separators=(",", ":"))
print(f"{OUT}: {len(verts)} verts, {len(faces)} faces, {len(parents)} joints")
print("vertex bounds", np.round(verts.min(0), 3).tolist(), np.round(verts.max(0), 3).tolist())
