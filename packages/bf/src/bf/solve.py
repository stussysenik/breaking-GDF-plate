"""Solve a move into a trial record.

Pipeline: poses -> keypoints -> COM -> acceleration -> required ground reaction
-> distribution over the cells under the planted contacts -> gate verdicts.
Every number in the record is recomputable from the record plus the mass.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import date

import numpy as np

from . import gates, physics_solve, record, rig
from .analyze_pm import analyze_powermove
from .moves import FPS, Move, build_combo_keypoints, contact_windows_by_frame

SOLVER = "bf 0.1.0"
SOFT_MM2 = 1.0e4  # 100 mm softening on both distance kernels
# A moment residual is evidence about the pose only when the IK represents the
# pose: 2% of body height is the trust radius, outside it the number is withheld.
IK_TRUST_FRACTION = 0.02


@dataclass
class SolveConfig:
    mass_kg: float = 70.0
    height_mm: float = rig.BASE_HEIGHT_MM
    speed: float = 1.0
    friction: float = 1.2
    fps: float = FPS
    cross_check: bool = True
    extra: dict = field(default_factory=dict)


# The record's camera block is what lets a viewer stand where the phone stood.
# One pinhole model, stated once: K in pixels for a 1920x1080 frame, R the
# world->camera rotation (rows are the camera's right, down and back axes), t the
# camera centre in deck millimetres.
CANVAS_W, CANVAS_H = 1920.0, 1080.0
FOCAL_PX = 1400.0
# Aimed at 950 mm: with a 1400 px focal length on a 1080-tall frame, a 3 m stand
# then holds the deck at the bottom of frame and a 2050 mm head near the top.
CAMERA_TARGET_MM = (0.0, 0.0, 950.0)
# Three tripods about 3.9 m out: far enough that one 1400 px lens holds the
# whole deck and a 2050 mm dancer from the floor to the head.
CAMERA_CENTRES_MM = (
    (2400.0, 2900.0, 1500.0),
    (-2400.0, 2900.0, 1500.0),
    (0.0, -3400.0, 1600.0),
)


def look_at(centre, target, up=(0.0, 0.0, 1.0)) -> np.ndarray:
    """World->camera rotation for a pinhole aimed from `centre` at `target`.

    Camera space is x right, y down, z backward, so a point projects by dividing
    by -z. `R` is the identity only for a camera looking along world -Y, which
    in a Z-up world points at the floor beside the deck; that was the old block
    and no viewer could stand in it.
    """
    c = np.asarray(centre, dtype=float)
    f = np.asarray(target, dtype=float) - c
    f = f / np.linalg.norm(f)
    back = -f
    # y points down, so it is the *negative* of world up projected off the
    # optical axis. Building x from it (`x = y x z`) makes the frame
    # right-handed by construction; the other order flips the image.
    world_up = np.asarray(up, dtype=float)
    down = -(world_up - back * float(np.dot(world_up, back)))
    norm = float(np.linalg.norm(down))
    if norm < 1e-9:  # looking straight up or down: pick any perpendicular
        down = np.cross(back, np.array([1.0, 0.0, 0.0]))
        norm = float(np.linalg.norm(down))
    down = down / norm
    right = np.cross(down, back)
    return np.stack([right, down, back])


def camera_block() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Three phones on tripods: intrinsics, rotation, translation (mm)."""
    k = np.array(
        [[FOCAL_PX, 0.0, CANVAS_W / 2], [0.0, FOCAL_PX, CANVAS_H / 2], [0.0, 0.0, 1.0]]
    )
    K = np.repeat(k[None, :, :], len(CAMERA_CENTRES_MM), axis=0)
    centres = np.array(CAMERA_CENTRES_MM, dtype=float)
    R = np.stack([look_at(c, CAMERA_TARGET_MM) for c in centres])
    return K, R, centres


def project(k: np.ndarray, r: np.ndarray, centre, points) -> tuple[np.ndarray, np.ndarray]:
    """Pixel coordinates and positive depth of world points through one camera."""
    p = (np.asarray(points, dtype=float) - np.asarray(centre, dtype=float)) @ np.asarray(
        r, dtype=float
    ).T
    depth = -p[..., 2]
    u = k[0, 0] * p[..., 0] / depth + k[0, 2]
    v = k[1, 1] * p[..., 1] / depth + k[1, 2]
    return np.stack([u, v], axis=-1), depth


def contact_weights(contact_xy: np.ndarray, com_xy: np.ndarray) -> np.ndarray:
    """Each contact's share of the load the deck carries.

    Closer contacts carry more, softened at 100 mm so one planted point does not
    take everything and a fourth contact does not read as zero. The same shares
    weight the tangential solve, so the friction a contact needs is judged
    against the load it actually carries.
    """
    d2 = ((contact_xy - com_xy) ** 2).sum(axis=1)
    w = 1.0 / (d2 + SOFT_MM2)
    return w / w.sum()


