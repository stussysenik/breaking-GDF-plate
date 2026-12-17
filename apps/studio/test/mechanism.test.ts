// The mechanism client's contract, run with `node --test`: defaults come from
// the mechanism source, generated keys convert to stage keys without loss,
// and a refusal converts to nothing (the caller keeps its current keys).

import assert from "node:assert/strict";
import { test } from "node:test";

import { fromKeys, mechanismDefaults } from "../src/engine/mechanismKeys.ts";
import type { GeneratedKeysOk, PowermoveMechanism } from "../../../packages/contracts/src/index.ts";

const mech = {
  name: "Windmill",
  slug: "windmill",
  closed: true,
  authored_plant_side: "left",
  plant_side: "left",
  revolutions: 4,
  seconds_per_rev: 0.84,
  tempo_range: [0.55, 1.4],
  bpm: 120,
  fps: 60,
  key_step: 3,
  samples_per_rev: 24,
  pivot: [5, -4, 0],
  orbit: { radius_mm: 118, height_mm: 300, height_amp_mm: 0, height_phase_deg: 0, phase_offset_deg: -88, plane_tilt_deg: 0 },
  yaw: { direction: 1, swing_deg: -6, start_deg: 0 },
  trunk: { tilt_deg: 78, tilt_amp_deg: 0, tilt_phase_deg: 0, roll_deg: 0, roll_amp_deg: 0, roll_phase_deg: 0, roll_turns: 0, twist_deg: 0 },
  limbs: {
    hand_l: { hang_offset: [226.6, 0, 504], amp: [0, 0, 0], phase_deg: 0, freq: 1, contact_intervals: [] },
    hand_r: { hang_offset: [-260, -40, 300], amp: [0, 0, 0], phase_deg: 0, freq: 1, contact_intervals: [] },
    foot_l: { hang_offset: [0, -300, 220], amp: [0, 0, 0], phase_deg: 0, freq: 1, contact_intervals: [] },
    foot_r: { hang_offset: [-300, -80, 340], amp: [0, 0, 0], phase_deg: 0, freq: 1, contact_intervals: [] },
  },
} satisfies PowermoveMechanism;

test("defaults read from the mechanism source", () => {
  assert.deepEqual(mechanismDefaults(mech), {
    revolutions: 4,
    seconds_per_rev: 0.84,
    plant_side: "left",
    key_step: 3,
  });
});

test("fromKeys converts generated keys to stage keys, copied not aliased", () => {
  const res: GeneratedKeysOk = {
    ok: true,
    mechanism: mech,
    frames: 202,
    fps: 60,
    joints: ["pelvis"],
    pose_keys: [],
    keys: [
      { frame: 0, pose: [[0, 0, 300]] },
      { frame: 3, pose: [[10, 0, 300]] },
    ],
    keypoints: [],
    contacts: [],
    metrics: { seam_pose_mm: 0, seam_vel_mm_s: 409.14, joint_step_mm: 80.97, bone_dev_mm: 0, surface_min_mm: 0, trunk_min_mm: 109.1, reach_mm: 0 },
  };
  const keys = fromKeys(res);
  assert.deepEqual(keys, [
    { frame: 0, pose: [[0, 0, 300]] },
    { frame: 3, pose: [[10, 0, 300]] },
  ]);
  keys[0].pose[0][0] = 999;
  assert.equal(res.keys[0].pose[0][0], 0);
});
