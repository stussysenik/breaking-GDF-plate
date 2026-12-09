"""BVH captures become rig joints.

A BVH file is a joint hierarchy plus per-frame channel values. The adapter
forward-kinematics every frame into world positions, maps the capture's joint
names onto the 25-joint rig, and hands the result to `bf vision` as a
`motion-1` with ``frame: "capture"``. Units are arbitrary in BVH, so the body
is scaled to the rig's nominal stature and `bf vision` re-scales to the
subject height.

CMU mocap (mocap.cs.cmu.edu) is the tier-1 source this was built against;
its license allows research and commercial use with attribution, and the
data itself may not be resold. The format carries no provenance, so `load`
takes the source and licence from its caller.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np

from . import motion as motion_file
from . import rig

# Rig joint -> the capture's joint names in preference order. The first name
# is CMU's (the tier-1 source); later ones cover other skeletons (LAFAN1).
# Toe and heel are derived, not mapped: the rig has a rigid foot, so both
# contacts come from the foot's forward direction.
JOINT_ALIASES = {
    "pelvis": ("Hips",),
    "spine": ("Spine",),
    "chest": ("Spine1",),
    "neck": ("Neck1", "Neck"),
    "head": ("Head",),
    "l_clavicle": ("LeftShoulder",),
    "l_shoulder": ("LeftArm",),
    "l_elbow": ("LeftForeArm",),
    "l_wrist": ("LeftHand",),
    "l_hand": ("LeftHandIndex1", "LeftHand_end"),
    "r_clavicle": ("RightShoulder",),
    "r_shoulder": ("RightArm",),
    "r_elbow": ("RightForeArm",),
    "r_wrist": ("RightHand",),
    "r_hand": ("RightHandIndex1", "RightHand_end"),
    "l_hip": ("LeftUpLeg",),
    "l_knee": ("LeftLeg",),
    "l_ankle": ("LeftFoot",),
    "r_hip": ("RightUpLeg",),
    "r_knee": ("RightLeg",),
    "r_ankle": ("RightFoot",),
}

# The ankle and toe-base joints differ by skeleton too; the toe base sets the
# derived heel/toe heading.
FOOT = {"l": "LeftFoot", "r": "RightFoot"}
TOE_BASE = {"l": ("LeftToeBase", "LeftToe"), "r": ("RightToeBase", "RightToe")}


def _joint(joints: dict, aliases: tuple[str, ...]) -> str:
    for name in aliases:
        if name in joints:
            return name
    raise KeyError(f"none of {', '.join(aliases)} is in the BVH skeleton")


@dataclass(frozen=True)
class Node:
    name: str
    offset: np.ndarray  # (3,) in the parent's frame
    channels: tuple[str, ...]
    children: tuple["Node", ...]


@dataclass(frozen=True)
class Bvh:
    root: Node
    fps: float
    frames: np.ndarray  # (T, total channels)

    @property
    def channel_count(self) -> int:
        return int(self.frames.shape[1])


def _walk(node: Node):
    yield node
    for child in node.children:
        yield from _walk(child)


def parse(text: str) -> Bvh:
    """Parse the hierarchy and the motion block of a BVH file."""
    tokens = text.split()
    i = 0

    def take(expected: str | None = None) -> str:
        nonlocal i
        token = tokens[i]
        i += 1
        if expected is not None and token != expected:
            raise ValueError(f"expected {expected!r} in BVH, got {token!r}")
        return token

    def vec3() -> np.ndarray:
        return np.array([float(take()) for _ in range(3)])

    def node(parent: str | None = None) -> Node:
        kind = take()
        if kind == "End":
            take("Site")
            name = f"{parent}_end"
            take("{")
            take("OFFSET")
            offset = vec3()
            take("}")
            return Node(name, offset, (), ())
        name = take()
        take("{")
        take("OFFSET")
        offset = vec3()
        channels: tuple[str, ...] = ()
        if tokens[i] == "CHANNELS":
            take()
            channels = tuple(take() for _ in range(int(take())))
        children = []
        while tokens[i] != "}":
            children.append(node(name))
        take("}")
        return Node(name, offset, channels, tuple(children))

    take("HIERARCHY")
    root = node()  # reads "ROOT <name> { ... }"
    take("MOTION")
    take("Frames:")
    count = int(take())
    take("Frame")
    take("Time:")
    frame_time = float(take())
    total = sum(len(n.channels) for n in _walk(root))
    data = np.array(tokens[i : i + count * total], dtype=float).reshape(count, total)
    return Bvh(root, 1.0 / frame_time if frame_time > 0 else 0.0, data)


def _axis_rotation(axis: str, deg: float) -> np.ndarray:
    c, s = np.cos(np.deg2rad(deg)), np.sin(np.deg2rad(deg))
    if axis == "X":
        return np.array([[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]])
    if axis == "Y":
        return np.array([[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]])
    return np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]])


def fk(bvh: Bvh, frame: int) -> dict[str, np.ndarray]:
    """World position of every node on one frame, in BVH axes."""
    row = bvh.frames[frame]
    pos: dict[str, np.ndarray] = {}
    i = 0

    def visit(n: Node, parent_p: np.ndarray, parent_r: np.ndarray) -> None:
        nonlocal i
        local_t = n.offset.copy()
        local_r = np.eye(3)
        for channel in n.channels:
            value = row[i]
            i += 1
            if channel.endswith("position"):
                local_t["XYZ".index(channel[0])] += value
            else:
                # Channels apply in the order listed, e.g. Zrotation then
                # Yrotation then Xrotation means R = Rz @ Ry @ Rx.
                local_r = local_r @ _axis_rotation(channel[0], value)
        world_r = parent_r @ local_r
        world_p = parent_p + parent_r @ local_t
        pos[n.name] = world_p
        for child in n.children:
            visit(child, world_p, world_r)

    visit(bvh.root, np.zeros(3), np.eye(3))
    return pos


def to_rig_frame(p: np.ndarray) -> np.ndarray:
    """BVH is Y-up; the rig is Z-up. Height keeps its sign, depth flips."""
    x, y, z = p
    return np.array([x, -z, y])


def rest_positions(bvh: Bvh) -> dict[str, np.ndarray]:
    """Every joint's rest-pose position in BVH units, from offsets alone."""
    out: dict[str, np.ndarray] = {}

    def visit(n: Node, parent_p: np.ndarray) -> None:
        p = parent_p + n.offset
        out[n.name] = p
        for child in n.children:
            visit(child, p)

    visit(bvh.root, np.zeros(3))
    return out


