import * as THREE from 'three';
export function buildForceGroup() { const g=new THREE.Group(); g.name='force-vectors'; return g; }
export function updateForceGroup(group, rec, frame) {
  while(group.children.length) group.remove(group.children[0]);
  const force=rec?.force, shear=rec?.shear;
  if(!Array.isArray(force)) return;
  const f=force[Math.min(frame, Math.max(0,force.length-1))]; if(!f) return;
  const sh=shear?shear[Math.min(frame, shear.length-1)] : null;
  for(let t=0;t<9;t++) for(let c=0;c<4;c++){
    const fz=Number(f?.[t]?.[c]||0); if(!(fz>1)) continue;
    const fx=Number(sh?.[t]?.[c]?.[0]||0), fy=Number(sh?.[t]?.[c]?.[1]||0);
    const [x,y]=cellCenter(t,c); const v=new THREE.Vector3(fx,fy,fz); const len=Math.min(700, v.length()*0.08); if(len<2) continue;
    const dir=v.clone().normalize();
    const arrow=new THREE.ArrowHelper(dir, new THREE.Vector3(x,y,2), len, 0xa6402c, 18, 10);
    group.add(arrow);
  }
}
function cellCenter(tile, ch){ const TILE=300, OFF=85; const ix=tile%3, iy=Math.floor(tile/3); const cx=(ix-1)*TILE, cy=(iy-1)*TILE; const quads=[[1,1],[-1,1],[-1,-1],[1,-1]]; const [sx,sy]=quads[ch]||[0,0]; return [cx+sx*OFF, cy+sy*OFF]; }
