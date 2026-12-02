import * as THREE from 'three';
import { JOINTS, IDX } from '../ik/rig25.js';

const BONE_PAIRS = [[0,1],[1,2],[2,3],[3,4],[2,5],[5,6],[6,7],[7,8],[8,9],[2,10],[10,11],[11,12],[12,13],[13,14],[0,15],[15,16],[16,17],[17,18],[17,19],[0,20],[20,21],[21,22],[22,23],[22,24]];
const RAD = { pelvis:90, spine:75, chest:110, neck:45, head:85, l_clavicle:35, l_shoulder:50, l_elbow:38, l_wrist:30, l_hand:28, r_clavicle:35, r_shoulder:50, r_elbow:38, r_wrist:30, r_hand:28, l_hip:55, l_knee:45, l_ankle:38, l_heel:30, l_toe:25, r_hip:55, r_knee:45, r_ankle:38, r_heel:30, r_toe:25 };

export function createMannequin(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const mat = new THREE.MeshStandardMaterial({ color: 0xd8d8d3, roughness: 0.8, metalness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9, metalness: 0.0 });
  const segments = [];
  for (const [a,b] of BONE_PAIRS) {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(1, 1, 4, 8), mat.clone());
    group.add(mesh); segments.push({ mesh, a, b });
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(85, 16, 16), mat.clone());
  group.add(head);
  const sternum = new THREE.Mesh(new THREE.BoxGeometry(18, 40, 18), dark.clone());
  group.add(sternum);
  const wire = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x333333, transparent: true, opacity: 0.7 }));
  group.add(wire);
  const jointPts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xa6402c, size: 10, sizeAttenuation: false }));
  group.add(jointPts);
  const pinGroup = new THREE.Group(); scene.add(pinGroup);

  function setMode(mode) {
    const showMesh = mode !== 'Wireframe';
    const showWire = mode !== 'Mannequin';
    segments.forEach(s => s.mesh.visible = showMesh);
    head.visible = showMesh; sternum.visible = showMesh;
    wire.visible = showWire; jointPts.visible = true;
  }

  function update(kp, pins, u) {
    const pts = [];
    segments.forEach((s, i) => {
      const A = new THREE.Vector3(...kp[s.a]); const B = new THREE.Vector3(...kp[s.b]);
      const dir = new THREE.Vector3().subVectors(B, A); const len = dir.length();
      const mid = new THREE.Vector3().addVectors(A,B).multiplyScalar(0.5);
      const r = ((RAD[JOINTS[s.a]] || 30) + (RAD[JOINTS[s.b]] || 30)) * 0.24;
      s.mesh.scale.set(r, Math.max(1, len), r);
      s.mesh.position.copy(mid);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.clone().normalize());
      pts.push(...kp[s.a], ...kp[s.b]);
    });
    head.position.set(...kp[IDX.head]);
    sternum.position.set(kp[IDX.chest][0], kp[IDX.chest][1]+55, kp[IDX.chest][2]);
    wire.geometry.dispose();
    wire.geometry = new THREE.BufferGeometry();
    wire.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts,3));
    const jp=[]; for (const p of kp) jp.push(...p);
    jointPts.geometry.dispose(); jointPts.geometry = new THREE.BufferGeometry();
    jointPts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(jp,3));
    while (pinGroup.children.length) pinGroup.remove(pinGroup.children[0]);
    for (const pin of pins || []) {
      if (u < (pin.u0 ?? 0) - 1e-6 || u > (pin.u1 ?? 1) + 1e-6) continue;
      const idx = IDX[pin.joint]; if (idx == null) continue;
      const ring = new THREE.Mesh(new THREE.RingGeometry(24, 34, 24), new THREE.MeshBasicMaterial({ color: 0xa6402c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
      ring.position.set(kp[idx][0], kp[idx][1], 1);
      pinGroup.add(ring);
    }
  }

  return { group, setMode, update };
}
