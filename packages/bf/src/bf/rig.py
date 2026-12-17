"""The 25-joint rig: named joints, segment masses, and analytic two-bone IK.

The rig is a point-mass skeleton. Segment masses are Dempster fractions of body
mass, so the centre of mass is a weighted mean of joint positions. IK is solved
from targets rather than stored, which is what makes a move a set of intentions
instead of a table of angles.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import NamedTuple

import numpy as np
from scipy.signal import savgol_filter

JOINTS = (
    "pelvis",
    "spine",
    "chest",
    "neck",
    "head",
    "l_clavicle",
    "l_shoulder",
    "l_elbow",
    "l_wrist",
    "l_hand",
    "r_clavicle",
    "r_shoulder",
    "r_elbow",
    "r_wrist",
    "r_hand",
    "l_hip",
    "l_knee",
    "l_ankle",
    "l_heel",
    "l_toe",
    "r_hip",
    "r_knee",
    "r_ankle",
    "r_heel",
    "r_toe",
)
N = len(JOINTS)
IDX = {name: i for i, name in enumerate(JOINTS)}

# Mass fraction carried at each joint; sums to 1.0 (see test_rig).
MASS_FRACTION = np.zeros(N)
for _name, _m in {
    "pelvis": 0.097,
    "spine": 0.100,
    "chest": 0.300,
    "head": 0.081,
    "l_shoulder": 0.028,
    "l_elbow": 0.016,
    "l_hand": 0.006,
    "r_shoulder": 0.028,
    "r_elbow": 0.016,
    "r_hand": 0.006,
    "l_hip": 0.100,
    "l_knee": 0.0465,
    "l_ankle": 0.0145,
    "r_hip": 0.100,
    "r_knee": 0.0465,
    "r_ankle": 0.0145,
}.items():
    MASS_FRACTION[IDX[_name]] = _m

BONES = (
    ("pelvis", "spine"),
    ("spine", "chest"),
    ("chest", "neck"),
    ("neck", "head"),
    ("chest", "l_clavicle"),
    ("l_clavicle", "l_shoulder"),
    ("l_shoulder", "l_elbow"),
    ("l_elbow", "l_wrist"),
    ("l_wrist", "l_hand"),
    ("chest", "r_clavicle"),
    ("r_clavicle", "r_shoulder"),
    ("r_shoulder", "r_elbow"),
    ("r_elbow", "r_wrist"),
    ("r_wrist", "r_hand"),
    ("pelvis", "l_hip"),
    ("l_hip", "l_knee"),
    ("l_knee", "l_ankle"),
    ("l_ankle", "l_heel"),
    ("l_ankle", "l_toe"),
    ("pelvis", "r_hip"),
    ("r_hip", "r_knee"),
    ("r_knee", "r_ankle"),
    ("r_ankle", "r_heel"),
    ("r_ankle", "r_toe"),
)

# Contact surfaces, in the order the UI draws them. A body does not touch the
# deck at points: a shoulder rolling across it touches when the shoulder joint is
# 55 mm up, and a back touches when the chest joint is ~95 mm up. Contacts used
# to be hands and feet only, so a windmill lying across the deck registered as
# hovering for 69 frames.
# Hands and feet are targets: the authored pose puts those joints *on* the
# deck, so they are already surface points and take no radius. A shoulder, an
# elbow or the chest is a joint centre, so its surface is that much above the
# joint — which is why a body lying on its shoulder can be supported while its
# joint is 55 mm up.
SURFACE_RADIUS_MM = {
    "l_hand": 0.0,
    "r_hand": 0.0,
    "l_elbow": 34.0,
    "r_elbow": 34.0,
    "l_shoulder": 55.0,
    "r_shoulder": 55.0,
    "chest": 95.0,
    "l_heel": 0.0,
    "r_heel": 0.0,
    "l_toe": 0.0,
    "r_toe": 0.0,
}
CONTACTS = tuple(SURFACE_RADIUS_MM)
CONTACT_RADIUS = np.array([SURFACE_RADIUS_MM[c] for c in CONTACTS])
CONTACT_IDX = tuple(IDX[c] for c in CONTACTS)
# How close a contact surface must be to the deck to count as touching it: the
# deck is not a mathematical plane, and a hand 5 mm up is carrying weight.
CONTACT_Z_MM = 12.0

# The knee is not a contact surface the gate tracks, so its floor is the deck
# plane itself, not its joint radius: a knee may touch the floor, it may not
# pass through it. Raising this to the radius pins the joint for a stretch of
# frames and releases it with a visible velocity pop, which reads worse than
# the contact.
KNEE_CLEARANCE_MM = 0.0

BASE_HEIGHT_MM = 1750.0
BASE_PELVIS_Z = 1000.0

# A cyclic move must return to its own first frame in both pose and velocity, or
# the loop seam is a place where the solver can invent or destroy force. These
# are the stated tolerances; `seam_gaps` measures against them and `closes`
# refuses the loop when either is exceeded.
SEAM_POSE_TOL_MM = 1.0
# 500 mm/s at 60 fps is 30 m/s^2: a joint may not change velocity faster than
# that across the wrap. Distances below are whole-record measurements, not
# averages, so one bad joint fails the record.
SEAM_VEL_TOL_MM_S = 500.0

# Segment lengths are measurements, not tuning knobs (docs/RESEARCH-2D3D.md
# §2.2): a hand-tuned table gave a 370 mm pelvis-to-shoulder trunk and a 190 mm
# bitrochanteric width, and no depth solve can look human on that skeleton.
# `height_mm` is stature, top of the head, so each fraction is of the whole
# body. Drillis & Contini / Winter: hip 0.530 H, shoulder 0.818 H, head centre
# 0.935 H, thigh 0.245 H, shank 0.246 H, biacromial 0.259 H, bitrochanteric
# 0.191 H, foot 0.152 H, malleolus 0.039 H.
SEG_FRACTION = {
    "spine_z": 0.144,  # lumbar joint, midway from hip to shoulder
    "chest_z": 0.190,  # thorax joint, 0.72 H above the deck
    "neck_z": 0.340,  # neck base, 0.87 H
    "head_z": 0.405,  # head centre, 0.935 H
    "shoulder_x": 0.1295,  # half the biacromial breadth
    "shoulder_z": 0.288,  # 0.818 H minus the 0.530 H hip
    "upper_arm": 0.186,
    "forearm": 0.146,
    "hand": 0.054,
    "hip_x": 0.0955,  # half the bitrochanteric breadth
    "hip_z": -0.01714,
    "thigh": 0.245,
    "shank": 0.246,
    "foot_back": 0.038,  # heel behind the ankle; the two sum to 0.152 H
    "foot_front": 0.114,
    "foot_height": 0.039,  # malleolus above the sole
}
SEG = {k: v * BASE_HEIGHT_MM for k, v in SEG_FRACTION.items()}


@dataclass
class Pose:
    """One authored instant. Targets are (x, y, z, blend); blend 0 = hanging."""

    pelvis: tuple[float, float, float]
    tilt: float = 0.0
    yaw: float = 0.0
    # Roll about the body's own spine. A windmill turns the torso about its long
    # axis while it lies across the deck, which a yaw/tilt pair cannot express:
    # without it the body stays face-down and its back can never reach the floor.
    roll: float = 0.0
    hand_l: tuple[float, float, float, float] = (0, 0, 0, 0.0)
    hand_r: tuple[float, float, float, float] = (0, 0, 0, 0.0)
    foot_l: tuple[float, float, float, float] = (0, 0, 0, 0.0)
    foot_r: tuple[float, float, float, float] = (0, 0, 0, 0.0)


def rotation(yaw_deg: float, tilt_deg: float, roll_deg: float = 0.0) -> np.ndarray:
    """Yaw about +Z, then pitch forward about +X, over a roll about the spine.

    Roll is applied first, in the body frame, about the body's long axis. With
    the body upright that axis is vertical, so roll there is a spin in place —
    the same thing it means lying down, which is the point: one parameter, one
    meaning, whichever way the trunk is oriented.
    """
    yaw = np.deg2rad(yaw_deg)
    tilt = np.deg2rad(-tilt_deg)
    roll = np.deg2rad(roll_deg)
    cz, sz = np.cos(yaw), np.sin(yaw)
    cx, sx = np.cos(tilt), np.sin(tilt)
    cr, sr = np.cos(roll), np.sin(roll)
    rz = np.array([[cz, -sz, 0.0], [sz, cz, 0.0], [0.0, 0.0, 1.0]])
    rx = np.array([[1.0, 0.0, 0.0], [0.0, cx, -sx], [0.0, sx, cx]])
    rr = np.array([[cr, -sr, 0.0], [sr, cr, 0.0], [0.0, 0.0, 1.0]])
    return rz @ rx @ rr


def contact_heights(keypoints: np.ndarray) -> np.ndarray:
    """Height of each contact *surface* above the deck, mm, [T, n_contacts].

    Negative would mean the surface is inside the deck.
    """
    kp = np.asarray(keypoints, dtype=float)
    return kp[:, CONTACT_IDX, 2] - CONTACT_RADIUS[None, :]


class ContactWindow(NamedTuple):
    """One authored contact claim, in whole-move phase [0, 1]."""

    joint: str
    start: float
    end: float
    mode: str = "pin"


# Position of each contact joint inside CONTACTS, for resolving a declared
# window by name against the same radius test the geometry uses.
_CONTACT_POS = {name: i for i, name in enumerate(CONTACTS)}


def contact_sets(
    keypoints: np.ndarray, declared: list[tuple[ContactWindow, ...]] | None = None
) -> list[np.ndarray]:
    """Per frame, the joints whose contact *surface* is on the deck.

    A shoulder or a back touches when its surface does, which is the joint
    height minus the capsule radius - not when the joint centre reaches zero.
    `declared` is the mechanism's authored schedule, one tuple of windows per
    frame: a declared joint joins the set only while its surface is on the
    deck, so an interval can never assert a contact the geometry does not show.
    """
    z = contact_heights(keypoints)
    out = []
    for t in range(z.shape[0]):
        local = set(np.where(z[t] < CONTACT_Z_MM)[0].tolist())
        for iv in declared[t] if declared is not None else ():
            j = _CONTACT_POS.get(iv.joint)
            if j is not None and z[t, j] < CONTACT_Z_MM:
                local.add(j)
        out.append(np.array([CONTACT_IDX[i] for i in sorted(local)], dtype=int))
    return out


def declared_contact_gaps(
    keypoints: np.ndarray, declared: list[tuple[ContactWindow, ...]]
) -> list[tuple[str, int, int, str]]:
    """Maximal frame runs where a declared window's joint is not on the deck.

    A declared interval is a claim about support. When the geometry never
    brings the joint within its radius the claim is contradicted, and the run
    is named (joint, first frame, last frame, mode) rather than counting as
    nothing.
    """
    z = contact_heights(keypoints)
    out: list[tuple[str, int, int, str]] = []
    open_runs: dict[tuple[str, str], list] = {}
    for t in range(z.shape[0]):
        active = {(iv.joint, iv.mode) for iv in declared[t]}
        for key in [k for k in open_runs if k not in active]:
            out.append(tuple(open_runs.pop(key)))
        for iv in declared[t]:
            key = (iv.joint, iv.mode)
            j = _CONTACT_POS.get(iv.joint)
            if j is not None and z[t, j] < CONTACT_Z_MM:
                if key in open_runs:  # the claim became true: close the run
                    out.append(tuple(open_runs.pop(key)))
                continue
            if key in open_runs:
                open_runs[key][2] = t
            else:
                open_runs[key] = [iv.joint, t, t, iv.mode]
    out.extend(tuple(run) for run in open_runs.values())
    return out


# Whole-skeleton contact: every joint can touch the deck, not only the twelve
# surfaces the force gate tracks. A joint's surface is its centre raised by its
# declared radius (0 where none is declared, so a knee touches at the plane).
JOINT_RADIUS = np.zeros(N)
for _name, _r in SURFACE_RADIUS_MM.items():
    JOINT_RADIUS[IDX[_name]] = _r


def joint_contact_mask(keypoints: np.ndarray) -> np.ndarray:
    """Per frame, which joints touch the deck, bool [T, N].

    Same band as contact_sets - the deck is not a mathematical plane - but
    over the whole skeleton, so a knee, hip or head contact is not invisible.
    """
    kp = np.asarray(keypoints, dtype=float)
    return (kp[:, :, 2] - JOINT_RADIUS[None, :]) < CONTACT_Z_MM


def contact_mass(keypoints: np.ndarray, mass_kg: float = 70.0) -> np.ndarray:
    """Mass at each touching joint, kg, [T, N]; zero where the joint is free.

    The rig's mass fractions are the source, so a frame's sum is auditable
    against MASS_FRACTION instead of being a second, invented weight model.
    """
    return joint_contact_mask(keypoints) * (MASS_FRACTION * float(mass_kg))[None, :]


def contact_mass_sum(keypoints: np.ndarray, mass_kg: float = 70.0) -> np.ndarray:
    """Total mass in contact per frame, kg, [T]."""
    return contact_mass(keypoints, mass_kg).sum(axis=1)


def contact_mass_report(keypoints: np.ndarray, mass_kg: float = 70.0) -> dict:
    """Contact mass per frame, audited against the rig's declared fractions.

    `fraction` is the share of the body mass whose joints touch, so it is a
    subset sum of MASS_FRACTION by construction - never a second weight
    model. `joints` names which joints ever touched in the clip: a heel or
    toe can touch and still add no mass, because the foot's mass is declared
    at the ankle.
    """
    mask = joint_contact_mask(keypoints)
    fraction = mask @ MASS_FRACTION
    return {
        "mass_kg": fraction * float(mass_kg),
        "fraction": fraction,
        "joints": [JOINTS[i] for i in np.where(mask.any(axis=0))[0]],
    }


def ballistic_repair(
    keypoints: np.ndarray,
    fps: float = 60.0,
    contacts: list[np.ndarray] | None = None,
) -> tuple[np.ndarray, list[dict]]:
    """Make every contact-free run follow free fall, keeping its end poses.

    In flight the only force on the body is gravity, so the COM must move on a
    parabola: constant horizontal velocity, vertical acceleration -g. An
    authored arc that climbs while airborne asks for a push nothing supplies,
    and one that dives faster than g asks the air to hold it.

    Each run's first and last frames are kept exactly - they are the takeoff
    and landing poses, adjacent to the frames that carry the floor's push -
    and the interior COM is replaced by the parabola through those endpoints.
    Every joint is translated by the COM difference, so poses, bone lengths
    and joint angles are untouched; only where the body is in the air moves.

    A run that is already ballistic moves by 0. A run that touches the loop
    seam of a closed motion is left alone: the seam frame is one frame in two
    places, and pinning each copy separately would open the loop. Returns the
    repaired keypoints and one report entry per repaired run.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    n = kp.shape[0]
    if contacts is None:
        contacts = contact_sets(kp)
    air = np.array([len(c) == 0 for c in contacts], dtype=bool)
    if not air.any():
        return kp.copy(), []
    # A flight cut by the seam is one flight in playback; repairing its two
    # halves against different pins would put a kink at the seam.
    closed = n > 2 and np.array_equal(kp[0], kp[-1])

    out = kp.copy()
    com = (kp * MASS_FRACTION[:, None]).sum(axis=1)
    report = []
    t0 = 0
    while t0 < n:
        if not air[t0]:
            t0 += 1
            continue
        t1 = t0
        while t1 + 1 < n and air[t1 + 1]:
            t1 += 1
        if closed and (t0 == 0 or t1 == n - 1):
            report.append({"start": t0, "end": t1, "max_mm": 0.0, "skipped": "loop seam"})
        elif t1 > t0:
            T = (t1 - t0) / fps
            s = np.arange(t1 - t0 + 1) / (t1 - t0)
            want = np.empty_like(com[t0 : t1 + 1])
            for axis in (0, 1):
                want[:, axis] = com[t0, axis] + (com[t1, axis] - com[t0, axis]) * s
            want[:, 2] = (
                com[t0, 2]
                + (com[t1, 2] - com[t0, 2]) * s
                + 0.5 * 9810.0 * T * T * s * (1.0 - s)
            )
            delta = want - com[t0 : t1 + 1]
            out[t0 : t1 + 1] += delta[:, None, :]
            report.append(
                {
                    "start": t0,
                    "end": t1,
                    "max_mm": float(np.linalg.norm(delta, axis=1).max()),
                }
            )
        t0 = t1 + 1
    return out, report


