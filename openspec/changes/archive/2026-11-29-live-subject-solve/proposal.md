## Why

The workbench could only show a 70 kg, 175 cm dancer. The mass slider was honest
(a ground reaction scales exactly with mass) but height was not: segment lengths
change the trajectory itself, so no scale factor can produce a 2 m dancer from a
175 cm record. Anyone who is not 175 cm was looking at someone else's physics.

## What Changes

- `bf serve` gains a loopback `/solve` endpoint that re-solves the requested
  moves for any mass, height, floor friction and speed, and returns the same
  `web-2` bundle the static build writes. Cached per input set.
- The workbench gets a Subject panel: height, mass, floor μ, speed, and presets,
  with BMI, bodyweight and segment scale shown next to them.
- The panel says which mode it is in. With `bf serve` it is a real solve; opened
  as a static file only mass and speed are derived, and height and floor say so.
- A combo builder: `+` appends a move, chips can be removed, and the combo is
  solved for the current body, so "any move" includes sequences nobody authored.
- The snap guard becomes a speed, so its limit scales with the subject's height
  (120 mm at 1750 mm). A taller dancer is judged on the motion, not the ruler.

## Impact

- Affected specs: `move-solver` (subject parameters), `web-viewer` (live subject).
- Affected code: `bf/gates.py`, `bf/solve.py`, `bf/serve.py` (new), `bf/webexport.py`
  (bundle payload split out), `bf/cli.py` (`bf serve`), `apps/web/index.html`.
- The static bundle is unchanged and still works offline: no hosting change, no
  new dependency, no cloud service. `bf serve` is loopback-only by default.
