## Context

Dancer joints disagree across views by 82 px median under `T_AB` that is sub-pixel on the room (§9). Two candidate causes remain: landmark quality and identity. They are cheap to separate - assign identity first, then measure landmark error per matched person.

## Goals / Non-Goals

**Goals:**

- A baseline anyone can re-run.
- Estimator choice by measurement: same instants, same measure, one table.
- Identity flips reported separately from landmark error.
- A gate that can fail: < 25 px median or no 3D.

**Non-Goals:**

- No 3D dancer claim.
- No product dependency on a heavy model; experiments live in `/tmp/rf/venv`.
- No gate relaxation: 25 px comes from the capture standards (§10).

## Decisions

1. **Same-measure discipline.** Every estimator is scored on identical paired instants with the same residual function, so a table difference is the estimator, not the harness.
2. **Identity before landmarks.** If the wrong person is matched, landmark error is unmeasurable; assign per person first, then compare joints.
3. **Room-verified instants only.** An instant whose room residual is > 5 px is excluded - the room is the only trusted pose.
4. **Estimator by measurement.** MediaPipe vs RTMPose vs Sapiens on the same pairs; the winner is whatever the table says.
5. **The gate is binary and can fail.** < 25 px median, or the change stays open with the measured number recorded.
