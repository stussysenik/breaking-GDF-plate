// Legacy keyboard map (apps/web/index.html keydown): pure so the routing can
// be checked headless. The caller performs each intent against the stage.
export type Mods = { meta: boolean; ctrl: boolean; shift: boolean; alt: boolean };

export type Intent =
  | { type: "play" }
  | { type: "frame"; dir: -1 | 1; step: number }
  | { type: "bound"; edge: "first" | "last" }
  | { type: "region"; handle: "a" | "b" }
  | { type: "clearRegion" }
  | { type: "key" }
  | { type: "mirror" }
  | { type: "sym" }
  | { type: "lock" }
  | { type: "trail" }
  | { type: "stepKey"; dir: -1 | 1 }
  | { type: "nudge"; axis: 0 | 1 | 2; delta: number }
  | { type: "undo" }
  | { type: "redo" };

// The nudge keys are world axes, so they read the same from any orbit.
const NUDGE: Record<string, [0 | 1 | 2, number]> = {
  a: [0, -1], d: [0, 1], w: [1, 1], s: [1, -1], q: [2, -1], e: [2, 1],
};

export function shortcutFor(key: string, mods: Mods): Intent | null {
  const lower = key.toLowerCase();
  if (mods.meta || mods.ctrl) {
    if (lower === "z") return mods.shift ? { type: "redo" } : { type: "undo" };
    if (lower === "y") return { type: "redo" };
    return null;
  }
  if (mods.alt) return null;
  switch (key) {
    case " ": return { type: "play" };
    case "ArrowLeft": return { type: "frame", dir: -1, step: mods.shift ? 10 : 1 };
    case "ArrowRight": return { type: "frame", dir: 1, step: mods.shift ? 10 : 1 };
    case "Home": return { type: "bound", edge: "first" };
    case "End": return { type: "bound", edge: "last" };
    case "[": return { type: "region", handle: "a" };
    case "]": return { type: "region", handle: "b" };
    case "Escape": return { type: "clearRegion" };
    case ",": return { type: "stepKey", dir: -1 };
    case ".": return { type: "stepKey", dir: 1 };
  }
  const n = NUDGE[lower];
  if (n) return { type: "nudge", axis: n[0], delta: n[1] };
  if (lower === "k") return { type: "key" };
  if (lower === "m") return { type: "mirror" };
  if (lower === "y") return { type: "sym" };
  if (lower === "l") return { type: "lock" };
  if (lower === "t") return { type: "trail" };
  return null;
}

// The help list lives beside the map so a rebind edits one file. The first two
// are the global pair: they fire even from a text field.
export const SHORTCUT_HELP = [
  { keys: "⌘⇧P", what: "command palette" },
  { keys: "⌘⇧U", what: "windows console" },
  { keys: "Space", what: "play / pause" },
  { keys: "← →", what: "step frame (shift ×10)" },
  { keys: "Home End", what: "first / last frame" },
  { keys: "K", what: "add key" },
  { keys: ", .", what: "previous / next key" },
  { keys: "[ ]", what: "region A / B at the frame" },
  { keys: "Esc", what: "clear region" },
  { keys: "A D W S Q E", what: "nudge joint on a world axis" },
  { keys: "M", what: "mirror pose" },
  { keys: "Y", what: "symmetry drag on / off" },
  { keys: "L", what: "lock joint" },
  { keys: "T", what: "trail dots" },
  { keys: "⌘Z ⌘⇧Z", what: "undo / redo" },
  { keys: "drag", what: "pose a joint in 3D (⌥ for depth)" },
  { keys: "drag empty", what: "orbit · shift-drag pan · wheel zoom" },
] as const;
