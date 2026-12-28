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

// mv-bundle-1: two synchronized views of one room plus the dancer joints each
// view saw. Units are declared, never inferred. `T_AB` maps view-A camera
// coordinates into view B (x_B = T_AB x_A), the same convention as
// bf.multiview.geometry.epipolar_residual(K_A, K_B, R, t, x_A, x_B), so a
// stored residual can be recomputed from the stored pose.
export type MvUnits = { world: "m"; image: "px" };

// One 2D joint in one view: pixel x, y and an optional visibility score.
export type MvJoint2D = { xy: [number, number]; visibility?: number };

export type MvInstant = {
  t: number; // seconds on the paired timeline
  d: number; // sync lag; B time = A time - d (d > 0: B started later)
  T_AB: number[]; // 16 numbers, row-major 4x4
  K_A: number[]; // 9 numbers, row-major 3x3
  K_B: number[];
  room: [number, number, number][]; // world points, meters
  joints_A: MvJoint2D[];
  joints_B: MvJoint2D[];
  residuals_px: (number | null)[]; // per joint, Sampson distance; null when a view missed it
};

export type MvBundle = {
  format: "mv-bundle-1";
  units: MvUnits;
  take_A: string;
  take_B: string;
  fps: number;
  joint_names?: string[];
  instants: MvInstant[];
  source?: string;
};

export type PlantSide = "left" | "right";
export type ContactMode = "pin" | "slip";

export type ContactInterval = {
  joint: string;
  start: number;
  end: number;
  mode: ContactMode;
  load_share: number;
  anchor?: "pivot" | "offset" | "shoulder" | "hip";
  offset_mm?: [number, number];
  z_mm?: number;
  orbit_radius_mm?: number;
  orbit_phase_deg?: number;
};

export type LimbProgram = {
  hang_offset: [number, number, number];
  amp: [number, number, number];
  phase_deg: number;
  freq: number;
  counter_roll?: number;
  contact_intervals: ContactInterval[];
};

export type PowermoveMechanism = {
  name: string;
  slug: string;
  summary?: string;
  closed: boolean;
  authored_plant_side: PlantSide;
  plant_side: PlantSide;
  revolutions: number;
  seconds_per_rev: number;
  tempo_range: [number, number];
  bpm: number;
  fps: number;
  key_step: number;
  samples_per_rev: number;
  pivot: [number, number, number];
  orbit: {
    radius_mm: number;
    height_mm: number;
    height_amp_mm: number;
    height_phase_deg: number;
    phase_offset_deg: number;
    plane_tilt_deg: number;
  };
  yaw: {
    direction: 1 | -1;
    swing_deg: number;
    start_deg: number;
  };
  trunk: {
    tilt_deg: number;
    tilt_amp_deg: number;
    tilt_phase_deg: number;
    roll_deg: number;
    roll_amp_deg: number;
    roll_phase_deg: number;
    roll_turns: number;
    twist_deg: number;
  };
  limbs: {
    hand_l: LimbProgram;
    hand_r: LimbProgram;
    foot_l: LimbProgram;
    foot_r: LimbProgram;
  };
  extra_contacts?: ContactInterval[];
  tags?: string[];
  pose_overrides?: Array<{
    u: number;
    pelvis?: [number, number, number];
    tilt?: number;
    yaw?: number;
    roll?: number;
    hand_l?: [number, number, number, number];
    hand_r?: [number, number, number, number];
    foot_l?: [number, number, number, number];
    foot_r?: [number, number, number, number];
  }>;
};

export type PoseKey = {
  frame: number;
  u: number;
  pelvis: [number, number, number];
  tilt: number;
  yaw: number;
  roll: number;
  hand_l: [number | null, number | null, number, number];
  hand_r: [number | null, number | null, number, number];
  foot_l: [number | null, number | null, number, number];
  foot_r: [number | null, number | null, number, number];
};

