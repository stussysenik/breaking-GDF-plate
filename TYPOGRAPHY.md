# Typography

Typography contract for `breaking-GDF-plate` (`apps/studio`, `@breakfloor/ui`).
Type is a token, not a decoration. Readability and accessibility win over style.

## Stack

- Tokens: `packages/ui-tokens/src/tokens.json` (`type.*`, `font.*`, `color.*`).
- CSS vars: `packages/ui-tokens/src/generated/tokens.css` (`--t-*`, `--font-*`).
- Base: `packages/ui/src/styles/index.css` (`.p-component` uses `--sans`, `--t-sm`).
- Theme: PrimeVue preset in `packages/ui/src/preset.ts`.
- Fonts: IBM Plex Sans (UI/body), IBM Plex Mono (data/code). Load via Fontsource/self-host; no layout-shifting late loads.

## Roles

| Role | Token | Size | Use |
|---|---|---:|---|
| chrome-xs | `--t-xs` | 11px | dense meta, timestamps, table chrome |
| chrome-sm | `--t-sm` | 12px | default UI, controls, labels, body in tools |
| body | `--t-md` | 14px | reading text, panel copy |
| heading | `--t-lg` | 20px | section titles |
| display | `--t-xl` | 28px | rare page title only |

Rules:
- Chrome type stays 11/12/14px. Editorial sizes (`lg`/`xl`) never enter chrome.
- One weight change beats three size changes. Prefer weight/color/space for hierarchy.
- Labels are nouns, values, or <=2-word commands. No sentence-case instructions.

## Readability

- Body measure: 60-75ch max (`max-width: 65ch` default for prose).
- Line height: 1.4-1.6 for body/prose; 1.2-1.3 for headings; 1 for single-line chrome.
- Contrast: WCAG AA minimum (4.5:1 body, 3:1 large text/UI). Verify in light and dark.
- No pure-black on pure-white walls of text; use ink/muted tokens.
- Dark mode uses the same roles via token swap, not ad-hoc colors.

## Accessibility

- Real text, never text baked into images.
- Respect user zoom and root font size (WCAG 1.4.4). Avoid fixed-height text containers.
- Text spacing overrides must not break layout (WCAG 1.4.12): no clipped overflow on text blocks.
- Dynamic status text uses an ARIA live region (`aria-live="polite"` / `assertive` only for urgent errors).
- Form controls have visible labels; icon-only controls have an accessible name.
- Heading order is semantic (`h1` -> `h2` -> `h3`), never chosen for size.

## Vue / PrimeVue rules

- PrimeVue components inherit the base font/size; do not restyle per-instance.
- Long-form/markdown content uses a `prose` container with token-aligned rules (measure, rhythm, link/list/code styles).
- Prefer PrimeVue/Radix-style primitives for accessible label/description wiring when interactive.
- Use `font-variant-numeric: tabular-nums` for changing numbers (timers, metrics).
- Truncation: single-line `ellipsis` only when the full value is reachable (tooltip/detail).

## Do / Don't

- Do use `--t-*` / `--font-*` tokens only.
- Do keep numbers legible and aligned in data views.
- Don't introduce new font sizes, weights, or families without adding a token.
- Don't use opacity for text hierarchy when a muted token exists.
- Don't use ALL CAPS for sentences; reserve for short labels only when needed.
