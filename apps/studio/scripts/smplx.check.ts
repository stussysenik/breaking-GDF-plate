// Headless checks for the SMPL-X body: the exported asset is internally
// consistent, and posing it from a real record makes every driven bone point
// where the solver pose says. A wrong joint mapping or a swapped rotation
// order shows up here as a direction mismatch, not as a broken body on screen.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createSmplx, JOINT_MAP, smplxAsset, toSmplx } from "../src/engine/smplx";

let checks = 0;
function check(name: string, ok: boolean, detail = "") {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
  console.log(`ok ${name}`);
}

const n = smplxAsset.parents.length;
check("55 joints", n === 55, String(n));
check("every parent precedes its child", smplxAsset.parents.every((p, i) => i === 0 || (p >= 0 && p < i)));
check("faces index the mesh", Math.max(...smplxAsset.faces) < smplxAsset.vertices.length);
let weightErr = 0;
for (let i = 0; i < smplxAsset.skin_weight.length; i += 4) {
  const s = smplxAsset.skin_weight[i] + smplxAsset.skin_weight[i + 1] + smplxAsset.skin_weight[i + 2] + smplxAsset.skin_weight[i + 3];
  weightErr = Math.max(weightErr, Math.abs(s - 1));
}
check("skin weights sum to one", weightErr < 1e-3, String(weightErr));
check("every mapped joint exists", Object.values(JOINT_MAP).every((name) => smplxAsset.joint_names.includes(name)));

const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[]; keypoints: number[][][];
};
const pose = rec.keypoints[0];
const body = createSmplx(0x888888);
body.setPose(pose, rec.joints);

const boneAt = (name: string) => {
  const i = body.bones.findIndex((b) => b.name === name);
  if (i < 0) throw new Error(`missing bone ${name}`);
  return body.bones[i].getWorldPosition(new THREE.Vector3());
};
const solverAt = (name: string) => {
  const i = rec.joints.indexOf(name);
  if (i < 0 || !pose[i]) throw new Error(`missing joint ${name}`);
  return toSmplx(pose[i]);
};
const pairs: [string, string, string, string][] = [
  ["Pelvis", "Spine1", "pelvis", "spine"],
  ["Spine3", "Neck", "chest", "neck"],
  ["Neck", "Head", "neck", "head"],
  ["L_Shoulder", "L_Elbow", "l_shoulder", "l_elbow"],
  ["L_Elbow", "L_Wrist", "l_elbow", "l_wrist"],
  ["R_Shoulder", "R_Elbow", "r_shoulder", "r_elbow"],
  ["R_Hip", "R_Knee", "r_hip", "r_knee"],
  ["R_Knee", "R_Ankle", "r_knee", "r_ankle"],
  ["L_Hip", "L_Knee", "l_hip", "l_knee"],
  ["L_Knee", "L_Ankle", "l_knee", "l_ankle"],
  ["L_Ankle", "L_Foot", "l_ankle", "l_toe"],
];
for (const [ba, bb, sa, sb] of pairs) {
  const posed = boneAt(bb).sub(boneAt(ba)).normalize();
  const want = solverAt(sb).sub(solverAt(sa)).normalize();
  const dot = posed.dot(want);
  check(`${sa}->${sb} direction`, dot > 0.999, `dot ${dot.toFixed(4)}`);
}
const root = body.bones[0].getWorldPosition(new THREE.Vector3());
const wantRoot = toSmplx(pose[rec.joints.indexOf("pelvis")]);
check("pelvis lands on the record", root.distanceTo(wantRoot) < 1e-6, `${root.distanceTo(wantRoot)} mm`);
// Exact placement: every mapped bone sits on its solver joint. Unmapped
// in-betweens (Spine2, fingers) may drift; a mapped one may not.
let worstLand = 0;
for (const [joint, bone] of Object.entries(JOINT_MAP)) {
  const i = rec.joints.indexOf(joint);
  if (i < 0 || !pose[i]) continue;
  worstLand = Math.max(worstLand, boneAt(bone).distanceTo(toSmplx(pose[i])));
}
check("every mapped joint lands on the record", worstLand < 1e-6, `${worstLand.toFixed(1)} mm`);

console.log(`${checks}/${checks} smplx checks pass`);
