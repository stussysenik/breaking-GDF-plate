// Mixamo body: the Y Bot and Ch dancer meshes imported from FBX by
// assets/body-models/mixamo_dump.py. Each asset carries the merged mesh,
// top-4 skin weights, rest joints and the bone tree in Y-up meters, the same
// shape as the SMPL-X assets, so one stage transform serves both bodies.
import yBotData from "../assets/mixamo-y-bot.json";
import ch14Data from "../assets/mixamo-ch14.json";
import ch33Data from "../assets/mixamo-ch33.json";
import ch42Data from "../assets/mixamo-ch42.json";
import { createHumanoid, type Humanoid, type HumanoidAsset } from "./humanoid";

export type MixamoModelId = "y-bot" | "ch14" | "ch33" | "ch42";
export const ASSETS: Record<MixamoModelId, HumanoidAsset> = {
  "y-bot": yBotData as HumanoidAsset,
  ch14: ch14Data as HumanoidAsset,
  ch33: ch33Data as HumanoidAsset,
  ch42: ch42Data as HumanoidAsset,
};
export const MIXAMO_MODELS: { id: MixamoModelId; label: string }[] = [
  { id: "y-bot", label: "Y Bot" },
  { id: "ch14", label: "Ch14" },
  { id: "ch33", label: "Ch33" },
  { id: "ch42", label: "Ch42" },
];

// Solver joint -> Mixamo bone. Mixamo keeps CMU's bone names, so the BVH
// importer's aliases (packages/bf/src/bf/bvh.py) apply unchanged, except
// chest: Mixamo has three spine bones to CMU's two, so Spine2 is the ribcage.
export const JOINT_MAP: Record<string, string> = {
  pelvis: "Hips",
  spine: "Spine1",
  chest: "Spine2",
  neck: "Neck",
  head: "Head",
  l_clavicle: "LeftShoulder",
  l_shoulder: "LeftArm",
  l_elbow: "LeftForeArm",
  l_wrist: "LeftHand",
  r_clavicle: "RightShoulder",
  r_shoulder: "RightArm",
  r_elbow: "RightForeArm",
  r_wrist: "RightHand",
  l_hip: "LeftUpLeg",
  l_knee: "LeftLeg",
  l_ankle: "LeftFoot",
  l_toe: "LeftToeBase",
  r_hip: "RightUpLeg",
  r_knee: "RightLeg",
  r_ankle: "RightFoot",
  r_toe: "RightToeBase",
};

export const mixamoAsset = ASSETS["y-bot"];

export function createMixamo(color: number, opacity = 1, model: MixamoModelId = "y-bot"): Humanoid {
  return createHumanoid(ASSETS[model], JOINT_MAP, color, opacity);
}
