# @breakfloor/ui

Design system for Breakfloor Vue apps.

## Structure

- `src/preset.ts` — PrimeVue preset mapped to Breakfloor tokens
- `src/plugin.ts` — PrimeVue install (global plugin + theme)
- `src/styles/index.css` — token import + base aliases
- `src/components/` — shared wrappers/primitives (add here)

## Use

```ts
import { installBreakfloorUi } from '@breakfloor/ui';
import '@breakfloor/ui/styles';

app.use(installBreakfloorUi);
```

## Global components

Auto-import is configured in app Vite config with `@primevue/auto-import-resolver`.
Use PrimeVue components in templates without manual imports.

## Rules

- Tokens live in `packages/ui-tokens/src/tokens/*` (source of truth)
- Change colors/space/type in tokens first, then rebuild tokens
- Keep preset values aligned with token values
- New shared components go in `src/components/` and export from `src/index.ts`
