## ADDED Requirements

### Requirement: Sandbox physics controls expose mode, assist, stiffness, and ballistic flight state
Inside the `Plate` tab when connected to `bf serve`, the viewer SHALL expose `Solver mode` (`Projected` / `MuJoCo Sim`), `Assist %` (`0–100%`), and `Stiffness kp` controls, and SHALL display an `AIRBORNE · BALLISTIC` indicator on `StageViewport` during valid zero-contact parabolic intervals. Any `assist_pct > 0` solve SHALL visibly lock Gate 1 to `FAIL` naming the active assist percentage.

#### Scenario: Assisted solve in Plate tab locks Gate 1
- **WHEN** `Solver mode` is set to `MuJoCo Sim` and `Assist %` is dragged to `35 %`
- **THEN** `bf serve` re-solves and the `Plate` tab displays `FAIL` with the active `35%` assist notice
