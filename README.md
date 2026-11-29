# BREAKFLOOR — breaking move workbench

Design a breaking move on a computer and read the forces it puts into a
3 × 3 force floor, before anyone takes the risk on the real deck.

The CAD half of the project (deck, tiles, cells, cameras, A1 sheets) is in
`cad/`. This is the software half: an authored move becomes keyframes, the
keyframes become forces, and the forces become a verdict.

## Run it

Python 3.12 with the `bf` package installed from `packages/bf`:

```sh
pip install -e packages/bf[studio,physics]
```

| Command | Does | Output |
|---|---|---|
| `bf moves list` | the six authored moves | table |
| `bf moves play <move>` | solve and print a coarse force trace | terminal |
| `bf solve <move\|all>` | solve one move or combo into a record | `data/records/*.npz` |
| `bf validate <file>` | check a record against contract v1 | exit 0 / non-zero |
| `bf report <file>` | provenance and gate verdicts for a record | terminal |
| `bf web` | solve every move plus the combo | `apps/web/records.json` |
| `bf serve` | workbench on loopback **with live solving** | `http://127.0.0.1:8765` |
| `bf vision <motion.json>` | align imported camera motion to the deck and solve it | `data/records/vision-*.npz` |
| `bf export-web <file>` | one record as browser JSON | `*.web.json` |
| `bf studio` | the desktop workbench | window |

Run the workbench with a real subject:

```sh
bf web       # bake the seven records once
bf serve     # serve them and answer /solve for any body
open http://127.0.0.1:8765/
```

`bf serve` is the whole difference between a video and an instrument. The page
itself is a static site; the endpoint is what turns the height, mass, floor and
speed sliders into a physics solve instead of a redraw. Bind is loopback by
default — this is a local workbench, not a service.

Without it, the same page still works from any static server (`python3 -m
http.server -d apps/web`): mass and speed are then derived exactly from the
baked 70 kg record, and the panel says so. Height and floor friction need the
solver, because height changes the trajectory and friction changes the verdict.

`?record=path/to/record.web.json` loads a different file; dropping one on the
stage does the same.

## Choose your body

The subject is not a scale factor. Two sliders set it:

- **Height** rescales every segment, so the pelvis sits higher and a joint tip
travels further per frame. That is why a solved record cannot be stretched to a
taller dancer — the trajectory itself is different, and so are the forces.
- **Mass** scales every force exactly (`F = m(a + g)`), which is why the derived
  mode is honest for mass alone.

| Body | Windmill peak | grip needed | verdict |
|---|---|---|---|
| 175 cm / 70 kg | 0.477 BW | μ 0.256 | FAIL — 69 unsupported frames |
| 192 cm / 95 kg | 0.477 BW | μ 0.279 | FAIL — 69 unsupported frames |
| 205 cm / 80 kg | 0.476 BW | μ 0.298 | FAIL — 71 unsupported frames |

The same authored Windmill gets harder as the body grows: the centre of mass
travels further through the same beat, so it needs more grip. That is a result,
not a setting. Two things do *not* change with the body any more: the peak cell
load and the CoP error (0.15 mm at every height), because a ground contact
belongs to the deck — a 205 cm dancer plants a hand on the same 904 mm deck as a
175 cm dancer. Before that frame was fixed the CoP error grew 0.15 → 33.6 → 62.0
mm, which was a units bug, not physics. The move still fails, for support: 69–71
frames need a force with nothing on the deck.

The snap guard (120 mm per frame at 175 cm) scales with height for the same
reason: at 205 cm the limit is 140 mm, so a taller dancer is judged on the motion
rather than on a 1750 mm ruler.

## Stand where the camera stood

Every record carries `K`, `R` and `t`, and they are a real pinhole: three
tripods about 3.9 m out, aimed at 950 mm, right-handed with y down, holding the
whole deck and a 205 cm dancer inside 1920 × 1080. The **Camera** button puts the
viewport there, with the phone's horizontal field of view preserved when the
panel is not 16:9 — cropped, never stretched — and the force bars drawn from that
angle. That is the bridge between a clip and its physics: one vantage, one lens.

## Bring a clip

`bf vision` takes posed joints, not pixels: it fits the floor plane the contacts
lie on, aligns it to the deck, scales the body to the subject's stature and hands
the trajectory to the same solver the authored moves use. Posing a video is
GVHMR plus SMPL-X, a licence-gated model download that lives on the capture
machine; without it `bf vision` says so and refuses the file rather than
inventing motion. The motion format and the alignment's own quality numbers are
in `openspec/specs/vision-import/spec.md`.