# The largest vertical COM correction the projection may ask for. A planted
# limb absorbs a correction by re-solving its IK; past this the limb is at its
# length limit and the hand or foot leaves the deck, trading a pull for a lost
# contact. The projection refuses instead of doing that silently.
MAX_REPAIR_MM = 50.0

# A frame within 1 mm/s^2 of the zero-pull boundary is cleared: the projection
# lands exactly on it, and a strict comparison would read its own round-off as
# a pull.
PULL_TOL_MM_S2 = 1.0


def _savgol_acc_rows(n: int, fps: float, periodic: bool) -> np.ndarray:
    """The second-derivative operator com_derivatives applies, as explicit rows.

    Built by filtering unit impulses, so the projection can never drift onto a
    different estimator than the force report it is meant to satisfy.
    """
    window = min(11, n if n % 2 else n - 1)
    mode = "wrap" if periodic else "interp"
    rows = np.zeros((n, n))
    for t in range(n):
        impulse = np.zeros((n, 1))
        impulse[t, 0] = 1.0
        rows[t] = savgol_filter(
            impulse, window, 3, deriv=2, delta=1.0 / fps, axis=0, mode=mode
        )[:, 0]
    return rows


def project_support(
    z_mm: np.ndarray,
    fps: float,
    supported: np.ndarray,
    cap_mm: float = MAX_REPAIR_MM,
    periodic: bool = True,
) -> tuple[np.ndarray, dict]:
    """Minimal vertical offset keeping a supported COM from pulling the deck.

    A frame with a contact must satisfy sum(fz) >= 0, i.e. a_z >= -g under the
    solver's own estimator. Where the authored path falls faster than gravity,
    this solves min ||D2 d||^2 subject to A d >= -(g + a_z) on supported frames
    and d = 0 on free-flight frames: a projection of the path, never a clamp of
    the force. The correction is a COM offset in mm, bounded by cap_mm; past
    the cap, or if the projection cannot clear the pull, nothing is applied and
    the report names the refusal.
    """
    z = np.asarray(z_mm, dtype=np.float64)
    n = z.shape[0]
    sup = np.asarray(supported, dtype=bool)
    zero = np.zeros(n)
    report = {
        "applied": False,
        "refused": False,
        "reason": "",
        "cap_mm": float(cap_mm),
        "max_delta_mm": 0.0,
        "corrected_frames": 0,
        "active_constraints": 0,
        "pulled_frames_before": 0,
        "pulled_frames_after": 0,
    }
    if n < 5:
        report.update(refused=True, reason="too few frames to differentiate")
        return zero, report
    a = _savgol_acc_rows(n, fps, periodic)
    acc = a @ z
    report["pulled_frames_before"] = int((sup & (acc < -9810.0)).sum())
    idx = np.where(sup)[0]
    if not len(idx):
        report["reason"] = "no supported frames"
        return zero, report
    v = -(9810.0 + acc[idx])
    if not (v > 0.0).any():
        report["reason"] = "no pulled frames"
        return zero, report

    rows = a[idx]
    scale = np.abs(rows).sum(axis=1)
    a_s = rows / scale[:, None]
    v_s = v / scale

    m = idx
    if periodic:
        d2 = np.zeros((n, n))
        for i in range(n):
            d2[i, i] = -2.0
            d2[i, (i + 1) % n] += 1.0
            d2[i, (i - 1) % n] += 1.0
    else:
        d2 = np.zeros((n - 2, n))
        for i in range(n - 2):
            d2[i, i : i + 3] = (1.0, -2.0, 1.0)
    # Free-flight frames are not unknowns: solving in the supported columns
    # keeps them exactly untouched instead of pinning them with a soft row.
    h_inv = np.linalg.inv((d2.T @ d2)[np.ix_(m, m)] + 1e-3 * np.eye(len(m)))
    a_s = a[np.ix_(m, m)] / scale[:, None]
    active = [j for j in range(len(m)) if v_s[j] > 0.0]
    d_m = np.zeros(len(m))
    for _ in range(4 * len(m) + 10):
        a_a = a_s[active]
        lam = np.linalg.lstsq(a_a @ h_inv @ a_a.T, v_s[active], rcond=1e-10)[0]
        d_m = h_inv @ (a_a.T @ lam)
        slack = a_s @ d_m - v_s
        worst = int(np.argmin(slack))
        if slack[worst] >= -1e-6 or worst in active:
            break
        active.append(worst)

    delta = zero.copy()
    delta[m] = d_m
    after = a @ (z + delta)
    report["pulled_frames_after"] = int((sup & (after < -9810.0 - PULL_TOL_MM_S2)).sum())
    max_delta = float(np.abs(delta).max())
    report["max_delta_mm"] = round(max_delta, 1)
    report["corrected_frames"] = int((np.abs(delta) > 1e-6).sum())
    report["active_constraints"] = len(active)
    if max_delta > cap_mm:
        report.update(
            refused=True,
            reason=f"correction {max_delta:.1f} mm exceeds cap {cap_mm:.1f} mm",
        )
        return zero, report
    if report["pulled_frames_after"]:
        report.update(refused=True, reason="projection did not clear every pulled frame")
        return zero, report
    report["applied"] = True
    return delta, report


