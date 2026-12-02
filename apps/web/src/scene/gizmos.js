import * as THREE from 'three';
export function makeGizmo() {
  const g = new THREE.Group();
  const mat = (c)=>new THREE.MeshBasicMaterial({color:c,depthTest:false,transparent:true,opacity:0.9});
  const arrow = (dir,color)=>{
    const m = new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.2,90,8), mat(color));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(6,16,12), mat(color));
    m.position.copy(dir.clone().multiplyScalar(45));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.clone().normalize());
    cone.position.copy(dir.clone().multiplyScalar(98));
    cone.quaternion.copy(m.quaternion);
    const grp=new THREE.Group(); grp.add(m,cone); grp.userData.axis=color; g.add(grp); return grp;
  };
  arrow(new THREE.Vector3(1,0,0),0xb04a2f);
  arrow(new THREE.Vector3(0,1,0),0x5f7a3a);
  arrow(new THREE.Vector3(0,0,1),0x2f5f9f);
  g.visible=false;
  return g;
}
