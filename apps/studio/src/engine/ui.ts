// The one registry instance the Studio uses. Scriptable on purpose: in dev,
// `ui.register(...)`, `ui.toggle(...)` and `ui.exportLog()` run from the
// browser console, and the console/palette components drive the same object.
import { createUiRegistry } from "./uiRegistry";

export const ui = createUiRegistry();

if (import.meta.env.DEV) {
  (window as unknown as { ui: typeof ui }).ui = ui;
}
