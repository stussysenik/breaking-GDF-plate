# Figurine sources: precision, tradeoffs, quality standard

> Decision record for the Studio figurine skeleton. Sources evaluated 2026-12-10.

## The two candidates

### Rigify (Blender, local)
A rigging and animation add-on that ships with Blender. You place a *meta-rig*
(a stylized human skeleton of editable bones), hit Generate, and it builds a
full production rig: deform bones plus IK/FK controls.

- **Precision of representation:** high. Bone head/tail are exact vectors in
  meters; you can move a joint to the millimeter and re-generate.
- **Accuracy of the default:** generic. The meta-rig is a hand-tuned ~1.8 m
  human ratio, not measured anatomy. Shoulder and hip joint centers are
  approximations; bone roll follows conventions, not anatomy.
- **Strength:** it is built for editing and animating. IK/FK, constraints,
  weight painting all work out of the box.
- **Licence:** Blender/Rigify GPL (tool); rig output is yours. MPFB2 (MakeHuman
  mesh) output is CC0.
- **Cost:** zero download on this machine; already generated.

### SMPL-X (Max Planck)
A statistical body model fitted to thousands of high-resolution scans.
300 shape components, pose blendshapes, a joint regressor.

- **Precision of representation:** statistical. Joint centers are consistent
  across all bodies by definition, and the mesh is smooth and unified.
- **Accuracy:** average-human accurate, not any one person.
- **Strength:** body mesh, skin weights, shape variation in one file.
- **Licence:** research/non-commercial; commercial use requires a Meshcapade
  licence.
- **Cost:** account (you have it) + 830 MB download.

## Tradeoffs

| | Rigify (now) | SMPL-X (download) |
|---|---|---|
| Joints | 160 deform bones (spine, limbs, fingers, face) | 55 |
| Mesh + skin weights | not included; MPFB2 can supply (CC0) | included |
| Proportion accuracy | generic human ratios, editable | statistically fitted to scans |
| Editability | designed for it: move points, re-generate | hard to retopologize |
| Licence | output yours (CC0 with MPFB2 mesh) | research only |
| Cost to get | zero — `assets/body-models/rigify-human.json` exists | 830 MB + account |
| Commercial use | yes | needs Meshcapade licence |

Verdict: use Rigify as the default figurine skeleton now; SMPL-X stays an
optional import for when statistical body shape matters.

## What we actually need from any source

1. Joint rest points (head/tail per joint).
2. A parent tree (single root, no cycles).
3. Stable joint names that map to a known landmark set.
4. Optional: mesh + per-joint skin weights.
5. Units: meters, Z-up. The stage is Z-up too (millimeters), so the loader
   only scales by 1000; no axis swap.
6. A versioned file contract so old saved figurines keep loading.

## Quality standard (the check every figurine source must pass)

1. **Tree validity** — exactly one root, no cycles, every parent resolves
   after stripping `ORG-`/`DEF-` mechanism prefixes.
2. **Landmark completeness** — required names present: spine chain,
   `shoulder/upper_arm/forearm/hand` per side, `thigh/shin/foot` per side,
   neck, head.
3. **Symmetry** — left/right pairs mirror across X within 1e-3 m.
4. **Proportion sanity** — every bone length > 0; total height in
   [1.4, 2.1] m; arm span within 15% of height.
5. **Round trip** — the Studio loader parses the file and re-serializes it
   identical.
6. **Visual proof** — joints rendered on the stage, screenshot approved by
   the owner before the figurine ships.

A source that fails 1–5 is rejected by the loader with a named error; 6 is an
owner gate, never self-graded.
