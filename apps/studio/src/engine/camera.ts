// Legacy camera model: yaw/pitch/dist around a target, z-up, in degrees and
// millimetres. Pure functions returning new state; the stage owns the THREE
// camera and applies the result.
export type Cam = { yaw: number; pitch: number; dist: number; target: [number, number, number] };

export function orbit(cam: Cam, dx: number, dy: number): Cam {
  return {
    ...cam,
    yaw: cam.yaw + dx * 0.35,
    pitch: Math.max(-88, Math.min(88, cam.pitch + dy * 0.25)),
  };
}

export function zoom(cam: Cam, deltaY: number): Cam {
  return { ...cam, dist: Math.max(600, Math.min(9000, cam.dist * (1 + Math.sign(deltaY) * 0.08))) };
}

export function pan(cam: Cam, dx: number, dy: number): Cam {
  const s = cam.dist * 0.0016;
  const a = (cam.yaw * Math.PI) / 180;
  return {
    ...cam,
    target: [
      cam.target[0] - (Math.cos(a) * dx - Math.sin(a) * dy) * s,
      cam.target[1] - (Math.sin(a) * dx + Math.cos(a) * dy) * s,
      cam.target[2],
    ],
  };
}

export function camPosition(cam: Cam): [number, number, number] {
  const a = (cam.yaw * Math.PI) / 180;
  const b = (cam.pitch * Math.PI) / 180;
  return [
    cam.target[0] + cam.dist * Math.sin(a) * Math.cos(b),
    cam.target[1] - cam.dist * Math.cos(a) * Math.cos(b),
    cam.target[2] + cam.dist * Math.sin(b),
  ];
}

// Inverse, so a preset can hand the manual orbit a coherent starting state.
export function camFrom(target: [number, number, number], position: readonly number[]): Cam {
  const d = [position[0] - target[0], position[1] - target[1], position[2] - target[2]];
  const dist = Math.hypot(d[0], d[1], d[2]);
  if (!(dist > 1e-9)) return { yaw: 0, pitch: 0, dist: 2750, target: [...target] };
  return {
    yaw: (Math.atan2(d[0], -d[1]) * 180) / Math.PI,
    pitch: (Math.asin(Math.max(-1, Math.min(1, d[2] / dist))) * 180) / Math.PI,
    dist,
    target: [...target],
  };
}
