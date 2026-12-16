"""Biomechanics analysis for powermoves: limb flows, symmetries, central points,
and Newtonian initiating vs offsetting angular momentum decomposition.
"""

from __future__ import annotations

from typing import Any

import numpy as np

from . import rig

LIMB_ORDER = ("arm.L", "arm.R", "leg.L", "leg.R", "torso", "head")

LIMB_JOINTS: dict[str, tuple[str, ...]] = {
    "arm.L": ("l_clavicle", "l_shoulder", "l_elbow", "l_wrist", "l_hand"),
    "arm.R": ("r_clavicle", "r_shoulder", "r_elbow", "r_wrist", "r_hand"),
    "leg.L": ("l_hip", "l_knee", "l_ankle", "l_heel", "l_toe"),
    "leg.R": ("r_hip", "r_knee", "r_ankle", "r_heel", "r_toe"),
    "torso": ("pelvis", "spine", "chest"),
    "head": ("neck", "head"),
}

LIMB_IDX = {limb: [rig.IDX[j] for j in joints] for limb, joints in LIMB_JOINTS.items()}


def _dominant_axis(h: np.ndarray) -> np.ndarray:
    mean_h = h.mean(axis=0)
    norm = float(np.linalg.norm(mean_h))
    if norm > 1e-6:
        return mean_h / norm
    cov = h.T @ h
    vals, vecs = np.linalg.eigh(cov)
    best = vecs[:, int(np.argmax(vals))]
    if best[2] < 0:
        best = -best
    n = float(np.linalg.norm(best))
    return best / n if n > 1e-9 else np.array([0.0, 0.0, 1.0])


def _limb_velocities(kp: np.ndarray, fps: float, periodic: bool) -> np.ndarray:
    dt = 1.0 / max(float(fps), 1.0)
    if periodic and len(kp) >= 5:
        padded = np.pad(kp, ((2, 2), (0, 0), (0, 0)), mode="wrap")[2:-2]
        return np.gradient(padded, dt, axis=0, edge_order=2) / 1000.0
    return np.gradient(kp, dt, axis=0, edge_order=2) / 1000.0


