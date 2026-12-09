## Context

`apps/studio/src/App.vue` holds the whole Studio surface in one file: views, rail, HUD, timeline and panels are woven into one template, and placement is implicit. The primitives mock (`docs/mocks/2026-12-09-studio-primitives/mock.html`, approved direction) showed the target shape: a stage base view plus a rail that swaps exactly one panel at a time, built from small primitives on `packages/ui-tokens`. The owner's constraints: scriptable UI management, a central settings logger, WYSIWYG honesty, everything reachable (console checkboxes and a `Cmd/Ctrl+Shift+P` palette), one central field of focus, no invisible background actions, accessibility and visual signifiers that actually work, and the timeline treated as a first-class mechanism. The Studio has no test runner: verification is `vue-tsc`, a production build, headless module checks and Playwright browser probes.

## Goals / Non-Goals

**Goals**

- Every rendered element is a registry entry: id, region, owner, priority, default visibility, accessible label.
- One view table drives the rail, hash routing and palette; no view exists outside it.
- Every registry mutation lands in a bounded, exportable settings log that replays to the same layout.
- An admin console and a command palette that both tick/toggle/run everything, live, WYSIWYG.
- One central focus field: overlays (palette, console) stack above it, and focus always returns.
- Foreground honesty: no silent background work; every async action shows loading, done or error in a visible place.
- Accessible by default: names, roles, states, focus rings, keyboard paths, reduced motion.
- The timeline (playhead, keys, regions, markers, transport) is a registered, reusable mechanism, not template soup.

**Non-Goals**

- No new Python, record format, gateway or solver behavior.
- No new dependencies (no UI kit, no state library beyond what exists).
- No visual redesign of the stage itself; this is composition and management.
- Not a full rewrite of every view at once: migration is incremental and the legacy Studio keeps working at each step.

## Decisions

**1. A plain data registry, not a reactive framework.** `engine/uiRegistry.ts` exports a typed `UiElement` record and a small store: `register(entry)`, `setVisible(id, visible)`, `toggle(id)`, `state(id)`, `subscribe(fn)`, `log()`, `exportLog()`, `importLog(json)`. Each element declares `{ id, region, owner, label, priority, visible, defaultVisible }`. Views and panels are entries like any HUD label, so "where does this live" has one answer. Alternatives: per-component local state (rejected: no central truth), a third-party store (rejected: no need, no new dependency).

**2. Regions are the layout contract.** Fixed region names — `stage`, `rail`, `sidebar`, `hud`, `timeline`, `console`, `overlay` — give every element one home and let the console group, count and render by region without knowing each view. A view is a `stack` entry: primitives are listed in order, and only registered primitives render.

**3. The settings log is append-only and replayable.** Entries are `{ at, id, from, to, why }` for visibility/placement/focus/view changes, capped at a ring size. `importLog` replays entries in order against defaults, so an exported layout reproduces exactly. Alternatives: snapshot-only export (rejected: loses the why and the order), unbounded log (rejected: memory).

**4. Console and palette are the same registry, two interfaces.** The console is a grouped, searchable checklist with region headings and visible/hidden counts; the palette is a fuzzy command list over the same entries plus view jumps and actions. Both call the same registry operations, so they can never disagree with the stage. Toggling is synchronous: the stage updates in the same tick, and the row reflects the new state.

**5. One central focus field.** Layout is `stage base` + one `focus panel` (rail-selected view or sidebar) + `overlays` (console, palette, popups). Overlays are non-modal, close on Esc, and restore focus to the element that opened them. Background work is not silent: async loads (bundle, rig, motion files, solve) publish `idle | loading | done | error` to a visible status area and the log; a failure is shown where the action happened, never only in the console.

**6. Navigation from one table.** `engine/views.ts` gains the canonical `VIEWS` list `{ id, label, hash, icon, panel }`; the rail renders it, `routing.ts` parses hashes against it, the palette lists it. Unknown hash falls back to the default view and says so in the status area.

**7. Timeline as a registered mechanism.** The timeline is an entry whose children (playhead, key ticks, region handles, markers, transport buttons) register individually, so it can be inspected and toggled in the console like everything else, and reused by any view that needs it.

**8. Accessibility is enforced by the primitives, not remembered per view.** Primitives own their semantics: buttons are `<button>`, toggles expose `aria-checked`, the active view `aria-current`, icons always carry a visible noun or an accessible name, focus-visible styling lives in one token rule, and transitions are disabled under `prefers-reduced-motion`.

## Risks / Trade-offs

- **Registry churn in a 1391-line App.vue** → migrate view by view behind the registry, keep the legacy markup until a view's entries are complete, verify in the browser after each view.
- **Over-abstracting primitives** → start with the twelve that the mock already uses; add a primitive only when a second view needs it.
- **Console becoming a debug toy instead of a tool** → it ships in the app, grouped by region, with plain-language labels, and every row is reachable by keyboard.
- **Log replay drift when defaults change** → replay entries record absolute `to` states, not deltas, so a replay reproduces states even when defaults move.
- **Performance from many subscriptions** → one store with a single notify per tick; elements subscribe by id and compare state before rendering.

## Migration Plan

1. Add `uiRegistry.ts` with entries for the current shell (rail, HUD, status, timeline) and render the shell from it; keep legacy panels untouched.
2. Add the console and the palette over the registry; verify with a browser probe (open, search, toggle, focus restore).
3. Move the view table to the registry and derive rail + hash from it.
4. Migrate Body, Key, Forces, Ghost, Music, Trail panels one at a time, each as its own registered panel with a rail toggle.
5. Register the timeline children and move transport to it.
6. Rollback is per step: each slice is a commit; reverting one restores the prior markup.

## Open Questions

- Does the setting log persist in `localStorage` across reloads by default, or only on explicit export? (Leaning: persist, bounded, with a reset command.)
- Should the palette also run destructive commands (Delete move) behind a confirm, or stay non-destructive? (Leaning: non-destructive only, destructive stays in context.)
- How much of the HUD belongs in the console versus the status strip? (Resolve while migrating the shell.)
