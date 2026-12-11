import { sampleHermite } from './hermite.js';

export const JOINTS = ["pelvis","spine","chest","neck","head","l_clavicle","l_shoulder","l_elbow","l_wrist","l_hand","r_clavicle","r_shoulder","r_elbow","r_wrist","r_hand","l_hip","l_knee","l_ankle","l_heel","l_toe","r_hip","r_knee","r_ankle","r_heel","r_toe"];
export const IDX = Object.fromEntries(JOINTS.map((n,i)=>[n,i]));
const BASE_HEIGHT = 1750;
const SEG = { spine_z:140, chest_z:300, neck_z:430, head_z:520, shoulder_x:180, shoulder_z:340, upper_arm:300, forearm:260, hand:95, hip_x:95, hip_z:-30, thigh:430, shank:410, foot_back:50, foot_front:130, foot_height:90 };

function rot(yawDeg, tiltDeg, rollDeg=0) {
  const yaw=yawDeg*Math.PI/180, tilt=-tiltDeg*Math.PI/180, roll=rollDeg*Math.PI/180;
  const cz=Math.cos(yaw), sz=Math.sin(yaw), cx=Math.cos(tilt), sx=Math.sin(tilt), cr=Math.cos(roll), sr=Math.sin(roll);
  const rz=[[cz,-sz,0],[sz,cz,0],[0,0,1]], rx=[[1,0,0],[0,cx,-sx],[0,sx,cx]], rr=[[cr,-sr,0],[sr,cr,0],[0,0,1]];
  return mm(mm(rz,rx),rr);
}
function mm(a,b){ const o=[[0,0,0],[0,0,0],[0,0,0]]; for(let i=0;i<3;i++) for(let j=0;j<3;j++) for(let k=0;k<3;k++) o[i][j]+=a[i][k]*b[k][j]; return o; }
function mv(m,v){ return [m[0][0]*v[0]+m[0][1]*v[1]+m[0][2]*v[2], m[1][0]*v[0]+m[1][1]*v[1]+m[1][2]*v[2], m[2][0]*v[0]+m[2][1]*v[1]+m[2][2]*v[2]]; }
function add(a,b){ return [a[0]+b[0],a[1]+b[1],a[2]+b[2]]; }
function sub(a,b){ return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]; }
function mul(a,s){ return [a[0]*s,a[1]*s,a[2]*s]; }
function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function norm(a){ return Math.sqrt(dot(a,a)); }
function unit(a){ const n=norm(a); return n>1e-9?mul(a,1/n):[0,0,1]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }

function twoBone(root,target,l1,l2,pole){
  const delta=sub(target,root); const dist=norm(delta); const reach=l1+l2;
  const d=Math.max(Math.abs(l1-l2)+25, Math.min(reach-1e-6, dist));
  const dir = dist>1e-9?mul(delta,1/dist):[0,0,-1];
  const a=(l1*l1-l2*l2+d*d)/(2*d); const h=Math.sqrt(Math.max(0,l1*l1-a*a));
  let mid=add(root,mul(dir,a));
  let perp=sub(pole,mul(dir,dot(pole,dir))); let n=norm(perp);
  if(n<1e-9){ perp=cross(dir,[1,0,0]); n=norm(perp); }
  mid=add(mid,mul(perp,h/n));
  return [mid, add(root,mul(dir,d)), Math.max(0, dist-reach)];
}

