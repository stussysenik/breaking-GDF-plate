// The dancer surface is a display choice, not a document fact: the joint
// points, the anatomical skeleton, the basic rigify rig, or one of the human
// meshes (SMPL-X templates and the Mixamo characters). One list feeds the
// stage and the settings select.
import { BODY_MODELS, type BodyModelId } from "./smplx";
import { MIXAMO_MODELS, type MixamoModelId } from "./mixamo";

export type BodyRigId = "points" | "skeleton" | "rigify" | `smplx-${BodyModelId}` | `mixamo-${MixamoModelId}`;

export const BODY_RIGS: { id: BodyRigId; label: string }[] = [
  { id: "points", label: "Points" },
  { id: "skeleton", label: "Skeleton" },
  { id: "rigify", label: "Rigify" },
  ...BODY_MODELS.map((m) => ({ id: `smplx-${m.id}` as BodyRigId, label: `SMPL-X ${m.label}` })),
  ...MIXAMO_MODELS.map((m) => ({ id: `mixamo-${m.id}` as BodyRigId, label: `Mixamo ${m.label}` })),
];

// The skinned body behind a rig id, or null when the rig draws no mesh. The
// Skeleton surface uses the neutral human template as the body its bones sit
// in, so the rig reads as a person, not a set of loose volumes.
export type BodySource =
  | { kind: "smplx"; model: BodyModelId }
  | { kind: "mixamo"; model: MixamoModelId }
  | null;

export const bodyOf = (id: BodyRigId): BodySource => {
  if (id === "skeleton") return { kind: "smplx", model: "neutral" };
  if (id.startsWith("smplx-")) return { kind: "smplx", model: id.slice(6) as BodyModelId };
  if (id.startsWith("mixamo-")) return { kind: "mixamo", model: id.slice(7) as MixamoModelId };
  return null;
};
