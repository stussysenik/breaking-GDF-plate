// Ad-hoc: compare world positions of the SMPL-X body against the record joints
// in the stage's Z-up frame (bodyG rotated +90x).
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createSmplx } from "../src/engine/smplx";

const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[]; keypoints: number[][][];
};
const pose = rec.keypoints[0];
const at = (name: string) => new THREE.Vector3(...pose[rec.joints.indexOf(name)]);

const body = createSmplx(0x888888, 1);
const bodyG = new THREE.Group();
bodyG.rotation.x = Math.PI / 2;
bodyG.add(body.mesh);
body.setPose(pose, rec.joints);
bodyG.updateMatrixWorld(true);

const pairs: [string, string][] = [
  ["Pelvis", "pelvis"], ["Spine1", "spine"], ["Spine3", "chest"], ["Neck", "neck"], ["Head", "head"],
  ["L_Shoulder", "l_shoulder"], ["L_Elbow", "l_elbow"], ["L_Wrist", "l_wrist"],
  ["R_Shoulder", "r_shoulder"], ["R_Elbow", "r_elbow"], ["R_Wrist", "r_wrist"],
  ["L_Hip", "l_hip"], ["L_Knee", "l_knee"], ["L_Ankle", "l_ankle"],
  ["R_Hip", "r_hip"], ["R_Knee", "r_knee"], ["R_Ankle", "r_ankle"],
];
let worst = 0;
for (const [bone, joint] of pairs) {
  const b = body.bones.find((x) => x.name === bone);
  if (!b) { console.log(`missing bone ${bone}`); continue; }
  const w = b.getWorldPosition(new THREE.Vector3());
  const r = at(joint);
  const d = w.distanceTo(r);
  worst = Math.max(worst, d);
  console.log(`${bone.padEnd(15)} vs ${joint.padEnd(10)} d=${d.toFixed(1)}mm`);
}
console.log(`worst ${worst.toFixed(1)}mm`);
const box = new THREE.Box3().setFromObject(body.mesh);
const rb = new THREE.Box3();
for (const p of pose) rb.expandByPoint(new THREE.Vector3(...p));
console.log("mesh world box", box.min.toArray().map((v) => v.toFixed(0)), box.max.toArray().map((v) => v.toFixed(0)));
console.log("record box    ", rb.min.toArray().map((v) => v.toFixed(0)), rb.max.toArray().map((v) => v.toFixed(0)));
