// Headless checks for the canonical view table: one entry per view, each with
// a hash that matches its id, and ids that stay in sync with VIEW_IDS.
// Run: bun apps/studio/scripts/views.check.ts
import { VIEWS, VIEW_IDS } from "../src/engine/views";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

check("non-empty", VIEWS.length > 0);
check("ids are unique", new Set(VIEW_IDS).size === VIEWS.length);
check("VIEW_IDS mirrors the table", VIEW_IDS.join(",") === VIEWS.map((v) => v.id).join(","));
check("hash matches id", VIEWS.every((v) => v.hash === `#${v.id}`));
check("labels and icons present", VIEWS.every((v) => v.label.length > 0 && v.icon.length > 0));
check("every view names a panel", VIEWS.every((v) => v.panel.length > 0));
check("panels are unique", new Set(VIEWS.map((v) => v.panel)).size === VIEWS.length);

console.log(`${checks}/${checks} checks passed`);
