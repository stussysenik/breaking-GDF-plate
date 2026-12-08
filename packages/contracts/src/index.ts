export type Provenance = "Authored" | "CMU Mocap" | "AIST++" | "2D Lift" | "Physics-Solved";

export type GateStatus = "PASS" | "FAIL" | "MOTION" | "UNRUN" | "not recorded";

export type Gate = {
  status?: GateStatus | string;
  reason?: string;
  numbers?: Record<string, number | string>;
};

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
  keypoints?: unknown[];
  force?: unknown[];
  dcop?: [number, number][];
  mu_req?: number[];
  gates?: { gate1?: Gate; gate2?: Gate; gate3?: Gate };
};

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
