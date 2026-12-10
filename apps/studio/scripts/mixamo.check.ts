// Headless checks for the Mixamo bodies: every exported asset is internally
// consistent, every mapped bone exists, and posing the Y Bot from a real
// record makes each driven bone point where the solver pose says. A wrong
// joint mapping or a swapped rotation order shows up here as a direction
// mismatch, not as a broken body on screen.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { ASSETS, createMixamo, JOINT_MAP, mixamoAsset } from "../src/engine/mixamo";
import { toYUp } from "../src/engine/humanoid";

let checks = 0;
function check(name: string, ok: boolean, detail = "") {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
  console.log(`ok ${name}`);
}

for (const [id, asset] of Object.entries(ASSETS)) {
  const n = asset.parents.length;
  check(`${id}: joint names unique`, new Set(asset.joint_names).size === n, `${n} bones`);
  check(`${id}: every parent precedes its child`, asset.parents.every((p, i) => i === 0 || (p >= 0 && p < i)));
  let maxFace = 0;
  for (const f of asset.faces) maxFace = Math.max(maxFace, f);
  check(`${id}: faces index the mesh`, maxFace < asset.vertices.length, String(maxFace));
  let weightErr = 0;
  for (let i = 0; i < asset.skin_weight.length; i += 4) {
    const s = asset.skin_weight[i] + asset.skin_weight[i + 1] + asset.skin_weight[i + 2] + asset.skin_weight[i + 3];
    weightErr = Math.max(weightErr, Math.abs(s - 1));
  }
  check(`${id}: skin weights sum to one`, weightErr < 1e-3, String(weightErr));
  check(`${id}: every mapped joint exists`, Object.values(JOINT_MAP).every((name) => asset.joint_names.includes(name)));
}

const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[]; keypoints: number[][][];
};
const pose = rec.keypoints[0];
const body = createMixamo(0x888888);
check("height reads the mesh", body.heightMm > 1000 && body.heightMm < 2200, `${body.heightMm.toFixed(0)} mm`);
body.setPose(pose, rec.joints);

const boneAt = (name: string) => {
  const i = body.bones.findIndex((b) => b.name === name);
  if (i < 0) throw new Error(`missing bone ${name}`);
  return body.bones[i].getWorldPosition(new THREE.Vector3());
};
const solverAt = (name: string) => {
  const i = rec.joints.indexOf(name);
  if (i < 0 || !pose[i]) throw new Error(`missing joint ${name}`);
  return toYUp(pose[i]);
};
const pairs: [string, string, string, string][] = [
  ["Hips", "Spine1", "pelvis", "spine"],
  ["Spine2", "Neck", "chest", "neck"],
  ["Neck", "Head", "neck", "head"],
  ["LeftArm", "LeftForeArm", "l_shoulder", "l_elbow"],
  ["LeftForeArm", "LeftHand", "l_elbow", "l_wrist"],
  ["RightArm", "RightForeArm", "r_shoulder", "r_elbow"],
  ["RightUpLeg", "RightLeg", "r_hip", "r_knee"],
  ["RightLeg", "RightFoot", "r_knee", "r_ankle"],
  ["LeftUpLeg", "LeftLeg", "l_hip", "l_knee"],
  ["LeftLeg", "LeftFoot", "l_knee", "l_ankle"],
  ["LeftFoot", "LeftToeBase", "l_ankle", "l_toe"],
];
for (const [ba, bb, sa, sb] of pairs) {
  const posed = boneAt(bb).sub(boneAt(ba)).normalize();
  const want = solverAt(sb).sub(solverAt(sa)).normalize();
  const dot = posed.dot(want);
  check(`${sa}->${sb} direction`, dot > 0.999, `dot ${dot.toFixed(4)}`);
}
const root = body.bones[0].getWorldPosition(new THREE.Vector3());
const wantRoot = toYUp(pose[rec.joints.indexOf("pelvis")]);
check("pelvis lands on the record", root.distanceTo(wantRoot) < 1e-6, `${root.distanceTo(wantRoot)} mm`);
check("y bot is the default asset", mixamoAsset === ASSETS["y-bot"]);

console.log(`${checks}/${checks} mixamo checks pass`);
