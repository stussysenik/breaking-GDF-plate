# ONBOARDING — what this project is and how to work on it

Role: newcomer brief. Read this before `IDEA.md`, `IDEA2.md` or any code.
Written 2026-11-29. Facts here are the current state; `JOURNAL.md` is the record of why.

---

## 1. The project in plain words

We are building a **breaking-move design workbench**.

A breakdancer has moves — Toprock, Six-step, Chair freeze, Windmill, Flare,
Airflare. A "breaking move" is a sequence of body positions where the hands
and feet hit the floor hard and fast.

Today nobody can design such a move on a computer and know whether a real
force floor could measure it, whether a human could perform it, or whether its
forces look like a real breaker's. You build the floor, put a dancer on it, and
find out. That is slow and expensive.

This project does that work **virtually first**. You author a move on a screen,
scrub through it, and read forces, balance point and pass/fail verdicts live.
Hardware comes later, and its job is to validate what the simulation said.

The current artifact is a browser mock:
`docs/mocks/2026-11-29-break-workbench/mock.html`. Open it directly in Chrome.
It is the exact layout we intend to build in production — not a drawing of one.

---

## 2. The physical thing being modelled

A **3×3 force floor**: a square deck, 904 × 904 mm, split into 9 tiles.

- Tile pitch: 300 mm. Each tile is 300 × 300 mm
- 36 load cells total — 4 per tile
- Cell position: tile centre ± 85 mm in each direction
- Three iPhones on tripods record the dancer from different angles
- The phones have no hardware genlock; sync is an optical cue plus keypoint
  cross-correlation with a stated residual. Never call it genlock
  (`JOURNAL.md`, 2026-11-26)

The completed CAD model lives in `cad/` with six models and eight A1 TechDraw
pages. Open `cad/README.md` for that half of the project. This brief is about
the software half.

---

## 3. The problem we are solving

Three questions, one per gate:

1. **Can the floor hold it?** Do the measured forces add up to what Newton's
   law requires? Is the balance point inside the loaded area? Does any single
   cell stay under the safe limit?
2. **Can a human do it?** Are the joint angles, speeds and muscle loads inside
   what a person can produce?
3. **Does it look like breaking?** Do the forces match real breakers, not just
   a plausible animation?

Gate 1 is computable now from physics. Gate 2 needs an muscle-optimization
solver. Gate 3 needs real breaking force data, which **does not exist yet** —
no public normative breaking force dataset was found. That is an honest gap,
not something to paper over.

We simulate before building hardware because instrument validation must come
before athlete simulation. A floor we cannot trust cannot validate a dancer.

---

## 4. What this is not

Three nearby ideas that are explicitly out of scope:

- **Not a CAD viewer.** The deck geometry is already made in FreeCAD. The
  workbench is about movement and force, not bolt placement
- **Not a pose-animation toy.** The figure is a rig driven by design handles
  and solved joints, not a sprite you slide around
- **Not a normative dataset.** Simulation cannot tell us what real breakers
  do. Only measured humans can

---

## 5. Vocabulary

| Word | Meaning here |
|---|---|
| Move | One authored breaking action, defined by pelvis position, body tilt, yaw, hand targets and foot targets |
| Combo | An ordered list of moves |
| Rig | A 25-joint stick body. Joints are solved from the move's targets with two-bone IK |
| IK | Inverse kinematics — given where a hand must go, solve where the elbow and shoulder are |
| CoP | Centre of pressure — the single point where the total floor force acts |
| BW | Bodyweight. 1 BW = mass × 9.81 N. Forces are often shown in BW so they are comparable across people |
| Cell | One of the 36 load sensors |
| Tile | One of the 9 floor squares, each holding 4 cells |
| Trial | One recorded performance: forces and body joints for every frame |
| Gate | A pass/fail check on a trial. Three of them |
| UNRUN | A gate with no result yet. Grey in the UI. Never shown as PASS |

---

