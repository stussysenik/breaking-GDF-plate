// The dancer surface is a display choice, not a document fact: the joint
// points, the anatomical skeleton, the basic rigify rig, or the SMPL-X human
// mesh. One list feeds the stage and the settings select.
import { BODY_MODELS, type BodyModelId } from "./smplx";

export type BodyRigId = "points" | "skeleton" | "rigify" | `smplx-${BodyModelId}`;

export const BODY_RIGS: { id: BodyRigId; label: string }[] = [
  { id: "points", label: "Points" },
  { id: "skeleton", label: "Skeleton" },
  { id: "rigify", label: "Rigify" },
  ...BODY_MODELS.map((m) => ({ id: `smplx-${m.id}` as BodyRigId, label: `SMPL-X ${m.label}` })),
];

// The SMPL-X model behind a rig id, or null when the rig draws no mesh.
export const smplxOf = (id: BodyRigId): BodyModelId | null =>
  id.startsWith("smplx-") ? (id.slice(6) as BodyModelId) : null;
