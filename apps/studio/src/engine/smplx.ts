// SMPL-X body: the exported neutral template (see scripts/export-smplx.py)
// as the studio's human mesh. The family shares one topology, so a model id
// only swaps the template shape; the joint map is the same for all three.
import neutralData from "../assets/smplx-neutral.json";
import femaleData from "../assets/smplx-female.json";
import maleData from "../assets/smplx-male.json";
import { createHumanoid, toYUp, type Humanoid, type HumanoidAsset } from "./humanoid";

export type BodyModelId = "neutral" | "female" | "male";
export const ASSETS: Record<BodyModelId, HumanoidAsset> = {
  neutral: neutralData as HumanoidAsset,
  female: femaleData as HumanoidAsset,
  male: maleData as HumanoidAsset,
};
export const BODY_MODELS: { id: BodyModelId; label: string }[] = [
  { id: "neutral", label: "Neutral" },
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
];

// Solver joint -> SMPL-X joint, limited to what a direction can constrain.
// The solver's 25 joints are the only pose evidence; unmapped joints (spine2,
// fingers, face) inherit their parent's orientation.
export const JOINT_MAP: Record<string, string> = {
  pelvis: "Pelvis",
  spine: "Spine1",
  chest: "Spine3",
  neck: "Neck",
  head: "Head",
  l_clavicle: "L_Collar",
  l_shoulder: "L_Shoulder",
  l_elbow: "L_Elbow",
  l_wrist: "L_Wrist",
  r_clavicle: "R_Collar",
  r_shoulder: "R_Shoulder",
  r_elbow: "R_Elbow",
  r_wrist: "R_Wrist",
  l_hip: "L_Hip",
  l_knee: "L_Knee",
  l_ankle: "L_Ankle",
  l_toe: "L_Foot",
  r_hip: "R_Hip",
  r_knee: "R_Knee",
  r_ankle: "R_Ankle",
  r_toe: "R_Foot",
};

export const toSmplx = toYUp;
export type SmplxBody = Humanoid;

export function createSmplx(color: number, opacity = 1, model: BodyModelId = "neutral"): SmplxBody {
  return createHumanoid(ASSETS[model], JOINT_MAP, color, opacity);
}

export const smplxAsset = ASSETS.neutral;
