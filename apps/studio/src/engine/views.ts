// Camera presets, legacy parity with apps/web's preset(): spherical yaw/pitch/
// distance around a target, ported as pure math so the positions are checkable
// without WebGL.
export type ViewName = "track" | "front" | "side" | "plan" | "force";
export type ViewPreset = { yaw: number; pitch: number; dist: number; target: [number, number, number] };
export type CameraPose = { position: [number, number, number]; target: [number, number, number]; up: [number, number, number] };

// Same numbers as the legacy workbench, degrees.
export const VIEW_PRESETS: Record<ViewName, ViewPreset> = {
  track: { yaw: 34, pitch: 15, dist: 2750, target: [0, 0, 640] },
  front: { yaw: 0, pitch: 4, dist: 2600, target: [0, 0, 640] },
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
      p.target[1] - p.dist * Math.cos(a) * Math.cos(b),
      p.target[2] + p.dist * Math.sin(b),
    ],
    target: [...p.target],
    up: [0, 0, 1],
  };
}
