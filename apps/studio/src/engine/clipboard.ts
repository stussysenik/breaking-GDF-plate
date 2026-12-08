// One-slot pose clipboard, legacy's poseClip: a pose is copied under the joint
// order it was read in and pasted as per-joint deltas against the current one.
// Pure, so the app owns the slot and the math runs headless.
import { poseDeltas } from "./poses";

export type PoseClip = { joints: string[]; pose: number[][] };
export type PasteResult = { ok: true; deltas: [number, number[]][] } | { ok: false; reason: string };

export function copyPose(joints: string[], pose: number[][]): PoseClip {
  return { joints: [...joints], pose: pose.map((q) => q.slice()) };
}

export function pastePose(clip: PoseClip | null, base: number[][] | null, joints: string[] | undefined): PasteResult {
  if (!clip) return { ok: false, reason: "clipboard is empty" };
  if (!base || !joints) return { ok: false, reason: "paste needs a rig and a pose" };
  return poseDeltas(base, { name: "clipboard", joints: clip.joints, pose: clip.pose }, joints);
}
