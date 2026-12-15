// Headless checks for the canonical view table: one entry per view, each with
// a hash that matches its id, and ids that stay in sync with VIEW_IDS.
// Run: bun apps/studio/scripts/views.check.ts
import { ARCHIVED_VIEWS, NAV_VIEWS, VIEWS, VIEW_IDS } from "../src/engine/views";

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
check("nav is a subset of the table", NAV_VIEWS.every((v) => VIEW_IDS.includes(v.id)));
check("nav drops every archived view", ARCHIVED_VIEWS.every((id) => !NAV_VIEWS.some((v) => v.id === id)));
check("nav keeps 3D, Library and Modeler", ["studio-3d", "library", "modeler"].every((id) => NAV_VIEWS.some((v) => v.id === id)) && NAV_VIEWS.length === 3);
check("nav is non-empty", NAV_VIEWS.length > 0);

console.log(`${checks}/${checks} checks passed`);
