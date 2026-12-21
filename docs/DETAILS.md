# BREAKFLOOR — breaking move workbench

Design a breaking move on a computer and read the forces it puts into a
3 × 3 force floor, before anyone takes the risk on the real deck.

**The idea** - author a move once, solve it into forces on a 3 × 3 deck, and
judge it with gates that can fail; the same solver reads real motion from a
clip.

**Today:** Gate 1 (Newton consistency) is computed; Gate 2 (muscle
feasibility) and Gate 3 (cohort match) are UNRUN. Forces come from authored
motion, so a PASS means the model is consistent with itself, not that a person
can do the move.

**How to read this**

- **1 minute** - the status line above and the three pictures in [What you see](#what-you-see); the gate is the product
- **5 minutes** - [Latest: multiview intake](#latest-multiview-intake), [What the numbers are, and are not](#what-the-numbers-are-and-are-not), [Choose your body](#choose-your-body)
- **Deeper** - [Rotation, and what a hinge will do](#rotation-and-what-a-hinge-will-do), [Motion](#motion), and [Docs](#docs) for every file and what it owns

The CAD half of the project (deck, tiles, cells, cameras, A1 sheets) is in
`../cad/`. This is the software half: an authored move becomes keyframes, the
keyframes become forces, and the forces become a verdict.

## Contents

- [What you see](#what-you-see)
- [Latest: multiview intake](#latest-multiview-intake)
- [Tech stack](#tech-stack)
- [Run it](#run-it)
- [Services / ports](#services--ports)
- [Frontend](#frontend)
- [System diagram](#system-diagram)
- [Choose your body](#choose-your-body)
- [Stand where the camera stood](#stand-where-the-camera-stood)
- [Bring a clip](#bring-a-clip)
- [What the numbers are, and are not](#what-the-numbers-are-and-are-not)
- [Rotation, and what a hinge will do](#rotation-and-what-a-hinge-will-do)
- [Motion](#motion)
- [Layout](#layout)
- [Docs](#docs)
- [Tests](#tests)
- [Licensing](#licensing)
- [Note](#note)

## What you see

![1](../images/SCR-20261221-eeia.png)

![2](../images/SCR-20261221-eekj.png)

![3](../images/SCR-20261221-eetr.png)

### The workbench, as designed

The studio surfaces as UI design studies (2026-12-08) in `docs/GUI/` — design,
not live captures.

![Studio: keyframe authoring, pose sliders, inspector, 3x3 force deck](GUI/1..jpeg)

![Pose editing over the 3x3 deck](GUI/3..jpeg)

![Force floor and rig: deck geometry, friction limits, CoP trace, cell loads](GUI/5..jpeg)

### The first move that moved

![Windmill skeleton, 2026-12-09](reports/2026-12-09-windmill-skeleton/windmill.gif)

Windmill, solved from the authored skeleton (2026-12-09).

### Multiview widget

Real captures of the Vue studio, 2026-12-18 (details below).

![Full rate: 8053 poses at 30 fps read from the npz, step 33 ms](reports/2026-12-18-multiview/widget-full-rate-30fps.png)

![Side elevation and a legible skeleton; one projector draws the stage and the phase strip](reports/2026-12-18-multiview/widget-side-view.png)

![Dancers a/b/c split by tracking continuity, with stature, symmetry and per-take checkpoints](reports/2026-12-18-multiview/widget-dancer-split.png)

![Take 1 loads on the same path, labelled "sync unresolved" - the pairing is not trusted](reports/2026-12-18-multiview/widget-take1-bundle.png)

## Latest: multiview intake

Two handheld phone views of a real take become one 3D skeleton. The room pose
is solved from matched joints, the lens starts from the EXIF prior, and every
reconstructed joint is scored by its epipolar residual against a **25 px
gate**. Take 2 ships as a 1 fps JSON bundle for the widget plus a full-rate
`npz` (8053 poses at 30 fps, 5.8 MB deflated) that the page reads directly
with the native `DecompressionStream` — no new dependency and no 51 MB of JSON
in the repo.

The widget splits a take into dancers a/b/c by tracking continuity, gauges
stature (baseline units until a camera baseline is entered), measures
left/right symmetry, and saves checkpoints per take. Full numbers, the error
budget and the traps live in `../z-docs/RESEARCH-MULTIVIEW.md`; how to capture and
read one take is `../z-docs/GUIDE-MULTIVIEW.md`.

**The honest state:** take sync is unresolved (audio and EXIF disagree; a
listen is the remaining check), so the bundle median sits above the gate in
these captures and the panel says *"not a measurement"*. The gate is the
product: it refuses to call that a 3D answer.

## Tech stack

Two halves, one repo: a **Python** physics core that owns the numbers, and a
**JS/TS** front end that shows them.

| Half | Language | What lives there |
|---|---|---|
| `../packages/bf/` | Python 3.12 (numpy, scipy) | rig, moves, solver, gates, vision lift, web export, `bf serve`, desktop `studio` (imgui) |
| `../apps/web/` | Vanilla JS + HTML/CSS + vendored Three.js | the static workbench (`index.html`); no build step |
| `../apps/studio/` | Vue 3 + TypeScript + Vite 8 | the studio UI (Three.js, xstate, Effect, Storybook) |
| `../apps/api-gateway/` | TypeScript on Bun + Hono | HTTP gateway on `8788`, proxies `/api/*` to `bf serve` |
| `../packages/contracts/` | TypeScript | shared record/move types |
| `../packages/ui-tokens/` | CSS | design tokens |

Python deps come from a venv (or the Nix flake: `nix develop` gives
`python312`, `uv`, `nodejs_22`); JS deps come from `pnpm` + `turbo` at the root.

## Run it

### Prereqs

- Python 3.12 with `numpy`, `scipy` (see `../packages/bf/pyproject.toml`)
- Optional: `pytest` for tests, `imgui-bundle`/`moderngl`/`glfw` for studio,
  `mujoco` for cross-check
- Node 22+ and `pnpm` for the JS/TS apps; `bun` for the api gateway

The scripts use whichever `python3` is active (pyenv, venv or system). If the
deps live in a separate environment, point `PYTHONPATH_EXTRA` at its
`site-packages`.

### Quick start (Vue studio, active)

```sh
make dev         # terminal 1: bf serve on http://127.0.0.1:8765 (core + /solve + /cmu- data)
pnpm dev:api     # terminal 2: api gateway on http://127.0.0.1:8788
pnpm dev:studio  # terminal 3: Vue studio on http://localhost:5173
```

Studio (`:5173`) is the active workbench. It proxies `/api` to `:8788` and
`/cmu-` to `:8765`; without backends it still renders from baked files.

### Legacy web workbench (`apps/web`, `:8765`)

```sh
make dev
# or: ./scripts/dev.sh
# open http://127.0.0.1:8765/
```

`make dev` runs `bf serve`: static `apps/web` + live `/solve`. Kept as
legacy/reference surface.

### JS/TS apps

```sh
pnpm install
pnpm dev         # turbo runs every app's dev (studio + api-gateway)
pnpm dev:studio  # Vue studio on http://localhost:5173
pnpm dev:api     # api gateway on http://localhost:8788
pnpm typecheck
pnpm test
```

### Other commands

```sh
make solve   # bake apps/web/records.json
make web     # static server only, no /solve
make test    # pytest packages/bf/tests -q
```

Equivalent raw commands:

```sh
PYTHONPATH=packages/bf/src \
  python3 -m bf serve --host 127.0.0.1 --port 8765 --dir apps/web

PYTHONPATH=packages/bf/src \
  python3 -m bf web --out apps/web/records.json
```

## Services / ports

| Port | Service | Started by | Purpose |
|---:|---|---|---|
| `8765` | `bf serve` (ThreadingHTTPServer) | `make dev`, `./scripts/dev.sh`, `bf serve` | Serves `../apps/web/` and live solve API |
| `8788` | api-gateway (Bun + Hono) | `pnpm dev:api` | `/health`, `/api/records/:id/gate1`, proxies `/api/*` to `:8765` |
| `5173` | studio (Vite) | `pnpm dev:studio` | **Active** Vue studio; proxies `/records.json` + `/api` → `:8788`, motion data → `:8765` |
| `6006` | Storybook | `pnpm --filter @breakfloor/studio storybook` | studio component stories |

### `bf serve` endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Liveness/solver info: `{"ok":true,"solver":"bf","moves":[...]}` |
| `GET` | `/solve?mass=&height=&floor=&speed=&moves=&combo=` | Solve selected moves/combo with subject params; returns `web-2` bundle JSON |
| `POST` | `/solve` (same query) + body `{"move": {...}}` | Solve custom authored move; returns `web-2` bundle JSON |
| `GET` | `/*` | Static files from `../apps/web/` (`index.html`, `records.json`, vendor JS, exports loaded by URL) |

No other HTTP services are defined by default. `bf studio` is a desktop
window, not a network service.

## Frontend

Two web surfaces share one Python core. **Active workbench: Vue studio
(`apps/studio`, `:5173`).**

- `../apps/studio/` — **active** Vue 3 + TypeScript studio (Vite, Three.js,
  xstate, Effect, Storybook). Dev server proxies `/api` to `:8788` and
  `/cmu-` to `:8765`.
- `../apps/web/` — legacy vanilla JS + HTML/CSS + vendored Three.js workbench
  (`index.html`, `vendor/three.module.js`), served by `bf serve` on `:8765`.
  No build step.

Vue studio is the surface for ongoing work (keyframe editor, timeline,
draggable handles, form validation, stateful panels); `apps/web` remains as
the legacy/static reference.

## System diagram

```mermaid
flowchart LR
  A[Author JSON / Move library / Imported motion] --> B[bf core\npackages/bf/src/bf\nrig · moves · solve · gates]
  B -->|bf solve/web/export-web| C[(Artifacts\ndata/records/*.npz\napps/web/records.json\n*.web.json / *.record.json)]
  B --> D[bf serve :8765]
  C --> E[Browser workbench\napps/web/index.html\nThree.js + vanilla JS]
  D -->|GET / static| E
  D -->|GET /health| E
  D -->|GET /solve| E
  D -->|POST /solve custom move| E
  E -->|Author: Load/Apply/Export move\nExport record| D
```

| Command | Does | Output |
|---|---|---|
| `bf moves list` | the six authored moves | table |
| `bf moves play <move>` | solve and print a coarse force trace | terminal |
| `bf solve <move\|all>` | solve one move or combo into a record | `data/records/*.npz` |
| `bf validate <file>` | check a record against contract v1 | exit 0 / non-zero |
| `bf report <file>` | provenance and gate verdicts for a record | terminal |
| `bf web` | solve every move plus the combo | `../apps/web/records.json` |
| `bf serve` | workbench on loopback **with live solving** | `http://127.0.0.1:8765` |
| `bf vision <motion.json>` | align imported camera motion to the deck and solve it | `data/records/vision-*.npz` |
| `bf liftbench` | score the 2D→3D lift against known 3D at stated cameras | terminal |
| `bf export-web <file>` | one record as browser JSON | `*.web.json` |
| `bf motion export <record>` | a record's animation alone, as a motion file | `*.motion.json` |
| `bf motion inspect <file>` | frames, fps, source, frame and licence | terminal |
| `bf brace motion <parquet>` | lift a BRACE segment into a motion file (dev only) | `data/motions/*.motion.json` |
| `bf studio` | the desktop workbench | window |

`bf serve` is the whole difference between a video and an instrument. The page
is static; `/solve` turns subject/floor/speed changes into physics. Bind is
loopback by default.

Without `bf serve`, the page works from any static server
(`python3 -m http.server -d apps/web`): mass/speed derive from baked records;
height/floor friction need the solver.

`?record=path/to/record.web.json` loads a different file; dropping one on the
stage does the same. A motion file (`bf motion export`, `bf brace motion`)
plays too: it carries the rig and the animation, and the force channel is
empty. **Export motion** writes whatever is loaded back out as a `motion-1`
file, so a move authored or solved in the page leaves it as animation alone.

## Choose your body

The subject is not a scale factor. Two sliders set it:

- **Height** rescales every segment, so the pelvis sits higher and a joint tip
  travels further per frame. That is why a solved record cannot be stretched to
  a taller dancer — the trajectory itself is different, and so are the forces.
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
belongs to the deck — a 205 cm dancer plants a hand on the same 904 mm deck as
a 175 cm dancer. Before that frame was fixed the CoP error grew 0.15 → 33.6 →
62.0 mm, which was a units bug, not physics. The move still fails, for support:
69–71 frames need a force with nothing on the deck.

The snap guard (120 mm per frame at 175 cm) scales with height for the same
reason: at 205 cm the limit is 140 mm, so a taller dancer is judged on the
motion rather than on a 1750 mm ruler.

## Stand where the camera stood

Every record carries `K`, `R` and `t`, and they are a real pinhole: three
tripods about 3.9 m out, aimed at 950 mm, right-handed with y down, holding the
whole deck and a 205 cm dancer inside 1920 × 1080. The **Camera** button puts
the viewport there, with the phone's horizontal field of view preserved when
the panel is not 16:9 — cropped, never stretched — and the force bars drawn
from that angle. That is the bridge between a clip and its physics: one
vantage, one lens.

## Bring a clip

`bf vision` takes posed joints, not pixels: it fits the floor plane the
contacts lie on, aligns it to the deck, scales the body to the subject's
stature and hands the trajectory to the same solver the authored moves use.
Posing a video is GVHMR plus SMPL-X, a licence-gated model download that lives
on the capture machine; without it `bf vision` says so and refuses the file
rather than inventing motion. The motion format and the alignment's own
quality numbers are in `openspec/specs/vision-import/spec.md`.

## What the numbers are, and are not

- **Gate 1 — Newton consistency.** Real, computed: the sum of floor forces
  equals `m(a_COM + g)`, the centre of pressure lands inside the loaded cells,
  no cell exceeds 5 BW, and the grip the move demands is compared with the
  floor's μ.
- **Gate 2 — human feasibility.** UNRUN. Needs an OpenSim Moco muscle solve.
- **Gate 3 — cohort match.** UNRUN. No normative breaking force dataset exists.

Forces are derived from authored motion. A PASS means the model is consistent
with itself, not that a person can perform the move. The UI labels the source
`authored` on every screen.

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
7.81, Windmill 11.04, Flare 11.97, Airflare 12.42. Windmill carries 10.98 of
its 11.04 about the vertical.

**The honest gap.** The record's floor forces are all vertical, and a vertical
force at an offset produces `(dy·Fz, −dx·Fz, 0)` about the COM: it can tip the
body and can never spin it. Windmill needs `40.3 N·m` about the vertical; the
record supplies `0.0000 N·m`. That is not hidden — it is the reason the spin
account exists, and closing it needs a horizontal (friction) reaction in the
record.

You can see all of it: the H vector stands at the centre of mass with its
length against the trial's peak, the `H_z` trace runs under the gate panel with
a playhead, and the panel lists the hinge maxima, `|H|`/`H_z`, spin needed
versus supplied, and the tipping moment.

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

Closure is built, not assumed. The IK bend direction is carried across frames
by parallel transport, which returns rotated after a full cycle; that residual
rotation is measured and spread across the move, so the elbow or knee lands on
its starting configuration while the hand or foot target is untouched. Bounded
channels (target blend, floor height) use a monotone limiter so a clamp cannot
put a corner at the seam. A move that still misses either tolerance is
reported `open` and differentiated with open ends — a combo is always open,
because its end really is not its start.

## Layout

Opinionated: product code in `apps/` + `packages/`, generated/solved
artifacts in `data/` and `../apps/web/records.json`, specs/docs in `openspec/` +
`docs/`, scripts at root.

| Path | Role |
|---|---|
| `../apps/web/` | Static Three.js workbench (`index.html`), vendored `vendor/three.module.js`, baked `records.json` |
| `../apps/studio/` | Vue 3 + TS studio (Vite), Storybook stories in `src/stories/`, headless checks in `../scripts/*.check.ts` |
| `../apps/api-gateway/` | Bun + Hono HTTP gateway in front of `bf serve` |
| `../packages/bf/src/bf/` | Python core: `rig.py` body, `moves.py` authored keyframes, `solve.py` solver, `gates.py` verdicts, `serve.py` live HTTP, `webexport.py` bundle, `depth.py`/`reference.py` 2D→3D reference |
| `../packages/contracts/` | Shared TS types for records and moves |
| `../packages/ui-tokens/` | Design tokens (CSS) |
| `../packages/bf/tests/` | bf contract/physics regression tests |
| `../scripts/` | Dev entrypoints: `dev.sh`, `web.sh`, `solve.sh`, `test.sh` |
| `data/records/` | Solved `.npz` records — source-of-truth contract artifacts |
| `openspec/specs/` | Capability specs; `openspec/changes/` for active/archived change records |
| `docs/` | Blueprints, mocks, screenshots, research notes |
| `../cad/` | FreeCAD deck/CAD models and drawing generation |
| `Makefile` | Canonical local commands (`dev/web/solve/test`) |
| `package.json`, `turbo.json`, `pnpm-workspace.yaml` | JS/TS workspace: `pnpm` + `turbo` |
| `flake.nix` | Nix dev shell (`python312`, `uv`, `nodejs_22`) |
| `JOURNAL.md` | Why, append-only |
| `DOCS.md` | Developer board |

## Docs

| File | Role |
|---|---|
| `README.md` | what it is (this file) |
| `ARCHITECTURE.md` | the system picture |
| `../z-docs/ONBOARDING.md` | what the project is and how to work on it |
| `../z-docs/PRINCIPLES.md` | the ruling principles |
| `../z-docs/DIRECTIONS.md` | directions and bottleneck audit |
| `../z-docs/GUIDE-MULTIVIEW.md` | capture a two-view take and read the widget |
| `../z-docs/RESEARCH-MULTIVIEW.md` | measured state of the multiview reconstruction |
| `../z-docs/RESEARCH-2D3D.md` | the 2D → 3D pipeline |
| `../z-docs/modeler.md` | modeler scope (locked 2026-12-16) |
| `../z-docs/animation-tooling-research.md` | animation prior art |
| `../z-docs/LICENSING.md` | licensing terms and how a source tag travels |
| `../z-docs/{interface,orchestration,core,persistence,environment}.md` | layer learning logs |
| `JOURNAL.md` | append-only why |
| `DOCS.md` | developer board |
| `openspec/specs/` | capability specs |

Reports live under `docs/reports/`:

- `2026-12-07-status/breakfloor-status.pdf` — project status, 4 pages, with screenshots
- `2026-12-09-windmill-skeleton/` — the windmill gif/mp4
- `2026-12-18-multiview/multiview-reconstruction.pdf` — the multiview write-up, plus the widget captures above

## Tests

```sh
# Python core (needs a venv with pytest; 148 tests, ~6.5 min)
PYTHONPATH=packages/bf/src .venv/bin/python -m pytest packages/bf/tests -q
# JS/TS
pnpm test                          # turbo: every app
node --test apps/studio/test/analytics2d.test.ts
```

The Python suite covers the record contract, IK bone lengths, reachability,
continuity, support and free flight, CoP, determinism, web export, gate
semantics, loop-seam closure, the 2D/3D lift and its benchmark, motion files,
AIST/BVH import, the prior, and `bf serve`.

## Licensing

This project's own work ships as-is. BRACE-derived motion is different: BRACE
is S-Lab 1.0 **non-commercial**, so a motion file lifted from it may be used
for research and study only, and commercial use needs a licence from the
BRACE authors. The full terms and how the tag travels with a file:
`../z-docs/LICENSING.md`.

## Note

1. It started finally moving like breakdance on December 8th, 2026!
- the fix was to use 3D data, and yeah 2D -> 3D is pretty scary non-sense... unless there's high quality stuff
