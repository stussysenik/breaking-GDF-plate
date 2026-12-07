"""The articulated MJCF: the rig's skeleton as a physical humanoid.

One body per rig joint, in rig order, so a site is a joint and a joint is a
site. Capsules span the bones - the foot is one capsule from ankle to toe, with
the heel a site inside it - and each body carries its Dempster mass as an
explicit inertial at its capsules' centre of mass, never as geom density: the
model then weighs the dancer exactly, whatever the capsules look like.

The deck is a 3x3 grid of breaking-floor tiles (904 mm square overall) so a
ground reaction can be split per tile, with Coulomb friction on its top face at
z=0 - the rig's deck plane.

Parametric in body mass, height, friction, deck size and timestep. The rig
works in millimetres and MuJoCo in metres; the conversion happens once, here.
"""

from __future__ import annotations

import numpy as np

from . import rig

DECK_MM = 904.0
DECK_TILES = 3
DECK_THICKNESS_MM = 20.0
# The solver's default floor (SolveConfig.friction), so the model and the
# analytic gates assume the same Coulomb limit.
DECK_MU = 1.2

# Pelvis height of the neutral stand: hip offset, thigh, shank and foot put the
# sole exactly on the deck.
STAND_PELVIS_Z_MM = (
    rig.SEG["thigh"] + rig.SEG["shank"] + rig.SEG["foot_height"] - rig.SEG["hip_z"]
)

PARENT = {child: parent for parent, child in rig.BONES}
# The heel is a site inside the foot capsule, not a capsule of its own: the
# foot is one rigid segment from ankle to toe. 22 capsules.
CAPSULES = tuple(
    bone for bone in rig.BONES if bone not in (("l_ankle", "l_heel"), ("r_ankle", "r_heel"))
)

# Capsule radius at its distal joint, mm: the anatomical limb thickness, using
# the rig's contact surface where it has one (elbow 34, shoulder 55, chest 95).
CAPSULE_RADIUS_MM = {
    "spine": 95.0,
    "chest": 95.0,
    "neck": 70.0,
    "head": 65.0,
    "l_clavicle": 45.0,
    "l_shoulder": 55.0,
    "l_elbow": 34.0,
    "l_wrist": 25.0,
    "l_hand": 22.0,
    "r_clavicle": 45.0,
    "r_shoulder": 55.0,
    "r_elbow": 34.0,
    "r_wrist": 25.0,
    "r_hand": 22.0,
    "l_hip": 80.0,
    "l_knee": 70.0,
    "l_ankle": 45.0,
    "l_toe": 35.0,
    "r_hip": 80.0,
    "r_knee": 70.0,
    "r_ankle": 45.0,
    "r_toe": 35.0,
}