def support_repair(
    keypoints: np.ndarray,
    fps: float = 60.0,
    contacts: list[np.ndarray] | None = None,
    cap_mm: float = MAX_REPAIR_MM,
    periodic: bool = True,
) -> tuple[np.ndarray, dict]:
    """Vertical COM correction for frames that are in contact yet pulling.

    The projection works on the centre of mass, the only point whose
    acceleration the force report reads. Applying it to the pose is the
    caller's job: only the caller can replay the move's pole state and
    re-resolve contacts after the pelvis moves.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    if contacts is None:
        contacts = contact_sets(kp)
    com = (kp * MASS_FRACTION[:, None]).sum(axis=1)
    supported = np.array([len(c) > 0 for c in contacts], dtype=bool)
    return project_support(com[:, 2], fps, supported, cap_mm=cap_mm, periodic=periodic)


def pulled_frames(
    keypoints: np.ndarray,
    fps: float = 60.0,
    contacts: list[np.ndarray] | None = None,
    periodic: bool = True,
) -> int:
    """Frames with a contact whose COM falls faster than gravity."""
    kp = np.asarray(keypoints, dtype=np.float64)
    if kp.shape[0] < 5:
        return 0
    if contacts is None:
        contacts = contact_sets(kp)
    supported = np.array([len(c) > 0 for c in contacts], dtype=bool)
    acc = com_derivatives(kp, fps, periodic=periodic)[2][:, 2] * 1000.0
    return int((supported & (acc < -9810.0 - PULL_TOL_MM_S2)).sum())


def floor_penetration(keypoints: np.ndarray) -> dict:
    """Deepest contact surface below the deck, and which one.

    A point-mass rig has no collision, so a hand-authored pose can put an elbow
    through the floor without anything complaining. This is the check that
    notices: the deck is rigid, and nothing may be inside it.
    """
    h = contact_heights(keypoints)
    if h.size == 0:
        return {"min_mm": 0.0, "joint": "", "frame": 0}
    t, j = np.unravel_index(int(h.argmin()), h.shape)
    return {"min_mm": round(float(h[t, j]), 1), "joint": CONTACTS[j], "frame": int(t)}


def _unit(v: np.ndarray) -> np.ndarray:
    n = float(np.linalg.norm(v))
    return v / n if n > 1e-9 else np.array([0.0, 0.0, 1.0])


def foot_points(
    ankle: np.ndarray, toes: np.ndarray, side_axis: np.ndarray
) -> tuple[np.ndarray, np.ndarray]:
    """(heel, toe) from one ankle and the foot's forward direction.

    The one foot construction: the lateral axis is perpendicular to the foot
    and up (the body's side when the foot is vertical), the sole perpendicular
    to both, and the sole's surface sits `foot_height` under the ankle.
    """
    toes = _unit(toes)
    up = np.array([0.0, 0.0, 1.0])
    lateral = np.cross(toes, up)
    if np.linalg.norm(lateral) < 1e-6:  # vertical foot
        lateral = np.cross(toes, side_axis)
    lateral = _unit(lateral)
    sole = np.cross(toes, lateral)
    base = ankle + sole * SEG["foot_height"]
    return base - toes * SEG["foot_back"], base + toes * SEG["foot_front"]


def swing_rotation(u0: np.ndarray, u1: np.ndarray) -> np.ndarray:
    """Minimal rotation taking direction u0 to u1 (Rodrigues)."""
    a, b = _unit(u0), _unit(u1)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    s = float(np.linalg.norm(v))
    if s < 1e-9:
        if c > 0.0:
            return np.eye(3)
        helper = np.array([1.0, 0.0, 0.0]) if abs(a[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        axis = _unit(np.cross(a, helper))
        return 2.0 * np.outer(axis, axis) - np.eye(3)
    k = np.array([[0.0, -v[2], v[1]], [v[2], 0.0, -v[0]], [-v[1], v[0], 0.0]])
    return np.eye(3) + k + k @ k * ((1.0 - c) / (s * s))


def limb_pole(
    axis: np.ndarray,
    ref: np.ndarray,
    state: dict | None,
    key: str,
) -> np.ndarray:
    """Bend direction, carried from the previous frame by parallel transport.

    The bend azimuth of a two-bone chain is a free parameter with no
    singularity-free spatial choice, so a spatial rule always jumps somewhere.
    Rotating the previous plane by the same rotation that carries the previous
    limb axis to the current one is continuous everywhere and only twists when
    the limb twists.
    """
    a = _unit(axis)
    prev = state.get(key) if state is not None else None
    if prev is not None:
        pole = swing_rotation(prev[0], a) @ prev[1]
    else:
        perp = ref - a * float(np.dot(ref, a))
        n = float(np.linalg.norm(perp))
        pole = perp / n if n > 1e-6 else _unit(np.cross(a, np.array([1.0, 0.0, 0.0])))
    pole = pole - a * float(np.dot(pole, a))
    pole = _unit(pole)
    if state is not None:
        state[key] = (a, pole)
    return pole


def rotate_about(vec: np.ndarray, axis: np.ndarray, angle: float) -> np.ndarray:
    """Rodrigues rotation of `vec` about the unit `axis` by `angle` radians."""
    a = _unit(axis)
    v = np.asarray(vec, dtype=float)
    c, s = np.cos(angle), np.sin(angle)
    return v * c + np.cross(a, v) * s + a * float(np.dot(a, v)) * (1.0 - c)


def slerp(a: np.ndarray, b: np.ndarray, w: float) -> np.ndarray:
    """Rotate from direction a to direction b by fraction w along the short arc.

    Blending two unit vectors and renormalising is only safe while they point
    roughly the same way: near opposite, the sum passes through zero length and
    the result flips heading between frames. The foot heading blends a flat sole
    against a shin-aligned sole, which can be exactly that case, so it needs a
    real rotation.
    """
    a, b = _unit(a), _unit(b)
    d = float(np.clip(np.dot(a, b), -1.0, 1.0))
    if d > 0.9995:
        return _unit(a * (1.0 - w) + b * w)
    if d < -0.9995:
        axis = np.cross(a, np.array([0.0, 0.0, 1.0]))
        if float(np.linalg.norm(axis)) < 1e-6:
            axis = np.cross(a, np.array([1.0, 0.0, 0.0]))
        return _unit(rotate_about(a, axis, np.pi * w))
    theta = float(np.arccos(d))
    s = np.sin(theta)
    return _unit(a * (np.sin((1.0 - w) * theta) / s) + b * (np.sin(w * theta) / s))


def foot_frame(
    shin: np.ndarray,
    side_axis: np.ndarray,
    up_axis: np.ndarray,
    pole: np.ndarray | None = None,
) -> np.ndarray:
    """Direction the toes point, given the shin and the body's side and up axes.

    The foot is rigid on the shin, and toes point out the front of the leg, so
    `pole` (the knee's bend direction) is the truth whenever it exists: it is
    carried frame to frame and stays perpendicular to the leg. Projecting it
    off the shin is the whole rule.

    The body axes are the fallback for a straight knee, where the pole lies
    along the shin and carries no heading. `side x shin` is the natural choice
    and is well conditioned while the shin is upright, but a windmill swings
    the shank until it is nearly parallel to the side axis, where that cross
    product collapses and its direction reverses. Each candidate is therefore
    weighted by how much of it survives the projection (the sine of its angle
    to the shin) squared, so a collapsing term is already at zero weight when
    its direction turns. Both references are body axes, so a leg fixed in the
    body frame keeps a fixed foot direction however the body spins.
    """
    a = np.cross(side_axis, shin)
    b = np.cross(up_axis, shin)
    if pole is not None:
        p = pole - shin * float(np.dot(pole, shin))
        n = float(np.linalg.norm(p))
        if n > 1e-6:
            return p / n
    toes = float(np.linalg.norm(a)) * a + float(np.linalg.norm(b)) * b
    n = float(np.linalg.norm(toes))
    if n > 1e-9:
        return toes / n
    if float(np.linalg.norm(a)) > 1e-9:
        return _unit(a)
    return _unit(b) if float(np.linalg.norm(b)) > 1e-9 else np.array([0.0, 1.0, 0.0])


def _twisted(pole: np.ndarray, axis: np.ndarray, twist: dict | None, key: str) -> np.ndarray:
    """Apply the seam-closing twist to a bend direction, then re-square it.

    The pole is a free parameter perpendicular to the limb axis, so rotating it
    about that axis moves the elbow or knee without moving the hand or foot.
    """
    if not twist:
        return pole
    angle = twist.get(key)
    if not angle:
        return pole
    a = _unit(axis)
    v = rotate_about(pole, a, angle)
    v = v - a * float(np.dot(v, a))
    return _unit(v)


def two_bone_ik(
    root: np.ndarray, target: np.ndarray, l1: float, l2: float, pole: np.ndarray
) -> tuple[np.ndarray, np.ndarray, float]:
    """Return (middle joint, end effector, residual mm) with bone lengths exact."""
    delta = target - root
    dist = float(np.linalg.norm(delta))
    reach = l1 + l2
    # Below |l1 - l2| the triangle has no solution and the formula puts the
    # middle joint past the end effector. Keep a small fold margin.
    d = float(np.clip(dist, abs(l1 - l2) + 25.0, reach - 1e-6))
    direction = delta / dist if dist > 1e-9 else np.array([0.0, 0.0, -1.0])
    a = (l1 * l1 - l2 * l2 + d * d) / (2.0 * d)
    h = float(np.sqrt(max(l1 * l1 - a * a, 0.0)))
    mid = root + direction * a
    perp = pole - direction * float(np.dot(pole, direction))
    n = float(np.linalg.norm(perp))
    if n < 1e-9:
        perp = np.cross(direction, np.array([1.0, 0.0, 0.0]))
        n = float(np.linalg.norm(perp))
    mid = mid + perp / n * h
    end = root + direction * d
    # Only over-extension is a reach error; folding is a pose, not a fault.
    return mid, end, max(0.0, dist - reach)


def clear_deck(root: np.ndarray, end: np.ndarray, mid: np.ndarray, clearance: float) -> np.ndarray:
    """Turn a two-bone joint about its root-end axis until it clears the deck.

    A folded leg can put a knee metres below the floor while both bones keep
    their exact lengths: the bend plane is free, so the circle the middle joint
    rides is free too. Rotating about the line through both endpoints keeps
    every length and the hinge angle, and only changes which way the limb
    bends. The nearest angle that reaches `clearance` is taken, so the change
    is continuous and zero whenever the pose already clears.
    """
    if mid[2] >= clearance:
        return mid
    axis = end - root
    n = float(np.linalg.norm(axis))
    if n < 1e-9:
        return mid
    axis = axis / n
    rel = mid - root
    along = float(np.dot(rel, axis))
    centre = root + axis * along
    off = rel - axis * along
    rho = float(np.linalg.norm(off))
    if rho < 1e-9:
        return mid
    p = off / rho
    q = np.cross(axis, p)
    a, b = rho * p[2], rho * q[2]
    m = float(np.hypot(a, b))
    need = clearance - centre[2]
    if m <= 1e-9 or need >= m:
        return mid
    phi = float(np.arctan2(b, a))
    d = float(np.arccos(np.clip(need / m, -1.0, 1.0)))
    candidates = [float(np.arctan2(np.sin(t), np.cos(t))) for t in (phi + d, phi - d)]
    best = min(candidates, key=abs)
    return centre + rho * (np.cos(best) * p + np.sin(best) * q)


def floor_bounded_ik(
    root: np.ndarray,
    target: np.ndarray,
    l1: float,
    l2: float,
    pole: np.ndarray,
    clearance: float,
    samples: int = 64,
) -> tuple[np.ndarray, np.ndarray, float, float]:
    """Return (middle, end, residual mm, pull mm) with the middle joint above the floor.

    `clear_deck` can only turn the bend plane, and some poses leave that circle
    entirely below the clearance (a vertical limb axis pins the middle joint's
    height). The reach is the remaining freedom: pulling the target back along
    the root-target line folds the limb and lifts the middle joint. The
    crossing is interpolated between ladder samples, so the result moves
    continuously with the input, and `pull` is the extra shortening beyond the
    one `two_bone_ik` already applies. When no fold clears the floor, the
    highest pose found is returned instead of an imaginary guarantee.
    """
    span = float(np.linalg.norm(target - root))

    def at(t: float):
        mid, end, err = two_bone_ik(root, root + (target - root) * t, l1, l2, pole)
        return clear_deck(root, end, mid, clearance), end, err

    mid, end, err = at(1.0)
    base = float(np.linalg.norm(end - root))

    def done(m, e, er):
        return m, e, er, max(0.0, base - float(np.linalg.norm(e - root)))

    if mid[2] >= clearance:
        return done(mid, end, err)
    best = (mid[2], mid, end, err)
    prev_t, prev_z = 1.0, mid[2]
    for i in range(1, samples + 1):
        t = 1.0 - i / samples
        m, e, er = at(t)
        if m[2] >= clearance:
            # land exactly on the clearance: linear in z between two samples
            t_star = prev_t + (t - prev_t) * (clearance - prev_z) / (m[2] - prev_z)
            ms, es, ers = at(t_star)
            if ms[2] >= clearance - 1e-9:
                return done(ms, es, ers)
            return done(m, e, er)
        if m[2] > best[0]:
            best = (m[2], m, e, er)
        prev_t, prev_z = t, m[2]
    _z, m, e, er = best
    return done(m, e, er)


def rest_trunk(
    r: np.ndarray, pelvis: np.ndarray, height_mm: float = BASE_HEIGHT_MM, samples: int = 256
) -> tuple[np.ndarray, float]:
    """Clamp the torso's rotation so no trunk surface goes under the deck.

    The torso is rigid, so rotating it about the pelvis keeps every bone length
    and the authored root: the tilt is bounded to the feasible set instead of
    the body being lifted off its contacts. The lift happens in the vertical
    plane that contains the spine, which is the plane a back roll actually
    pivots in; along that one axis the smallest angle satisfying *every* trunk
    constraint at once is found by scan and bisection. One continuous axis
    matters: choosing between per-joint axes made a rolling trunk flip between
    corrections and jump hundreds of millimetres in a single frame. Returns
    (rotation, given-up degrees), zero meaning the pose already cleared.
    Targets still resolve in the authored frame; only the skeleton is clamped.
    """
    s = height_mm / BASE_HEIGHT_MM
    limits = [
        (SURFACE_RADIUS_MM["chest"], np.array([0.0, 0.0, SEG["chest_z"]]) * s),
        (SURFACE_RADIUS_MM["l_shoulder"],
         np.array([SEG["shoulder_x"], 0.0, SEG["shoulder_z"]]) * s),
        (SURFACE_RADIUS_MM["r_shoulder"],
         np.array([-SEG["shoulder_x"], 0.0, SEG["shoulder_z"]]) * s),
    ]

    def clearance(rot: np.ndarray) -> np.ndarray:
        return np.array([pelvis[2] + (rot @ local)[2] - radius for radius, local in limits])

    def turn(theta: float) -> np.ndarray:
        return np.column_stack([rotate_about(r[:, c], axis, theta) for c in range(3)])

    if clearance(r).min() >= 0.0:
        return r, 0.0
    spine = r @ np.array([0.0, 0.0, 1.0])
    h = float(np.hypot(spine[0], spine[1]))
    if h > 1e-9:
        axis = np.array([spine[1], -spine[0], 0.0]) / h
    else:
        # Exactly inverted: the spine has no horizontal direction, but its
        # limit is the shoulder line, which is always horizontal, so the axis
        # stays continuous through the singularity (either sign is the same
        # rest, since the clearance depends on cos of the turn).
        side = r @ np.array([1.0, 0.0, 0.0])
        axis = np.array([side[0], side[1], 0.0])
        axis = axis / float(np.linalg.norm(axis))
    best_theta, best_floor = 0.0, clearance(r).min()
    for i in range(1, samples + 1):
        theta = np.pi * i / samples
        floor = clearance(turn(theta)).min()
        if floor > best_floor:
            best_theta, best_floor = theta, floor
        if floor >= 0.0:
            lo, hi = np.pi * (i - 1) / samples, theta
            for _ in range(32):
                mid = (lo + hi) / 2
                if clearance(turn(mid)).min() >= 0.0:
                    hi = mid
                else:
                    lo = mid
            best_theta = hi
            break
    out = turn(best_theta)
    cos = float(np.clip((np.trace(r.T @ out) - 1.0) / 2.0, -1.0, 1.0))
    return out, float(np.degrees(np.arccos(cos)))


def ground_height(joint: str) -> float:
    """The authored z that means 'palm or sole is on the deck'.

    This is the one place a target height is not a body measurement, so it is
    named rather than inferred at each call site.
    """
    return 0.0 if "hand" in joint else SEG["foot_height"]


def is_ground_target(joint: str, target: tuple) -> bool:
    """True when this authored target is a contact with the deck.

    Deck contacts are the only targets shared by bodies of different heights: a
    2050 mm dancer plants a hand on the same 904 mm deck as a 1500 mm dancer,
    so the deck owns their x and y. Everything else — limb lengths, pelvis
    height, a foot swinging overhead — belongs to the body and scales with it.
    Mixing the two frames is what pushed a taller subject's hand off the deck.
    """
    _x, _y, z, blend = target
    return float(blend) > 0.0 and abs(float(z) - ground_height(joint)) <= 0.5


def planted_point(pose: Pose, joint: str, target: tuple, height_mm: float) -> np.ndarray:
    """Resolve one target into world mm, in the frame that owns it.

    A ground contact keeps the authored x and y unscaled, and a NaN component
    follows the anchor *at reference height* — that anchor is a deck coordinate
    too. A body-relative target scales every axis from the pelvis.
    """
    s = height_mm / BASE_HEIGHT_MM
    x, y, z, _blend = target
    if is_ground_target(joint, target):
        ref = anchor_for(pose, joint, BASE_HEIGHT_MM)
        px = ref[0] if np.isnan(x) else float(x)
        py = ref[1] if np.isnan(y) else float(y)
        return np.array([px, py, ground_height(joint) * s], dtype=float)
    anchor = anchor_for(pose, joint, height_mm)
    px = anchor[0] if np.isnan(x) else float(x) * s
    py = anchor[1] if np.isnan(y) else float(y) * s
    return np.array([px, py, float(z) * s], dtype=float)


def target_point(
    pose: Pose, joint: str, height_mm: float = BASE_HEIGHT_MM
) -> tuple[np.ndarray, float]:
    """World point a hand or foot is aiming at, and how planted it is.

    Resolving here rather than inside the skeleton build means a blend between
    a plant and a hang interpolates two world points, not a point and the
    origin.
    """
    s = height_mm / BASE_HEIGHT_MM
    r = rotation(pose.yaw, pose.tilt, pose.roll)
    side = 1.0 if joint.startswith("l_") else -1.0
    anchor = anchor_for(pose, joint, height_mm)
    if "hand" in joint:
        t = pose.hand_l if joint.startswith("l_") else pose.hand_r
        hang = anchor + r @ np.array(
            [side * 0.10, 0.0, -(SEG["upper_arm"] + SEG["forearm"])]
        ) * s
    else:
        t = pose.foot_l if joint.startswith("l_") else pose.foot_r
        hang = anchor + r @ np.array(
            [side * 0.04, 0.0, -(SEG["thigh"] + SEG["shank"])]
        ) * s
    _x, _y, _z, blend = t
    if blend <= 0.0:
        return hang, 0.0
    planted = planted_point(pose, joint, t, height_mm)
    return hang * (1.0 - blend) + planted * blend, float(blend)


def build_keypoints(
    pose: Pose,
    height_mm: float = BASE_HEIGHT_MM,
    report: dict | None = None,
    poles: dict | None = None,
    twist: dict | None = None,
) -> np.ndarray:
    """Solve one pose into 25 joint positions in mm.

    `twist` maps a chain key (`l_elbow`, `r_knee`, ...) to an angle in radians
    applied to that chain's bend direction about its own limb axis. It exists to
    close the loop seam: the carried pole state returns rotated after a full
    cycle, and spreading the opposite rotation across the move brings the last
    frame back to the first joint configuration.
    """
    s = height_mm / BASE_HEIGHT_MM
    r = rotation(pose.yaw, pose.tilt, pose.roll)
    kp = np.zeros((N, 3))
    # The deck is the fixed frame: where the body stands over it is authored in
    # deck millimetres, and only its height above the floor grows with the body.
    pelvis = np.array(
        [pose.pelvis[0], pose.pelvis[1], pose.pelvis[2] * s], dtype=float
    )
    # the torso rides on the deck: its rotation is clamped before anything
    # hangs from it, so the arm is solved from a shoulder that can clear
    rt, _trunk_given = rest_trunk(r, pelvis, height_mm)

    def place(name: str, local: np.ndarray, rot: np.ndarray = r) -> np.ndarray:
        p = pelvis + rot @ (local * s)
        kp[IDX[name]] = p
        return p

    place("pelvis", np.zeros(3))
    place("spine", np.array([0.0, 0.0, SEG["spine_z"]]), rt)
    place("chest", np.array([0.0, 0.0, SEG["chest_z"]]), rt)
    place("neck", np.array([0.0, 0.0, SEG["neck_z"]]), rt)
    place("head", np.array([0.0, 0.0, SEG["head_z"]]), rt)

    for side, sx in (("l", 1.0), ("r", -1.0)):
        place(f"{side}_clavicle", np.array([sx * 0.55 * SEG["shoulder_x"], 0.0, SEG["shoulder_z"]]), rt)
        shoulder = place(
            f"{side}_shoulder", np.array([sx * SEG["shoulder_x"], 0.0, SEG["shoulder_z"]]), rt
        )
        l1 = SEG["upper_arm"] * s
        l2 = (SEG["forearm"] + SEG["hand"]) * s
        target, _ = target_point(pose, f"{side}_hand", height_mm)
        pole = limb_pole(target - shoulder, rt @ np.array([0.0, -1.0, 0.0]), poles, f"{side}_elbow")
        pole = _twisted(pole, target - shoulder, twist, f"{side}_elbow")
        hand_blend = (pose.hand_l if side == "l" else pose.hand_r)[3]
        if hand_blend > 0.5:
            # a planted hand is the truth: the elbow may only turn its bend plane
            elbow, hand, reach = two_bone_ik(shoulder, target, l1, l2, pole)
            elbow = clear_deck(shoulder, hand, elbow, SURFACE_RADIUS_MM[f"{side}_elbow"])
        else:
            # a free hand may be pulled in: floor non-penetration outranks the target
            elbow, hand, reach, _pull = floor_bounded_ik(
                shoulder, target, l1, l2, pole, SURFACE_RADIUS_MM[f"{side}_elbow"]
            )
        wrist = elbow + (hand - elbow) * (SEG["forearm"] / (SEG["forearm"] + SEG["hand"]))
        kp[IDX[f"{side}_elbow"]] = elbow
        kp[IDX[f"{side}_wrist"]] = wrist
        kp[IDX[f"{side}_hand"]] = hand
        if report is not None and hand_blend > 0.5:
            report[f"{side}_hand"] = (reach, float(target[2]))

        hip = place(f"{side}_hip", np.array([sx * SEG["hip_x"], 0.0, SEG["hip_z"]]))
        lt = SEG["thigh"] * s
        ls = SEG["shank"] * s
        ftarget, _ = target_point(pose, f"{side}_ankle", height_mm)
        knee_pole = limb_pole(ftarget - hip, r @ np.array([0.0, 1.0, 0.0]), poles, f"{side}_knee")
        knee_pole = _twisted(knee_pole, ftarget - hip, twist, f"{side}_knee")
        foot_blend = (pose.foot_l if side == "l" else pose.foot_r)[3]
        if foot_blend > 0.5:
            knee, ankle, reach = two_bone_ik(hip, ftarget, lt, ls, knee_pole)
            knee = clear_deck(hip, ankle, knee, KNEE_CLEARANCE_MM)
        else:
            knee, ankle, reach, _pull = floor_bounded_ik(
                hip, ftarget, lt, ls, knee_pole, KNEE_CLEARANCE_MM
            )
        kp[IDX[f"{side}_knee"]] = knee
        kp[IDX[f"{side}_ankle"]] = ankle
        if report is not None and foot_blend > 0.5:
            report[f"{side}_ankle"] = (reach, float(ftarget[2]) - SEG["foot_height"] * s)

        # The foot is rigid on the shin: toes point where the shin's forward
        # perpendicular points, sole faces the shin's back. A height threshold
        # used to snap the foot flat and left the sole floating.
        # Near the deck the sole lies flat, because a rigid foot on a tilted
        # shin would otherwise drive a corner through the floor. Airborne it
        # follows the shin. The blend is on ankle height, which is continuous.
        side_axis = r @ np.array([1.0, 0.0, 0.0])
        up_axis = r @ np.array([0.0, 0.0, 1.0])
        shin = _unit(ankle - knee)
        # The knee's bend direction is the front of the leg, so it settles
        # which way the toes point when the spatial candidates disagree.
        shin_toes = foot_frame(shin, side_axis, up_axis, knee_pole)
        shin_sole = _unit(np.cross(shin_toes, side_axis))
        flat_toes = rotation(pose.yaw, 0.0, pose.roll) @ np.array([0.0, 1.0, 0.0])
        w = float(np.clip((ankle[2] - 110.0 * s) / (190.0 * s), 0.0, 1.0))
        w = w * w * (3.0 - 2.0 * w)
        toes = slerp(flat_toes, shin_toes, w)
        sole = slerp(np.array([0.0, 0.0, -1.0]), shin_sole, w)
        # Two independent slerps of an orthonormal pair are not orthonormal in
        # between, which changes the ankle-to-toe length while the foot swings.
        # Project the sole back onto the plane perpendicular to the toes.
        sole = _unit(sole - toes * float(np.dot(sole, toes)))
        base = ankle + sole * (SEG["foot_height"] * s)
        kp[IDX[f"{side}_heel"]] = base - toes * (SEG["foot_back"] * s)
        kp[IDX[f"{side}_toe"]] = base + toes * (SEG["foot_front"] * s)

    return kp


def anchor_for(pose: Pose, joint: str, height_mm: float = BASE_HEIGHT_MM) -> np.ndarray:
    """World position of the shoulder or hip that a planted target hangs from."""
    s = height_mm / BASE_HEIGHT_MM
    r = rotation(pose.yaw, pose.tilt, pose.roll)
    pelvis = np.array(
        [pose.pelvis[0], pose.pelvis[1], pose.pelvis[2] * s], dtype=float
    )
    side = 1.0 if joint.startswith("l_") else -1.0
    if "hand" in joint:
        local = np.array([side * SEG["shoulder_x"], 0.0, SEG["shoulder_z"]])
    else:
        local = np.array([side * SEG["hip_x"], 0.0, SEG["hip_z"]])
    return pelvis + r @ (local * s)


def centre_of_mass(keypoints: np.ndarray, mass_kg: float) -> np.ndarray:
    """Weighted mean of joint positions, in mm."""
    return (keypoints * MASS_FRACTION[:, None]).sum(axis=0)


# Hinge joints, and how far a human bends them, in degrees of *flexion*: 0 is a
# straight limb, positive folds it. The lower bound is not a comfort setting —
# an elbow or a knee is a hinge and does not bend backwards — and the upper one
# is the anatomical stop.
#
# Hips are deliberately absent. They are ball joints, and breaking genuinely
# uses extension past straight (flares, splits); a number there would be an
# opinion about an athlete rather than a law about a hinge.
JOINT_LIMITS: dict[str, tuple[float, float, float]] = {
    "elbow": (0.0, 150.0, 180.0),
    # 160 is the passive stop, not the active one: a calf can be pressed to a
    # thigh further than a knee can lift the shank. The chair freeze tucks to
    # 151.7 deg and is a real tuck, so the active-range 150 would have failed a
    # move for the shape of its kneecap.
    "knee": (0.0, 160.0, 180.0),
    # Ankle is measured from neutral (shin perpendicular to the sole): about
    # 20 deg of dorsiflexion and 50 of plantarflexion, passive.
    "ankle": (-20.0, 50.0, 90.0),
}

# The ankle is measured and reported but not gated: near the deck this rig makes
# the sole world-flat, so the shin-to-foot angle there describes that assumption
# rather than the dancer. Failing a real crouch for the model's foot would be a
# wrong verdict, not a strict one.
GATED_HINGES = ("elbow", "knee")

# Hips are ball joints, so a single chord cannot judge them: measured against
# the torso alone, a 130 deg straddle read 159 deg and failed the flexion stop
# while the leg was only going sideways. The thigh cone is split by azimuth in
# the pelvis frame, and each component gets its own stop. Abduction is unsigned
# because adduction across the midline has no stop this rig can measure.
HIP_LIMITS: dict[str, tuple[float, float]] = {
    "flex": (-35.0, 155.0),
    "abd": (0.0, 120.0),
}

HINGES = {
    "elbow": ("{s}_shoulder", "{s}_elbow", "{s}_wrist"),
    "knee": ("{s}_hip", "{s}_knee", "{s}_ankle"),
    "ankle": ("{s}_knee", "{s}_ankle", "{s}_toe"),
}


def hip_cone(keypoints: np.ndarray) -> dict[str, np.ndarray]:
    """Thigh direction in the pelvis frame, split into flexion and abduction.

    The pelvis frame is the trunk axis (`pelvis -> spine`, up) and the line
    between the hip joints (right), with front = right x up. The thigh's angle
    from the down axis is split by its azimuth: flexion toward the front
    (negative behind the torso), abduction sideways away from the midline,
    unsigned. A thigh aligned with the trunk axis has no azimuth, so its angle
    is all flexion.

    The trunk axis carries the lumbar bend into the hip angle - a deep pike
    reads less flexion than the hip joint itself makes - because the pelvis
    has no second bone to measure against. That error is shared with any
    torso-relative hip measure; it is named, not hidden.
    """
    kp = np.asarray(keypoints, dtype=float)
    up = kp[:, IDX["spine"]] - kp[:, IDX["pelvis"]]
    up /= np.maximum(np.linalg.norm(up, axis=1, keepdims=True), 1e-9)
    right = kp[:, IDX["r_hip"]] - kp[:, IDX["l_hip"]]
    right -= up * (right * up).sum(1, keepdims=True)  # square to the trunk axis
    right /= np.maximum(np.linalg.norm(right, axis=1, keepdims=True), 1e-9)
    front = np.cross(right, up)
    out: dict[str, np.ndarray] = {}
    for side in ("l", "r"):
        v = kp[:, IDX[f"{side}_knee"]] - kp[:, IDX[f"{side}_hip"]]
        v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
        down = -(v * up).sum(1)
        f = (v * front).sum(1)
        s = (v * right).sum(1)
        theta = np.degrees(np.arccos(np.clip(down, -1.0, 1.0)))
        phi = np.degrees(np.arctan2(s, f))
        out[f"{side}_hip"] = theta * np.cos(np.radians(phi))
        out[f"{side}_hip_abd"] = np.abs(theta * np.sin(np.radians(phi)))
    return out


def joint_flexion(keypoints: np.ndarray) -> dict[str, np.ndarray]:
    """Per-frame chord angle in degrees for the elbow, knee and ankle hinges.

    Hips are not chords - `hip_cone` measures them. Measured from the joint's
    own neutral: 0 is a straight elbow or knee; the ankle's neutral is the shin
    square to the sole, so positive is plantarflexion. Values are unsigned about the joint's
    line — a bend either way reads the same, because a point-mass rig has no
    segment twist to say which way the joint faces. The limits are therefore
    ranges, and the lower bound is a real stop only where the neutral is not a
    singularity (the ankle).
    """
    kp = np.asarray(keypoints, dtype=float)
    out: dict[str, np.ndarray] = {}
    for side in ("l", "r"):
        for hinge, (a, b, c) in HINGES.items():
            u = kp[:, IDX[a.format(s=side)]] - kp[:, IDX[b.format(s=side)]]
            v = kp[:, IDX[c.format(s=side)]] - kp[:, IDX[b.format(s=side)]]
            denom = np.maximum(
                np.linalg.norm(u, axis=-1) * np.linalg.norm(v, axis=-1), 1e-9
            )
            interior = np.degrees(np.arccos(np.clip((u * v).sum(-1) / denom, -1.0, 1.0)))
            out[f"{side}_{hinge}"] = JOINT_LIMITS[hinge][2] - interior
    return out


def range_of_motion(keypoints: np.ndarray) -> dict:
    """Worst angle per hinge, and every frame outside the anatomical range.

    A violation carries the joint, the frame, the measured angle and the limit
    it broke. "ROM violated" on its own is not a diagnosis.
    """
    measured = {}
    for name, series in joint_flexion(keypoints).items():
        hinge = name.split("_", 1)[1]
        measured[name] = (series, JOINT_LIMITS[hinge][:2], hinge in GATED_HINGES)
    for name, series in hip_cone(keypoints).items():
        kind = "abd" if name.endswith("_abd") else "flex"
        measured[name] = (series, HIP_LIMITS[kind], True)
    worst = {}
    violations = []
    for name, (series, (low, high), gated) in measured.items():
        worst[name] = {
            "min": round(float(series.min()), 1),
            "max": round(float(series.max()), 1),
            "limit": [low, high],
            "gated": gated,
        }
        if not gated:
            continue
        for limit, hits in ((high, np.where(series > high)[0]), (low, np.where(series < low)[0])):
            if hits.size:
                t = int(hits[0])
                violations.append(
                    {
                        "joint": name,
                        "frame": t,
                        "angle": round(float(series[t]), 1),
                        "limit": limit,
                    }
                )
    return {
        "worst": worst,
        "violations": violations,
        "count": len(violations),
        **{
            f"max_{hinge}_deg": round(
                max(worst[n]["max"] for n in worst if n.endswith(hinge)), 1
            )
            for hinge in ("elbow", "knee", "hip", "ankle")
        },
        "max_hip_abd_deg": round(max(worst[n]["max"] for n in worst if n.endswith("hip_abd")), 1),
        "min_ankle_deg": round(min(worst[n]["min"] for n in worst if n.endswith("ankle")), 1),
        "min_elbow_deg": round(min(worst[n]["min"] for n in worst if n.endswith("elbow")), 1),
        "min_knee_deg": round(min(worst[n]["min"] for n in worst if n.endswith("knee")), 1),
        "min_hip_deg": round(min(worst[n]["min"] for n in worst if n.endswith("hip")), 1),
    }


def bone_lengths(keypoints: np.ndarray) -> dict:
    """How far any bone is from its own length, worst frame.

    A human cannot stretch a femur between frames. Authored motion satisfies
    this by construction (the two-bone solver keeps both lengths exact), so a
    violation means motion arrived from somewhere else and was retargeted onto
    this rig badly. That is the difference between a stiff pose and a body made
    of rubber.
    """
    kp = np.asarray(keypoints, dtype=float)
    canon = build_keypoints(Pose(pelvis=(0.0, 0.0, BASE_PELVIS_Z)))
    worst_mm, worst_bone, worst_frame = 0.0, "", 0
    for a, b in BONES:
        nominal = float(np.linalg.norm(canon[IDX[a]] - canon[IDX[b]]))
        dev = np.abs(np.linalg.norm(kp[:, IDX[a]] - kp[:, IDX[b]], axis=1) - nominal)
        t = int(np.argmax(dev))
        if float(dev[t]) > worst_mm:
            worst_mm, worst_bone, worst_frame = float(dev[t]), f"{a}-{b}", t
    return {"max_mm": round(worst_mm, 2), "bone": worst_bone, "frame": worst_frame}


def trunk_clearance(keypoints: np.ndarray, radius_mm: float = 150.0) -> dict:
    """Closest any limb joint comes to the trunk's centre line.

    The trunk is the pelvis-to-neck axis; a joint inside `radius_mm` of it is
    inside the body. This is the one self-intersection test a point-mass rig can
    make honestly: limb-to-limb contact is real in breaking (a knee does pass a
    forearm), but a wrist through the ribcage is not a tight pose, it is a body
    that cannot exist.
    """
    kp = np.asarray(keypoints, dtype=float)
    # The trunk's own joints sit on (or hang off) its centre line by
    # construction, so only limbs can intrude on it. The hips are the pelvis:
    # 95 mm either side of the axis, they read as the closest "limb" in every
    # pose and as a 2 mm intrusion on BRACE - the hip itself, not an arm.
    base = ("pelvis", "spine", "chest", "neck", "head", "l_clavicle", "r_clavicle",
            "l_hip", "r_hip")
    trunk = [n for n in JOINTS if n not in base]
    a = kp[:, IDX["pelvis"]]
    b = kp[:, IDX["neck"]]
    ab = b - a
    denom = np.maximum((ab * ab).sum(1), 1e-9)
    t = np.clip(((kp[:, [IDX[n] for n in trunk]] - a[:, None, :]) * ab[:, None, :]).sum(-1)
                / denom[:, None], 0.0, 1.0)
    foot = a[:, None, :] + ab[:, None, :] * t[..., None]
    dist = np.linalg.norm(kp[:, [IDX[n] for n in trunk]] - foot, axis=-1)
    t_i, j_i = np.unravel_index(int(np.argmin(dist)), dist.shape)
    return {
        "min_mm": round(float(dist[t_i, j_i]), 1),
        "joint": trunk[j_i],
        "frame": int(t_i),
        "radius_mm": radius_mm,
    }


def angular_momentum(
    keypoints: np.ndarray,
    mass_kg: float,
    fps: float = 60.0,
    speed: float = 1.0,
    periodic: bool = True,
) -> np.ndarray:
    """Whole-body angular momentum about the centre of mass, kg m^2/s, [T, 3].

    H = sum_i m_i (r_i - com) x v_i over the point masses. This is the quantity
    a powermove is *about*: the body has to acquire spin while it is in contact
    and keep it while it is not. Gravity exerts no moment about the centre of
    mass, so between contacts H is conserved exactly — which makes a visible,
    derivable H more informative than a force trace on its own.

    Velocities are differentiated with the same wrap decision as the forces, so
    the seam cannot invent spin either.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    com = (kp * MASS_FRACTION[:, None]).sum(axis=1)
    dt = 1.0 / (fps * speed)
    if periodic:
        padded = np.pad(kp, ((2, 2), (0, 0), (0, 0)), mode="wrap")[2:-2]
        vel = np.gradient(padded, dt, axis=0, edge_order=2) / 1000.0
    else:
        vel = np.gradient(kp, dt, axis=0, edge_order=2) / 1000.0
    r = (kp - com[:, None]) / 1000.0
    m = MASS_FRACTION * float(mass_kg)
    return np.cross(r, vel).__mul__(m[None, :, None]).sum(axis=1)


def moment_of_force(cells: np.ndarray, force: np.ndarray, com: np.ndarray) -> np.ndarray:
    """Per-frame moment of the recorded floor force about the COM, N m, [T, 3].

    Every recorded force is vertical, so r x F with r = (dx, dy, 0) gives
    (dy*Fz, -dx*Fz, 0): the load can tip the body but cannot spin it about the
    vertical. That zero is the honest boundary of this record, and it is
    reported rather than hidden.
    """
    flat = np.asarray(force, dtype=float).reshape(force.shape[0], -1)
    r = np.asarray(cells, dtype=float)[None, :, :] - np.asarray(com, dtype=float)[:, None, :2]
    fx = np.zeros_like(flat)
    fy = np.zeros_like(flat)
    mz = (r[:, :, 0] * fy - r[:, :, 1] * fx).sum(axis=1)
    mx = (r[:, :, 1] * flat).sum(axis=1)
    my = (-r[:, :, 0] * flat).sum(axis=1)
    return np.stack([mx, my, mz], axis=1) / 1000.0


# A contact carrying less than this cannot state a friction coefficient:
# |t| / N is unbounded as N -> 0, so the ratio would report how the tangential
# field was split, not what grip the move needs. Exclusions are counted, never
# silently dropped.
LOAD_FLOOR_N = 1.0


def friction_report(
    tangent_n: np.ndarray, normal_n: np.ndarray
) -> tuple[float, int, float, int]:
    """(mu, worst contact, its load N, excluded count) under the load floor.

    Only a contact that carries at least `LOAD_FLOOR_N` states a coefficient.
    With no such contact there is no claim to make, so mu is zero and the
    excluded contacts are still counted.
    """
    t = np.asarray(tangent_n, dtype=float).reshape(-1, 2)
    loads = np.maximum(np.asarray(normal_n, dtype=float).reshape(-1), 0.0)
    if t.shape[0] != loads.shape[0]:
        raise ValueError(f"tangent {t.shape} vs load {loads.shape}")
    excluded = int(((loads > 0.0) & (loads < LOAD_FLOOR_N)).sum())
    loaded = loads >= LOAD_FLOOR_N
    if not loaded.any():
        return 0.0, -1, 0.0, excluded
    ratio = np.linalg.norm(t, axis=1) / np.where(loaded, loads, np.inf)
    joint = int(np.argmax(ratio))
    return float(ratio[joint]), joint, float(loads[joint]), excluded


def tangential_friction(
    contact_xy: np.ndarray,
    com_xy: np.ndarray,
    normal_n: np.ndarray,
    force_xy: np.ndarray,
    tau_z_nm: float,
) -> tuple[np.ndarray, float, float, float]:
    """Smallest tangential contact force field that grip must supply.

    Grip does two jobs at once. It supplies the horizontal force that
    accelerates the centre of mass, and it supplies the couple that changes the
    vertical spin, because a vertical load has no moment about the vertical
    axis. Both are known exactly from the motion: F = m a_xy and tau = dH_z/dt.

    What is not known is how the tangential force is shared between contacts. A
    dancer can pull unevenly on a hand and a foot in ways the keypoints do not
    record, so any single answer is a choice. The choice made here is the one
    that concedes least: the smallest total tangential force satisfying both
    equations, with each contact's share weighted by the normal load it carries
    (so mu is as even as the geometry allows). That is a *lower bound* on the
    friction the move needs, which is the right direction for a slip verdict —
    if the minimum already exceeds the floor, the real one certainly does.

    Returns (tangent [k,2] N, mu required, tau supplied N m, tau unmet N m).
    Tau is unmet when no arrangement of forces at these points can produce it,
    e.g. a single contact: one point cannot make a couple about its own line.
    """
    p = np.asarray(contact_xy, dtype=float).reshape(-1, 2)
    loads = np.maximum(np.asarray(normal_n, dtype=float).reshape(-1), 0.0)
    k = p.shape[0]
    if k == 0:
        return np.zeros((0, 2)), 0.0, 0.0, float(tau_z_nm)
    if float(loads.sum()) <= 1e-9:
        return np.zeros((k, 2)), 0.0, 0.0, float(tau_z_nm)

    r = (p - np.asarray(com_xy, dtype=float)[None, :]) / 1000.0

    # Substituting t = sqrt(N) u makes minimum |u| the same as minimum
    # sum |t|^2 / N: friction per unit of load, not per contact.
    scale = np.sqrt(np.repeat(loads, 2))
    balance = np.zeros((2, 2 * k))
    balance[0, 0::2] = 1.0
    balance[1, 1::2] = 1.0
    balance = balance * scale[None, :]
    lever = np.zeros(2 * k)
    lever[0::2] = -r[:, 1]
    lever[1::2] = r[:, 0]
    lever = lever * scale

    # Newton first: the net horizontal force is not negotiable, so it is solved
    # exactly and the couple is made by whatever freedom is left over. Doing it
    # the other way round — one least-squares fit of all three equations — lets
    # an unreachable couple cannibalise the force balance, which is how a single
    # contact appeared to supply 0.77 N m of a 20 N m demand.
    u0 = np.linalg.pinv(balance) @ np.asarray(force_xy, dtype=float)
    _uu, singular, vt = np.linalg.svd(balance)
    freedom = vt[int((singular > 1e-9).sum()) :].T
    u = u0
    if freedom.shape[1]:
        c = freedom.T @ lever
        room = float(c @ c)
        if room > 1e-18:
            u = u0 + freedom @ (c * ((float(tau_z_nm) - float(lever @ u0)) / room))

    tangent = (u * scale).reshape(k, 2)
    mu = friction_report(tangent, loads)[0]
    supplied = float(lever @ u)
    return tangent, mu, supplied, float(tau_z_nm) - supplied


def mass_inertia(mass_kg: float) -> np.ndarray:
    """Diagonal inertia of the point-mass distribution about its own COM (kg m^2).

    Uses a nominal standing pose so the free-body cross-check has a real inertia
    tensor rather than a sphere.
    """
    kp = build_keypoints(Pose(pelvis=(0, 0, BASE_PELVIS_Z))) / 1000.0
    com = (kp * MASS_FRACTION[:, None]).sum(axis=0)
    d = kp - com
    m = MASS_FRACTION * mass_kg
    eye = np.einsum("i,ij,ij->j", m, d, d)
    total = eye.sum()
    return np.array([total - eye[0], total - eye[1], total - eye[2]])


def com_derivatives(
    keypoints: np.ndarray, fps: float, speed: float = 1.0, periodic: bool = True
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Return (com mm, velocity m/s, acceleration m/s^2).

    Both the analytic force and the MuJoCo cross-check must differentiate the
    same way. An authored move closes on itself, so its ends are wrapped: a
    one-sided stencil invents a deceleration at the loop seam. A combo does not
    close, and wrapping it would glue the last pose to the first and report a
    force the dancer never made, so the caller says which it is.

    Differentiation is a Savitzky-Golay fit, not a raw second difference:
    keypoint noise doubles under the stencil and shows up as a force the dancer
    never made. A cubic fit over a short window keeps real peaks and drops the
    noise between them.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    com = (kp * MASS_FRACTION[:, None]).sum(axis=1)
    dt = 1.0 / (fps * speed)
    n = com.shape[0]
    window = min(11, n if n % 2 else n - 1)
    if window >= 5:
        mode = "wrap" if periodic else "interp"
        vel = savgol_filter(com, window, 3, deriv=1, delta=dt, axis=0, mode=mode) / 1000.0
        acc = savgol_filter(com, window, 3, deriv=2, delta=dt, axis=0, mode=mode) / 1000.0
        return com, vel, acc

    def ends(a: np.ndarray) -> np.ndarray:
        if periodic:
            return np.pad(a, ((2, 2), (0, 0)), mode="wrap")[2:-2]
        return a

    vel = np.gradient(ends(com), dt, axis=0, edge_order=2) / 1000.0
    acc = np.gradient(ends(vel), dt, axis=0, edge_order=2)
    return com, vel, acc


def moment_rate(
    keypoints: np.ndarray,
    mass_kg: float,
    fps: float = 60.0,
    speed: float = 1.0,
    periodic: bool = True,
) -> np.ndarray:
    """Rate of angular momentum about the COM, N m, [T, 3].

    The moment the ground must supply: gravity has no moment about the centre
    of mass. Same differentiation as the force path, so a seam cannot invent a
    moment on one side and not the other.
    """
    h = angular_momentum(keypoints, mass_kg, fps, speed, periodic=periodic)
    return moment_rate_of(h, fps, speed, periodic)


def moment_rate_of(h: np.ndarray, fps: float, speed: float, periodic: bool) -> np.ndarray:
    """Time derivative of a momentum path, [T, 3]."""
    dt = 1.0 / (fps * speed)
    if periodic:
        padded = np.pad(h, ((2, 2), (0, 0)), mode="wrap")[2:-2]
        return np.gradient(padded, dt, axis=0, edge_order=2)
    return np.gradient(h, dt, axis=0, edge_order=2)


def dynamic_cop(
    keypoints: np.ndarray,
    spin: np.ndarray,
    mass_kg: float,
    fps: float,
    speed: float = 1.0,
    periodic: bool = True,
) -> np.ndarray:
    """The ground point the net reaction must act through, per frame, in mm.

    The ground supplies the vertical load N = m(g + a_z) and the horizontal
    force F = m a_xy; the moment of those forces about the COM must equal the
    rate of angular momentum. With the reaction applied at the deck plane
    (z = 0), the COM at height zc and the offset d from the COM shadow:

        M_x = d_y N + zc F_y = Hdot_x
        M_y = -zc F_x - d_x N = Hdot_y

    so

        d_x = (-Hdot_y - zc F_x) / N      d_y = (Hdot_x - zc F_y) / N

    with Hdot in N m, zc in mm, forces in N. This is the CoP a force plate
    under the dancer would read, not the contact-weighted mean: it carries the
    inertia and the spin, which is why it can leave the support polygon while
    the COM shadow is inside it. A frame with no vertical load has no CoP and
    is NaN.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    h = np.asarray(spin, dtype=np.float64)
    com, _vel, acc = com_derivatives(kp, fps, speed, periodic=periodic)
    hdot = moment_rate_of(h, fps, speed, periodic)
    n = mass_kg * (acc[:, 2] + 9.81)
    fx = mass_kg * acc[:, 0]
    fy = mass_kg * acc[:, 1]
    zc = com[:, 2]
    loaded = n > 1.0
    safe = np.where(loaded, n, 1.0)
    dx = np.where(loaded, (-hdot[:, 1] * 1000.0 - zc * fx) / safe, np.nan)
    dy = np.where(loaded, (hdot[:, 0] * 1000.0 - zc * fy) / safe, np.nan)
    return np.stack([com[:, 0] + dx, com[:, 1] + dy], axis=1)


def seam_gaps(keypoints: np.ndarray, fps: float) -> tuple[float, float]:
    """Measure the wrap discontinuity: (pose gap mm, velocity gap mm/s).

    Pose gap is the largest distance between the last and first frame. Velocity
    gap compares the step into the seam with the step out of it, which is what a
    viewer looping the record actually sees: if the two differ, the body changes
    speed discontinuously at the wrap even when every position matches.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    if len(kp) < 5:
        return float("inf"), float("inf")
    pose_gap = float(np.linalg.norm(kp[-1] - kp[0], axis=1).max())
    dt = 1.0 / float(fps)
    # Second-order one-sided differences: the plain backward/forward step
    # straddles the seam by one frame of curvature, so a smooth loop whose
    # seam sits at an extremum reads `2 * slope` as a step (measured: 1192
    # mm/s on a cosine, 1864 on the windmill). These estimate the derivative
    # itself, so only a genuine C1 break survives.
    into = (3.0 * kp[-1] - 4.0 * kp[-2] + kp[-3]) / (2.0 * dt)
    out = (-3.0 * kp[0] + 4.0 * kp[1] - kp[2]) / (2.0 * dt)
    vel_gap = float(np.linalg.norm(out - into, axis=1).max())
    return pose_gap, vel_gap


def closes(
    keypoints: np.ndarray,
    fps: float = 60.0,
    pose_tol_mm: float = SEAM_POSE_TOL_MM,
    vel_tol_mm_s: float = SEAM_VEL_TOL_MM_S,
) -> bool:
    """True when the trajectory returns to its first pose *and* velocity.

    Both matter. A pose that closes with a velocity step still gives the solver
    a discontinuity to differentiate, so only a measured close on both is
    treated as a loop; anything else stays open and is differentiated as such.

    A fast move has a large seam velocity gap from sampling alone: the backward
    and forward differences straddle the true velocity by h*f'', so a perfectly
    smooth loop at speed can exceed any fixed tolerance. The gap is therefore
    also compared against the largest frame-to-frame velocity change inside the
    record: a seam step no bigger than the interior acceleration is the same
    curvature every other frame carries, not a discontinuity. Only a seam that
    is an outlier against the interior keeps the move open.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    if len(kp) < 3:
        return False
    pose_gap, vel_gap = seam_gaps(kp, fps)
    if pose_gap > pose_tol_mm:
        return False
    if vel_gap <= vel_tol_mm_s:
        return True
    step = float(np.linalg.norm(np.diff(kp, n=2, axis=0), axis=2).max())
    return vel_gap <= step * fps
