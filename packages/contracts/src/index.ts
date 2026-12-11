export type Provenance = "Authored" | "CMU Mocap" | "AIST++" | "2D Lift" | "Physics-Solved";

export type GateStatus = "PASS" | "FAIL" | "MOTION" | "UNRUN" | "not recorded";

export type Gate = {
  status?: GateStatus | string;
  reason?: string;
  numbers?: Record<string, number | string>;
};

// A motion record is 3D unless `space` says otherwise: 3D is 25 rig joints in
// millimetres; "2d" is source-native pixels with a per-frame torso scale, an
// optional detector box and a geometric plausibility flag per frame. `space` is
// optional on read so every legacy record stays valid, and a consumer defaults
// it to "3d" through spaceOf() instead of assuming millimetres.
export type Space = "3d" | "2d";

export type RecordItem = {
  id: string;
  name?: string;
  tags?: string[];
  frames?: number;
  fps?: number;
  mass_kg?: number;
  height_mm?: number;
  license?: string;
  source?: string;
  space?: Space;
  units?: "mm" | "px";
  joints?: string[];
  keypoints?: unknown[];
  torso_scale?: number[];
  box?: number[][];
  gate?: number[];
  force?: unknown[];
  dcop?: [number, number][];
  mu_req?: number[];
  gates?: { gate1?: Gate; gate2?: Gate; gate3?: Gate };
};

export const spaceOf = (item: Pick<RecordItem, "space">): Space => item.space ?? "3d";

export type Bundle = {
  source?: string;
  deck_mm?: number;
  tile_pitch_mm?: number;
  cell_offset_mm?: number;
  channel_order?: string[];
  records: RecordItem[];
};

// Mirrors bf /rig: joint names, bone edges and mass fractions from the solver's own rig.
export type Rig = {
  ok?: boolean;
  joints: string[];
  bones: [string, string][];
  mass_fraction?: number[];
  base_height_mm?: number;
};
