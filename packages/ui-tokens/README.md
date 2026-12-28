# @breakfloor/ui-tokens

Design tokens for Breakfloor (Style Dictionary).

## Source

- `src/tokens/base.tokens.json` — space/type/radius/font
- `src/tokens/color.light.tokens.json` — light semantic colors
- `src/tokens/color.dark.tokens.json` — dark semantic colors

## Build

```sh
pnpm --filter @breakfloor/ui-tokens build
```

Output: `src/generated/tokens.css`

## Rule

Edit token sources, not `src/generated/tokens.css`.
