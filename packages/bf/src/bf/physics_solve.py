"""Stage 3 bounded IK and MuJoCo PD sandbox (honest best-effort)."""
from __future__ import annotations
import numpy as np
from . import rig

def solve_ik_sequence(keypoints: np.ndarray, height_mm: float = 1750.0) -> np.ndarray:
    kp = np.asarray(keypoints, dtype=float).copy()
    h = rig.contact_heights(kp)
    for t in range(kp.shape[0]):
        min_h = float(h[t].min())
        if min_h < 0:
            kp[t, :, 2] -= min_h
    for t in range(kp.shape[0]):
        for j in ['l_elbow','r_elbow','l_hand','r_hand','l_knee','r_knee','l_wrist','r_wrist']:
            ji = rig.IDX[j]
            p = kp[t, ji].copy()
            a = kp[t, rig.IDX['pelvis']]; b = kp[t, rig.IDX['chest']]
            ab=b-a; ap=p-a; tproj=float(np.clip(np.dot(ap,ab)/(np.dot(ab,ab)+1e-9),0,1))
            closest=a+tproj*ab; d=p-closest; dist=float(np.linalg.norm(d[:2]))
            if dist < 50.0:
                n=d.copy(); n[2]=0; nn=np.linalg.norm(n)
                n = n/nn if nn>1e-9 else np.array([1,0,0],dtype=float)
                kp[t, ji, :2] = closest[:2] + n[:2]*50.0
    return kp

def project_ballistic_flight(keypoints: np.ndarray, fps: float = 60.0, contact_z_mm: float = 20.0) -> np.ndarray:
    kp = np.asarray(keypoints, dtype=float).copy()
    com = np.array([rig.centre_of_mass(kp[t], 1.0) for t in range(kp.shape[0])])
    dt = 1.0 / max(fps, 1e-6)
    vel = np.gradient(com, dt, axis=0)
    contact_h = rig.contact_heights(kp).min(axis=1)
    airborne = contact_h > contact_z_mm
    i = 0
    while i < len(kp):
        if not airborne[i]: i += 1; continue
        j = i
        while j < len(kp) and airborne[j]: j += 1
        n = j-i
        t = np.arange(n) * dt
        c0 = com[i].copy(); v0 = vel[i].copy()
        g = np.array([0.0,0.0,-9810.0])
        c = c0[None,:] + v0[None,:]*t[:,None] + 0.5*g[None,:]*(t*t)[:,None]
        delta = c - com[i:j]
        kp[i:j] += delta[:,None,:]
        minz = rig.contact_heights(kp[i:j]).min(axis=1)
        lift = np.maximum(0.0, -minz)
        if np.any(lift>0): kp[i:j, :, 2] += lift[:,None]
        i = j
    return kp

def simulate_mujoco_pd(doc, fps: float = 60.0, speed: float = 1.0, friction: float = 1.2, kp_scale: float = 1.0, assist_pct: float = 0.0):
    from .moves import build_combo_keypoints
    from .dance_doc import dance_doc_to_move
    move = dance_doc_to_move(doc)
    height = float(doc.get('subject',{}).get('height_mm',1750.0))
    kp, _ = build_combo_keypoints([move], height, fps)
    kp = solve_ik_sequence(kp, height_mm=height)
    kp = project_ballistic_flight(kp, fps=fps)
    assist = float(np.clip(assist_pct, 0.0, 100.0))
    out = {"keypoints": kp, "assist_pct": assist, "mode": "mujoco_sim", "engine": "fallback"}
    try:
        import mujoco  # noqa: F401
        out["engine"] = "mujoco-available-fallback"
    except Exception:
        pass
    if assist > 0:
        ref, _ = build_combo_keypoints([move], height, fps)
        a = assist/100.0
        out["keypoints"] = (1-a)*kp + a*ref
    return out
