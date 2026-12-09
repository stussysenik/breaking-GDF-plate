// The sidebar's instruments. The rail swaps one panel at a time; each panel
// names the registry element it renders through, so the console and the rail
// can never disagree about what "Body" means.
export type SidebarPanel = { id: string; label: string; icon: string; element: string };

export const SIDEBAR_PANELS = [
  { id: "body", label: "Body", icon: "◉", element: "sidebar.pose" },
  { id: "figurine", label: "Figurine", icon: "✧", element: "sidebar.figurine" },
  { id: "key", label: "Key", icon: "◇", element: "sidebar.authoring" },
  { id: "ghost", label: "Ghost", icon: "◌", element: "sidebar.ghost" },
  { id: "stage", label: "Stage", icon: "▭", element: "sidebar.stage" },
  { id: "music", label: "Music", icon: "♫", element: "sidebar.music" },
  { id: "forces", label: "Forces", icon: "▦", element: "sidebar.tiles" },
] as const satisfies readonly SidebarPanel[];

export type SidebarPanelId = (typeof SIDEBAR_PANELS)[number]["id"];

const STORE_KEY = "bf.panel";
const store = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);

export function loadPanel(s: Storage | null = store()): SidebarPanelId {
  const saved = s?.getItem(STORE_KEY);
  return SIDEBAR_PANELS.find((p) => p.id === saved)?.id ?? SIDEBAR_PANELS[0].id;
}

export function savePanel(id: SidebarPanelId, s: Storage | null = store()): void {
  s?.setItem(STORE_KEY, id);
}
