// Hash routing derived from the one view table (engine/views.ts): a known hash
// names its view, an unknown one falls back to the first view and returns a
// note the shell shows, so a mistyped deep link never fails silently.
import { NAV_VIEWS, PANEL_VIEW, VIEWS, type StudioViewId, type ViewName } from "./views";

export type Route = { view: StudioViewId; note: string | null };

// An empty or unknown hash lands on the first view the rail still offers.
const HOME = NAV_VIEWS[0];

export function routeFromHash(hash: string): Route {
  const name = hash.replace(/^#/, "");
  if (!name) return { view: HOME.id, note: null };
  const hit = VIEWS.find((v) => v.id === name);
  if (hit) return { view: hit.id, note: null };
  const owner = PANEL_VIEW[name];
  if (owner) return { view: owner, note: null };
  return { view: HOME.id, note: `unknown view “${name}” · showing ${HOME.label}` };
}

// The record handoff from the web library: ?record=<id>. This only parses;
// resolving the id against the bundle (and reporting a miss) is the shell's.
export function recordFromQuery(search: string): string | null {
  const id = new URLSearchParams(search).get("record")?.trim();
  return id ? id : null;
}

// The playhead handoff beside ?record=: a non-negative integer frame. This
// only parses; clamping to the record length (and saying so) is the shell's.
export function frameFromQuery(search: string): number | null {
  const raw = new URLSearchParams(search).get("frame")?.trim();
  if (!raw || !/^\d+$/.test(raw)) return null;
  return Number(raw);
}

// Legacy forces the plan preset when entering the deck view.
export function viewPreset(name: string): ViewName | null {
  return name === "deck" ? "plan" : null;
}
