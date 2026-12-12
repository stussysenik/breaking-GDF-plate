// Ad-hoc: every body rig against a real record, in the stage's Z-up frame.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { BODY_RIGS, bodyOf } from "../src/engine/body";
import { createMixamo, JOINT_MAP as MIXAMO_MAP } from "../src/engine/mixamo";
import { createSmplx, JOINT_MAP as SMPLX_MAP } from "../src/engine/smplx";

const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[]; keypoints: number[][][];
};
const pose = rec.keypoints[0];
const solverAt = (name: string) => {
  const i = rec.joints.indexOf(name);
  return i < 0 || !pose[i] ? null : new THREE.Vector3(...pose[i]);
};
const rb = new THREE.Box3();
for (const p of pose) rb.expandByPoint(new THREE.Vector3(...p));

for (const r of BODY_RIGS) {
  const src = bodyOf(r.id);
  if (!src) continue;
  const body = src.kind === "mixamo" ? createMixamo(0x888888, 1, src.model) : createSmplx(0x888888, 1, src.model);
  const map = src.kind === "mixamo" ? MIXAMO_MAP : SMPLX_MAP;
  const g = new THREE.Group();
  g.rotation.x = Math.PI / 2;
  g.add(body.mesh);
  body.setPose(pose, rec.joints);
  g.updateMatrixWorld(true);
  let worst = 0;
  let worstName = "";
  for (const [joint, bone] of Object.entries(map)) {
    const want = solverAt(joint);
    const b = body.bones.find((x) => x.name === bone);
    if (!want || !b) continue;
    const d = b.getWorldPosition(new THREE.Vector3()).distanceTo(want);
    if (d > worst) { worst = d; worstName = `${bone} vs ${joint}`; }
  }
  const box = new THREE.Box3().setFromObject(body.mesh);
  const dh = Math.abs((box.max.z - box.min.z) - (rb.max.z - rb.min.z));
  const dw = Math.abs((box.max.x - box.min.x) - (rb.max.x - rb.min.x));
  const dd = Math.abs((box.max.y - box.min.y) - (rb.max.y - rb.min.y));
  console.log(`${r.id.padEnd(16)} worstJoint ${worst.toFixed(1)}mm ${worstName.padEnd(28)} boxΔ h${dh.toFixed(0)} w${dw.toFixed(0)} d${dd.toFixed(0)} meshH ${(box.max.z - box.min.z).toFixed(0)} recH ${(rb.max.z - rb.min.z).toFixed(0)}`);
}
