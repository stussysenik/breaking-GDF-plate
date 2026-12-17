// Pure conversions for server-generated mechanism keys (no fetch, headless-testable).

import type {
  GeneratedKeysOk,
  PowermoveMechanism,
} from "../../../../packages/contracts/src/index";

export type StageKey = { frame: number; pose: number[][] };

export function fromKeys(res: GeneratedKeysOk): StageKey[] {
  return res.keys.map((k) => ({ frame: k.frame, pose: k.pose.map((row) => row.slice()) }));
}

export function mechanismDefaults(mech: PowermoveMechanism) {
  return {
    revolutions: mech.revolutions,
    seconds_per_rev: mech.seconds_per_rev,
    plant_side: mech.plant_side,
    key_step: mech.key_step,
  };
}
