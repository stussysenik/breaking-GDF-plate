// Headless checks for the sidebar panel table: unique ids, every panel names a
// registry element, and the persisted choice round-trips with a bad value
// falling back to the first panel.
// Run: bun apps/studio/scripts/panels.check.ts
import { loadPanel, panelsFor, savePanel, SIDEBAR_PANELS } from "../src/engine/panels";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  } as unknown as Storage;
};

check("panels exist", SIDEBAR_PANELS.length > 0);
check("ids are unique", new Set(SIDEBAR_PANELS.map((p) => p.id)).size === SIDEBAR_PANELS.length);
check("every panel names an element", SIDEBAR_PANELS.every((p) => p.element.startsWith("sidebar.")));
check("no saved choice is the first panel", loadPanel(mem()) === SIDEBAR_PANELS[0].id);

const s = mem();
savePanel("stage", s);
check("saved choice round-trips", loadPanel(s) === "stage");
s.setItem("bf.panel", "forces");
check("a folded panel keeps the user nearby", loadPanel(s) === "stage");
s.setItem("bf.panel", "nope");
check("unknown saved value falls back", loadPanel(s) === SIDEBAR_PANELS[0].id);

// Fault tolerance: blocked storage reads as "nothing saved", and a refused
// write reports itself instead of throwing.
const blocked = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("quota"); },
} as unknown as Storage;
check("blocked storage falls back", loadPanel(blocked) === SIDEBAR_PANELS[0].id);
check("a refused panel save reports false", savePanel("stage", blocked) === false);

// The rail is temporarily stage-only (other panels commented out in
// panels.ts), so the viewer contract is derived: every enabled read panel is
// kept, and authoring/rehearsal panels never are.
const viewerPanels = panelsFor(true).map((p) => p.id);
const readPanels = SIDEBAR_PANELS.filter((p) => !["key", "music"].includes(p.id)).map((p) => p.id);
check("viewers keep every enabled read panel", readPanels.every((id) => viewerPanels.includes(id as never)));
check("viewers drop authoring and rehearsal", !viewerPanels.includes("key") && !viewerPanels.includes("music"));
check("creation views keep every panel", panelsFor(false).length === SIDEBAR_PANELS.length);

console.log(`${checks}/${checks} checks passed`);