# Hinges per body: (name, axis, low, high), degrees. Axes are world axes at the
# neutral stand, where every joint is zero. Mirrored sides get mirrored
# abduction axes, so a positive angle always means "away from the midline".
# Elbow and knee are the rig's measured stops and the hip is the pelvis-frame
# cone (rig.HIP_LIMITS): one anatomy, one number. The trunk is one ball at the
# spine because the rig treats the torso as rigid above the pelvis.
JOINTS_OF = {
    "spine": (
        ("spine_x", "1 0 0", -40.0, 60.0),
        ("spine_y", "0 1 0", -30.0, 30.0),
        ("spine_z", "0 0 1", -45.0, 45.0),
    ),
    "l_shoulder": (
        ("l_shoulder_x", "1 0 0", -60.0, 180.0),
        ("l_shoulder_y", "0 -1 0", 0.0, 180.0),
        ("l_shoulder_z", "0 0 1", -90.0, 90.0),
    ),
    "r_shoulder": (
        ("r_shoulder_x", "1 0 0", -60.0, 180.0),
        ("r_shoulder_y", "0 1 0", 0.0, 180.0),
        ("r_shoulder_z", "0 0 1", -90.0, 90.0),
    ),
    "l_elbow": (("l_elbow", "1 0 0", *rig.JOINT_LIMITS["elbow"][:2]),),
    "r_elbow": (("r_elbow", "1 0 0", *rig.JOINT_LIMITS["elbow"][:2]),),
    "l_hip": (
        ("l_hip_x", "1 0 0", *rig.HIP_LIMITS["flex"]),
        ("l_hip_y", "0 -1 0", *rig.HIP_LIMITS["abd"]),
        ("l_hip_z", "0 0 1", -45.0, 45.0),
    ),
    "r_hip": (
        ("r_hip_x", "1 0 0", *rig.HIP_LIMITS["flex"]),
        ("r_hip_y", "0 1 0", *rig.HIP_LIMITS["abd"]),
        ("r_hip_z", "0 0 1", -45.0, 45.0),
    ),
    "l_knee": (("l_knee", "-1 0 0", *rig.JOINT_LIMITS["knee"][:2]),),
    "r_knee": (("r_knee", "-1 0 0", *rig.JOINT_LIMITS["knee"][:2]),),
    "l_ankle": (
        ("l_ankle", "-1 0 0", -30.0, 50.0),
        ("l_ankle_inv", "0 1 0", -25.0, 25.0),
    ),
    "r_ankle": (
        ("r_ankle", "-1 0 0", -30.0, 50.0),
        ("r_ankle_inv", "0 1 0", -25.0, 25.0),
    ),
}


def _xyz(v: np.ndarray) -> str:
    """A point in metres as an MJCF vector."""
    return " ".join(f"{x:.9f}" for x in v)


def _capsule_tensor(mass: float, p0: np.ndarray, p1: np.ndarray, radius: float):
    """Centre and inertia tensor of a solid capsule about its centre, metres.

    Cylinder approximation: the hemispherical ends of a limb capsule are small
    next to the shaft, and the difference is below the mass model's own error.
    """
    length = float(np.linalg.norm(p1 - p0))
    u = (p1 - p0) / max(length, 1e-12)
    along = 0.5 * mass * radius**2
    across = mass * (3.0 * radius**2 + length**2) / 12.0
    return (p0 + p1) / 2.0, across * (np.eye(3) - np.outer(u, u)) + along * np.outer(u, u)


def _body_inertial(mass: float, pieces: list[tuple[np.ndarray, np.ndarray, float]]):
    """Centre of mass and inertia tensor of a body's capsules, metres.

    Mass is shared by capsule volume; the tensor is each capsule's own about
    its centre, moved to the composite centre by the parallel-axis theorem.
    """
    volumes = [np.pi * r**2 * float(np.linalg.norm(p1 - p0)) for p0, p1, r in pieces]
    total = sum(volumes)
    centre = sum(
        (v / total) * (p0 + p1) / 2.0 for v, (p0, p1, _r) in zip(volumes, pieces)
    )
    tensor = np.zeros((3, 3))
    for v, (p0, p1, r) in zip(volumes, pieces):
        m = mass * v / total
        c, t = _capsule_tensor(m, p0, p1, r)
        d = c - centre
        tensor += t + m * (float(d @ d) * np.eye(3) - np.outer(d, d))
    return centre, tensor