def analyze_powermove(
    kp: np.ndarray,
    *,
    mass_kg: float = 70.0,
    fps: float = 60.0,
    dcop: np.ndarray | None = None,
    mu_req: np.ndarray | None = None,
    grip_torque_nm: float = 0.0,
    unmet_spin_nm: float = 0.0,
    tipping_peak_nm: float = 0.0,
    spin_required_nm: float = 0.0,
) -> dict[str, Any]:
    """Compute exact segment momentum roles, limb flows, symmetries, and central points."""
    kp = np.asarray(kp, dtype=np.float64)
    n_frames = int(kp.shape[0])
    if n_frames < 3:
        raise ValueError("analyze_powermove requires at least 3 frames")

    loop = rig.closes(kp, fps)
    com = (kp * rig.MASS_FRACTION[:, None]).sum(axis=1)  # (T, 3) mm
    vel = _limb_velocities(kp, fps, periodic=loop)  # (T, 25, 3) m/s
    r_m = (kp - com[:, None, :]) / 1000.0  # (T, 25, 3) m
    masses = rig.MASS_FRACTION * float(mass_kg)  # (25,) kg
    dt = 1.0 / max(float(fps), 1.0)

    # Exact per-limb angular momentum H_l(t) about whole-body COM.
    h_limbs: dict[str, np.ndarray] = {}
    tau_limbs: dict[str, np.ndarray] = {}
    h_total = np.zeros((n_frames, 3), dtype=np.float64)
    for limb in LIMB_ORDER:
        idx = LIMB_IDX[limb]
        hl = np.cross(r_m[:, idx, :], vel[:, idx, :]) * masses[None, idx, None]
        hl_sum = hl.sum(axis=1)
        h_limbs[limb] = hl_sum
        tau_limbs[limb] = rig.moment_rate_of(hl_sum, fps, 1.0, periodic=loop)
        h_total += hl_sum

    axis = _dominant_axis(h_total)
    h_dom = h_total @ axis  # (T,)
    mean_abs_h_dom = max(float(np.abs(h_dom).mean()), 1e-6)

    # Moment of inertia about dominant spin axis passing through COM.
    r_par = (r_m @ axis)[:, :, None] * axis[None, None, :]
    r_perp = r_m - r_par
    inertia_t = ((r_perp * r_perp).sum(axis=2) * masses[None, :]).sum(axis=1)
    i_min = float(inertia_t.min())
    i_max = float(inertia_t.max())
    i_mod = (i_max - i_min) / max(i_max, 1e-6) * 100.0
    omega_t = h_dom / np.maximum(inertia_t, 1e-6)

    # Kinetic energy per limb.
    ke_t = 0.5 * ((vel * vel).sum(axis=2) * masses[None, :]).sum(axis=1)
    ke_total = max(float(ke_t.sum()), 1e-9)

    limb_rows: list[dict[str, Any]] = []
    # Lead sequence from limb centroid velocities.
    centroids: dict[str, np.ndarray] = {}
    speeds: dict[str, np.ndarray] = {}
    for limb in LIMB_ORDER:
        idx = LIMB_IDX[limb]
        c = kp[:, idx, :].mean(axis=1)
        centroids[limb] = c
        dc = np.linalg.norm(np.diff(c, axis=0), axis=1) * float(fps)
        speeds[limb] = np.concatenate([[dc[0] if len(dc) else 0.0], dc])

    for limb in LIMB_ORDER:
        idx = LIMB_IDX[limb]
        hl = h_limbs[limb]
        tl = tau_limbs[limb]
        hl_dom = hl @ axis
        tl_dom = tl @ axis
        h_other = h_total - hl

        # Transverse components perpendicular to dominant spin axis.
        hl_perp = hl - hl_dom[:, None] * axis[None, :]
        h_other_dom = h_other @ axis
        ho_perp = h_other - h_other_dom[:, None] * axis[None, :]
        ho_norm = np.linalg.norm(ho_perp, axis=1)
        ho_unit = np.where(ho_norm[:, None] > 1e-9, ho_perp / np.maximum(ho_norm[:, None], 1e-9), 0.0)
        hl_perp_mag = float(np.linalg.norm(hl_perp, axis=1).sum())
        cancel = float(np.maximum(0.0, -(hl_perp * ho_unit).sum(axis=1)).sum())
        transverse_cancel_pct = cancel / max(hl_perp_mag, 1e-9) * 100.0

        spin_share_pct = float(hl_dom.mean()) / mean_abs_h_dom * 100.0
        drive_impulse = float(np.maximum(0.0, tl_dom).sum() * dt)
        neg_spin = float(np.maximum(0.0, -hl_dom).sum() * dt)
        pos_spin = float(np.maximum(0.0, hl_dom).sum() * dt)
        offset_share_pct = neg_spin / max(pos_spin + neg_spin, 1e-9) * 100.0

        c = centroids[limb]
        path_m = float(np.linalg.norm(np.diff(c, axis=0), axis=1).sum() / 1000.0)
        sp = speeds[limb]
        ke_l = 0.5 * ((vel[:, idx, :] ** 2).sum(axis=2) * masses[None, idx]).sum()
        energy_share_pct = float(ke_l) / ke_total * 100.0

        limb_rows.append(
            {
                "limb": limb,
                "role": "neutral",
                "spin_share_pct": round(spin_share_pct, 1),
                "mean_spin_n_m_s": round(float(hl_dom.mean()), 3),
                "drive_impulse_n_m_s": round(drive_impulse, 3),
                "offset_share_pct": round(offset_share_pct, 1),
                "transverse_cancel_pct": round(transverse_cancel_pct, 1),
                "path_m": round(path_m, 3),
                "peak_speed_mm_s": round(float(sp.max()), 1),
                "mean_speed_mm_s": round(float(sp.mean()), 1),
                "energy_share_pct": round(energy_share_pct, 1),
            }
        )

    # Classify roles consistently from the computed numbers.
    max_drive = max(r["drive_impulse_n_m_s"] for r in limb_rows) or 1.0
    initiating_limbs: list[str] = []
    offsetting_limbs: list[str] = []
    for row in limb_rows:
        if row["spin_share_pct"] >= 14.0 or (
            row["spin_share_pct"] > 5.0 and row["drive_impulse_n_m_s"] >= 0.55 * max_drive
        ):
            row["role"] = "initiating"
            initiating_limbs.append(row["limb"])
        elif (
            row["spin_share_pct"] < -2.0
            or row["offset_share_pct"] >= 35.0
            or row["transverse_cancel_pct"] >= 35.0
        ):
            row["role"] = "offsetting"
            offsetting_limbs.append(row["limb"])

    # Lead sequence across frames by peak speed.
    lead_seq: list[dict[str, Any]] = []
    for f in range(n_frames):
        best_limb = max(LIMB_ORDER, key=lambda l: float(speeds[l][f]))
        if lead_seq and lead_seq[-1]["limb"] == best_limb:
            lead_seq[-1]["to"] = f
        else:
            lead_seq.append({"limb": best_limb, "from": f, "to": f})

    # Bilateral pose symmetry in pelvis local frame.
    up = kp[:, rig.IDX["spine"]] - kp[:, rig.IDX["pelvis"]]
    up /= np.maximum(np.linalg.norm(up, axis=1, keepdims=True), 1e-9)
    right = kp[:, rig.IDX["r_hip"]] - kp[:, rig.IDX["l_hip"]]
    right -= up * (right * up).sum(axis=1, keepdims=True)
    right /= np.maximum(np.linalg.norm(right, axis=1, keepdims=True), 1e-9)
    front = np.cross(right, up)
    basis = np.stack([right, front, up], axis=2)  # (T, 3, 3)

    pairs = (
        ("l_shoulder", "r_shoulder"),
        ("l_elbow", "r_elbow"),
        ("l_wrist", "r_wrist"),
        ("l_hip", "r_hip"),
        ("l_knee", "r_knee"),
        ("l_ankle", "r_ankle"),
    )
    rel = kp - kp[:, rig.IDX["pelvis"] : rig.IDX["pelvis"] + 1, :]
    local = np.einsum("tnj,tjk->tnk", rel, basis)  # (T, 25, 3)
    sym_errs = []
    for lj, rj in pairs:
        la = local[:, rig.IDX[lj], :]
        ra = local[:, rig.IDX[rj], :].copy()
        ra[:, 0] = -ra[:, 0]
        sym_errs.append(np.linalg.norm(la - ra, axis=1))
    rms_sym = float(np.sqrt(np.mean(np.square(np.stack(sym_errs)))))
    bilateral_pose_pct = float(np.clip(100.0 * np.exp(-rms_sym / 450.0), 0.0, 100.0))

    # Left vs right leg speed cross-correlation phase lag.
    sl = speeds["leg.L"] - speeds["leg.L"].mean()
    sr = speeds["leg.R"] - speeds["leg.R"].mean()
    denom = float(np.linalg.norm(sl) * np.linalg.norm(sr))
    if denom > 1e-9 and n_frames > 4:
        corrs = [float(np.dot(sl, np.roll(sr, shift)) / denom) for shift in range(n_frames)]
        best_shift = int(np.argmax(corrs))
        lag_deg = (best_shift / n_frames) * 360.0
        if lag_deg > 180.0:
            lag_deg = 360.0 - lag_deg
    else:
        lag_deg = 0.0

    # Support balance between left and right contact joints.
    mask = rig.joint_contact_mask(kp)
    l_touches = float(mask[:, [rig.IDX[j] for j in rig.JOINTS if j.startswith("l_")]].any(axis=1).sum())
    r_touches = float(mask[:, [rig.IDX[j] for j in rig.JOINTS if j.startswith("r_")]].any(axis=1).sum())
    support_balance_pct = (
        (1.0 - abs(l_touches - r_touches) / (l_touches + r_touches)) * 100.0
        if (l_touches + r_touches) > 0
        else 100.0
    )

    # Central points: COM, support pivot, margin, spin tilt.
    contacts = rig.contact_sets(kp)
    pivots = []
    margins = []
    for t, idx in enumerate(contacts):
        if idx.size == 0:
            continue
        pts = kp[t, idx, :2]
        pivots.append(pts.mean(axis=0))
        d = float(np.linalg.norm(pts - com[t, :2], axis=1).min())
        margins.append(-d if idx.size == 1 else 0.0)
    if pivots:
        piv_arr = np.stack(pivots)
        pivot_mean_xy = piv_arr.mean(axis=0)
        pivot_drift = float(np.linalg.norm(piv_arr - pivot_mean_xy[None, :], axis=1).max())
    else:
        pivot_mean_xy = com[:, :2].mean(axis=0)
        pivot_drift = 0.0
    com_orbit_radius = float(np.linalg.norm(com[:, :2] - pivot_mean_xy[None, :], axis=1).mean())
    spin_tilt_deg = float(np.degrees(np.arccos(np.clip(abs(axis[2]), 0.0, 1.0))))

    dcop_err_max = 0.0
    if dcop is not None and len(dcop) == n_frames:
        errs = []
        for t, idx in enumerate(contacts):
            if idx.size and np.isfinite(dcop[t]).all():
                pts = kp[t, idx, :2]
                errs.append(float(np.linalg.norm(pts - dcop[t], axis=1).min()))
        dcop_err_max = max(errs) if errs else 0.0

    hdot_total = rig.moment_rate_of(h_total, fps, 1.0, periodic=loop)
    req_spin = spin_required_nm if spin_required_nm > 0 else float(np.abs(hdot_total[:, 2]).max())

    return {
        "frames": n_frames,
        "fps": float(fps),
        "dominant_axis": [round(float(x), 4) for x in axis],
        "h_peak_kg_m2_s": round(float(np.linalg.norm(h_total, axis=1).max()), 3),
        "hz_peak_kg_m2_s": round(float(np.abs(h_total[:, 2]).max()), 3),
        "mean_omega_rad_s": round(float(omega_t.mean()), 2),
        "omega_peak_rad_s": round(float(np.abs(omega_t).max()), 2),
        "inertia_min_kg_m2": round(i_min, 3),
        "inertia_max_kg_m2": round(i_max, 3),
        "inertia_modulation_pct": round(i_mod, 1),
        "initiating_limbs": initiating_limbs,
        "offsetting_limbs": offsetting_limbs,
        "limbs": limb_rows,
        "lead_sequence": lead_seq,
        "symmetries": {
            "bilateral_pose_pct": round(bilateral_pose_pct, 1),
            "lr_phase_lag_deg": round(float(lag_deg), 1),
            "support_balance_pct": round(support_balance_pct, 1),
        },
        "central_points": {
            "com_mean_mm": [round(float(x), 1) for x in com.mean(axis=0)],
            "com_orbit_radius_mm": round(com_orbit_radius, 1),
            "pivot_mean_mm": [round(float(pivot_mean_xy[0]), 1), round(float(pivot_mean_xy[1]), 1), 0.0],
            "pivot_drift_mm": round(pivot_drift, 1),
            "support_margin_min_mm": round(min(margins) if margins else 0.0, 1),
            "dcop_err_max_mm": round(dcop_err_max, 1),
            "spin_tilt_deg": round(spin_tilt_deg, 1),
        },
        "torque": {
            "spin_required_nm": round(float(req_spin), 2),
            "tipping_peak_nm": round(float(tipping_peak_nm), 2),
            "grip_supplied_nm": round(float(grip_torque_nm), 2),
            "unmet_spin_nm": round(float(unmet_spin_nm), 2),
            "vertical_floor_nm": 0.0,
        },
    }
