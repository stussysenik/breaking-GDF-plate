// Camera presets, legacy parity with apps/web's preset(): spherical yaw/pitch/
// distance around a target, ported as pure math so the positions are checkable
// without WebGL.
export type ViewName = "track" | "front" | "back" | "left" | "right" | "top" | "bottom" | "side" | "plan" | "force";

// The Studio's top-level views. One table feeds the rail, the hash route and
// the palette, so a view cannot exist in one place and be missing in another.
export type StudioView = { id: string; label: string; hash: `#${string}`; icon: string; panel: string };

export const VIEWS = [
  { id: "studio", label: "Studio", hash: "#studio", icon: "▣", panel: "stage" },
  { id: "studio-2d", label: "2D", hash: "#studio-2d", icon: "▭", panel: "stage-2d" },
  { id: "studio-3d", label: "3D", hash: "#studio-3d", icon: "◫", panel: "stage-3d" },
  { id: "ground-force", label: "Ground force", hash: "#ground-force", icon: "⊙", panel: "ground-force" },
  { id: "library", label: "Library", hash: "#library", icon: "▤", panel: "library" },
  { id: "deck", label: "Deck", hash: "#deck", icon: "▦", panel: "deck" },
  { id: "diagnostics", label: "Diagnostics", hash: "#diagnostics", icon: "≡", panel: "diagnostics" },
  { id: "import", label: "Import", hash: "#import", icon: "⇣", panel: "import" },
  { id: "rig", label: "Rig", hash: "#rig", icon: "⋔", panel: "rig" },
  { id: "modeler", label: "Modeler", hash: "#modeler", icon: "◈", panel: "modeler" },
  { id: "multiview", label: "Multiview", hash: "#multiview", icon: "⊞", panel: "multiview" },
  { id: "kit", label: "Kit", hash: "#kit", icon: "◧", panel: "kit" },
] as const satisfies readonly StudioView[];

export type StudioViewId = (typeof VIEWS)[number]["id"];
export const VIEW_IDS: readonly StudioViewId[] = VIEWS.map((v) => v.id);

// Archived views keep their code and their route; the rail and the palette
// leave them out so the surface stays on the views still being built. The
// owner keeps 3D and Library open (2026-12-12); the Modeler reopened 2026-12-16.
export const ARCHIVED_VIEWS = ["studio", "studio-2d", "ground-force", "deck", "diagnostics", "import", "rig"] as const;
export const NAV_VIEWS = VIEWS.filter((v) => !(ARCHIVED_VIEWS as readonly string[]).includes(v.id));

// A panel hash (`#forces`) deep-links to the view that owns the panel. The
// registered panel table replaces this mapping when panels migrate (6.1).
export const PANEL_VIEW: Readonly<Record<string, StudioViewId>> = { forces: "ground-force" };
export type ViewPreset = { yaw: number; pitch: number; dist: number; target: [number, number, number] };
export type CameraPose = { position: [number, number, number]; target: [number, number, number]; up: [number, number, number] };

// Same numbers as the legacy workbench, degrees.
export const VIEW_PRESETS: Record<ViewName, ViewPreset> = {
  track: { yaw: 34, pitch: 15, dist: 2750, target: [0, 0, 640] },
  front: { yaw: 0, pitch: 4, dist: 2600, target: [0, 0, 640] },
  back: { yaw: 180, pitch: 4, dist: 2600, target: [0, 0, 640] },
  left: { yaw: -90, pitch: 4, dist: 2600, target: [0, 0, 640] },
  right: { yaw: 90, pitch: 4, dist: 2600, target: [0, 0, 640] },
  top: { yaw: 0, pitch: 89, dist: 2100, target: [0, 0, 640] },
  bottom: { yaw: 0, pitch: -89, dist: 2100, target: [0, 0, 640] },
  side: { yaw: 90, pitch: 4, dist: 2600, target: [0, 0, 640] },
  plan: { yaw: 0, pitch: 89, dist: 2100, target: [0, 0, 0] },
  force: { yaw: 22, pitch: 38, dist: 2200, target: [0, 0, 140] },
};

export function cameraFor(p: ViewPreset): CameraPose {
  const a = (p.yaw * Math.PI) / 180;
  const b = (p.pitch * Math.PI) / 180;
  return {
    position: [
      p.target[0] + p.dist * Math.sin(a) * Math.cos(b),
      p.target[1] + p.dist * Math.cos(a) * Math.cos(b),
      p.target[2] + p.dist * Math.sin(b),
    ],
    target: [...p.target],
    up: [0, 0, 1],
  };
}
