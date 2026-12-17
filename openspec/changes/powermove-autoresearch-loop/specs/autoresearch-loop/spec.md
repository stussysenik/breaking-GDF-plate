## ADDED Requirements

### Requirement: The harness is fixed and thresholds are frozen per version
The benchmark SHALL define a harness version covering the scoring code, metric definitions, per-mechanism thresholds and the baseline record. Within a run the harness and thresholds SHALL NOT change. A threshold change SHALL require a new harness version with a written justification and a re-recorded baseline; the benchmark SHALL refuse a candidate that weakens a threshold without that revision. The editable surface of a run SHALL be named in the run header, and only that surface may be edited by the candidate.

#### Scenario: Candidate edits outside its surface
- **WHEN** a run declares the generator module as its editable surface and also modifies the benchmark script or a threshold
- **THEN** the harness detects the harness-version mismatch and fails the run with the modified file named

#### Scenario: Threshold change without revision
- **WHEN** a candidate loosens the windmill seam cap from `700` to `2500 mm/s` without a new harness version and baseline
- **THEN** the benchmark refuses the change and reports both the frozen and proposed values

### Requirement: The benchmark can fail with a named reason
The scorer SHALL evaluate every mechanism on seam pose, seam velocity, joint step, bone residual, surface penetration, reach violations, contact consistency, pulled frames and friction demand against numeric thresholds, and SHALL exit non-zero when any mechanism exceeds a threshold, when a metric is `NaN` or infinite, or when generation refuses. Each failure SHALL name the mechanism, metric, measured value, threshold and frame (when applicable). Trip cases SHALL prove the failure path for seam, geometry, friction and `NaN` metrics.

#### Scenario: Seam regression fails the run
- **WHEN** a candidate raises a mechanism's seam velocity above its cap (for example windmill above `700 mm/s` or swipe above `800 mm/s`)
- **THEN** the benchmark exits non-zero, names the mechanism, seam velocity, budget and frame, and the verdict is `revert`

#### Scenario: Non-finite metric fails
- **WHEN** any scored metric is `NaN` or infinite
- **THEN** the benchmark exits non-zero naming the mechanism and metric instead of passing or skipping the row

#### Scenario: Baseline passes
- **WHEN** the benchmark runs on the recorded baseline with the same harness version
- **THEN** it exits zero and reports all seven mechanism rows with their measured values

### Requirement: Keep or revert is decided by the whole suite
A candidate SHALL be kept only when every mechanism passes its thresholds and no mechanism regresses beyond its recorded tolerance relative to the baseline; otherwise it SHALL be reverted in the same run. The keep/revert decision and the per-mechanism measurements SHALL be appended to an append-only run ledger (`date`, `harness_version`, `editable_surface`, `verdict`, per-mechanism metrics, failure signature). The baseline JSON SHALL be updated only by a `keep`.

#### Scenario: Local win, global regression
- **WHEN** a candidate improves windmill friction but pushes flare's seam velocity past its cap or tolerance
- **THEN** the verdict is `revert`, the ledger records both mechanisms, and the baseline JSON is unchanged

#### Scenario: Keep updates baseline
- **WHEN** a candidate passes all seven mechanisms with no regression and improves a scored metric
- **THEN** the ledger records `keep` with the measurements and the baseline JSON is updated to the new measured values

### Requirement: One run is bounded and deterministic
A run SHALL execute one fixed command over the seven mechanisms with a declared iteration/time budget and fixed seed; repeating the same candidate SHALL produce identical measurements and verdict. The run SHALL NOT loop indefinitely on failures and SHALL stop at the declared budget with a named incomplete state if exhausted.

#### Scenario: Repeatable verdict
- **WHEN** the same candidate is benchmarked twice with the same harness version and seed
- **THEN** the metric rows and keep/revert verdict are identical

#### Scenario: Budget exhausted
- **WHEN** the run reaches its declared budget before finishing every mechanism
- **THEN** it stops, reports the incomplete run by name, and records no `keep`

### Requirement: Findings are written to disk with numbers
Every run SHALL append its measured numbers and verdict to `JOURNAL.md`, and any open question, rejected path or settled fact SHALL be appended to `LEARNING.md` in the same session. No load-bearing result may exist only in chat. When the repo is shared with concurrent sessions, only the run's own lines of append-only files SHALL be staged and the result verified against the committed file.

#### Scenario: Run leaves its record
- **WHEN** a candidate run finishes with `keep` or `revert`
- **THEN** the journal entry cites the harness version, editable surface, per-mechanism numbers and verdict, and `LEARNING.md` records the settled or open finding

#### Scenario: Shared append-only file
- **WHEN** `JOURNAL.md` already contains unstaged lines from another session
- **THEN** the run stages only its own appended lines (`git add -p`) and verifies with `git show HEAD -- JOURNAL.md`
