import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createMixamo } from "../src/engine/mixamo";
import { toYUp } from "../src/engine/humanoid";

const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[]; keypoints: number[][][];
};
const pose = rec.keypoints[0];
const body = createMixamo(0x888888);
body.mesh.updateMatrixWorld(true);
body.setPose(pose, rec.joints);
const hips = body.bones[0];
console.log("hips.position", hips.position.toArray().map((v) => v.toFixed(1)));
console.log("toYUp(pelvis)", toYUp(pose[rec.joints.indexOf("pelvis")]).toArray().map((v) => v.toFixed(1)));
console.log("mesh world matrix", body.mesh.matrixWorld.elements.map((v) => v.toFixed(2)));
const w0 = hips.getWorldPosition(new THREE.Vector3());
console.log("hips world (no group)", w0.toArray().map((v) => v.toFixed(1)));
const g = new THREE.Group();
g.rotation.x = Math.PI / 2;
g.add(body.mesh);
g.updateMatrixWorld(true);
const w1 = hips.getWorldPosition(new THREE.Vector3());
console.log("hips world (group +90x)", w1.toArray().map((v) => v.toFixed(1)));
