# JOURNAL

Append-only. Dated entries; a changed mind is a new entry marking the old one superseded.

## 2026-11-26

- Opened the project. Owner wants a precise engineering blueprint for a 3×3 ground-force deck with three LiDAR iPhones, for breaking biomechanics and a from-scratch vision model.
- Requested an approach conversation, not immediate CAD. Decision: HTML mock first, owner approval gate before vector sheets or 3D render.
- Wrote `blueprint/BOM.md` and `blueprint/DESIGN.md` as drafts. Parts sourced from published open force-plate builds, TI datasheet, Apple ARKit docs, OpenCap and breaking-injury literature.
- Wrote `docs/mocks/2026-11-26-breakfloor/mock.html` — four interactive views, clickable component callouts, live cost, Rev A / A0 variants, light and dark themes. No external dependencies.
- Verified in Chrome: no console errors; cost states $3086.60 / $5336.60 / $1493.60 / $2243.60; screenshots saved alongside the mock.
- Constraint recorded: iPhone has no hardware genlock; sync is an optical cue plus keypoint cross-correlation with a stated residual, never called genlock.
- Cost verdict: Rev A without phones ≈ $3.1k is the honest floor; phones purchased ≈ $5.3k; A0 ≈ $1.5k. The expensive lines are 36 load cells, 9 ADC boards, machining.