function poseAt(doc, u) {
  const keys = doc.tracks.body.map(k => ({ u:k.u, values: poseToValues(k.pose) }));
  const periods = [0,0,0,0,360,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  const v = sampleHermite(keys, u, periods);
  return valuesToPose(v);
}
function poseToValues(p) {
  return [...p.pelvis, p.tilt,p.yaw,p.roll,p.spine_pitch||0,p.spine_twist||0, ...p.hand_l, ...p.hand_r, ...p.foot_l, ...p.foot_r, ...(p.head_look||[0,0,1700,0])];
}
function valuesToPose(v) {
  return { pelvis:v.slice(0,3), tilt:v[3], yaw:v[4], roll:v[5], spine_pitch:v[6], spine_twist:v[7], hand_l:v.slice(8,12), hand_r:v.slice(12,16), foot_l:v.slice(16,20), foot_r:v.slice(20,24), head_look:v.slice(24,28) };
}

export function buildPoseAt(doc, u) {
  const p = poseAt(doc, u);
  const s = (doc.subject?.height_mm || BASE_HEIGHT)/BASE_HEIGHT;
  const R = rot(p.yaw,p.tilt,p.roll);
  const kp = Array.from({length:25},()=>[0,0,0]);
  const pelvis = [p.pelvis[0], p.pelvis[1], p.pelvis[2]*s];
  const place = (name, local) => { const pt = add(pelvis, mv(R, mul(local,s))); kp[IDX[name]] = pt; return pt; };
  place('pelvis',[0,0,0]); place('spine',[0,0,SEG.spine_z]); place('chest',[0,0,SEG.chest_z]); place('neck',[0,0,SEG.neck_z]); place('head',[0,0,SEG.head_z]);
  for (const [side,sx] of [['l',1],['r',-1]]) {
    place(`${side}_clavicle`,[sx*0.55*SEG.shoulder_x,0,SEG.shoulder_z]);
    const shoulder = place(`${side}_shoulder`,[sx*SEG.shoulder_x,0,SEG.shoulder_z]);
    const ht = side==='l'?p.hand_l:p.hand_r;
    const hBlend = Number(ht[3]||0);
    const hang = add(shoulder, mv(R, mul([sx*0.10,0,-(SEG.upper_arm+SEG.forearm)], s)));
    const planted = [isNan(ht[0])?shoulder[0]:ht[0]*s, isNan(ht[1])?shoulder[1]:ht[1]*s, (isNan(ht[2])?0:ht[2])*s];
    const target = hBlend>0 ? lerp3(hang, planted, hBlend) : hang;
    const pole = mv(R,[0,-1,0]);
    const [elbow, hand] = twoBone(shoulder, target, SEG.upper_arm*s, (SEG.forearm+SEG.hand)*s, pole);
    const wrist = add(elbow, mul(sub(hand,elbow), SEG.forearm/(SEG.forearm+SEG.hand)));
    kp[IDX[`${side}_elbow`]]=elbow; kp[IDX[`${side}_wrist`]]=wrist; kp[IDX[`${side}_hand`]]=hand;
    const hip = place(`${side}_hip`,[sx*SEG.hip_x,0,SEG.hip_z]);
    const ft = side==='l'?p.foot_l:p.foot_r;
    const fBlend = Number(ft[3]||0);
    const fh = add(hip, mv(R, mul([sx*0.04,0,-(SEG.thigh+SEG.shank)], s)));
    const fp = [isNan(ft[0])?hip[0]:ft[0]*s, isNan(ft[1])?hip[1]:ft[1]*s, (isNan(ft[2])?90:ft[2])*s];
    const ftarget = fBlend>0 ? lerp3(fh, fp, fBlend) : fh;
    const [knee, ankle] = twoBone(hip, ftarget, SEG.thigh*s, SEG.shank*s, mv(R,[0,1,0]));
    kp[IDX[`${side}_knee`]]=knee; kp[IDX[`${side}_ankle`]]=ankle;
    const toes=[0,1,0], sole=[0,0,-1];
    const base=add(ankle,mul(sole,SEG.foot_height*s));
    kp[IDX[`${side}_heel`]]=add(base,mul(toes,-SEG.foot_back*s));
    kp[IDX[`${side}_toe`]]=add(base,mul(toes,SEG.foot_front*s));
  }
  return kp;
}
function lerp3(a,b,w){ return [a[0]*(1-w)+b[0]*w,a[1]*(1-w)+b[1]*w,a[2]*(1-w)+b[2]*w]; }
function isNan(v){ return v==='nan' || v===null || Number.isNaN(v); }
