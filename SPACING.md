# Spacing

Spacing contract for `breaking-GDF-plate` (`apps/studio`, `@breakfloor/ui`).
Space is structure. Use the scale; never invent a number.

## Scale

Source: `packages/ui-tokens/src/tokens.json` (`space.*`) -> `--s-*`.

| Token | px | Use |
|---|---:|---|
| `--s-1` | 4 | icon gap, tight inline |
| `--s-2` | 8 | gutter, control gap, stack tight |
| `--s-3` | 12 | field padding, compact block |
| `--s-4` | 16 | panel padding, default stack |
| `--s-5` | 24 | section gap, row rhythm |
| `--s-6` | 32 | large section split |
| `--s-7` | 48 | page-level break, rare |

Rules:
- Use space tokens only. No raw px/rem spacing outside the scale.
- Pick the nearest token; do not add `10px`/`14px`/`20px` one-offs.
- Space communicates grouping: related items are closer than unrelated items.

## Rhythm

- Base grid: 4px. Preferred rhythm: 8px.
- Density: 24px rows, 8px gutters, 1px hairlines (tool chrome).
- Touch targets: >= 24px dense, >= 32px comfortable; never below 24px without a larger hit area.
- Padding is symmetric unless an optical correction is measured.
- Vertical rhythm: consistent stack gaps within a block (`--s-2`/`--s-3`/`--s-4`).

## Layout

- 60/30/10 split by default: 60 work, 30 controls, 10 state.
- One spacing system per surface: no mixing unrelated gaps for the same role.
- Borders/hairlines do not replace space; prefer space first.
- Max content width for prose: 65ch. Tool panels size by function, not text width.

## Vue / PrimeVue rules

- PrimeVue density follows studio tokens; override via theme/preset, not per component.
- Layout primitives (stack/row/grid) own gaps; children do not own outer margins.
- Use `gap` over sibling margins for flex/grid layouts.
- Scroll containers keep padding so content never touches edges.

## Do / Don't

- Do express spacing as `var(--s-n)`.
- Do keep alignment on the 4px grid.
- Don't use margin to fix a broken layout; fix the container.
- Don't add spacer divs when gap/padding expresses the intent.
- Don't compress below readable density to fit more controls.
