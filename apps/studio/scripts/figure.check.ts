// Headless check of the drawn figure's doubled limb bones. Each pair must
// straddle the joint's hinge (perpendicular to the limb's own plane), sit
// symmetric about the joint, and aim its mean axis at the far joint, so a
// regression to world-up offsets or a one-sided pair fails here, not on screen.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { buildFigure } from "../src/engine/stage";

const rec = JSON.parse(readFileSync(new URL("../../web/cmu-85-10.json", import.meta.url), "utf8")) as {
  joints: string[];
  bones: [number, number][];
  keypoints: number[][][];
};
const joints = rec.joints;
const skeleton = rec.bones.map(([a, b]) => ({ a, b }));
const pose = rec.keypoints[0];
const group = buildFigure(pose, skeleton, joints, 1, 0x888888, 1);

const at = (name: string) => {
  const i = joints.indexOf(name);
  if (i < 0 || !pose[i]) throw new Error(`joint missing from the record: ${name}`);
  return new THREE.Vector3(pose[i][0], pose[i][1], pose[i][2]);
};
const meshes = new Map<string, THREE.Mesh>();
group.traverse((o) => {
  if (o.name.startsWith("bone:")) meshes.set(o.name, o as THREE.Mesh);
});

let pass = 0;
let fail = 0;
const check = (ok: boolean, what: string, detail: string) => {
  if (ok) pass++;
  else {
    fail++;
    console.log(`FAIL ${what} — ${detail}`);
  }
};
const near = (x: number) => x.toExponential(2);
// Relative perpendicularity: 1e-9 rejects a world-up offset on any limb that
// is not exactly vertical, and accepts the exact cross product.
const perp = (o: THREE.Vector3, u: THREE.Vector3) =>
  u.lengthSq() === 0 || Math.abs(o.dot(u)) / (o.length() * u.length()) < 1e-9;

check(!perp(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 1, 0)), "control: predicate rejects oblique pair", "world up vs a 45° axis");
check(perp(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)), "control: predicate accepts orthogonal pair", "world up vs world x");

const UP = new THREE.Vector3(0, 1, 0);
const PAIRS = [["l_knee", "l_ankle"], ["r_knee", "r_ankle"], ["l_elbow", "l_wrist"], ["r_elbow", "r_wrist"]] as const;

for (const [na, nb] of PAIRS) {
  const tag = `${na}-${nb}`;
  const m1 = meshes.get(`bone:${tag}:-1`);
  const m2 = meshes.get(`bone:${tag}:1`);
  check(!!m1 && !!m2, `${tag}: both shafts drawn`, m1 ? (m2 ? "ok" : "missing +1") : "missing -1");
  if (!m1 || !m2) continue;

  const pa = at(na);
  const pb = at(nb);
  const parentName = na.includes("knee") ? na.replace("knee", "hip") : na.replace("elbow", "shoulder");
  const parent = at(parentName);
  const v = pb.clone().sub(pa);
  const s1 = m1.position.clone();
  const s2 = m2.position.clone();
  const o = s1.clone().sub(s2);
  const mid = s1.clone().add(s2).multiplyScalar(0.5);

  check(o.length() > 1e-6, `${tag}: shafts are separated`, `|offset| ${near(o.length())} mm`);
  check(mid.distanceTo(pa) < 1e-6, `${tag}: pair centred on the joint`, `midpoint is ${near(mid.distanceTo(pa))} mm from ${na}`);
  check(perp(o, pa.clone().sub(parent)), `${tag}: hinge ⟂ incoming segment`, `|cos| ${near(Math.abs(o.dot(pa.clone().sub(parent))) / (o.length() * pa.clone().sub(parent).length()))}`);
  check(perp(o, v), `${tag}: hinge ⟂ limb segment`, `|cos| ${near(Math.abs(o.dot(v)) / (o.length() * v.length()))}`);

  const d1 = UP.clone().applyQuaternion(m1.quaternion);
  const d2 = UP.clone().applyQuaternion(m2.quaternion);
  const dsum = d1.clone().add(d2);
  const vhat = v.clone().normalize();
  check(dsum.length() > 1e-9, `${tag}: shafts aim down the limb`, `|d1+d2| ${near(dsum.length())}`);
  check(dsum.length() > 1e-9 && dsum.clone().normalize().cross(vhat).length() < 1e-9,
    `${tag}: mean axis through the far joint`, `cross ${near(dsum.clone().normalize().cross(vhat).length())}`);
  check(dsum.dot(v) > 0, `${tag}: pair points joint → far end`, `dot ${near(dsum.dot(v))}`);
  check(d1.angleTo(d2) > 1e-4, `${tag}: shafts are not parallel`, `angle ${near(d1.angleTo(d2))} rad`);

  m1.geometry.computeBoundingBox();
  m2.geometry.computeBoundingBox();
  const b1 = m1.geometry.boundingBox!;
  const b2 = m2.geometry.boundingBox!;
  const same = b1.min.distanceTo(b2.min) < 1e-9 && b1.max.distanceTo(b2.max) < 1e-9;
  check(same, `${tag}: both shafts share one shape`, `bbox Δ ${near(Math.max(b1.min.distanceTo(b2.min), b1.max.distanceTo(b2.max)))}`);
}

console.log(`${pass}/${pass + fail} figure checks pass`);
if (fail > 0) process.exit(1);
