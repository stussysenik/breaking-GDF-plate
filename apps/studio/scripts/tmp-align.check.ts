// Ad-hoc: compare world positions of the rigify mannequin and the Mixamo body
// against the record joints, in the stage's Z-up frame (bodyG rotated +90x).
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createRigify } from "../src/engine/rigify";
import { createMixamo } from "../src/engine/mixamo";

const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[]; keypoints: number[][][];
};
const pose = rec.keypoints[0];
const at = (name: string) => {
  const i = rec.joints.indexOf(name);
  return new THREE.Vector3(...pose[i]);
};

const rig = createRigify(0x222222, 0xd9c7b4);
rig.setPose(pose, rec.joints);

const body = createMixamo(0x888888);
const bodyG = new THREE.Group();
bodyG.rotation.x = Math.PI / 2;
bodyG.add(body.mesh);
body.setPose(pose, rec.joints);
bodyG.updateMatrixWorld(true);

const pairs: [string, string][] = [
  ["Hips", "pelvis"], ["Spine", "spine"], ["Spine1", "chest"], ["Neck", "neck"], ["Head", "head"],
  ["LeftArm", "l_shoulder"], ["LeftForeArm", "l_elbow"], ["LeftHand", "l_wrist"],
  ["RightArm", "r_shoulder"], ["RightForeArm", "r_elbow"], ["RightHand", "r_wrist"],
  ["LeftUpLeg", "l_hip"], ["LeftLeg", "l_knee"], ["LeftFoot", "l_ankle"],
  ["RightUpLeg", "r_hip"], ["RightLeg", "r_knee"], ["RightFoot", "r_ankle"],
];
let worst = 0;
for (const [bone, joint] of pairs) {
  const b = body.bones.find((x) => x.name === bone);
  if (!b) { console.log(`missing bone ${bone}`); continue; }
  const w = b.getWorldPosition(new THREE.Vector3());
  const r = at(joint);
  const d = w.distanceTo(r);
  worst = Math.max(worst, d);
  console.log(`${bone.padEnd(12)} vs ${joint.padEnd(10)} d=${d.toFixed(1)}mm  world ${w.toArray().map((v) => v.toFixed(0))} record ${r.toArray().map((v) => v.toFixed(0))}`);
}
console.log(`worst ${worst.toFixed(1)}mm`);

// Mesh bounds vs record bounds.
const box = new THREE.Box3().setFromObject(body.mesh);
const rb = new THREE.Box3();
for (const p of pose) rb.expandByPoint(new THREE.Vector3(...p));
console.log("mesh world box", box.min.toArray().map((v) => v.toFixed(0)), box.max.toArray().map((v) => v.toFixed(0)));
console.log("record box    ", rb.min.toArray().map((v) => v.toFixed(0)), rb.max.toArray().map((v) => v.toFixed(0)));
