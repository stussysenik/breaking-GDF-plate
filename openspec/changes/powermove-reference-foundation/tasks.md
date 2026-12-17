## 1. Contract and CLI skeleton

- [ ] 1.1 Add `ReferenceRecord` (`reference-1`) to `packages/contracts/src/index.ts`: provenance, fps, frame range, joints, 2D keypoints, 3D keypoints, depth source per bone, constraints active, residuals, confidence, `impossible_projection`, unsolved frames
- [ ] 1.2 Add `bf reference build --move <move> --segment <brace-id> --out <path>` and `bf reference show <path>` in `cli.py`
- [ ] 1.3 Validation: missing 2D/3D keypoint, joint count mismatch, or bad fps refuses with the named field

## 2. BRACE index and MediaPipe extraction

- [ ] 2.1 Resolve a BRACE segment to its source video id, dancer id, move label, frame range and fps; refuse a segment with no local source clip
- [ ] 2.2 Add a pydantic-free JSON request/response runner that invokes `pose-venv/bin/python` for MediaPipe and never imports MediaPipe into the main `bf` environment
- [ ] 2.3 Extract COCO-17 keypoints per frame on the 60 fps grid and record raw vs smoothed residual per joint
- [ ] 2.4 Test: a fixture clip (or `wm57.npz` sample) yields a keypoint array with finite values and the expected joint order

## 3. Pelvis camera normalisation

- [ ] 3.1 Normalise each frame on the pelvis: translation to pelvis origin, scale from hip width / torso projection relative to rig proportions, camera axes consistent with `bf/lift.py`
- [ ] 3.2 Record per-frame normalisation scale and flag abrupt torso-normal flips
- [ ] 3.3 Unit test: a synthetic 2D projection of a known 3D pose normalises to the expected scale within tolerance

## 4. Constrained fiber depth

- [ ] 4.1 Extend `bf/depth.py` with a per-bone solve that takes bone lengths, in-plane vectors and active constraint masks; magnitude `sqrt(max(L² − d², 0))`
- [ ] 4.2 Implement constraint intersections: contact/deck pin, hip level, shoulder level, head tracking, body structure, bilateral symmetry, seam periodicity; choose fiber point nearest prior
- [ ] 4.3 Empty intersection names the frame and contradictory constraints; `d > L` clamps to 0 and increments `impossible_projection`
- [ ] 4.4 Unit tests: round trip already in `test_depth.py` passes; mirrored branch rejected; contact fixes deck hand; hip/shoulder/head levels hold; contradictory constraints named; impossible projection counted
- [ ] 4.5 Solve a full windmill reference cycle from a BRACE segment and record per-frame residuals, sign confidence and unsolved count

## 5. Studio preview and close-out

- [ ] 5.1 Studio loader for `reference-1` comparison layer; loading never changes the current mechanism keys until an explicit retarget action
- [ ] 5.2 Headless check: loading a reference plays as a comparison layer; a malformed file is refused with the field named
- [ ] 5.3 Measure and record: impossible-projection count, mean constraint residual, sign-margin distribution on the windmill cycle
- [ ] 5.4 Append findings and open limits to `JOURNAL.md`, `LEARNING.md` and `z-docs/RESEARCH-2D3D.md`; stage only own lines of shared append-only files
