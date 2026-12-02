import * as THREE from 'three';
import { sampleHermite } from '../ik/hermite.js';

export function createCameraRig() {
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 20000);
  camera.up.set(0, 0, 1);
  const target = new THREE.Vector3(0, 0, 500);
  let orbit = { theta: -Math.PI * 0.7, phi: 1.05, radius: 3200 };
  let useOrbit = false;
  function setPreset(name) {
    useOrbit = false;
    if (name === 'Front') orbit = { theta: -Math.PI/2, phi: 1.1, radius: 3200 };
    else if (name === 'Side') orbit = { theta: 0, phi: 1.1, radius: 3200 };
    else if (name === 'Plan') orbit = { theta: -Math.PI/2, phi: 0.01, radius: 3600 };
    else if (name === 'Force') orbit = { theta: -Math.PI*0.75, phi: 0.9, radius: 2800 };
    else if (name === 'Tripod') orbit = { theta: -Math.PI*0.8, phi: 1.2, radius: 3600 };
    else orbit = { theta: -Math.PI * 0.7, phi: 1.05, radius: 3200 };
  }
  function update(state, u) {
    const preset = state.ui.cameraPreset || 'Track';
    const camKeys = (state.doc.tracks.camera || []).slice().sort((a,b)=>a.u-b.u);
    if (camKeys.length >= 1 && !useOrbit) {
      const keys = camKeys.map(k => ({ u: k.u, values: [...(k.pos||[2200,-2200,1700]), ...(k.target||[0,0,500]), Number(k.fov||40)] }));
      const v = sampleHermite(keys, u, [0,0,0,0,0,0,0]);
      camera.position.set(v[0], v[1], v[2]); target.set(v[3], v[4], v[5]); camera.fov = v[6];
      camera.updateProjectionMatrix(); camera.lookAt(target); return;
    }
    if (!useOrbit) setPreset(preset);
    const p = Math.max(0.01, Math.min(Math.PI - 0.01, orbit.phi));
    camera.position.set(target.x + orbit.radius * Math.sin(p) * Math.cos(orbit.theta), target.y + orbit.radius * Math.sin(p) * Math.sin(orbit.theta), target.z + orbit.radius * Math.cos(p));
    camera.fov = 40; camera.updateProjectionMatrix(); camera.lookAt(target);
  }
  const rig = { camera, target, update, setPreset, get orbit(){return orbit;}, set orbit(v){orbit=v; useOrbit=true;}, get useOrbit(){return useOrbit;}, set useOrbit(v){useOrbit=v;} };
  return rig;
}
