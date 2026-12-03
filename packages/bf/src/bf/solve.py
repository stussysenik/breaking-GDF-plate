"""Solve a move into a trial record.

Pipeline: poses -> keypoints -> COM -> acceleration -> required ground reaction
-> distribution over the cells under the planted contacts -> gate verdicts.
Every number in the record is recomputable from the record plus the mass.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date

import numpy as np

from . import gates, record, rig
from .dance_doc import coerce_to_dance_doc, dance_doc_to_move
from .moves import FPS, Move, _pose_to_dict, build_combo_keypoints
from .rig import CONTACT_IDX, CONTACTS

SOLVER = "bf 0.1.0"
CONTACT_Z_MM = 12.0
SOFT_MM2 = 1.0e4  # 100 mm softening on both distance kernels


@dataclass
class SolveConfig:
    mass_kg: float = 70.0
    height_mm: float = rig.BASE_HEIGHT_MM
    speed: float = 1.0
    friction: float = 1.2
    fps: float = FPS
    cross_check: bool = True
    mode: str = "projected"
    assist_pct: float = 0.0
    stiffness: float = 1.0
    extra: dict = field(default_factory=dict)


def solve_contact_wrenches(
    contacts_xy: np.ndarray, com_xy: np.ndarray, F_net: np.ndarray, M_net_z: float
) -> tuple[np.ndarray, float, float]:
    """Distribute (Fx,Fy,Fz,Mz) over active contacts by weighted least squares.

    Returns (wrench[N,3]=Fx,Fy,Fz, mu_req, unmet_spin_torque_nm).
    """
    n = len(contacts_xy)
    if n == 0:
        return np.zeros((0, 3)), 0.0, abs(float(M_net_z))
    w = contact_weights(np.asarray(contacts_xy, dtype=float), np.asarray(com_xy, dtype=float))
    F_net = np.asarray(F_net, dtype=float).reshape(3)
    Fx, Fy, Fz = float(F_net[0]), float(F_net[1]), max(float(F_net[2]), 0.0)
    # Unknowns: [fx0,fy0,fz0,...]
    A = np.zeros((4, 3 * n))
    b = np.array([Fx, Fy, Fz, float(M_net_z)], dtype=float)
    W = np.zeros(3 * n)
    for i, (x, y) in enumerate(np.asarray(contacts_xy, dtype=float)):
        j = 3 * i
        A[0, j] = 1.0
        A[1, j + 1] = 1.0
        A[2, j + 2] = 1.0
        A[3, j] = -y
        A[3, j + 1] = x
        wi = max(float(w[i]), 1e-6)
        W[j:j+3] = [1.0 / wi, 1.0 / wi, 1.0 / wi]
    # Prefer weighted minimum-norm solution; keep fz >= 0 via simple projection.
    try:
        from scipy.optimize import lsq_linear
        sw = np.sqrt(W)
        Aw = A / sw[None, :]
        lo = np.full(3 * n, -np.inf)
        hi = np.full(3 * n, np.inf)
        for i in range(n):
            lo[3*i+2] = 0.0
        res = lsq_linear(Aw, b, bounds=(lo * sw, hi * sw), lsmr_tol='auto')
        x = res.x / sw
    except Exception:
        x = np.linalg.lstsq(A, b, rcond=None)[0]
        for i in range(n):
            x[3*i+2] = max(0.0, x[3*i+2])
    wrench = x.reshape(n, 3)
    fz_sum = float(wrench[:, 2].sum())
    if fz_sum > 1e-6 and Fz > 0:
        wrench[:, 2] *= Fz / fz_sum
    pred_mz = float((-np.asarray(contacts_xy)[:,1] * wrench[:,0] + np.asarray(contacts_xy)[:,0] * wrench[:,1]).sum())
    unmet = abs(float(M_net_z) - pred_mz)
    mu = 0.0
    for i in range(n):
        fzi = max(float(wrench[i,2]), 1e-6)
        mu = max(mu, float(np.hypot(wrench[i,0], wrench[i,1]) / fzi))
    return wrench, float(mu), float(unmet)


def solve_dance_doc(doc: dict, cfg: SolveConfig = SolveConfig()) -> tuple[dict, dict]:
    doc = coerce_to_dance_doc(doc)
    move = dance_doc_to_move(doc)
    subject = doc.get("subject", {})
    doc_cfg = SolveConfig(
        mass_kg=float(subject.get("mass_kg", cfg.mass_kg)),
        height_mm=float(subject.get("height_mm", cfg.height_mm)),
        speed=cfg.speed, friction=cfg.friction, fps=float(doc.get("fps", cfg.fps)),
        cross_check=cfg.cross_check, mode=cfg.mode, assist_pct=cfg.assist_pct, stiffness=cfg.stiffness,
        extra={**cfg.extra, "dance_doc": doc.get("id")},
    )
    rec, report = solve([move], doc_cfg, extra_meta={"dance_doc_pins": doc.get("pins", []), "dance_doc": doc.get("id")})
    rec["meta"]["source"] = "dance-doc-v1"
    rec["meta"]["dance_doc_id"] = doc.get("id")
    rec["meta"]["dance_doc"] = doc
    rec["meta"]["move"] = {
        "name": move.name, "duration": move.duration, "bpm": move.bpm,
        "tags": list(move.tags), "keys": [[u, _pose_to_dict(p)] for u, p in move.keys],
    }
    report["compiled"] = {"schema": "dance-doc-v1", "id": doc.get("id"), "dirty": False, "summary": {"gates": rec.get("gates", {}), "peak_bw": report.get("peak_bw"), "mu_req": report.get("friction_req")}}
    return rec, report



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


def contact_sets(keypoints: np.ndarray) -> list[np.ndarray]:
    """Per frame, the joints whose contact *surface* is on the deck.

    A shoulder or a back touches when its surface does, which is the joint
    height minus the capsule radius — not when the joint centre reaches zero.
    """
    z = rig.contact_heights(keypoints)
    out = []
    for t in range(z.shape[0]):
        local = np.where(z[t] < CONTACT_Z_MM)[0]
        out.append(np.array([CONTACT_IDX[i] for i in local], dtype=int))
    return out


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


def solve(
    moves: list[Move], cfg: SolveConfig = SolveConfig(), extra_meta: dict | None = None
) -> tuple[dict, dict]:
    """Solve authored intentions into a record."""
    if not moves:
        raise ValueError("at least one move is required")
    kp, reach = build_combo_keypoints(moves, cfg.height_mm, cfg.fps)
    return solve_keypoints(kp, cfg, reach=float(reach.max()), moves=moves, extra_meta=extra_meta)


def solve_keypoints(
    kp: np.ndarray,
    cfg: SolveConfig = SolveConfig(),
    *,
    reach: float = 0.0,
    moves: list[Move] | None = None,
    source: str = "authored",
    extra_meta: dict | None = None,
) -> tuple[dict, dict]:
    """Solve keypoints into a record."""
    kp = np.asarray(kp, dtype=float)
    if kp.ndim != 3 or kp.shape[1:] != (rig.N, 3):
        raise ValueError(f"keypoints must be (T, {rig.N}, 3), got {kp.shape}")
    frames = kp.shape[0]
    if frames < 2:
        raise ValueError("need at least 2 frames")

    loop = rig.closes(kp, cfg.fps) if not moves else len(moves) == 1 and rig.closes(kp, cfg.fps)
    sim_meta = {"mode": str(cfg.mode), "assist_pct": float(cfg.assist_pct), "stiffness": float(cfg.stiffness)}
    if str(cfg.mode) == 'mujoco_sim':
        try:
            from .dance_doc import move_to_dance_doc
            from .physics_solve import simulate_mujoco_pd, solve_ik_sequence, project_ballistic_flight
            if moves and len(moves)==1:
                doc = move_to_dance_doc(moves[0], {"height_mm":cfg.height_mm,"mass_kg":cfg.mass_kg})
            else:
                doc = {"id":"sim","name":"sim","fps":cfg.fps,"duration_s":frames/cfg.fps,"subject":{"height_mm":cfg.height_mm,"mass_kg":cfg.mass_kg},
                       "tracks":{"body":[{"u":0.0,"pose":{}}],"camera":[]},"pins":[],"compiled":None,"meta":{}}
            sim = simulate_mujoco_pd(doc, fps=cfg.fps, speed=cfg.speed, friction=cfg.friction, kp_scale=cfg.stiffness, assist_pct=cfg.assist_pct)
            sim_kp = np.asarray(sim.get('keypoints', kp), dtype=float)
            if sim_kp.shape == kp.shape:
                kp = sim_kp
            sim_meta.update({k:v for k,v in sim.items() if k!='keypoints'})
        except Exception as exc:
            sim_meta['engine_error'] = f"{type(exc).__name__}: {exc}"
    joint_step = float(np.linalg.norm(np.diff(kp, axis=0), axis=2).max()) if len(kp) > 1 else 0.0
    seam_pose_mm, seam_vel_mm_s = rig.seam_gaps(kp, cfg.fps)
    com, _vel, acc = rig.com_derivatives(kp, cfg.fps, cfg.speed, periodic=loop)

    # Rotation, and the hinges that have to allow it.
    spin = rig.angular_momentum(kp, cfg.mass_kg, cfg.fps, cfg.speed, periodic=loop)
    rom = rig.range_of_motion(kp)
    bones = rig.bone_lengths(kp, cfg.height_mm)
    trunk = rig.trunk_clearance(kp)
    surface = rig.floor_penetration(kp)
    dt = 1.0 / (cfg.fps * cfg.speed)
    hz = spin[:, 2:3]
    if loop:
        hz_rate = np.gradient(np.pad(hz, ((2, 2), (0, 0)), mode="wrap")[2:-2], dt, axis=0, edge_order=2)
    else:
        hz_rate = np.gradient(hz, dt, axis=0, edge_order=2)
    spin_torque = float(np.abs(hz_rate).max()) if frames else 0.0

    total_fz = cfg.mass_kg * (acc[:, 2] + 9.81)
    total_fh = cfg.mass_kg * np.linalg.norm(acc[:, :2], axis=1)

    cells = record.cell_positions()
    tiles = record.tile_centres()
    force = np.zeros((frames, record.N_TILES, record.CELLS_PER_TILE))
    shear = np.zeros((frames, record.N_TILES, record.CELLS_PER_TILE, 2))
    cop_err = np.zeros(frames)
    unsupported = 0
    friction_req = np.zeros(frames)
    friction_spin = np.zeros(frames)
    unmet_spin = np.zeros(frames)
    force_xy = cfg.mass_kg * acc[:, :2]
    cue = -1

    pin_spans = []
    if moves and len(moves)==1 and extra_meta and isinstance(extra_meta.get('dance_doc_pins'), list):
        pin_spans = extra_meta.get('dance_doc_pins')
    contacts = contact_sets(kp)
    for t, idx in enumerate(contacts):
        if pin_spans:
            u = t / max(1, frames - 1)
            extra = []
            for pin in pin_spans:
                if not isinstance(pin, dict): continue
                j = pin.get('joint')
                if j not in rig.IDX: continue
                u0, u1 = float(pin.get('u0',0)), float(pin.get('u1',1))
                if u0 - 1e-6 <= u <= u1 + 1e-6:
                    extra.append(rig.IDX[j])
            if extra:
                idx = np.unique(np.concatenate([idx, np.array(extra, dtype=int)]))
        demand = float(total_fz[t])
        if idx.size == 0:
            if demand > 0.05 * cfg.mass_kg * 9.81:
                unsupported += 1
            continue
        if cue < 0:
            cue = t
        if demand < -1.0:
            unsupported += 1
        fz = max(demand, 0.0)
        contact_xy = kp[t, idx, :2]
        cell_force, cop_req = distribute(fz, contact_xy, com[t, :2], tiles)
        force[t] = cell_force.reshape(record.N_TILES, record.CELLS_PER_TILE)
        if fz > 1.0:
            loaded = cells[cell_force > 1e-3 * fz]
            cop_err[t] = hull_distance(cop_req, loaded)
        wrench, mu, unmet = solve_contact_wrenches(
            contact_xy, com[t, :2], np.array([force_xy[t, 0], force_xy[t, 1], fz]), float(hz_rate[t, 0])
        )
        friction_req[t] = mu
        friction_spin[t] = float(hz_rate[t, 0]) - unmet * np.sign(hz_rate[t, 0] or 1.0)
        unmet_spin[t] = unmet
        shares = contact_weights(contact_xy, com[t, :2])
        shear_flat = shear[t].reshape(record.N_CELLS, 2)
        for k, contact in enumerate(contact_xy):
            td2 = ((tiles - contact) ** 2).sum(axis=1)
            tw = 1.0 / (td2 + SOFT_MM2)
            nearest = np.argsort(tw)[-4:]
            tw = tw[nearest]; tw = tw / tw.sum()
            for tile, share in zip(nearest, tw):
                u = float(np.clip((contact[0] - tiles[tile, 0]) / record.CELL_OFFSET_MM, -1, 1))
                v = float(np.clip((contact[1] - tiles[tile, 1]) / record.CELL_OFFSET_MM, -1, 1))
                lever = np.array([(1+u)*(1+v),(1-u)*(1+v),(1-u)*(1-v),(1+u)*(1-v)]) / 4.0
                base = tile * record.CELLS_PER_TILE
                for ci in range(record.CELLS_PER_TILE):
                    shear_flat[base + ci] += shares[k] * share * lever[ci] * wrench[k, :2]
        shear[t] = shear_flat.reshape(record.N_TILES, record.CELLS_PER_TILE, 2)

    residual_pct = 0.0
    cross_check = "self"
    per_frame_delta = np.zeros(frames)
    if cfg.cross_check:
        try:
            from .mujoco_check import com_forces

            mj = com_forces(kp, cfg.mass_kg, cfg.fps, cfg.speed, periodic=loop)
            denom = np.maximum(np.abs(mj[:, 2]), 1.0)
            per_frame_delta = np.abs(total_fz - mj[:, 2]) / denom * 100.0
            residual_pct = float(per_frame_delta.max())
            cross_check = "mujoco mj_inverse"
        except Exception as exc:  # noqa: BLE001 - the check is optional by design
            cross_check = f"unavailable: {type(exc).__name__}"

    peak_bw, peak_label = gates.peak_cell_label(force, cfg.mass_kg)
    min_force = float(force.min()) if force.size else 0.0
    worst_friction = float(friction_req.max()) if frames else 0.0
    mu_frame = int(np.argmax(friction_req)) if frames else -1
    grip_spin_nm = float(np.abs(friction_spin).max()) if frames else 0.0
    unmet_spin_nm = float(np.abs(unmet_spin).max()) if frames else 0.0

    moment = rig.moment_of_force(cells, force, com)
    tipping_torque = float(np.abs(moment[:, :2]).max()) if frames else 0.0
    vertical_torque = float(np.abs(moment[:, 2]).max()) if frames else 0.0

    gate_block = gates.verdicts(
        height_mm=cfg.height_mm,
        residual_pct=residual_pct,
        cop_err_mm=float(cop_err.max()) if frames else 0.0,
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
        assist_pct=float(cfg.assist_pct),
        mode=str(cfg.mode),
    )

    K, R, tvec = camera_block()
    rec = {
        "force": force.astype(np.float32),
        "shear": shear.astype(np.float32),
        "keypoints": kp.astype(np.float32),
        "spin": spin.astype(np.float32),
        "mu_req": friction_req.astype(np.float32),
        "K": K,
        "R": R,
        "t": tvec,
        "cue": np.int32(cue),
        "fps": np.float32(cfg.fps),
        "subject_mass_kg": np.float32(cfg.mass_kg),
        "subject_height_mm": np.float32(cfg.height_mm),
        "gates": gate_block,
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
            "loop": loop,
            "seam_pose_mm": round(seam_pose_mm, 4),
            "seam_vel_mm_s": round(seam_vel_mm_s, 2),
            "seam_tol_pose_mm": rig.SEAM_POSE_TOL_MM,
            "seam_tol_vel_mm_s": rig.SEAM_VEL_TOL_MM_S,
            "reach_mm": round(float(reach), 2),
            "joint_step_mm": round(joint_step, 1),
            "contact_z_mm": CONTACT_Z_MM,
            "note": "forces are derived from the motion, not asserted; Gate 1 checks the model",
            "rom": rom,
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
                "shear_torque_nm": round(grip_spin_nm, 2),
                "unmet_spin_torque_nm": round(unmet_spin_nm, 2),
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
                "floor_mu": cfg.friction,
                "law": (
                    "F = m a_xy and tau_z = dH_z/dt are exact; the smallest tangential "
                    "field meeting both, weighted by each contact's load, is a lower "
                    "bound on the friction the move needs"
                ),
            },
            "shear": {"shape": list(shear.shape), "units": "N", "components": ["Fx", "Fy"]},
            "mode": str(cfg.mode),
            "assist_pct": float(cfg.assist_pct),
            "stiffness": float(cfg.stiffness),
            "sim": sim_meta,
            **(extra_meta or {}),
        },
    }
    report = {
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
        "max_ankle_deg": rom["max_ankle_deg"],
        "min_ankle_deg": rom["min_ankle_deg"],
        "bone_dev_mm": bones["max_mm"],
        "trunk_min_mm": trunk["min_mm"],
        "gates": gate_block,
    }
    return rec, report
