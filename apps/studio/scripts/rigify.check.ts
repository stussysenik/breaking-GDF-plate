// Headless checks for the rigify rig: every driven bone exists in both the
// local metarig and the record, bones tile their solver segment in rig order,
// the chain stays connected at the solver joints, leaves run past the last
// joint, and the athletic build is fully placed.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createRigify, DRIVE } from "../src/engine/rigify";
import { limbActivation } from "../src/engine/activation";

let checks = 0;
function check(name: string, ok: boolean, detail = "") {
  checks++;
  if (!ok) throw new Error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
  console.log(`ok ${name}`);
}

const rig = createRigify(0x222222, 0xd9c7b4);
const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[]; keypoints: number[][][];
};
const pose = rec.keypoints[0];
rig.setPose(pose, rec.joints);

check("the kept chain is the humanoid rig", rig.names.length === 23, String(rig.names.length));
for (const [bone, [a, b]] of Object.entries(DRIVE)) {
  check(`${bone} maps to real joints`, rec.joints.includes(a) && rec.joints.includes(b), `${a}, ${b}`);
}

const at = (name: string) => {
  const i = rec.joints.indexOf(name);
  if (i < 0 || !pose[i]) throw new Error(`missing joint ${name}`);
  return new THREE.Vector3(...pose[i]);
};
const posed = (name: string) => {
  const p = rig.posed(name);
  if (!p) throw new Error(`missing posed bone ${name}`);
  return p;
};

// Every non-leaf bone lies on its segment, in order, and the group tiles it.
for (const [bone, [a, b]] of Object.entries(DRIVE)) {
  if (["hand.L", "hand.R", "toe.L", "toe.R"].includes(bone)) continue;
  const p = posed(bone);
  const pa = at(a), seg = at(b).sub(pa);
  const len = seg.length();
  const tof = (v: THREE.Vector3) => v.clone().sub(pa).dot(seg) / (len * len);
  const off = (v: THREE.Vector3) => v.clone().sub(pa).sub(seg.clone().multiplyScalar(tof(v))).length();
  const t0 = tof(p.head), t1 = tof(p.tail);
  check(`${bone} lies on ${a}>${b}`, off(p.head) < 1e-6 && off(p.tail) < 1e-6 && t0 >= -1e-9 && t1 <= 1 + 1e-9 && t1 > t0,
    `t ${t0.toFixed(4)}..${t1.toFixed(4)} off ${Math.max(off(p.head), off(p.tail)).toExponential(2)}`);
}
for (const key of ["pelvis>spine", "spine>chest", "chest>neck", "neck>head"]) {
  const names = Object.keys(DRIVE).filter((n) => DRIVE[n].join(">") === key && !n.startsWith("hand") && !n.startsWith("toe"));
  const first = posed(names[0]), last = posed(names[names.length - 1]);
  const pa = at(key.split(">")[0]), pb = at(key.split(">")[1]);
  check(`${key} tiled end to end`, first.head.distanceTo(pa) < 1e-6 && last.tail.distanceTo(pb) < 1e-6,
    `${first.head.distanceTo(pa)} / ${last.tail.distanceTo(pb)}`);
}

// The chain is connected where the solver joints meet.
for (const [up, down, joint] of [
  ["thigh.L", "shin.L", "l_knee"], ["shin.L", "foot.L", "l_ankle"],
  ["thigh.R", "shin.R", "r_knee"], ["shin.R", "foot.R", "r_ankle"],
  ["upper_arm.L", "forearm.L", "l_elbow"], ["forearm.L", "hand.L", "l_wrist"],
  ["upper_arm.R", "forearm.R", "r_elbow"], ["forearm.R", "hand.R", "r_wrist"],
] as const) {
  const gap = posed(up).tail.distanceTo(posed(down).head);
  check(`${up} meets ${down} at ${joint}`, gap < 1e-6 && posed(down).head.distanceTo(at(joint)) < 1e-6, `${gap} mm`);
}

// Leaves continue their segment past the last joint by a positive length.
for (const [leaf, parent, a, b] of [
  ["hand.L", "forearm.L", "l_elbow", "l_wrist"], ["hand.R", "forearm.R", "r_elbow", "r_wrist"],
  ["toe.L", "foot.L", "l_ankle", "l_toe"], ["toe.R", "foot.R", "r_ankle", "r_toe"],
] as const) {
  const p = posed(leaf), start = posed(parent).tail;
  const d = at(b).sub(at(a)).normalize();
  const out = p.tail.clone().sub(start);
  check(`${leaf} extends ${parent} past the joint`, p.head.distanceTo(start) < 1e-6 && out.length() > 1 && out.normalize().dot(d) > 0.999);
}

