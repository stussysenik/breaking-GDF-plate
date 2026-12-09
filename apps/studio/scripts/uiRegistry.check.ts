// Headless checks for the UI registry: registration, toggling, log bounds and
// export -> reset -> import replay. Run: bun apps/studio/scripts/uiRegistry.check.ts
import { createUiRegistry } from "../src/engine/uiRegistry";

let checks = 0;
function check(name: string, ok: boolean) {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}`);
  console.log(`ok ${name}`);
}

let clock = 0;
const ui = createUiRegistry(
  [
    { id: "rail", region: "rail", owner: "shell", label: "View rail" },
    { id: "forces", region: "stage", owner: "forces", label: "Force tiles", defaultVisible: false },
    { id: "trail", region: "stage", owner: "body", label: "Trail dots", priority: 10 },
  ],
  { now: () => ++clock, limit: 3 },
);

check("registered", ui.has("forces") && ui.list().length === 3);
check("default visibility", ui.visible("rail") && !ui.visible("forces"));
check("region grouping", ui.list("stage").map((e) => e.id).join(",") === "trail,forces");
check("priority order", ui.list()[0].id === "trail");

let notified = 0;
const off = ui.subscribe(() => notified++);

check("toggle on", ui.toggle("forces", "console") && ui.visible("forces"));
check("toggle is idempotent at state", ui.setVisible("forces", true) === false);
check("listener fired", notified === 1);
const [first] = ui.log();
check("log entry", first.id === "forces" && first.from === false && first.to === true && first.why === "console");

ui.toggle("forces");
ui.toggle("forces");
ui.toggle("forces");
check("log is bounded", ui.log().length === 3);

const exported = ui.exportLog();
const before = ui.list().map((e) => `${e.id}:${e.visible}`).join(",");
ui.reset();
check("reset restores defaults", ui.list().map((e) => `${e.id}:${e.visible}`).join(",") === "trail:true,forces:false,rail:true");
ui.importLog(exported);
check("export/import round-trips", ui.list().map((e) => `${e.id}:${e.visible}`).join(",") === before);

// A replay survives moved defaults: entries carry absolute states.
const ui2 = createUiRegistry([{ id: "forces", region: "stage", owner: "forces", label: "Force tiles", defaultVisible: true }]);
ui2.importLog(exported);
check("replay beats new defaults", ui2.visible("forces") === ui.visible("forces"));

off();
check("unsubscribe", ui.subscribe(() => {})() === true);
console.log(`\n${checks} checks passed`);
