## Why

IDEA7 reorients the product around a dancer-first authoring loop: pose a human-proportioned figure, sketch keyframe by keyframe, play it back immediately, and only then ask physics for its opinion. The legacy workbench (`apps/web/index.html`, ~4000 lines) couples sketching to the full solver, and the Python core already owns kinematics, MuJoCo inverse dynamics, force-plate math and record serialization. This change builds the thin Vue studio that consumes those outputs honestly, while `apps/web` + `bf serve` stay working during the migration.

## What Changes

- **Monorepo scaffold (`apps/studio`, `apps/api-gateway`, `packages/contracts`, `packages/ui-tokens`)**: pnpm workspaces + Turborepo; Vite + Vue studio with Vue DevTools; Hono/Bun gateway on `8788` proxying to `bf serve` on `8765`; shared `Bundle`/`Record`/`Gate` types; Style Dictionary Carbon/Vercel light/dark tokens feeding Storybook.
- **Fast keyframe authoring loop (`apps/studio/src/engine/stage.ts`)**: Three.js stage with a tapered-limb mannequin, onion-skin ghost, scrub/play/loop, keyframe store with tween, mirror (L/R relabel), copy/paste, reset, joint nudge, keyboard shortcuts (Space, arrows, K), plus sketch export/import (`breakfloor.sketch` JSON validated by `engine/sketch.ts`). No solver required to sketch.
- **Honest feedback layer**: Real `bf /solve` through the gateway (`engine/evaluate.ts`) summarized as record/frames/Gate 1 and loaded into the stage; derived timeline issue ticks (`mu_req > μ`, zero-support) from the real record series; deck/diagnostics views with real CoP canvas, 3×3 tile grid, μ_req chart and Gate numbers; import view with honest 2D-lift/3D-source labels.
- **Route consolidation**: `/` studio, `/library`, `/deck`, `/diagnostics`, plus `import` and `rig` views, with dense tables moved out of the authoring view.

## Capabilities

### New Capabilities

- `studio-workbench`: The Vue studio surface for dancer keyframe authoring and playback, its sketch file format, and its honest readout of solver/Gate data fetched through the API gateway.

### Modified Capabilities

- None yet — `web-viewer` keeps describing `apps/web` until the migration retires it.

## Impact

- **App code**: `apps/studio/src/**`, `apps/api-gateway/src/index.ts`, `packages/contracts/src/index.ts`, `packages/ui-tokens/**`; legacy `apps/web/index.html` untouched and still served by `bf serve`.
- **Python core**: unchanged; the studio only consumes `/solve`, `/records.json` and record gate data.
- **Dependencies**: Vite, Vue, XState, Effect, Three.js, Hono + Bun, Style Dictionary, Storybook, Turborepo, pnpm workspaces.
- **Ports**: gateway `8788` (8787 is occupied by unrelated local workerd), `bf serve` `8765`, Vite proxies `/api` and `/records.json` to the gateway.