// The build: skeleton layer (skull + one dot per bone) and mannequin layer
// (22 tapered segments, 13 joint spheres, 2 torso volumes, head), each placed
// with a finite positive scale after posing.
let meshes = 0, bad = 0;
rig.group.traverse((o) => {
  const m = o as THREE.Mesh;
  if (!m.isMesh) return;
  meshes++;
  const s = m.scale;
  if (![s.x, s.y, s.z].every((v) => Number.isFinite(v) && v > 0)) bad++;
});
check("both layers placed", meshes === 62 && bad === 0, `${meshes} meshes, ${bad} bad`);
check("layers toggle", rig.muscles() === false, "default is the skeleton");
rig.setMuscles(true);
check("mannequin layer on", rig.muscles() === true);
rig.setMuscles(false);

// A second pose keeps every bone on its segment: the mapping is pose-free.
rig.setPose(rec.keypoints[100], rec.joints);
let drift = 0;
for (const [bone, [a, b]] of Object.entries(DRIVE)) {
  const p = posed(bone);
  const pa = new THREE.Vector3(...rec.keypoints[100][rec.joints.indexOf(a)]);
  const seg = new THREE.Vector3(...rec.keypoints[100][rec.joints.indexOf(b)]).sub(pa);
  const len = seg.length();
  const off = (v: THREE.Vector3) => v.clone().sub(pa).sub(seg.clone().multiplyScalar(v.clone().sub(pa).dot(seg) / (len * len))).length();
  drift = Math.max(drift, off(p.head), off(p.tail));
}
check("bones stay on their segments across poses", drift < 1e-6, `${drift.toExponential(2)} mm`);

// Activation attribution: a loaded tile goes to the nearest planted limb and
// shares normalise; an empty frame (no load or no contact) is rest.
const flat = (n: number) => Array.from({ length: n }, () => [0, 0, 0]);
const limbNames = ["l_heel", "l_toe", "r_heel", "r_toe", "l_hand", "r_hand"];
const planted = flat(6).map((p, i) => (i < 2 ? [0, 0, 0] : [0, 0, 500]));
const airborne = flat(6).map(() => [0, 0, 500]);
const tiles = (loads: Record<number, number[]>) => {
  const out = Array.from({ length: 9 }, () => [0, 0, 0, 0]);
  for (const [t, v] of Object.entries(loads)) out[+t] = v;
  return out;
};
const aLeg = limbActivation(tiles({ 4: [100, 100, 0, 0] }), planted, limbNames);
check("centre load goes to the planted leg", aLeg.l_leg === 1 && aLeg.l_hand === 0, JSON.stringify(aLeg));
check("no load is rest", Object.values(limbActivation(undefined, planted, limbNames)).every((v) => v === 0));
check("no contact is rest", Object.values(limbActivation(tiles({ 4: [100, 0, 0, 0] }), airborne, limbNames)).every((v) => v === 0));
const handNear = planted.map((p, i) => (i === 4 ? [50, 0, 0] : i < 2 ? [900, 900, 0] : [0, 0, 500]));
const aHand = limbActivation(tiles({ 4: [100, 0, 0, 0] }), handNear, limbNames);
check("the nearest planted limb takes the tile", aHand.l_hand === 1 && aHand.l_leg === 0, JSON.stringify(aHand));
const atCorners = planted.map((p, i) => (i === 4 ? [-300, -300, 0] : i < 2 ? [300, 300, 0] : [0, 0, 500]));
const aSplit = limbActivation(tiles({ 0: [100, 0, 0, 0], 8: [300, 0, 0, 0] }), atCorners, limbNames);
check("shares normalise per limb", Math.abs(aSplit.l_hand - 0.25) < 1e-9 && Math.abs(aSplit.l_leg - 0.75) < 1e-9, JSON.stringify(aSplit));

// The mannequin: a loaded limb's volume thickens, null is rest, and every
// scale stays finite and positive.
const meshOf = (name: string) => {
  let found: THREE.Mesh | null = null;
  rig.group.traverse((o) => { if ((o as THREE.Mesh).name === name) found = o as THREE.Mesh; });
  if (!found) throw new Error(`missing mesh ${name}`);
  return found;
};
const thighL = meshOf("muscle:thigh.L");
const thighR = meshOf("muscle:thigh.R");
rig.setActivation({ l_leg: 1, r_leg: 0, l_hand: 0, r_hand: 0 });
check("a loaded limb thickens", thighL.scale.x > 1.4 && thighR.scale.x === 1, `${thighL.scale.x} / ${thighR.scale.x}`);
rig.setActivation(null);
check("an empty frame is rest", thighL.scale.x === 1 && thighL.scale.z === 1 && thighR.scale.x === 1);
rig.setActivation({ l_leg: 1, r_leg: 1, l_hand: 1, r_hand: 1 });
let badScale = 0;
rig.group.traverse((o) => {
  const m = o as THREE.Mesh;
  if (!m.isMesh) return;
  const s = m.scale;
  if (![s.x, s.y, s.z].every((v) => Number.isFinite(v) && v > 0)) badScale++;
});
check("activation scales stay finite", badScale === 0, String(badScale));

console.log(`${checks}/${checks} rigify checks pass`);
