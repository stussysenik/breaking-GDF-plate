import StyleDictionary from 'style-dictionary';
import darkSrc from './src/tokens/color.dark.tokens.json' with { type: 'json' };

const name = (t) => {
  const [g, ...rest] = t.path;
  const map = { space: 's', spacing: 'spacing', size: 'size', type: 't', radius: 'r', font: 'font', color: 'color' };
  return [map[g] || g, ...rest].join('-');
};
const line = (t) => `  --${name(t)}: ${t.$value ?? t.value};`;
const darkLines = Object.entries(darkSrc.color).map(([k, v]) => `  --color-${k}: ${v.$value ?? v.value};`);

StyleDictionary.registerFormat({
  name: 'bf/css-themes',
  format: ({ dictionary }) => {
    const base = dictionary.allTokens.filter((t) => t.path[0] !== 'color').map(line);
    const light = dictionary.allTokens.filter((t) => t.path[0] === 'color').map(line);
    return [
      '/* generated: do not edit — source: src/tokens/* */',
      `:root {\n${[...base, ...light].join('\n')}\n  color-scheme: light;\n}`,
      `[data-theme="dark"] {\n${darkLines.join('\n')}\n  color-scheme: dark;\n}`,
      `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme='light']) {\n${darkLines.map((l) => '  ' + l).join('\n')}\n    color-scheme: dark;\n  }\n}`,
      '',
    ].join('\n');
  },
});

export default {
  source: ['src/tokens/base.tokens.json', 'src/tokens/color.light.tokens.json'],
  platforms: {
    css: {
      transformGroup: 'css',
      buildPath: 'src/generated/',
      files: [{ destination: 'tokens.css', format: 'bf/css-themes' }],
    },
  },
};
