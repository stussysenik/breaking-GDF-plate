import * as THREE from 'three';
import { BONE_PAIRS } from './mannequin.js';
import { bounds2d, cop2d } from '../state/view.js';

const Z = 2;
const OXIDE = 0xa6402c;
const EMERALD = 0x0a7f5a;
const AMBER = 0xb57a12;

export function createFloor2d(scene) {
  const group = new THREE.Group();
  group.name = 'floor-2d';
  scene.add(group);

  const bones = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(BONE_PAIRS.length * 6), 3)),
    new THREE.LineBasicMaterial({ color: OXIDE, transparent: true, opacity: 0.55 })
  );
  const joints = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 3), 3)),
    new THREE.PointsMaterial({ color: OXIDE, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.9 })
  );
  const support = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineDashedMaterial({ color: AMBER, dashSize: 18, gapSize: 12, transparent: true, opacity: 0.8 })
  );
  const centre = ring(10, 14, OXIDE);
  const cop = ring(18, 24, EMERALD);
  group.add(bones, joints, support, centre, cop);

  function update(kp, forceRow) {
    const bp = bones.geometry.attributes.position;
    BONE_PAIRS.forEach(([a, b], i) => {
      bp.setXYZ(i * 2, kp[a][0], kp[a][1], Z);
      bp.setXYZ(i * 2 + 1, kp[b][0], kp[b][1], Z);
    });
    bp.needsUpdate = true;
    bones.geometry.computeBoundingSphere();

    const jp = joints.geometry.attributes.position;
    kp.forEach((p, i) => jp.setXYZ(i, p[0], p[1], Z + 1));
    jp.needsUpdate = true;
    joints.geometry.computeBoundingSphere();

    const contacts = kp.filter(p => p[2] <= 20);
    const sp = support.geometry.attributes.position;
    if (contacts.length) {
      const b = bounds2d(contacts);
      sp.setXYZ(0, b.min[0], b.min[1], Z);
      sp.setXYZ(1, b.max[0], b.min[1], Z);
      sp.setXYZ(2, b.max[0], b.max[1], Z);
      sp.setXYZ(3, b.min[0], b.max[1], Z);
      support.visible = true;
      support.computeLineDistances();
    } else support.visible = false;
    sp.needsUpdate = true;
    support.geometry.computeBoundingSphere();

    const n = Math.max(1, kp.length);
    centre.position.set(kp.reduce((s, p) => s + p[0], 0) / n, kp.reduce((s, p) => s + p[1], 0) / n, Z + 2);
    const copPt = cop2d(forceRow);
    cop.visible = !!copPt;
    if (copPt) cop.position.set(copPt[0], copPt[1], Z + 3);
  }

  return { group, update };
}

function ring(inner, outer, color) {
  return new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 24),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
}