def rest_height(bvh: Bvh) -> float:
    """T-pose stature in BVH units, from offsets alone (pose-independent)."""
    z = [to_rig_frame(p)[2] for p in rest_positions(bvh).values()]
    return float(max(z) - min(z))


def keypoints(bvh: Bvh) -> np.ndarray:
    """(T, 25, 3) rig joints in millimetres, scaled to nominal stature."""
    scale = rig.BASE_HEIGHT_MM / rest_height(bvh)
    rest = {name: to_rig_frame(p) * scale for name, p in rest_positions(bvh).items()}
    out = np.empty((len(bvh.frames), rig.N, 3))
    for t in range(len(bvh.frames)):
        world = {name: to_rig_frame(p) * scale for name, p in fk(bvh, t).items()}
        kp = np.zeros((rig.N, 3))
        for rig_name, aliases in JOINT_ALIASES.items():
            kp[rig.IDX[rig_name]] = world[_joint(world, aliases)]
        side_axis = kp[rig.IDX["l_hip"]] - kp[rig.IDX["r_hip"]]
        side_axis = side_axis / (np.linalg.norm(side_axis) or 1.0)
        for side, ankle_base in FOOT.items():
            toe_base = _joint(world, TOE_BASE[side])
            ankle = kp[rig.IDX[f"{side}_ankle"]]
            toes = world[toe_base] - ankle
            if np.linalg.norm(toes) == 0:
                continue
            # The foot bone runs from the ankle (above the sole) to the toe
            # base (on it), so it is pitched down even in a flat stance. The
            # rig's foot wants the sole's heading, not the bone: apply the
            # rotation the bone took since rest to the rest *heading* instead.
            rest_toes = rest[toe_base] - rest[ankle_base]
            heading = rest_toes - np.array([0.0, 0.0, rest_toes[2]])
            forward = (
                rig.swing_rotation(rest_toes, toes) @ heading
                if np.linalg.norm(heading) > 1e-6
                else toes
            )
            kp[rig.IDX[f"{side}_heel"]], kp[rig.IDX[f"{side}_toe"]] = rig.foot_points(
                ankle, forward, side_axis
            )
        out[t] = kp
    return out


def floor_points(keypoints: np.ndarray, tol_mm: float = 20.0) -> np.ndarray:
    """The points at the deck: the densest low band of a gravity-aligned clip.

    Something is always on the floor in a breakdance clip, so the lowest pile
    of joints is the deck. The absolute minimum is a single outlier (a
    fingertip dipping through), so the level is the mode of the lowest 5%.
    """
    z = keypoints[:, :, 2]
    lo, hi = float(z.min()), float(np.percentile(z, 5))
    if hi - lo <= tol_mm:
        level = lo
    else:
        counts, edges = np.histogram(z.ravel(), bins=np.arange(lo, hi + tol_mm, tol_mm))
        k = int(np.argmax(counts))
        level = 0.5 * (edges[k] + edges[k + 1])
    return keypoints[np.abs(z - level) <= tol_mm]


# A joint jumping this many times the clip's median step between frame 0 and
# 1 marks a leading initialization frame, not motion.
INIT_JUMP = 10.0


def drop_init_frame(kp: np.ndarray) -> np.ndarray:
    """Drop a leading initialization frame, when one is measured.

    CMU files open on a frame whose root already sits at the first real
    position but whose limb rotations are still at rest: the pose snaps by a
    metre between frames 0 and 1, then moves smoothly. The rule is a
    measurement (ten times the median step), not a convention about frame 0.
    """
    if len(kp) < 3:
        return kp
    steps = np.abs(np.diff(kp, axis=0)).max(axis=(1, 2))
    if steps[0] > INIT_JUMP * float(np.median(steps[1:])):
        return kp[1:]
    return kp


def load(path: str | Path, source: str = "bvh", license: str = "") -> motion_file.Motion:
    """A .bvh file as an unaligned capture motion.

    The format says nothing about who made the capture, so provenance is
    the caller's: a dataset loader passes its own source and licence.
    """
    path = Path(path)
    b = parse(path.read_text())
    kp = drop_init_frame(keypoints(b))
    return motion_file.motion_from_keypoints(
        kp,
        b.fps,
        rig.BASE_HEIGHT_MM,
        id=path.stem,
        name=path.stem,
        source=source,
        license=license,
        frame="capture",
        floor_points=floor_points(kp),
        meta={"format": "bvh", "root": b.root.name, "channels": b.channel_count},
    )
