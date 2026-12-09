// Hash routing derived from the one view table (engine/views.ts): a known hash
// names its view, an unknown one falls back to the first view and returns a
// note the shell shows, so a mistyped deep link never fails silently.
import { PANEL_VIEW, VIEWS, type StudioViewId, type ViewName } from "./views";

export type Route = { view: StudioViewId; note: string | null };

export function routeFromHash(hash: string): Route {
  const name = hash.replace(/^#/, "");
  if (!name) return { view: VIEWS[0].id, note: null };
  const hit = VIEWS.find((v) => v.id === name);
  if (hit) return { view: hit.id, note: null };
  const owner = PANEL_VIEW[name];
  if (owner) return { view: owner, note: null };
  return { view: VIEWS[0].id, note: `unknown view “${name}” · showing ${VIEWS[0].label}` };
}

// Legacy forces the plan preset when entering the deck view.
export function viewPreset(name: string): ViewName | null {
  return name === "deck" ? "plan" : null;
}