export type GeneratedKeysOk = {
  ok: true;
  mechanism: PowermoveMechanism;
  frames: number;
  fps: number;
  joints: string[];
  pose_keys: PoseKey[];
  keys: Array<{ frame: number; pose: number[][] }>;
  keypoints: number[][][];
  contacts: ContactInterval[];
  metrics: {
    seam_pose_mm: number;
    seam_vel_mm_s: number;
    joint_step_mm: number;
    bone_dev_mm: number;
    surface_min_mm: number;
    trunk_min_mm: number;
    reach_mm: number;
  };
};

export type GeneratedKeysRefusal = {
  ok: false;
  reason: string;
  frame?: number;
  joint?: string;
};

export type GeneratedKeys = GeneratedKeysOk | GeneratedKeysRefusal;

export type LimbMomentumRole = {
  limb: "arm.L" | "arm.R" | "leg.L" | "leg.R" | "torso" | "head";
  role: "initiating" | "offsetting" | "neutral";
  spin_share_pct: number;
  mean_spin_n_m_s: number;
  drive_impulse_n_m_s: number;
  offset_share_pct: number;
  transverse_cancel_pct: number;
  path_m: number;
  peak_speed_mm_s: number;
  mean_speed_mm_s: number;
  energy_share_pct: number;
};

export type PowermoveAnalysis = {
  frames: number;
  fps: number;
  dominant_axis: [number, number, number];
  h_peak_kg_m2_s: number;
  hz_peak_kg_m2_s: number;
  mean_omega_rad_s: number;
  omega_peak_rad_s: number;
  inertia_min_kg_m2: number;
  inertia_max_kg_m2: number;
  inertia_modulation_pct: number;
  initiating_limbs: string[];
  offsetting_limbs: string[];
  limbs: LimbMomentumRole[];
  lead_sequence: Array<{ limb: string; from: number; to: number }>;
  symmetries: {
    bilateral_pose_pct: number;
    lr_phase_lag_deg: number;
    support_balance_pct: number;
  };
  central_points: {
    com_mean_mm: [number, number, number];
    com_orbit_radius_mm: number;
    pivot_mean_mm: [number, number, number];
    pivot_drift_mm: number;
    support_margin_min_mm: number;
    dcop_err_max_mm: number;
    spin_tilt_deg: number;
  };
  torque: {
    spin_required_nm: number;
    tipping_peak_nm: number;
    grip_supplied_nm: number;
    unmet_spin_nm: number;
    vertical_floor_nm: number;
  };
};

// clip-1: minimal motion clip with provenance, for import/retarget/keyframe workflow.
// time base is frames + fps (no float-only seconds). every imported field carries
// provenance (source.file / source.byte_offset / source.chunk_type / source.hash).
// unknown fields are explicit (never guessed); every top-level key is optional so
// legacy/partial clips can validate against required fields only.
export type Clip1 = {
  source: {
    game?: string;
    file?: string;
    byte_offset?: number;
    chunk_type?: number; // e.g. 0x0F59 for .SET payloads
    hash?: string; // sha256 of the imported source file
  };
  skeleton: {
    id: string;
    joints: string[]; // ordered list matching the 25-joint rig
  };
  tracks: Array<{
    joint: string; // must appear in skeleton.joints
    keys: Array<{
      frame: number;
      pos: [number, number, number]; // millimetres relative to skeleton root
      rot: [number, number, number, number]; // quaternion w,x,y,z (w first)
    }>;
  }>;
  events?: Array<{
    t: number; // frame index
    type: "queued" | "entered" | "completed" | "looped" | "executed" | "marker";
    label?: string;
  }>;
  transitions?: Array<{
    to: string; // clip ID the transition targets
    window: { start: number; end: number }; // frame range, inclusive
    condition?: string;
  }>;
  markers?: Array<{
    t: number; // frame index
    label?: string;
  }>;
  provenance: {
    method: "decoded" | "retargeted" | "authored" | "import";
    notes?: string;
  };
  unknown: Record<string, unknown>; // any extra fields, preserved verbatim
};

// validator return shape
export type ValidateClipResult = {
  valid: boolean;
  path?: string; // why it passed (summary)
  reason?: string; // why it failed (one reason, shortest)
};

// deprecated: use apps/studio/src/engine/clips.validateClip instead