def distribute(
    total_n: np.ndarray,
    contact_xy: np.ndarray,
    com_xy: np.ndarray,
    tiles: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Split a vertical force over 36 cells and return (cell forces, required CoP)."""
    """Split a vertical force over 36 cells and return (cell forces, required CoP).

    A tile is a rigid plate on four cells, so load inside a tile follows the
    lever rule, not an inverse-square smear. Load shares between the four
    nearest tiles because the deck is continuous and the tiles are bolted to
    one frame.
    """
    w = contact_weights(contact_xy, com_xy)
    cop_req = (w[:, None] * contact_xy).sum(axis=0)

    cell_force = np.zeros(record.N_CELLS)
    for k, contact in enumerate(contact_xy):
        td2 = ((tiles - contact) ** 2).sum(axis=1)
        tw = 1.0 / (td2 + SOFT_MM2)
        nearest = np.argsort(tw)[-4:]
        tw = tw[nearest]
        tw = tw / tw.sum()
        for tile, share in zip(nearest, tw):
            u = float(np.clip((contact[0] - tiles[tile, 0]) / record.CELL_OFFSET_MM, -1, 1))
            v = float(np.clip((contact[1] - tiles[tile, 1]) / record.CELL_OFFSET_MM, -1, 1))
            lever = np.array(
                [
                    (1 + u) * (1 + v),
                    (1 - u) * (1 + v),
                    (1 - u) * (1 - v),
                    (1 + u) * (1 - v),
                ]
            ) / 4.0
            base = tile * record.CELLS_PER_TILE
            cell_force[base : base + record.CELLS_PER_TILE] += (
                w[k] * share * lever * total_n
            )
    return cell_force, cop_req


def sustained_loaded(force_z: np.ndarray, bodyweight_n: float, periodic: bool = False) -> np.ndarray:
    """Frames loaded by more than a fifth of bodyweight with a loaded neighbour.

    A single-frame spike is a landing impact, not a stance: the body is arriving,
    not being held. Only sustained loading says where the reaction must act for
    balance, so only those frames judge the dynamic CoP.
    """
    loaded = np.asarray(force_z, dtype=float) > 0.2 * bodyweight_n
    prev = np.roll(loaded, 1)
    nxt = np.roll(loaded, -1)
    if not periodic:
        prev[0] = False
        nxt[-1] = False
    return loaded & (prev | nxt)


def hull_distance(point: np.ndarray, pts: np.ndarray) -> float:
    """Distance from a point to the convex hull of loaded cells; 0 when inside."""
    if len(pts) == 0:
        return float("inf")
    if len(pts) == 1:
        return float(np.linalg.norm(point - pts[0]))
    if len(pts) == 2:
        a, b = pts
        ab = b - a
        t = float(np.clip(np.dot(point - a, ab) / max(np.dot(ab, ab), 1e-12), 0, 1))
        return float(np.linalg.norm(point - (a + t * ab)))
    from scipy.spatial import ConvexHull

    try:
        poly = pts[ConvexHull(pts).vertices]
    except Exception:  # noqa: BLE001 - collinear points have no 2D hull
        poly = pts
    inside = True
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        cross = (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0])
        if cross < 0:
            inside = False
            break
    if inside:
        return 0.0
    best = float("inf")
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        ab = b - a
        t = float(np.clip(np.dot(point - a, ab) / max(np.dot(ab, ab), 1e-12), 0, 1))
        best = min(best, float(np.linalg.norm(point - (a + t * ab))))
    return best


def _moment_residual(
    ik_mm: np.ndarray,
    moment_delta: np.ndarray,
    edge: int,
    trust_mm: float,
) -> dict:
    """Quote the moment residual only on interior frames the IK represents.

    The articulated fit is a local-minimum landscape on extreme poses, so a
    frame with a large IK miss carries a pose the model never reached - its
    moment residual measures the miss, not the motion. Untrusted frames are
    counted, never silently dropped, and no trusted frame means no number.
    """
    frames = ik_mm.shape[0]
    interior = np.zeros(frames, dtype=bool)
    interior[edge : frames - edge] = True
    trusted = interior & (ik_mm <= trust_mm)
    out: dict = {
        "ik_trust_mm": round(float(trust_mm), 3),
        "moment_trusted_frames": int(trusted.sum()),
    }
    if trusted.any():
        out["moment_residual_nm"] = round(float(moment_delta[trusted].max()), 4)
        out["moment_residual_frame"] = int(
            np.argmax(np.where(trusted, moment_delta, -np.inf))
        )
    else:
        out["moment_residual_nm"] = None
        out["moment_residual_frame"] = None
        out["moment_residual_reason"] = (
            f"pose not represented: IK residual {float(ik_mm.max()):.1f} mm"
            f" > trust {trust_mm:.1f} mm"
        )
    return out


def _repair_meta(repairs: list[dict]) -> dict | None:
    """Summary of the support repair for the solve record."""
    if not repairs:
        return None
    return {
        "repair_delta_mm": max(r["max_delta_mm"] for r in repairs),
        "repair_frames": sum(r["corrected_frames"] for r in repairs),
        "repair_refusals": [r["reason"] for r in repairs if r["refused"]],
    }


AUTHORING_THRESHOLDS = {
    "driving_spin_share_pct": 14.0,
    "driving_spin_share_alt_pct": 5.0,
    "driving_impulse_ratio": 0.55,
    "assistive_spin_share_pct": -2.0,
    "assistive_offset_share_pct": 35.0,
    "assistive_transverse_cancel_pct": 35.0,
    "assistive_contact_force_share_pct": 5.0,
}


def _canon(value):
    if isinstance(value, dict):
        return {k: _canon(v) for k, v in sorted(value.items())}
    if isinstance(value, (list, tuple)):
        return [_canon(v) for v in value]
    if isinstance(value, np.ndarray):
        return _canon(value.tolist())
    if isinstance(value, (np.floating, float)):
        v = float(value)
        if not np.isfinite(v):
            return None
        return round(v, 6)
    if isinstance(value, (np.integer, int)):
        return int(value)
    if isinstance(value, bool):
        return bool(value)
    return value


def input_hash(payload: dict) -> str:
    canon = json.dumps(_canon(payload), separators=(",", ":"), ensure_ascii=True)
    return hashlib.sha256(canon.encode()).hexdigest()[:16]


def _limb_for_joint(joint: str) -> str | None:
    for limb, joints in analyze_powermove.__globals__["LIMB_JOINTS"].items():
        if joint in joints:
            return limb
    return None


def _contact_force_share(frames: int, contacts: list[np.ndarray], force_xy: np.ndarray, fz_per_frame: np.ndarray, grip: np.ndarray) -> dict[str, list[float]]:
    from .analyze_pm import LIMB_ORDER, LIMB_JOINTS
    joint_to_limb = {j: limb for limb, joints in LIMB_JOINTS.items() for j in joints}
    out = {limb: [0.0] * frames for limb in LIMB_ORDER}
    for t in range(frames):
        idx = contacts[t]
        if idx.size == 0:
            continue
        total = 0.0
        limb_force = {limb: 0.0 for limb in LIMB_ORDER}
        for j in idx:
            joint = rig.JOINTS[int(j)]
            limb = joint_to_limb.get(joint)
            if limb is None:
                continue
            share_fz = 0.0
            # vertical share is not stored per joint here; approximate via grip magnitude + equal load share unavailable.
            # use grip magnitude as contact-force proxy when present, else 0.
            g = float(np.linalg.norm(grip[t, int(j), :2]))
            limb_force[limb] += g
            total += g
        # include vertical load share via contact_weights
        contact_xy = None
        # fallback: distribute vertical load equally over contacts for share
        if idx.size:
            vz = float(max(fz_per_frame[t], 0.0)) / idx.size
            for j in idx:
                joint = rig.JOINTS[int(j)]
                limb = joint_to_limb.get(joint)
                if limb is None:
                    continue
                limb_force[limb] += vz
                total += vz
        if total <= 1e-9:
            continue
        for limb in LIMB_ORDER:
            out[limb][t] = round(limb_force[limb] / total * 100.0, 3)
    return out


def _authoring_block(
    *,
    kp: np.ndarray,
    cfg: SolveConfig,
    com: np.ndarray,
    contacts: list[np.ndarray],
    total_fz: np.ndarray,
    mu_req: np.ndarray,
    mu_joint: np.ndarray,
    grip: np.ndarray,
    force_xy: np.ndarray,
    analysis_block: dict | None,
    frames: int,
    macros: dict | None = None,
) -> dict:
    from .analyze_pm import LIMB_ORDER
    g = 9.81
    bw = cfg.mass_kg * g
    params = {
        "mass_kg": round(float(cfg.mass_kg), 6),
        "height_mm": round(float(cfg.height_mm), 6),
        "friction": round(float(cfg.friction), 6),
        "speed": round(float(cfg.speed), 6),
        "fps": round(float(cfg.fps), 6),
        "g": g,
    }
    hash_payload = {
        "keypoints": _canon(np.round(kp, 4)),
        "fps": params["fps"],
        "mass_kg": params["mass_kg"],
        "height_mm": params["height_mm"],
        "friction": params["friction"],
        "speed": params["speed"],
        "macros": _canon(macros or {}),
    }
    ih = input_hash(hash_payload)

    support_active = []
    support_polygon = []
    pivot = []
    weight_share = []
    airborne = []
    residual_n = []
    friction_ratio = []
    for t in range(frames):
        idx = contacts[t]
        names = [rig.JOINTS[int(j)] for j in idx]
        poly = kp[t, idx, :2].round(3).tolist() if idx.size else []
        pivot_pt = None
        if idx.size:
            pivot_pt = np.round(kp[t, idx, :2].mean(axis=0), 3).tolist()
        support_active.append(names)
        support_polygon.append(poly)
        pivot.append(pivot_pt)
        fz = float(max(total_fz[t], 0.0))
        share = (fz / bw) if bw > 1e-9 else None
        weight_share.append(round(share, 6) if share is not None else None)
        # ballistic residual: a_COM.z + g, using total_fz = m*(a_z + g) => residual = total_fz/m
        res = float(total_fz[t]) / max(cfg.mass_kg, 1e-9)
        residual_n.append(round(res, 4))
        no_loaded = idx.size == 0 or fz <= 0.05 * bw
        ballistic = abs(res) <= 0.35 * g  # tolerance: within 0.35g of free-fall/ballistic
        airborne.append(bool(no_loaded and ballistic))
        mu = float(mu_req[t]) if t < len(mu_req) else 0.0
        friction_ratio.append(round((mu / cfg.friction), 6) if cfg.friction > 1e-9 else None)

    contact_share = _contact_force_share(frames, contacts, force_xy, np.maximum(total_fz, 0.0), grip)

    limb_roles = None
    attribution_unavailable = None
    if analysis_block is None or frames < 3:
        attribution_unavailable = "analysis needs at least three frames"
    else:
        rows = {r["limb"]: r for r in analysis_block.get("limbs", [])}
        max_drive = max((float(r.get("drive_impulse_n_m_s", 0.0)) for r in rows.values()), default=0.0)
        roles = []
        for limb in LIMB_ORDER:
            r = rows.get(limb, {})
            drive = float(r.get("drive_impulse_n_m_s", 0.0))
            spin_share = float(r.get("spin_share_pct", 0.0))
            offset_share = float(r.get("offset_share_pct", 0.0))
            cancel = float(r.get("transverse_cancel_pct", 0.0))
            cshare = contact_share.get(limb, [0.0] * frames)
            mean_contact_share = round(float(np.mean(cshare)) if cshare else 0.0, 3)
            peak_contact_share = round(float(np.max(cshare)) if cshare else 0.0, 3)
            is_driving = (
                spin_share >= AUTHORING_THRESHOLDS["driving_spin_share_pct"]
                or (spin_share > AUTHORING_THRESHOLDS["driving_spin_share_alt_pct"] and drive >= AUTHORING_THRESHOLDS["driving_impulse_ratio"] * max_drive)
            ) and (drive > 0.0 or spin_share > 0.0)
            is_assistive = (
                spin_share < AUTHORING_THRESHOLDS["assistive_spin_share_pct"]
                or offset_share >= AUTHORING_THRESHOLDS["assistive_offset_share_pct"]
                or cancel >= AUTHORING_THRESHOLDS["assistive_transverse_cancel_pct"]
                or peak_contact_share >= AUTHORING_THRESHOLDS["assistive_contact_force_share_pct"]
            ) and not is_driving
            role = "driving" if is_driving else "assistive" if is_assistive else "neutral"
            roles.append({
                "limb": limb,
                "role": role,
                "drive_impulse_n_m_s": round(drive, 4),
                "spin_share_pct": round(spin_share, 3),
                "offset_share_pct": round(offset_share, 3),
                "transverse_cancel_pct": round(cancel, 3),
                "contact_force_share_pct": mean_contact_share,
                "peak_contact_force_share_pct": peak_contact_share,
            })
        limb_roles = roles

    return {
        "input_hash": ih,
        "params": params,
        "frames": {
            "com_mm": np.round(com, 3).tolist(),
            "support": {
                "active_joints": support_active,
                "polygon_mm": support_polygon,
                "pivot_mm": pivot,
            },
            "weight_share": weight_share,
            "airborne": airborne,
            "mu_req": [round(float(x), 6) for x in mu_req],
            "mu_limit": [params["friction"]] * frames,
            "friction_ratio": friction_ratio,
            "residual_n": residual_n,
        },
        "limb_roles": limb_roles,
        "attribution_unavailable": attribution_unavailable,
        "thresholds": AUTHORING_THRESHOLDS,
    }


def solve(
    moves: list[Move], cfg: SolveConfig = SolveConfig()
) -> tuple[dict, dict]:
    """Solve authored intentions into a record."""
    if not moves:
        raise ValueError("at least one move is required")
    repairs: list[dict] = []
    kp, reach = build_combo_keypoints(moves, cfg.height_mm, cfg.fps, repairs=repairs)
    return solve_keypoints(
        kp,
        cfg,
        reach=float(reach.max()),
        moves=moves,
        extra_meta=_repair_meta(repairs),
    )


def solve_keypoints(
    kp: np.ndarray,
    cfg: SolveConfig = SolveConfig(),
    *,
    reach: float = 0.0,
    moves: list[Move] | None = None,
    source: str = "authored",
    extra_meta: dict | None = None,
) -> tuple[dict, dict]:
    """Forces and gates for a trajectory already in the rig's 25-joint shape.

    `solve` derives that trajectory from authored intentions; imported camera
    motion arrives as keypoints. Both end here, so a record means the same
    thing whichever way the motion was obtained.
    """
    kp = np.asarray(kp, dtype=np.float64)
    joint_step = float(np.linalg.norm(np.diff(kp, axis=0), axis=2).max()) if len(kp) > 1 else 0.0
    frames = kp.shape[0]
    seam_pose_mm, seam_vel_mm_s = rig.seam_gaps(kp, cfg.fps)
    loop = rig.closes(kp, cfg.fps)
    com, _vel, acc = rig.com_derivatives(kp, cfg.fps, cfg.speed, periodic=loop)

    # Rotation, and the hinges that have to allow it.
    spin = rig.angular_momentum(kp, cfg.mass_kg, cfg.fps, cfg.speed, periodic=loop)
    rom = rig.range_of_motion(kp)
    bones = rig.bone_lengths(kp)
    trunk = rig.trunk_clearance(kp)
    surface = rig.floor_penetration(kp)
    dt = 1.0 / (cfg.fps * cfg.speed)
    hdot = rig.moment_rate_of(spin, cfg.fps, cfg.speed, loop)
    hz_rate = hdot[:, 2:3]
    spin_torque = float(np.abs(hz_rate).max()) if frames else 0.0

    # Where the net reaction must act for the motion to happen at all: the
    # force-plate CoP, inertia and spin included. Compared against the support
    # polygon (the contacts), because a push can only be applied where the body
    # touches. NaN on airborne frames, which have no CoP.
    dcop = rig.dynamic_cop(kp, spin, cfg.mass_kg, cfg.fps, cfg.speed, periodic=loop)
    dcop_err = np.zeros(frames)

    total_fz = cfg.mass_kg * (acc[:, 2] + 9.81)
    total_fh = cfg.mass_kg * np.linalg.norm(acc[:, :2], axis=1)

    cells = record.cell_positions()
    tiles = record.tile_centres()
    force = np.zeros((frames, record.N_TILES, record.CELLS_PER_TILE))
    cop_err = np.zeros(frames)
    unsupported = 0
    pulled = 0
    # Per frame: the smallest friction coefficient the contacts can meet the
    # motion with, the vertical-axis couple grip supplies, and whatever no
    # arrangement of forces at those points could supply.
    friction_req = np.zeros(frames)
    friction_spin = np.zeros(frames)
    unmet_spin = np.zeros(frames)
    # Who states the friction demand and with how much load, per frame: the
    # coefficient alone is not auditable without the normal force behind it.
    mu_joint = np.full(frames, -1, dtype=int)
    mu_load = np.zeros(frames)
    excluded_load = 0
    # Tangential force at each contact joint, N in the deck plane. Zero where
    # the joint is not a contact. This is the grip the move needs, per point.
    grip = np.zeros((frames, record.N_JOINTS, 2))
    force_xy = cfg.mass_kg * acc[:, :2]
    cue = -1

    declared = (
        contact_windows_by_frame(moves, frames, cfg.fps)
        if moves
        else [() for _ in range(frames)]
    )
    contacts = rig.contact_sets(kp, declared)
    declared_gaps = rig.declared_contact_gaps(kp, declared)
    contact_joints = [{rig.JOINTS[i] for i in idx} for idx in contacts]
    declared_support = sum(
        1
        for t in range(frames)
        if any(iv.joint in contact_joints[t] for iv in declared[t])
    )
    for t, idx in enumerate(contacts):
        demand = float(total_fz[t])
        # Two impossible states: the body needs upward support with nothing on
        # the deck, or the deck would have to pull the body down.
        if idx.size == 0:
            if demand > 0.05 * cfg.mass_kg * 9.81:
                unsupported += 1
            continue
        if cue < 0:
            cue = t
        if demand < -1.0:
            pulled += 1
        fz = max(demand, 0.0)
        contact_xy = kp[t, idx, :2]
        cell_force, cop_req = distribute(fz, contact_xy, com[t, :2], tiles)
        force[t] = cell_force.reshape(record.N_TILES, record.CELLS_PER_TILE)
        if fz > 1.0:
            loaded = cells[cell_force > 1e-3 * fz]
            cop_err[t] = hull_distance(cop_req, loaded)
            if np.isfinite(dcop[t]).all():
                dcop_err[t] = hull_distance(dcop[t], contact_xy)
        # Grip answers two demands at once: the horizontal force that
        # accelerates the COM, and the couple that changes the vertical spin. A
        # vertical load has no moment about z, so the second one can only come
        # from tangential force at the contacts.
        shares = contact_weights(contact_xy, com[t, :2])
        tangent, mu, supplied, unmet = rig.tangential_friction(
            contact_xy, com[t, :2], shares * fz, force_xy[t], float(hz_rate[t, 0])
        )
        grip[t, idx, :] = tangent
        friction_req[t] = mu
        friction_spin[t] = supplied
        unmet_spin[t] = unmet
        _mu, worst, load_n, excluded = rig.friction_report(tangent, shares * fz)
        mu_joint[t] = idx[worst] if worst >= 0 else -1
        mu_load[t] = load_n
        excluded_load += excluded

    # Tangential cell forces: the horizontal reaction and the spin couple are
    # the part the normal field cannot supply at z = 0.
    shear, shear_gap = physics_solve.shear_split(
        force, force_xy, hdot, com, mu=cfg.friction
    )

    residual_pct = 0.0
    cross_check = "self"
    per_frame_delta = np.zeros(frames)
    physics_block: dict = {}
    qpos_field = None
    if cfg.cross_check:
        try:
            from .mujoco_check import articulated_wrench

            mj = articulated_wrench(kp, cfg.mass_kg, cfg.fps, cfg.speed, periodic=loop)
            denom = np.maximum(np.abs(mj["force"][:, 2]), 1.0)
            per_frame_delta = np.abs(total_fz - mj["force"][:, 2]) / denom * 100.0
            residual_pct = float(per_frame_delta.max())
            moment = rig.moment_rate(kp, cfg.mass_kg, cfg.fps, cfg.speed, periodic=loop)
            moment_delta = np.linalg.norm(moment - mj["moment"], axis=1)
            # The seam is a judged velocity kink (rig.closes): acceleration-level
            # stencils on the two sides legitimately disagree there, so the
            # moment residual is quoted on the smooth interior.
            edge = min(2, frames // 4)
            cross_check = "mujoco mj_inverse"
            qpos_field = mj["qpos"].astype(np.float32)
            physics_block = {
                "cross_check": cross_check,
                "ik_residual_mm": round(float(mj["ik_mm"].max()), 3),
                **_moment_residual(
                    mj["ik_mm"], moment_delta, edge, IK_TRUST_FRACTION * cfg.height_mm
                ),
                "edge_frames_excluded": edge,
            }
        except Exception as exc:  # noqa: BLE001 - the check is optional by design
            cross_check = f"unavailable: {type(exc).__name__}"
    finite_gap = shear_gap[np.isfinite(shear_gap)]
    if finite_gap.size:
        physics_block["shear_gap_n"] = round(float(finite_gap.max()), 4)
        physics_block["shear_gap_frame"] = int(np.nanargmax(shear_gap))

    # The gate judges stance, not impact: a one-frame loaded spike is excluded.
    stance = sustained_loaded(total_fz, cfg.mass_kg * 9.81, periodic=loop)
    dcop_stance = np.where(stance, dcop_err, 0.0)

    peak_bw, peak_label = gates.peak_cell_label(force, cfg.mass_kg)
    min_force = float(force.min()) if force.size else 0.0
    worst_friction = float(friction_req.max()) if frames else 0.0
    mu_frame = int(np.argmax(friction_req)) if frames else -1
    mu_joint_name = (
        rig.JOINTS[mu_joint[mu_frame]] if mu_frame >= 0 and mu_joint[mu_frame] >= 0 else ""
    )
    mu_load_n = float(mu_load[mu_frame]) if mu_frame >= 0 else 0.0
    grip_spin_nm = float(np.abs(friction_spin).max()) if frames else 0.0
    unmet_spin_nm = float(np.abs(unmet_spin).max()) if frames else 0.0

    moment = rig.moment_of_force(cells, force, com)
    tipping_torque = float(np.abs(moment[:, :2]).max()) if frames else 0.0
    vertical_torque = float(np.abs(moment[:, 2]).max()) if frames else 0.0
    analysis_block = (
        analyze_powermove(
            kp,
            mass_kg=cfg.mass_kg,
            fps=cfg.fps * cfg.speed,
            dcop=dcop,
            mu_req=friction_req,
            grip_torque_nm=grip_spin_nm,
            unmet_spin_nm=unmet_spin_nm,
            tipping_peak_nm=tipping_torque,
            spin_required_nm=spin_torque,
        )
        if frames >= 3
        else None
    )

    gate_block = gates.verdicts(
        height_mm=cfg.height_mm,
        residual_pct=residual_pct,
        cop_err_mm=float(cop_err.max()) if frames else 0.0,
        dcop_err_mm=float(dcop_stance.max()) if frames else 0.0,
        dcop_frame=int(np.argmax(dcop_stance)) if frames else -1,
        peak_bw=peak_bw,
        peak_cell=peak_label,
        min_force_n=min_force,
        reach_mm=float(reach),
        joint_step_mm=joint_step,
        max_friction_req=worst_friction,
        friction=cfg.friction,
        mu_req_frame=mu_frame,
        friction_torque_nm=grip_spin_nm,
        unmet_spin_torque_nm=unmet_spin_nm,
        frames=frames,
        unsupported_frames=unsupported,
        pulled_frames=pulled,
        cross_check=cross_check,
        rom_violations=rom["count"],
        rom_detail=(
            f"{rom['violations'][0]['joint']} at {rom['violations'][0]['angle']} deg "
            f"on frame {rom['violations'][0]['frame']} (limit {rom['violations'][0]['limit']})"
            if rom["violations"]
            else ""
        ),
        max_elbow_deg=rom["max_elbow_deg"],
        max_knee_deg=rom["max_knee_deg"],
        min_elbow_deg=rom["min_elbow_deg"],
        min_knee_deg=rom["min_knee_deg"],
        max_hip_deg=rom["max_hip_deg"],
        min_hip_deg=rom["min_hip_deg"],
        max_ankle_deg=rom["max_ankle_deg"],
        min_ankle_deg=rom["min_ankle_deg"],
        bone_dev_mm=bones["max_mm"],
        bone_name=bones["bone"],
        bone_frame=bones["frame"],
        trunk_min_mm=trunk["min_mm"],
        trunk_joint=trunk["joint"],
        trunk_frame=trunk["frame"],
        surface_min_mm=surface["min_mm"],
        surface_joint=surface["joint"],
        surface_frame=surface["frame"],
        h_peak=float(np.linalg.norm(spin, axis=1).max()) if frames else 0.0,
        hz_peak=float(np.abs(spin[:, 2]).max()) if frames else 0.0,
        spin_torque_nm=spin_torque,
        tipping_torque_nm=tipping_torque,
        vertical_torque_nm=vertical_torque,
    )

    K, R, tvec = camera_block()
    authoring = _authoring_block(
        kp=kp,
        cfg=cfg,
        com=com,
        contacts=contacts,
        total_fz=total_fz,
        mu_req=friction_req,
        mu_joint=mu_joint,
        grip=grip,
        force_xy=force_xy,
        analysis_block=analysis_block,
        frames=frames,
        macros=cfg.extra.get("macros"),
    )
    rec = {
        "force": force.astype(np.float32),
        "keypoints": kp.astype(np.float32),
        # Angular momentum about the COM, kg m^2/s. Optional in contract v1: a
        # reader that does not need it must ignore it, and one that does must
        # find it, because the workbench's spin display is not a re-derivation.
        "spin": spin.astype(np.float32),
        # Friction the recorded motion demands, per frame. Optional in v1 like
        # `spin`: the workbench's grip control reads it rather than re-deriving
        # an acceleration in the browser.
        "mu_req": friction_req.astype(np.float32),
        # The grip those coefficients describe, per contact joint (N, deck
        # plane). Optional in v1 like `mu_req`: it is the vector the workbench
        # draws, not a quantity to re-derive from an acceleration in a browser.
        "grip": grip.astype(np.float32),
        # The force-plate CoP, per frame, mm in the deck plane; NaN airborne.
        # Optional in v1 like `grip`: it is what the stage draws, and it is a
        # different point from the contact-weighted mean above.
        "dcop": dcop.astype(np.float32),
        # Tangential cell force [T,9,4,2] N: what the normals cannot give at
        # z = 0. Optional in v1 like `grip`; NaN where nothing is loaded.
        "shear": shear.astype(np.float32),
        # The fitted articulated configuration, when the cross-check ran. It is
        # the exact qpos the MuJoCo wrench was evaluated at, kept so a replay
        # cannot silently diverge from the check.
        **({"qpos": qpos_field} if qpos_field is not None else {}),
        "K": K,
        "R": R,
        "t": tvec,
        "cue": np.int32(cue),
        "fps": np.float32(cfg.fps),
        "subject_mass_kg": np.float32(cfg.mass_kg),
        "subject_height_mm": np.float32(cfg.height_mm),
        "gates": gate_block,
        "authoring": authoring,
        "meta": {
            "schema": record.SCHEMA_VERSION,
            "solver": SOLVER,
            "source": source,
            "channel_order": list(record.CHANNEL_ORDER),
            "moves": [m.name for m in (moves or [])],
            "speed": cfg.speed,
            "friction": cfg.friction,
            "created": date.today().isoformat(),
            "horizontal_peak_n": round(float(total_fh.max()), 2),
            "unsupported_frames": int(unsupported),
            "pulled_frames": int(pulled),
            "declared_contact_windows": [
                [iv.joint, round(iv.start, 4), round(iv.end, 4), iv.mode]
                for m in (moves or [])
                for iv in m.contacts
            ],
            "declared_support_frames": int(declared_support),
            "declared_contact_gaps": [list(gap) for gap in declared_gaps],
            "mu_req_joint": mu_joint_name,
            "mu_req_load_n": round(mu_load_n, 2),
            "load_floor_n": rig.LOAD_FLOOR_N,
            "excluded_load_contacts": int(excluded_load),
            "loop": loop,
            "seam_pose_mm": round(seam_pose_mm, 4),
            "seam_vel_mm_s": round(seam_vel_mm_s, 2),
            "seam_tol_pose_mm": rig.SEAM_POSE_TOL_MM,
            "seam_tol_vel_mm_s": rig.SEAM_VEL_TOL_MM_S,
            "reach_mm": round(float(reach), 2),
            "joint_step_mm": round(joint_step, 1),
            "contact_z_mm": rig.CONTACT_Z_MM,
            "note": "forces are derived from the motion, not asserted; Gate 1 checks the model",
            "rom": rom,
            "physics": physics_block,
            "body": {
                "bones": bones,
                "trunk": trunk,
                "surface": surface,
                "law": (
                    "bone lengths are fixed by the two-bone solver; a hinge stays "
                    "inside its passive range; no limb joint may pass inside the "
                    "trunk; and no contact surface may sink into the deck"
                ),
            },
            "angular": {
                "h_peak_kg_m2_s": round(float(np.linalg.norm(spin, axis=1).max()), 3) if frames else 0.0,
                "hz_peak_kg_m2_s": round(float(np.abs(spin[:, 2]).max()), 3) if frames else 0.0,
                "spin_torque_nm": round(spin_torque, 2),
                "tipping_torque_nm": round(tipping_torque, 2),
                "vertical_torque_nm": round(vertical_torque, 4),
                "grip_torque_nm": round(grip_spin_nm, 2),
                "unmet_torque_nm": round(unmet_spin_nm, 2),
                "law": (
                    "H = sum m (r - com) x v; dH/dt is the moment of the floor force. "
                    "A vertical load has no moment about z, so the spin couple comes "
                    "from grip: tangential force at the loaded contacts"
                ),
            },
            "grip": {
                "mu_req": round(worst_friction, 3),
                "mu_req_frame": int(mu_frame),
                "mu_req_joint": mu_joint_name,
                "mu_req_load_n": round(mu_load_n, 2),
                "load_floor_n": rig.LOAD_FLOOR_N,
                "excluded_load_contacts": int(excluded_load),
                "floor_mu": cfg.friction,
                "law": (
                    "F = m a_xy and tau_z = dH_z/dt are exact; the smallest tangential "
                    "field meeting both, weighted by each contact's load, is a lower "
                    "bound on the friction the move needs"
                ),
            },
            **(
                {"analysis": analysis_block}
                if analysis_block is not None
                else {}
            ),
            **(extra_meta or {}),
        },
    }
    report = {
        **({"analysis": analysis_block} if analysis_block is not None else {}),
        "frames": frames,
        "duration_s": round(frames / cfg.fps, 3),
        "moves": [m.name for m in (moves or [])],
        "peak_bw": round(peak_bw, 3),
        "peak_cell": peak_label,
        "residual_pct": round(residual_pct, 4),
        "cross_check": cross_check,
        "cop_err_mm": round(float(cop_err.max()), 2),
        "friction_req": round(worst_friction, 3),
        "friction_req_frame": int(mu_frame),
        "grip_spin_nm": round(grip_spin_nm, 2),
        "unmet_spin_nm": round(unmet_spin_nm, 2),
        "unsupported_frames": int(unsupported),
        "pulled_frames": int(pulled),
        "loop": loop,
        "seam_pose_mm": round(seam_pose_mm, 4),
        "seam_vel_mm_s": round(seam_vel_mm_s, 2),
        "reach_mm": round(float(reach), 2),
        "joint_step_mm": round(joint_step, 1),
        "per_frame_delta_max": round(float(per_frame_delta.max()), 4),
        "rom_violations": rom["count"],
        "h_peak": round(float(np.linalg.norm(spin, axis=1).max()), 3) if frames else 0.0,
        "hz_peak": round(float(np.abs(spin[:, 2]).max()), 3) if frames else 0.0,
        "spin_torque_nm": round(spin_torque, 2),
        "tipping_torque_nm": round(tipping_torque, 2),
        "vertical_torque_nm": round(vertical_torque, 4),
        "max_hip_deg": rom["max_hip_deg"],
        "min_hip_deg": rom["min_hip_deg"],
        "max_hip_abd_deg": rom["max_hip_abd_deg"],
        "max_ankle_deg": rom["max_ankle_deg"],
        "min_ankle_deg": rom["min_ankle_deg"],
        "bone_dev_mm": bones["max_mm"],
        "trunk_min_mm": trunk["min_mm"],
        "gates": gate_block,
    }
    return rec, report
