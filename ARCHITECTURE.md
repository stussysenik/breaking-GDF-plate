# ARCHITECTURE.md

The system picture. Living view: rewritten in place, the journal keeps the history.
Diagram vocabulary: Appendix A (M01-M08) of the rules file.

## Map

```
                            browser
                               │
                :5173          │          :8765            :8788
        ┌──────────────────────┼──────────────────┐
        ▼                      ▼                  │
┌───────────────┐      ┌───────────────┐          │
│  apps/studio  │      │  apps/web     │          │
│  Vue 3 + Vite │      │  vanilla JS   │          │
│        :5173  │      │  served by    │          │
│  /api/*  ─────┼──┐   │  bf serve     │          │
│  /cmu-*  ─────┼──┼──▶└───────┬───────┘          │
└───────────────┘  │          │                  │
                   ▼          │                  │
            ┌────────────┐    │                  │
            │api-gateway │    │                  │
            │ Bun + Hono │    │                  │
            │    :8788   │    │                  │
            └──────┬─────┘    │                  │
                   │ /api/*   │                  │
                   └──────────┴──▶ packages/bf (Python core)
                                    rig · moves · solve · gates
                                    vision · powermove · export
                                          │ reads
                          data/mechanisms · data/records · data/mocap
```

## Components

- `packages/bf` - Python 3.12 physics core (numpy/scipy): owns every number, the CLI, `bf serve` and the desktop studio.
- `packages/bf/src/bf/solve.py` + `physics_solve.py` - authored move to keyframes to forces to the gate verdict.
- `packages/bf/src/bf/gates.py` - the pass/fail gates that judge a solved move.
- `packages/bf/src/bf/powermove.py` - generic expander: `data/mechanisms/<move>.json` becomes a move, no per-move branch.
- `packages/bf/src/bf/{vision,lift,lift3d,brace,bvh,aist,depth,reference}.py` - real-motion intake: mocap/BVH/BRACE read, 2D to 3D lifting, alignment, constraint-resolved reference.
- `packages/bf/src/bf/{mjcf,mujoco_check}.py` - MuJoCo cross-check of the solver's answer.
- `packages/bf/src/bf/webexport.py` - bakes records into `apps/web/records.json`.
- `apps/studio` - Vue 3 + TypeScript + Vite 8 workbench: `engine/` (pure logic), `machines/` (xstate), `components/`, `routes/`, `stories/`.
- `apps/web` - legacy static workbench, no build step, served by `bf serve`.
- `apps/api-gateway` - TypeScript on Bun + Hono, `:8788`, proxies `/api/*` to `bf serve`.
- `packages/contracts` - TypeScript types shared across the JS apps (records, gates, rig, contacts).
- `packages/ui-tokens` - CSS design tokens for the JS surfaces.
- `cad/` - FreeCAD deck/vision-rig sources, A1 sheets, STEP exports and baseline checkers.
- `data/` - mechanisms (move JSON), records (npz), mocap sources.
- `openspec/` - change ledger: proposals, designs and task lists.
- `z-docs/` - repo-wide docs and the five layer learning logs.
- `.agents/skills/` - project skills (physics-honest-gating, lifting-2d-to-3d-motion, stack-discipline).
