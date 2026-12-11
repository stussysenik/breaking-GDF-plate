// The sidebar's instruments. The rail swaps one panel at a time; each panel
// names the registry element it renders through, so the console and the rail
// can never disagree about what "Body" means.
export type SidebarPanel = { id: string; label: string; icon: string; element: string };

export const SIDEBAR_PANELS = [
  { id: "stage", label: "Stage", icon: "▭", element: "sidebar.stage" },
  // Working on the stage only for now: uncomment a panel to bring it back.
  // { id: "ghost", label: "Ghost", icon: "◌", element: "sidebar.ghost" },
  // { id: "body", label: "Body", icon: "◉", element: "sidebar.pose" },
  // { id: "key", label: "Key", icon: "◇", element: "sidebar.authoring" },
  // { id: "music", label: "Music", icon: "♫", element: "sidebar.music" },
] as const satisfies readonly SidebarPanel[];

// The full id set stays declared so the commented-out panels' template blocks
// keep type-checking; SIDEBAR_PANELS decides what actually renders.
export type SidebarPanelId = "stage" | "ghost" | "body" | "key" | "music";

// Viewer routes read the record; authoring and rehearsal panels belong to the
// creation views (modeler, deck), so the rail shrinks instead of offering dead tools.
export const VIEWER_PANELS = ["body", "ghost", "stage"] as const;

export function panelsFor(viewer: boolean): readonly (typeof SIDEBAR_PANELS)[number][] {
  return viewer ? SIDEBAR_PANELS.filter((p) => (VIEWER_PANELS as readonly string[]).includes(p.id)) : SIDEBAR_PANELS;
}

const STORE_KEY = "bf.panel";
const store = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);

// Panels that were folded into a neighbour keep the user where they were.
const MOVED: Record<string, SidebarPanelId> = { figurine: "body", forces: "stage" };

export function loadPanel(s: Storage | null = store()): SidebarPanelId {
  const saved = s?.getItem(STORE_KEY) ?? "";
  const id = MOVED[saved] ?? saved;
  return SIDEBAR_PANELS.find((p) => p.id === id)?.id ?? SIDEBAR_PANELS[0].id;
}

export function savePanel(id: SidebarPanelId, s: Storage | null = store()): void {
  s?.setItem(STORE_KEY, id);
}
