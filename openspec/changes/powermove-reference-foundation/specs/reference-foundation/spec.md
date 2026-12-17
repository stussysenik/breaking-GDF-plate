## ADDED Requirements

### Requirement: A reference cycle is built from a BRACE-indexed segment through MediaPipe
The system SHALL build a reference cycle with `bf reference build` from a BRACE index entry: move family, dancer id, shot bounds and contact labels. The pipeline SHALL re-extract 2D COCO-17 keypoints from the source video with the pinned MediaPipe harness, normalise the camera frame on the pelvis (scale and rotation), solve depth, and write one `reference-1` JSON record. The record SHALL carry provenance: source video identifier, BRACE segment identifier, MediaPipe version, frame range and fps. The pipeline SHALL NOT require BRACE annotation files to be redistributed; BRACE stays a research-use index.

#### Scenario: Windmill cycle from BRACE seed
- **WHEN** `bf reference build --move windmill --segment <brace-id>` runs on a labelled windmill segment
- **THEN** a single `reference-1` JSON is written with per-frame 2D keypoints, solved 3D keypoints, provenance and residuals

#### Scenario: Missing source is refused
- **WHEN** the source video is unavailable or the MediaPipe harness is missing
- **THEN** the build stops with a named error and writes no partial `reference-1` record

### Requirement: Depth is the negative space of the projected bone
Each bone SHALL solve its depth magnitude as `sqrt(L^2 - d^2)` from the bone's known length `L` and in-plane displacement `d` (`fiber_depth`), never from a free coordinate guess. Depth sign SHALL be chosen by `choose_branch(magnitudes, prior)` from continuity with the prior frame and active constraints (contact, symmetry). When `d > L` (an impossible projection, a measurement error), depth SHALL clamp to zero and the frame SHALL increment a named `impossible_projection` count; the frame SHALL be listed. The round trip 3D → 2D → 3D SHALL hold within numeric tolerance for consistent bone lengths, and a mirrored depth branch SHALL be rejected.

#### Scenario: Round trip recovers the bone
- **WHEN** a 3D bone is projected to 2D and the fiber solve is run with its 3D length
- **THEN** the reconstructed depth matches the original depth magnitude within `1e-6`

#### Scenario: Projection longer than the bone
- **WHEN** measured 2D bone displacement exceeds its bone length
- **THEN** depth is clamped to zero, the frame increments `impossible_projection`, and the record names the frame and bone

### Requirement: Constraints intersect the fiber
The reference solver SHALL apply the constraint family as set intersection on top of the fiber: first hand/foot deck support (contact), hip levels, shoulder levels, head tracking, body form/structure, bilateral symmetry and seam periodicity. Among admissible points it SHALL choose the one nearest the previous frame (minimum change), and the record SHALL name which constraints were active and the acceptance residual per constraint per frame. A frame where the intersection is empty SHALL be named as unsolved rather than silently relaxed.

#### Scenario: Contact fixes the hand depth branch
- **WHEN** a hand is on the deck during its support interval
- **THEN** the contact constraint restricts the hand's depth to the deck plane and the chosen branch is reported as contact-fixed

#### Scenario: Contradictory constraints are named
- **WHEN** a frame's hip-level and support constraints admit no point on the fiber
- **THEN** the solver names the frame and the contradictory constraints and does not fall back to an unconstrained guess

### Requirement: Single-view claims stay honest
A `reference-1` record SHALL state that 3D depth is constraint-resolved from a single 2D view and SHALL NOT claim mocap ground truth. It SHALL report per-frame depth-sign confidence or continuity margin, count impossible projections, and list unsolved frames. The pipeline SHALL NOT use AIST++ gBR as a powermove loop source and SHALL NOT require a licence-gated 3D lifter such as GVHMR.

#### Scenario: No ground-truth claim
- **WHEN** a reference record is rendered in the Studio or read by a downstream consumer
- **THEN** it carries `provenance: single-view-constrained` and exposes the confidence and unsolved-frame report rather than a mocap label

### Requirement: Reference record is loadable downstream
The system SHALL provide the `reference-1` contract in the shared contracts package and a Studio loader that previews the reference cycle beside generated mechanisms without altering the current keys. A consumer that does not know `reference-1` SHALL ignore it, and a record missing required fields SHALL fail validation with the missing field named.

#### Scenario: Preview a reference next to a mechanism
- **WHEN** a user loads a `reference-1` record in the Studio
- **THEN** the reference cycle is shown as a comparison layer and the current mechanism keys stay unchanged until an explicit retarget action

#### Scenario: Invalid reference refused
- **WHEN** a `reference-1` file omits `depth` for a keypoint or has mismatched joint count
- **THEN** loading is refused with the missing field and joint named
