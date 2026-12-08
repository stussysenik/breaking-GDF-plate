// Legacy `showView` routing (apps/web/index.html:4064): the hash names the
// view, an unknown name falls back to the first view, and the deck view
// always enters in the plan camera. Pure so the nav, the hash and the
// back/forward buttons share one answer.
import type { ViewName } from "./views";

export function normalizeView(name: string, views: readonly string[]): string {
  return views.includes(name) ? name : views[0];
}

// "#deck" → "deck"; anything unrecognised → the first view.
export function viewFromHash(hash: string, views: readonly string[]): string {
  return normalizeView(hash.replace(/^#/, ""), views);
}

// Legacy forces the plan preset when entering the deck view.
export function viewPreset(name: string): ViewName | null {
  return name === "deck" ? "plan" : null;
}
