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
// Rest world positions come from the bind pose, so they must be read before
// setPose: the twist check below compares against the bone's own rest axis.
body.mesh.updateMatrixWorld(true);
const restAt = new Map(body.bones.map((b) => [b.name, b.getWorldPosition(new THREE.Vector3())]));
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
// A driven bone must not roll about its own segment: the twist is unobservable
// from joint positions, so it inherits from the parent chain. A shortest-arc
// reset per bone passes every direction check above and still candy-wraps the
// skin, which is exactly how it shipped once. The pelvis is the exception: the
// hip line is in the record too, so the root's twist is set, not inherited.
const restAxis = new Map(pairs.map(([ba, bb]) => [ba, restAt.get(bb)!.clone().sub(restAt.get(ba)!).normalize()]));
const twistDeg = (q: THREE.Quaternion, axis: THREE.Vector3) =>
  THREE.MathUtils.radToDeg(2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w));
for (const [ba] of pairs) {
  if (ba === "Hips") continue;
  const i = body.bones.findIndex((b) => b.name === ba);
  const tw = twistDeg(body.bones[i].quaternion, restAxis.get(ba)!);
  check(`${ba} twist inherits`, Math.abs(tw) < 0.5, `${tw.toFixed(1)} deg`);
}
const restUp = restAt.get("Spine1")!.clone().sub(restAt.get("Hips")!).normalize();
const restRight = restAt.get("RightUpLeg")!.clone().sub(restAt.get("LeftUpLeg")!).normalize();
const restFront = new THREE.Vector3().crossVectors(restUp, restRight).normalize();
const posedFront = restFront.clone().applyQuaternion(body.bones[0].quaternion);
const wantUp = solverAt("spine").sub(solverAt("pelvis")).normalize();
const wantRight = solverAt("r_hip").sub(solverAt("l_hip")).normalize();
const wantFront = new THREE.Vector3().crossVectors(wantUp, wantRight).normalize();
const faceDot = posedFront.dot(wantFront);
check("pelvis faces the record", faceDot > 0.999, `dot ${faceDot.toFixed(4)}`);
const root = body.bones[0].getWorldPosition(new THREE.Vector3());
const wantRoot = toYUp(pose[rec.joints.indexOf("pelvis")]);
check("pelvis lands on the record", root.distanceTo(wantRoot) < 1e-6, `${root.distanceTo(wantRoot)} mm`);
// Exact placement: every mapped bone sits on its solver joint. Unmapped
// in-betweens (Spine, Spine1) may drift; a mapped one may not.
let worstLand = 0;
for (const [joint, bone] of Object.entries(JOINT_MAP)) {
  const i = rec.joints.indexOf(joint);
  if (i < 0 || !pose[i]) continue;
  worstLand = Math.max(worstLand, boneAt(bone).distanceTo(toYUp(pose[i])));
}
check("every mapped joint lands on the record", worstLand < 1e-6, `${worstLand.toFixed(1)} mm`);
// Proportion: a driven bone's skinning map must spread the record's segment
// length over the mesh's rest span instead of concentrating the difference at
// the joint. The waist is the worst case (Y Bot Hips-Spine1 217 mm against the
// record's 137 mm pelvis-spine), so its rest midpoint must land at half the
// record length from the posed head, not at half the mesh's.
const waistRest = restAt.get("Spine1")!.clone().sub(restAt.get("Hips")!);
const waistPose = solverAt("spine").clone().sub(solverAt("pelvis"));
const hipsIdx = body.bones.findIndex((b) => b.name === "Hips");
body.mesh.skeleton.update();
const waistMap = new THREE.Matrix4().multiplyMatrices(body.bones[hipsIdx].matrixWorld, body.mesh.skeleton.boneInverses[hipsIdx]);
const waistMid = restAt.get("Hips")!.clone().addScaledVector(waistRest, 0.5).applyMatrix4(waistMap);
const midFromHead = waistMid.distanceTo(solverAt("pelvis"));
check("waist distributes the record length", Math.abs(midFromHead - waistPose.length() / 2) < 1, `${midFromHead.toFixed(1)} mm of ${(waistPose.length() / 2).toFixed(1)} mm`);
check("y bot is the default asset", mixamoAsset === ASSETS["y-bot"]);

console.log(`${checks}/${checks} mixamo checks pass`);
