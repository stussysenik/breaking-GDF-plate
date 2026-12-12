// Layout persistence: the registry is the truth on screen, localStorage keeps
// it across reloads. What is saved is a snapshot of every element's
// visibility, not the log: the log is history, the layout is the state it
// produced. Ids are restored by name, so a removed element is ignored and a
// new one keeps its default.
import type { UiRegistry } from "./uiRegistry";
import { browserStore, readPref, writePref } from "./storage";

const LAYOUT_KEY = "bf.layout";
export type LayoutSnapshot = { version: 1; visible: Record<string, boolean> };

export function snapshot(ui: UiRegistry): LayoutSnapshot {
  const visible: Record<string, boolean> = {};
  for (const e of ui.list()) visible[e.id] = e.visible;
  return { version: 1, visible };
}

export function saveLayout(ui: UiRegistry, s: Storage | null = browserStore()): boolean {
  return writePref(LAYOUT_KEY, JSON.stringify(snapshot(ui)), s);
}

// Returns how many elements were restored; 0 means "nothing saved yet".
export function restoreLayout(ui: UiRegistry, s: Storage | null = browserStore()): number {
  const raw = readPref(LAYOUT_KEY, s);
  if (!raw) return 0;
  let data: LayoutSnapshot;
  try {
    data = JSON.parse(raw) as LayoutSnapshot;
  } catch {
    return 0; // a corrupt layout must not brick the studio
  }
  if (data?.version !== 1 || !data.visible) return 0;
  let n = 0;
  for (const [id, visible] of Object.entries(data.visible)) {
    if (typeof visible === "boolean" && ui.has(id) && ui.setVisible(id, visible, "restore layout")) n++;
  }
  return n;
}

// Save after every change. Install only after restoreLayout, or the first
// default write would overwrite the saved layout before it is read.
export function watchLayout(ui: UiRegistry, s: Storage | null = browserStore()): () => void {
  return ui.subscribe(() => saveLayout(ui, s));
}
