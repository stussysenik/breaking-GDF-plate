"""AIST++ SMPL captures become rig joints.

An AIST++ motion file is SMPL body parameters, not joint positions: 24 joints
of axis-angle rotation plus a root translation, at 60 fps. The SMPL body model
is licence gated and absent, so the adapter retargets: the capture's rotations
compose down the SMPL tree exactly as they would for SMPL, but the joints are
placed on the rig's own T-pose skeleton, keeping the motion and giving up the
dancer's exact proportions (the rig already follows Drillis & Contini).

Every rotation between two rig joints is folded into the lower one, so a mapped
joint's world rotation equals its true SMPL world rotation; only positions use
the rig's segments.

AIST++ is research-only (AIST-research): the tag travels in the `motion-1`
metadata and derived clips never enter `apps/web/records.json`.
"""

from __future__ import annotations

import pickle
from pathlib import Path

import numpy as np

from . import motion as motion_file
from . import rig
from .bvh import floor_points

FPS = 60.0
LICENSE = "AIST++ (AIST Dance Video Database): research use only, non-commercial (AIST-research)"

# SMPL's 24-joint tree (parents), the published kinematic model.
SMPL_PARENT: tuple[int, ...] = (
    -1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 12, 13, 14, 16, 17, 18, 19, 20, 21
)

# SMPL joint -> rig joint. Heel and toe are derived from the foot joint, which
# has no rig joint of its own.
JOINT_MAP = {
    "pelvis": 0,
    "spine": 3,
    "chest": 9,
    "neck": 12,
    "head": 15,
    "l_clavicle": 13,
    "l_shoulder": 16,
    "l_elbow": 18,
    "l_wrist": 20,
    "l_hand": 22,
    "r_clavicle": 14,
    "r_shoulder": 17,
    "r_elbow": 19,
    "r_wrist": 21,
    "r_hand": 23,
    "l_hip": 1,
    "l_knee": 4,
    "l_ankle": 7,
    "r_hip": 2,
    "r_knee": 5,
    "r_ankle": 8,
}
FOOT = {"l": 10, "r": 11}

# SMPL is Y-up; the rig is Z-up.
_YUP_TO_ZUP = np.array([[1.0, 0.0, 0.0], [0.0, 0.0, -1.0], [0.0, 1.0, 0.0]])

_MAPPED = set(JOINT_MAP.values()) | set(FOOT.values())
_RIG_OF = {j: name for name, j in JOINT_MAP.items()}


def _rest(name: str) -> np.ndarray:
    """The rig's T-pose point: arms along ±X, legs down, feet forward."""
    if name in ("pelvis", "spine", "chest", "neck", "head"):
        z = {"pelvis": 0.0, "spine": rig.SEG["spine_z"], "chest": rig.SEG["chest_z"],
             "neck": rig.SEG["neck_z"], "head": rig.SEG["head_z"]}[name]
        return np.array([0.0, 0.0, z])
    side, part = name[0], name[2:]
    sx = 1.0 if side == "l" else -1.0
    if part == "clavicle":
        return np.array([sx * 0.55 * rig.SEG["shoulder_x"], 0.0, rig.SEG["shoulder_z"]])
    if part == "shoulder":
        return np.array([sx * rig.SEG["shoulder_x"], 0.0, rig.SEG["shoulder_z"]])
    if part in ("elbow", "wrist", "hand"):
        shoulder = _rest(f"{side}_shoulder")
        arm = {"elbow": rig.SEG["upper_arm"], "wrist": rig.SEG["upper_arm"] + rig.SEG["forearm"],
               "hand": rig.SEG["upper_arm"] + rig.SEG["forearm"] + rig.SEG["hand"]}[part]
        return shoulder + np.array([sx * arm, 0.0, 0.0])
    if part == "hip":
        return np.array([sx * rig.SEG["hip_x"], 0.0, rig.SEG["hip_z"]])
    if part == "knee":
        return _rest(f"{side}_hip") + np.array([0.0, 0.0, -rig.SEG["thigh"]])
    if part == "ankle":
        return _rest(f"{side}_knee") + np.array([0.0, 0.0, -rig.SEG["shank"]])
    raise KeyError(name)


def _rest_of_smpl(j: int) -> np.ndarray:
    if j in FOOT.values():  # the foot joint sits where the toes start
        side = "l" if j == FOOT["l"] else "r"
        return _rest(f"{side}_ankle") + np.array([0.0, rig.SEG["foot_front"], -rig.SEG["foot_height"]])
    return _rest(_RIG_OF[j])


def _ancestor(j: int) -> int:
    """Nearest mapped SMPL ancestor, or -1 for the root."""
    p = SMPL_PARENT[j]
    while p >= 0 and p not in _MAPPED:
        p = SMPL_PARENT[p]
    return p


# Rotations between two mapped joints fold into the lower one: the chain from
# the mapped ancestor (exclusive) down to the joint, topmost first.
CHAIN: dict[int, tuple[int, ...]] = {}
for _j in sorted(_MAPPED):
    _chain = [_j]
    _p = SMPL_PARENT[_j]
    while _p >= 0 and _p not in _MAPPED:
        _chain.append(_p)
        _p = SMPL_PARENT[_p]
    CHAIN[_j] = tuple(reversed(_chain))