## 6. The trial record — the one contract everything shares

Every package reads and writes the same record. This is the load-bearing
decision; if it changes, everything changes.

```
force      [T, 9, 4]   T frames, 9 tiles, 4 force values per tile per frame
                       sampled at 1 kHz, downsampled to 60 Hz for storage
keypoints  [T, 25, 3]  T frames, 25 body joints, x/y/z in mm
camera     K, R, t     intrinsics, rotation, translation for each of 3 phones
cue        index       frame of the optical sync cue
subject    params      mass, height and other body parameters
```

`T` is the number of frames. A 2-second move at 60 Hz has `T = 120`.

The exact meaning and order of the 4 force channels must be pinned in P0
(`packages/schema`) before any hardware is wired. Do not guess from the shape.

Why one contract matters: the mocap package writes keypoints, the physics
package writes force, the editor reads both, and the web app renders both.
One shape means no translation layer between phases.

### The loop seam

Five of the six authored moves return to their starting pose, which makes them
loopable. A loop is only safe if the wrap is continuous in **pose and
velocity**, so the record carries both measurements plus the tolerances they are
judged against: pose gap ≤ 1.0 mm per joint, velocity gap ≤ 500 mm/s at 60 fps.
`meta["loop"]` is `true` only when both pass. Everything else — every combo —
reports `false` and is differentiated with open ends. This matters because the
seam is the one place a wrong assumption turns into a force nobody produced.

---

## 7. The three gates in detail

### Gate 1 — Newton consistency (live now)

Checks three things on every frame:

- **Force balance:** `ΣF = m(a_COM + g)` — the sum of floor forces must equal
  body mass times centre-of-mass acceleration plus gravity
- **CoP inside the loaded hull:** the balance point must fall within the
  convex hull of the cells actually carrying load
- **Headroom:** no cell may exceed 5 BW

The mock reports a ΣF residual in percent, a CoP error in mm, and a peak cell
load in BW. It shows PASS or FAIL from those numbers. The numbers are
synthetic in the mock; the *check* is real and will run on simulated force
later.

### Gate 2 — Human feasibility (UNRUN)

Uses OpenSim 4.6 Moco to ask whether the joint angles, joint rates and muscle
activations are achievable by a person. A move can satisfy Newton's law and
still be impossible for a human. This gate catches that.

### Gate 3 — Cohort match (UNRUN)

Compares the trial's force pattern against recorded real breakers. It cannot
run until a cohort dataset exists. Until then the UI shows UNRUN, never a
guess.

---

## 8. The mock — what works and what is fake

Open `docs/mocks/2026-11-29-break-workbench/mock.html` in Chrome. No install,
no server, no dependencies. Delete the folder to undo it.

**Real by design**

- The layout: 60% stage / 30% controls / 10% state
- The five perspectives, all re-projecting one record
- The trial contract and gate semantics
- The interaction model — move picking, transport, scrubbing, sliders, tile select

**Fake by design**

- The force numbers. They come from a synthetic inverse-square distribution
  around the CoP, not from MuJoCo or a real plate
- The moves. Six authored curves, not captured mocap
- Gates 2 and 3. Grey and labelled UNRUN

The fake parts are allowed in a mock. Presenting them as validated results
would not be.

---

## 9. How a user interacts with the workbench

Before any move is chosen, the workbench asks *whose* move it is. Height and
mass are the body, floor μ is the surface, speed is the tempo. With `bf serve`
running, each change is a real physics solve: the trajectory is rebuilt for the
new limb lengths and the forces follow. Without it, the page says so and only
mass and speed stay exact, because they are the two things a scale factor can
honestly produce.

What changes with the body and what does not is a design decision, not an
accident. Limb lengths, pelvis height and any airborne reach scale; a **ground
contact does not**, because a 205 cm dancer plants a hand on the same 904 mm deck
as a 175 cm one. That is why the CoP error is 0.15 mm at every height while the
grip demand still rises (0.256 → 0.298) — the taller body travels further through
the same beat.


