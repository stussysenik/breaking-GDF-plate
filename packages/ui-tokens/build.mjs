import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const t = JSON.parse(readFileSync(new URL("./src/tokens.json", import.meta.url), "utf8"));
const lines = [":root {"]; 
for (const [k, v] of Object.entries(t.space)) lines.push(`  --s-${k}: ${v.value};`);
for (const [k, v] of Object.entries(t.type)) lines.push(`  --t-${k}: ${v.value};`);
for (const [k, v] of Object.entries(t.radius)) lines.push(`  --r-${k}: ${v.value};`);
for (const [k, v] of Object.entries(t.font)) lines.push(`  --font-${k}: ${v.value};`);
for (const [name, modes] of Object.entries(t.color)) {
  lines.push(`  --color-${name}: ${modes.light.value};`);
}
lines.push("  color-scheme: light;");
lines.push("}");
lines.push('[data-theme="dark"] {');
for (const [name, modes] of Object.entries(t.color)) {
  lines.push(`  --color-${name}: ${modes.dark.value};`);
}
lines.push("  color-scheme: dark;");
lines.push("}");
lines.push("@media (prefers-color-scheme: dark) {");
lines.push("  :root:not([data-theme='light']) {");
for (const [name, modes] of Object.entries(t.color)) {
  lines.push(`    --color-${name}: ${modes.dark.value};`);
}
lines.push("    color-scheme: dark;");
lines.push("  }");
lines.push("}");
mkdirSync(new URL("./dist", import.meta.url), { recursive: true });
const css = lines.join("\n") + "\n";
writeFileSync(new URL("./dist/tokens.css", import.meta.url), css);
writeFileSync(new URL("./src/tokens.css", import.meta.url), css);
console.log("tokens written");