def humanoid_xml(
    *,
    mass_kg: float = 75.0,
    height_mm: float = rig.BASE_HEIGHT_MM,
    mu: float = DECK_MU,
    deck_mm: float = DECK_MM,
    tiles: int = DECK_TILES,
    timestep: float = 0.001,
    point_mass: bool = False,
) -> str:
    """The whole model as XML: humanoid, deck, options."""
    s = height_mm / rig.BASE_HEIGHT_MM
    kp = rig.build_keypoints(
        rig.Pose(pelvis=(0.0, 0.0, STAND_PELVIS_Z_MM)), height_mm=height_mm
    )
    children: dict[str, list[str]] = {name: [] for name in rig.JOINTS}
    for parent, child in rig.BONES:
        children[parent].append(child)
    capsules: dict[str, list] = {name: [] for name in rig.JOINTS}
    for parent, child in CAPSULES:
        # fromto is in the parent body's frame, and the parent's frame sits at
        # its own joint: the bone runs from the origin to the child's offset.
        capsules[parent].append(
            (
                np.zeros(3),
                (kp[rig.IDX[child]] - kp[rig.IDX[parent]]) / 1000.0,
                CAPSULE_RADIUS_MM[child] * s / 1000.0,
            )
        )

    def inertial(name: str) -> str:
        mass = float(rig.MASS_FRACTION[rig.IDX[name]]) * mass_kg
        if mass <= 0.0:
            return ""
        if point_mass:
            # The rig's own reduction: mass at the joint, a tiny sphere's
            # inertia. Used by the cross-check so both sides share one mass
            # model and a difference means the reduction, not the anatomy.
            centre, tensor = np.zeros(3), np.eye(3) * (0.4 * mass * (0.01 * s) ** 2)
        elif capsules[name]:
            centre, tensor = _body_inertial(mass, capsules[name])
        else:
            # A joint with mass but no capsule of its own (head, hand): a small
            # sphere at the joint, so the inertia is positive and honest.
            centre, tensor = np.zeros(3), np.eye(3) * (0.4 * mass * (0.05 * s) ** 2)
        return (
            f'<inertial pos="{_xyz(centre)}" mass="{mass:.9f}" '
            f'fullinertia="{tensor[0, 0]:.9e} {tensor[1, 1]:.9e} {tensor[2, 2]:.9e} '
            f'{tensor[0, 1]:.9e} {tensor[0, 2]:.9e} {tensor[1, 2]:.9e}"/>'
        )

    def body(name: str, depth: int) -> list[str]:
        pad = "  " * depth
        parent = PARENT.get(name)
        pos = (
            kp[rig.IDX[name]] / 1000.0
            if parent is None
            else (kp[rig.IDX[name]] - kp[rig.IDX[parent]]) / 1000.0
        )
        lines = [f'{pad}<body name="{name}" pos="{_xyz(pos)}">']
        if name == "pelvis":
            lines.append(f'{pad}  <freejoint name="root"/>')
        for joint, axis, low, high in JOINTS_OF.get(name, ()):
            lines.append(
                f'{pad}  <joint name="{joint}" type="hinge" axis="{axis}" '
                f'range="{low:.1f} {high:.1f}"/>'
            )
        lines.append(f'{pad}  <site name="{name}" pos="0 0 0"/>')
        for p0, p1, radius in capsules[name]:
            lines.append(
                f'{pad}  <geom type="capsule" fromto="{_xyz(p0)} {_xyz(p1)}" '
                f'size="{radius:.6f}" density="0"/>'
            )
        lines.append(f"{pad}  {inertial(name)}".rstrip())
        for child in children[name]:
            lines.extend(body(child, depth + 2))
        lines.append(f"{pad}</body>")
        return lines

    tile = deck_mm / tiles / 1000.0
    half = tile / 2.0
    thick = DECK_THICKNESS_MM / 2000.0
    deck = []
    for i in range(tiles):
        for j in range(tiles):
            x = (i - (tiles - 1) / 2.0) * tile
            y = (j - (tiles - 1) / 2.0) * tile
            deck.append(
                f'    <geom name="deck_{i}_{j}" type="box" pos="{x:.6f} {y:.6f} {-thick:.6f}" '
                f'size="{half:.6f} {half:.6f} {thick:.6f}" friction="{mu:.3f} 0.005 0.0001"/>'
            )

    lines = [
        '<mujoco model="bf-humanoid">',
        f'  <option gravity="0 0 -9.81" timestep="{timestep}"/>',
        "  <worldbody>",
        *body("pelvis", 2),
        *deck,
        "  </worldbody>",
        "</mujoco>",
    ]
    return "\n".join(lines) + "\n"


def model(**kwargs):
    """Compile `humanoid_xml` into a MuJoCo model."""
    import mujoco

    return mujoco.MjModel.from_xml_string(humanoid_xml(**kwargs))