## What the numbers are, and are not

## Rotation, and what a hinge will do

Force is half the story in breaking; the other half is angular momentum. Both
are now in the record, and both are visible while the move plays.

**Hinges.** Flexion is measured every frame as the supplement of the interior
angle, so a straight limb reads `0`, and compared with anatomical stops:

| Hinge | Range | Why that number |
|---|---|---|
| Elbow | 0–150° | the anatomical stop; it does not bend backwards |
| Knee | 0–160° | the *passive* stop — a calf presses closer to a thigh than a knee can lift the shank |

Hips are deliberately not limited: they are ball joints, and breaking uses
extension past straight. The authored library sits inside both stops (worst
elbow 120.1°, worst knee 151.7°, no hyperextension), and a pose that folds a
hinge past one fails Gate 1 by name.

**Angular momentum.** `H = Σ m (r − com) × v` about the centre of mass, in
`kg·m²/s`, per frame. Peaks at 70 kg: Toprock 0.58, Six-step 4.28, Chair freeze
7.81, Windmill 11.04, Flare 11.97, Airflare 12.42. Windmill carries 10.98 of its
11.04 about the vertical.

**The honest gap.** The record's floor forces are all vertical, and a vertical
force at an offset produces `(dy·Fz, −dx·Fz, 0)` about the COM: it can tip the
body and can never spin it. Windmill needs `40.3 N·m` about the vertical; the
record supplies `0.0000 N·m`. That is not hidden — it is the reason the spin
account exists, and closing it needs a horizontal (friction) reaction in the
record.

You can see all of it: the H vector stands at the centre of mass with its length
against the trial's peak, the `H_z` trace runs under the gate panel with a
playhead, and the panel lists the hinge maxima, `|H|`/`H_z`, spin needed versus
supplied, and the tipping moment.

- **Gate 1 — Newton consistency.** Real, computed: the sum of floor forces
  equals `m(a_COM + g)`, the centre of pressure lands inside the loaded cells,
  no cell exceeds 5 BW, and the grip the move demands is compared with the
  floor's μ.
- **Gate 2 — human feasibility.** UNRUN. Needs an OpenSim Moco muscle solve.
- **Gate 3 — cohort match.** UNRUN. No normative breaking force dataset exists.

Forces are derived from authored motion. A PASS means the model is consistent
with itself, not that a person can perform the move. The UI labels the source
`authored` on every screen.

## Motion

A move is a handful of intentions over time. Poses are joined with a C1 cubic
Hermite fit through the authored keys, so velocity carries through a key
instead of stopping at it. The solver differentiates that trajectory, so the
motion curve *is* the force curve: a kink is a spike.

### The loop seam

A cyclic move must return to its own first frame in **pose and velocity**, or
the wrap is a place where the solver can invent force. Two numbers decide it,
both recorded in every trial:

| Measure | Tolerance |
|---|---|
| Pose gap, worst joint, last frame vs first | ≤ 1.0 mm |
| Velocity gap, step into the seam vs step out | ≤ 500 mm/s at 60 fps (30 m/s²) |

Closure is built, not assumed. The IK bend direction is carried across frames by
parallel transport, which returns rotated after a full cycle; that residual
rotation is measured and spread across the move, so the elbow or knee lands on
its starting configuration while the hand or foot target is untouched. Bounded
channels (target blend, floor height) use a monotone limiter so a clamp cannot
put a corner at the seam. A move that still misses either tolerance is reported
`open` and differentiated with open ends — a combo is always open, because its
end really is not its start.

## Layout

| Path | Role |
|---|---|
| `packages/bf/` | the whole core: record, rig, moves, solver, gates, studio |
| `apps/web/` | static Three.js workbench, vendored three.js, solved bundle |
| `data/records/` | solved `.npz` records — the contract everything shares |
| `openspec/` | capability specs and the change record |
| `docs/` | onboarding, blueprint, mock and screenshot history |
| `cad/` | FreeCAD models, TechDraw pages, generation scripts |
| `JOURNAL.md` | why, append-only |
| `DOCS.md` | developer's board |

## Tests

```sh
python3.12 -m pytest packages/bf/tests -q
```

22 tests: record contract, IK bone lengths, reachability, continuity, static
support, free flight, CoP on a single cell, determinism, web export, gate
semantics, measured loop-seam closure in pose and velocity, that the wrap is
not the worst frame of a record, that an open move stays open, and that the snap
limit scales with the body so one motion gets one verdict at 150/175/205 cm.
