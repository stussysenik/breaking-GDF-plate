import * as THREE from 'three';

export function createStage(renderer, scene) {
  scene.background = new THREE.Color(0xececea);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.95);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(1000, -1200, 1800);
  scene.add(dir);
  const deck = new THREE.Group(); deck.name = 'deck';
  const base = new THREE.Mesh(new THREE.PlaneGeometry(904, 904), new THREE.MeshStandardMaterial({ color: 0xf2f2ef, transparent: true, opacity: 0.96 }));
  deck.add(base);
  deck.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(904,904)), new THREE.LineBasicMaterial({ color: 0x888888 })));
  for (let iy=0; iy<3; iy++) for (let ix=0; ix<3; ix++) {
    const x = (ix-1)*300, y = (iy-1)*300;
    deck.add(Object.assign(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(300,300)), new THREE.LineBasicMaterial({ color: 0xbbbbb5, transparent:true, opacity:0.8 })), {position:new THREE.Vector3(x,y,0.5)}));
  }
  scene.add(deck);
  return { hemi, dir, deck, base };
}

export function applyTheme(scene, stage) {
  const dark = document.documentElement.dataset.theme === 'dark';
  scene.background = new THREE.Color(dark ? 0x191919 : 0xececea);
  const base = stage.base || stage;
  if (base.material) base.material.color.set(dark ? 0x1f1f1f : 0xf2f2ef);
}