OFFSET: dict[int, np.ndarray] = {}
for _j in sorted(_MAPPED):
    _a = _ancestor(_j)
    OFFSET[_j] = _rest_of_smpl(_j) - (_rest_of_smpl(_a) if _a >= 0 else np.zeros(3))


def _depth(j: int) -> int:
    d, p = 0, j
    while p >= 0:
        d += 1
        p = _ancestor(p)
    return d


ORDER = tuple(sorted(_MAPPED, key=_depth))


def axis_angle(vec: np.ndarray) -> np.ndarray:
    """Rotation matrix of an axis-angle vector (Rodrigues)."""
    theta = float(np.linalg.norm(vec))
    if theta < 1e-12:
        return np.eye(3)
    k = np.asarray(vec, dtype=float) / theta
    cross = np.array([[0.0, -k[2], k[1]], [k[2], 0.0, -k[0]], [-k[1], k[0], 0.0]])
    return np.eye(3) + np.sin(theta) * cross + (1.0 - np.cos(theta)) * (cross @ cross)


def _local_rotation(poses: np.ndarray, t: int, j: int) -> np.ndarray:
    r = np.eye(3)
    for s in CHAIN[j]:
        # The axis is a Y-up vector; the same angle about the Z-up axis.
        r = r @ axis_angle(_YUP_TO_ZUP @ poses[t, s])
    return r


def fk(poses: np.ndarray, trans: np.ndarray) -> np.ndarray:
    """(T, 24, 3) world joint positions in rig millimetres."""
    poses = np.asarray(poses, dtype=float).reshape(-1, 24, 3)
    trans = np.asarray(trans, dtype=float).reshape(-1, 3)
    if len(poses) != len(trans):
        raise ValueError(f"smpl_poses has {len(poses)} frames but smpl_trans has {len(trans)}")
    world = np.empty((len(poses), 24, 3))
    rot: dict[int, np.ndarray] = {}
    for t in range(len(poses)):
        for j in ORDER:
            a = _ancestor(j)
            local = _local_rotation(poses, t, j)
            if a < 0:
                rot[j] = local
                world[t, j] = _YUP_TO_ZUP @ trans[t] * 1000.0
            else:
                rot[j] = rot[a] @ local
                world[t, j] = world[t, a] + rot[a] @ OFFSET[j]
    return world


def keypoints(world: np.ndarray) -> np.ndarray:
    """(T, 25, 3) rig joints in millimetres from (T, 24, 3) SMPL joints."""
    out = np.zeros((len(world), rig.N, 3))
    for t in range(len(world)):
        kp = out[t]
        for rig_name, j in JOINT_MAP.items():
            kp[rig.IDX[rig_name]] = world[t, j]
        side_axis = kp[rig.IDX["l_hip"]] - kp[rig.IDX["r_hip"]]
        side_axis = side_axis / (np.linalg.norm(side_axis) or 1.0)
        for side, foot in FOOT.items():
            ankle = kp[rig.IDX[f"{side}_ankle"]]
            toes = world[t, foot] - ankle
            if np.linalg.norm(toes) == 0:
                continue
            kp[rig.IDX[f"{side}_heel"]], kp[rig.IDX[f"{side}_toe"]] = rig.foot_points(
                ankle, toes, side_axis
            )
    return out


def load(path: str | Path) -> motion_file.Motion:
    """AIST++ .npz body parameters as an unaligned capture motion."""
    path = Path(path)
    with np.load(path) as data:
        return _from_data(data, path.stem, "aist-npz")


def load_pkl(path: str | Path) -> motion_file.Motion:
    """AIST++ .pkl body parameters (the official motions release)."""
    path = Path(path)
    with open(path, "rb") as fh:
        data = pickle.load(fh)
    if not isinstance(data, dict):
        raise ValueError(f"{path.name} is not an AIST++ motion: expected a dict, got {type(data).__name__}")
    return _from_data(data, path.stem, "aist-pkl")


def _from_data(data, stem: str, fmt: str) -> motion_file.Motion:
    fps = float(np.ravel(data["fps"])[0]) if "fps" in data else FPS
    if "joints" in data:
        world = np.stack(
            [np.asarray(p, float) @ _YUP_TO_ZUP.T * 1000.0 for p in np.asarray(data["joints"], float)]
        )
    else:
        if "force" in data and "gates" in data:
            raise ValueError(
                f"{stem} is a solved record, not an AIST++ motion; "
                "records are read by bf report and the workbench"
            )
        if "smpl_poses" not in data or "smpl_trans" not in data:
            raise ValueError(
                f"{stem} is not an AIST++ motion: expected smpl_poses + smpl_trans "
                f"or joints, got {sorted(data)}"
            )
        trans = np.asarray(data["smpl_trans"], dtype=float)
        if "smpl_scaling" in data:
            scaling = float(np.ravel(data["smpl_scaling"])[0])
            if scaling:
                # Official AIST++ demo: transl = smpl_trans / smpl_scaling,
                # in the generic SMPL model scale (metres); x1000 below.
                trans = trans / scaling
        world = fk(data["smpl_poses"], trans)
    kp = keypoints(world)
    return motion_file.motion_from_keypoints(
        kp,
        fps,
        rig.BASE_HEIGHT_MM,
        id=stem,
        name=stem,
        source="smpl",
        license=LICENSE,
        frame="capture",
        floor_points=floor_points(kp),
        meta={"format": fmt, "smpl_joints": 24},
    )