Step by step, at 1440 × 900:

1. **Open** `mock.html`. It starts on Chair freeze, Track view, playing
2. **Pick a move** from the MOVE LIBRARY table on the right. One click loads
   its pose curve, resets time and clears motion trails
3. **Build a combo** with Add move. Chips appear in the COMBO row; click a
   chip to remove it
4. **Transport** — Pause/Play toggles motion, Step advances 2% of the move,
   Reset returns to frame 0
5. **Scrub** with the bottom slider. Scrubbing pauses playback and jumps to
   that point in the move
6. **Switch view** with the six header buttons:
   - Track — 3/4 oblique motion view, joints and trails
   - Front — front elevation, orthographic
   - Side — side elevation, orthographic
   - Plan — contact map on the 3×3 plate
   - Force — tile load in BW per tile
   - Camera — the record's own camera: `t` as position, `−R[2]` as view direction,
     `−R[1]` as up, fov from `K[0][0]`, horizontal framing preserved when the panel
     is not 16:9 (cropped, never stretched). This is the view a clip was shot from
7. **Change subject** with Mass (40–110 kg) and Speed (0.25–2.00×). Forces
   update live; speed changes playback rate
8. **Select a tile** in the TILE LOAD grid. The matching tile highlights
9. **Read gates** — Gate 1 shows PASS/FAIL with residual, CoP error and peak
   cell load. Gates 2 and 3 stay UNRUN
10. **Toggle Dark** in the header. Dark is a variant proved against the light base

Switching views never changes the pose underneath. Only the camera changes.

---

## 10. What the user gets out

Two outputs, plus a verdict:

- **A visual combo** — the authored move sequence, scrubable in any of the
  five views. This is what a choreographer or coach would look at
- **A trial record** — the `.npz` file described in §6. This is what hardware
  validation and later analysis consume
- **Gate verdicts** — PASS / FAIL / UNRUN for each of the three gates, with
  the numbers behind Gate 1

Later, each package gets a command so the outputs can be produced headlessly:
`bf validate`, `bf moves list`, `bf moves play`, `bf solve`, `bf studio`,
`bf report`.

---

## 11. How we build it — six packages, six phases

Every phase ends in a runnable command. No phase produces dead scaffolding.

| Phase | Package | Ships | Command |
|---|---|---|---|
| P0 | `packages/schema` | Trial record + property tests for ΣF, CoP-in-hull, ≤5 BW/cell | `bf validate trial.npz` |
| P1 | `packages/mocap` | CMU subject 85 and K1 Break retargeted to `[T,25,3]` | `bf moves list`, `bf moves play` |
| P2 | `packages/physics` | MuJoCo plate, `mj_inverse`, contact → 9 cells, Gate 1 | `bf solve <move>` |
| P3 | `packages/editor` | Dear ImGui panels, timeline, plots, one-step undo | `bf studio` |
| P4 | `apps/web` | Three.js viewer, timeline and plots, static deploy | static deploy |
| P5 | `packages/muscles` | OpenSim Moco Gate 2, FreeCAD FEM, report | `bf report <trial>` |

Order: P0 → P1 → P2 → P3/P4 → P5. Headless first, surface second, proof last.

Three new top-level folders are proposed but **not created**:
`packages/`, `apps/`, `data/`. `cad/`, `docs/`, `IDEA*.md`, `JOURNAL.md` and
`DOCS.md` stay where they are. Creating those folders needs owner approval.

`data/` holds manifests and provenance only. Binary mocap clips are fetched on
demand, never committed.

---

## 12. The stack, with exact names

Installed and verified on this machine:

- Python 3.12.1, numpy 2.2.6, jax 0.7.0
- scipy, matplotlib, pandas — already present
- FreeCAD 1.1.4 headless at
  `/Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd`

To install when the matching phase starts:

