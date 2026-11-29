"""The 25-joint rig: named joints, segment masses, and analytic two-bone IK.

The rig is a point-mass skeleton. Segment masses are Dempster fractions of body
mass, so the centre of mass is a weighted mean of joint positions. IK is solved
from targets rather than stored, which is what makes a move a set of intentions
instead of a table of angles.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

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

# Contact candidates, in the order the UI draws them.
CONTACTS = ("l_hand", "r_hand", "l_heel", "l_toe", "r_heel", "r_toe")
CONTACT_IDX = tuple(IDX[c] for c in CONTACTS)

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

SEG = {
    "spine_z": 140.0,
    "chest_z": 300.0,
    "neck_z": 430.0,
    "head_z": 520.0,
    "shoulder_x": 180.0,
    "shoulder_z": 340.0,
    "upper_arm": 300.0,
    "forearm": 260.0,
    "hand": 95.0,
    "hip_x": 95.0,
    "hip_z": -30.0,
    "thigh": 430.0,
    "shank": 410.0,
    "foot_back": 50.0,
    "foot_front": 130.0,
    "foot_height": 90.0,
}


@dataclass
class Pose:
    """One authored instant. Targets are (x, y, z, blend); blend 0 = hanging."""

    pelvis: tuple[float, float, float]
    tilt: float = 0.0
    yaw: float = 0.0
    hand_l: tuple[float, float, float, float] = (0, 0, 0, 0.0)
    hand_r: tuple[float, float, float, float] = (0, 0, 0, 0.0)
    foot_l: tuple[float, float, float, float] = (0, 0, 0, 0.0)
    foot_r: tuple[float, float, float, float] = (0, 0, 0, 0.0)


def rotation(yaw_deg: float, tilt_deg: float) -> np.ndarray:
    """Yaw about +Z, then pitch forward about +X. Positive tilt leans forward."""
    yaw = np.deg2rad(yaw_deg)
    tilt = np.deg2rad(-tilt_deg)
    cz, sz = np.cos(yaw), np.sin(yaw)
    cx, sx = np.cos(tilt), np.sin(tilt)
    rz = np.array([[cz, -sz, 0.0], [sz, cz, 0.0], [0.0, 0.0, 1.0]])
    rx = np.array([[1.0, 0.0, 0.0], [0.0, cx, -sx], [0.0, sx, cx]])
    return rz @ rx


def _unit(v: np.ndarray) -> np.ndarray:
    n = float(np.linalg.norm(v))
    return v / n if n > 1e-9 else np.array([0.0, 0.0, 1.0])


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


def foot_frame(shin: np.ndarray, side_axis: np.ndarray) -> np.ndarray:
    """Direction the toes point, given the shin and the body's side axis.

    `side x shin` is the natural choice and is well conditioned while the shin
    is upright, but a windmill swings the shank until it is nearly parallel to
    the side axis. There the cross product collapses, normalising it snaps the
    foot to an arbitrary fallback, and the toe jumps a hand's width in a single
    frame. Falling back to `up x shin` — which cannot degenerate at the same
    time, since the side axis is horizontal — and rotating between the two
    keeps the foot heading continuous.
    """
    a = np.cross(side_axis, shin)
    na = float(np.linalg.norm(a))
    if na >= 0.35:
        return _unit(a)
    b = np.cross(np.array([0.0, 0.0, 1.0]), shin)
    if float(np.linalg.norm(b)) < 1e-9:
        return _unit(a) if na > 1e-9 else np.array([0.0, 1.0, 0.0])
    return slerp(_unit(b), _unit(a), min(na / 0.35, 1.0))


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
    r = rotation(pose.yaw, pose.tilt)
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
    r = rotation(pose.yaw, pose.tilt)
    kp = np.zeros((N, 3))
    # The deck is the fixed frame: where the body stands over it is authored in
    # deck millimetres, and only its height above the floor grows with the body.
    pelvis = np.array(
        [pose.pelvis[0], pose.pelvis[1], pose.pelvis[2] * s], dtype=float
    )

    def place(name: str, local: np.ndarray) -> np.ndarray:
        p = pelvis + r @ (local * s)
        kp[IDX[name]] = p
        return p

    place("pelvis", np.zeros(3))
    place("spine", np.array([0.0, 0.0, SEG["spine_z"]]))
    place("chest", np.array([0.0, 0.0, SEG["chest_z"]]))
    place("neck", np.array([0.0, 0.0, SEG["neck_z"]]))
    place("head", np.array([0.0, 0.0, SEG["head_z"]]))

    for side, sx in (("l", 1.0), ("r", -1.0)):
        place(f"{side}_clavicle", np.array([sx * 0.55 * SEG["shoulder_x"], 0.0, SEG["shoulder_z"]]))
        shoulder = place(
            f"{side}_shoulder", np.array([sx * SEG["shoulder_x"], 0.0, SEG["shoulder_z"]])
        )
        l1 = SEG["upper_arm"] * s
        l2 = (SEG["forearm"] + SEG["hand"]) * s
        target, _ = target_point(pose, f"{side}_hand", height_mm)
        pole = limb_pole(target - shoulder, r @ np.array([0.0, -1.0, 0.0]), poles, f"{side}_elbow")
        pole = _twisted(pole, target - shoulder, twist, f"{side}_elbow")
        elbow, hand, reach = two_bone_ik(shoulder, target, l1, l2, pole)
        wrist = elbow + (hand - elbow) * (SEG["forearm"] / (SEG["forearm"] + SEG["hand"]))
        kp[IDX[f"{side}_elbow"]] = elbow
        kp[IDX[f"{side}_wrist"]] = wrist
        kp[IDX[f"{side}_hand"]] = hand
        hand_blend = (pose.hand_l if side == "l" else pose.hand_r)[3]
        if report is not None and hand_blend > 0.5:
            report[f"{side}_hand"] = (reach, float(target[2]))

        hip = place(f"{side}_hip", np.array([sx * SEG["hip_x"], 0.0, SEG["hip_z"]]))
        lt = SEG["thigh"] * s
        ls = SEG["shank"] * s
        ftarget, _ = target_point(pose, f"{side}_ankle", height_mm)
        knee_pole = limb_pole(ftarget - hip, r @ np.array([0.0, 1.0, 0.0]), poles, f"{side}_knee")
        knee_pole = _twisted(knee_pole, ftarget - hip, twist, f"{side}_knee")
        knee, ankle, reach = two_bone_ik(hip, ftarget, lt, ls, knee_pole)
        kp[IDX[f"{side}_knee"]] = knee
        kp[IDX[f"{side}_ankle"]] = ankle
        foot_blend = (pose.foot_l if side == "l" else pose.foot_r)[3]
        if report is not None and foot_blend > 0.5:
            report[f"{side}_ankle"] = (reach, float(ftarget[2]) - SEG["foot_height"] * s)

        # The foot is rigid on the shin: toes point where the shin's forward
        # perpendicular points, sole faces the shin's back. A height threshold
        # used to snap the foot flat and left the sole floating.
        # Near the deck the sole lies flat, because a rigid foot on a tilted
        # shin would otherwise drive a corner through the floor. Airborne it
        # follows the shin. The blend is on ankle height, which is continuous.
        side_axis = r @ np.array([1.0, 0.0, 0.0])
        shin = _unit(ankle - knee)
        shin_toes = foot_frame(shin, side_axis)
        shin_sole = _unit(np.cross(shin_toes, side_axis))
        flat_toes = rotation(pose.yaw, 0.0) @ np.array([0.0, 1.0, 0.0])
        w = float(np.clip((ankle[2] - 110.0 * s) / (190.0 * s), 0.0, 1.0))
        w = w * w * (3.0 - 2.0 * w)
        toes = slerp(flat_toes, shin_toes, w)
        sole = slerp(np.array([0.0, 0.0, -1.0]), shin_sole, w)
        base = ankle + sole * (SEG["foot_height"] * s)
        kp[IDX[f"{side}_heel"]] = base - toes * (SEG["foot_back"] * s)
        kp[IDX[f"{side}_toe"]] = base + toes * (SEG["foot_front"] * s)

    return kp


def anchor_for(pose: Pose, joint: str, height_mm: float = BASE_HEIGHT_MM) -> np.ndarray:
    """World position of the shoulder or hip that a planted target hangs from."""
    s = height_mm / BASE_HEIGHT_MM
    r = rotation(pose.yaw, pose.tilt)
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
JOINT_LIMITS: dict[str, tuple[float, float]] = {
    "elbow": (0.0, 150.0),
    # 160 is the passive stop, not the active one: a calf can be pressed to a
    # thigh further than a knee can lift the shank. The chair freeze tucks to
    # 151.7 deg and is a real tuck, so the active-range 150 would have failed a
    # move for the shape of its kneecap.
    "knee": (0.0, 160.0),
}

HINGES = {
    "elbow": ("shoulder", "elbow", "wrist"),
    "knee": ("hip", "knee", "ankle"),
}


def joint_flexion(keypoints: np.ndarray) -> dict[str, np.ndarray]:
    """Per-frame flexion in degrees for every hinged joint, both sides.

    Measured as the supplement of the interior angle, so a knee 18 degrees off
    straight reads 18 rather than 162. A negative value is hyperextension: the
    hinge folded the wrong way, which no human elbow or knee does.
    """
    kp = np.asarray(keypoints, dtype=float)
    out: dict[str, np.ndarray] = {}
    for side in ("l", "r"):
        for hinge, (a, b, c) in HINGES.items():
            u = kp[:, IDX[f"{side}_{a}"]] - kp[:, IDX[f"{side}_{b}"]]
            v = kp[:, IDX[f"{side}_{c}"]] - kp[:, IDX[f"{side}_{b}"]]
            denom = np.maximum(
                np.linalg.norm(u, axis=-1) * np.linalg.norm(v, axis=-1), 1e-9
            )
            interior = np.degrees(np.arccos(np.clip((u * v).sum(-1) / denom, -1.0, 1.0)))
            out[f"{side}_{hinge}"] = 180.0 - interior
    return out


def range_of_motion(keypoints: np.ndarray) -> dict:
    """Worst flexion per hinge, and every frame outside the anatomical stop.

    A violation carries the joint, the frame, the measured angle and the limit
    it broke. "ROM violated" on its own is not a diagnosis.
    """
    angles = joint_flexion(keypoints)
    worst = {}
    violations = []
    for name, series in angles.items():
        low, high = JOINT_LIMITS[name.split("_", 1)[1]]
        worst[name] = {
            "min": round(float(series.min()), 1),
            "max": round(float(series.max()), 1),
            "limit": [low, high],
        }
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
        "max_elbow_deg": round(
            max(worst[n]["max"] for n in worst if n.endswith("elbow")), 1
        ),
        "min_elbow_deg": round(
            min(worst[n]["min"] for n in worst if n.endswith("elbow")), 1
        ),
        "max_knee_deg": round(
            max(worst[n]["max"] for n in worst if n.endswith("knee")), 1
        ),
        "min_knee_deg": round(
            min(worst[n]["min"] for n in worst if n.endswith("knee")), 1
        ),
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
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    com = (kp * MASS_FRACTION[:, None]).sum(axis=1)
    dt = 1.0 / (fps * speed)

    def ends(a: np.ndarray) -> np.ndarray:
        if periodic:
            return np.pad(a, ((2, 2), (0, 0)), mode="wrap")[2:-2]
        return a

    vel = np.gradient(ends(com), dt, axis=0, edge_order=2) / 1000.0
    acc = np.gradient(ends(vel), dt, axis=0, edge_order=2)
    return com, vel, acc


def seam_gaps(keypoints: np.ndarray, fps: float) -> tuple[float, float]:
    """Measure the wrap discontinuity: (pose gap mm, velocity gap mm/s).

    Pose gap is the largest distance between the last and first frame. Velocity
    gap compares the step into the seam with the step out of it, which is what a
    viewer looping the record actually sees: if the two differ, the body changes
    speed discontinuously at the wrap even when every position matches.
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    if len(kp) < 3:
        return float("inf"), float("inf")
    pose_gap = float(np.linalg.norm(kp[-1] - kp[0], axis=1).max())
    dt = 1.0 / float(fps)
    into = (kp[-1] - kp[-2]) / dt
    out = (kp[1] - kp[0]) / dt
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
    """
    kp = np.asarray(keypoints, dtype=np.float64)
    if len(kp) < 3:
        return False
    pose_gap, vel_gap = seam_gaps(kp, fps)
    return pose_gap <= pose_tol_mm and vel_gap <= vel_tol_mm_s