- `pip install mujoco` — `mj_inverse` recovers applied and contact forces from
  qpos/qvel/qacc; `mj_contactForce` gives the 6D wrench;
  `mj_compareFwdInv` checks accuracy. Soft contacts keep the inverse well-defined
- `pip install opensim` — official since 4.6, Python 3.11–3.13 and numpy ≥ 2.1.
  Includes Moco via `MocoCasADiSolver`. Local versions qualify
- `pip install imgui-bundle` — Dear ImGui + ImPlot + ImPlot3D + ImGuizmo +
  node editor in Python. `immapp.run(gui, with_implot=True,
  with_node_editor=True)` owns the window and loop

Motion sources researched, not yet downloaded:

- CMU Graphics Lab subject 85: 15 breakdance trials — FancyFootWork,
  HandStandKicks, Helicopter, BreakSequencewithFlips — at 120 Hz in
  `.amc`/`.c3d`/`.bvh`
- K1 Dances: 1046 AIST++ dance NPZs including Break style, `qpos` T×29 at
  60 fps, built for MuJoCo

ImPlot is real-time, not publication export. Keep matplotlib for figures.
Enable 32-bit ImGui indices before drawing heatmaps.

---

## 13. Honest limits — read before making a claim

- No normative breaking force dataset exists. Gate 3 cannot be satisfied by
  simulation. Say UNRUN
- CMU and SFU mocap are research-use. AIST++/K1 commercial use is subject to
  AIST terms. Check licensing before any clinic or studio sale
- Mocap c3d files carry markers, not plate forces. Gate 1 comes from
  simulation, not from a breaker
- Full MuJoCo-in-browser is unverified. The web app is a thin consumer of
  precomputed records; heavy solves stay native
- `bf vision` starts from **posed joints**, not video. GVHMR + SMPL-X extraction
  is a licence-gated model download that is not vendored here; the command says
  so and refuses a clip. What is verified is the deterministic half: floor-plane
  alignment, stature scaling, and the shared solver
- The record's three cameras are a stated stand-in rig, not a measurement of any
  real room. The pinhole model is exact; where we put the tripods is a choice
- **The spin account has a known hole, and it is measured.** Every recorded
  force is vertical, so the record can account for tipping and cannot account
  for spin about the vertical: Windmill needs 40.3 N·m there and the record
  supplies 0.0000 N·m. The `H_z` curve is therefore an observation of the
  motion, not a validation of the force model. Closing it needs a horizontal
  friction reaction per contact
- Hinge limits (elbow 0–150°, knee 0–160° passive) are anatomy, not athlete
  judgement. Hips are not limited because breaking legitimately extends past
  straight; do not add a hip cap without a source for it
- FEM, modal, ASTM E74 calibration and reference-plate validation on the CAD
  side remain unrun. The A1 sheets say so
- No push, PR or reviewer reply without explicit owner authorization in that turn
- EAS builds and other credit-spending cloud jobs need an announcement and a wait

---

## 14. Where things live

| Path | Role |
|---|---|
| `IDEA.md` | Original prompts and research history — owner kept, hands off |
| `IDEA2.md`, `IDEA2.nmd` | Physics stack synthesis and trial contract — owner kept, hands off |
| `JOURNAL.md` | Why. Append-only, dated |
| `DOCS.md` | Developer's board — active state and task ledger |
| `z-docs/ONBOARDING.md` | This brief |
| `docs/blueprint/` | BOM, design constraints, engineering sheets |
| `docs/mocks/2026-11-29-break-workbench/` | The workbench mock, its design record and five screenshots |
| `cad/` | FreeCAD models, A1 pages, generation and check scripts |

---

## 15. The one thing to do next

Approve or revise `docs/mocks/2026-11-29-break-workbench/mock.html`.

On approval, it becomes `packages/editor` with the same layout and view
contract, and P0 `packages/schema` is written into the ledger and built first.
Until then the mock stays throwaway and no new top-level folders are created.
