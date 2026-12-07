"""Six authored moves and combo stitching.

A move is a handful of intentions over time — where the pelvis is, how the body
is tilted and yawed, where each hand and foot is reaching. Poses are blended
with smoothstep so acceleration stays finite; the solver differentiates the
result, so a kink in a curve becomes a force spike.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from .rig import (
    JOINT_LIMITS,
    Pose,
    SEG,
    anchor_for,
    ballistic_repair,
    build_keypoints,
    contact_sets,
    rotation,
    slerp,
)

FPS = 60.0


@dataclass
class Move:
    name: str
    duration: float
    keys: list[tuple[float, Pose]]
    bpm: float = 120.0
    tags: tuple[str, ...] = field(default_factory=tuple)
    # A cycle returns to its first pose and can be looped; a transition
    # (standing to floor) cannot, and the seam tolerances do not apply to it.
    loop: bool = True

    @property
    def frames(self) -> int:
        return int(round(self.duration * FPS))


def _p(
    pelvis,
    tilt=0.0,
    yaw=0.0,
    roll=0.0,
    hl=(0, 0, 0, 0.0),
    hr=(0, 0, 0, 0.0),
    fl=(0, 0, 0, 0.0),
    fr=(0, 0, 0, 0.0),
) -> Pose:
    return Pose(
        pelvis=tuple(pelvis),
        tilt=tilt,
        yaw=yaw,
        roll=roll,
        hand_l=tuple(hl),
        hand_r=tuple(hr),
        foot_l=tuple(fl),
        foot_r=tuple(fr),
    )


NAN = float("nan")
# A NaN component means "take it from the anchor joint": PLANT is a hand
# directly under its shoulder, STAND a foot under its hip. Authored moves then
# cannot ask for a reach the body does not have.
PLANT = (NAN, NAN, 0.0, 1.0)
# The sole's ground height is the rig's measurement, not a second literal:
# `is_ground_target` only accepts an authored z within 0.5 mm of it.
GROUND = SEG["foot_height"]
STAND = (NAN, NAN, GROUND, 1.0)

_WINDMILL_SECONDS = 0.84
_WINDMILL_TILT = 78.0
# The yaw speeds up mid-cycle and slows at the seam; at 0.84 s a uniform spin
# leaves the seam the one frame with the largest one-sided acceleration, and
# the swing keeps the wrap inside the seam velocity budget (328 of 500 mm/s).
_WINDMILL_SWING = -6.0
_WINDMILL_TUCK = (0.0, -300.0, 220.0)
_WINDMILL_EXT = (-300.0, -80.0, 340.0)
# Pelvis offset per key (u = i / 12): half the orbit that would put the centre
# of mass exactly over the hand. Full cancellation is a rigid spin with nothing
# left for grip to supply, and a spin needs an off-centre push; half keeps mu at
# 0.91 while grip carries the couple. The orbit is measured from the built
# motion (test_windmill_spin_matches_the_measured_orbit re-derives it), not
# fitted by hand.
_WINDMILL_SPIN = (
    (9.64, -122.39),
    (62.56, -107.26),
    (103.95, -68.17),
    (122.50, -11.06),
    (109.05, 50.94),
    (63.06, 98.55),
    (-2.80, 113.87),
    (-65.94, 90.78),
    (-105.50, 38.89),
    (-112.03, -23.06),
    (-88.36, -77.09),
    (-44.16, -111.87),
    (9.64, -122.39),
)


def _windmill_keys(
    shift: tuple[tuple[float, float], ...] | None = None,
) -> list[tuple[float, Pose]]:
    orbit = _WINDMILL_SPIN if shift is None else shift
    keys = []
    tuck = np.asarray(_WINDMILL_TUCK, dtype=float)
    ext = np.asarray(_WINDMILL_EXT, dtype=float)
    for i, (dx, dy) in enumerate(orbit):
        u = i / (len(orbit) - 1)
        yaw = 360.0 * u + _WINDMILL_SWING * np.sin(2 * np.pi * u)
        pelvis = np.array([dx, dy, 300.0])
        r = rotation(yaw, _WINDMILL_TILT, 0.0)
        keys.append(
            (
                u,
                _p(
                    tuple(pelvis),
                    _WINDMILL_TILT,
                    yaw,
                    0.0,
                    hl=PLANT,
                    hr=(NAN, NAN, 0.0, 0.0),
                    fl=(*(pelvis + r @ tuck), 1.0),
                    fr=(*(pelvis + r @ ext), 1.0),
                ),
            )
        )
    return keys

MOVES: tuple[Move, ...] = (
    Move(
        "Toprock",
        2.0,
        [
            (0.00, _p((0, 0, 950), 0, 0, fl=STAND, fr=STAND)),
            (0.35, _p((55, 0, 925), 4, 16, fl=STAND, fr=STAND)),
            (0.70, _p((-55, 0, 925), 4, -16, fl=STAND, fr=STAND)),
            (1.00, _p((0, 0, 950), 0, 0, fl=STAND, fr=STAND)),
        ],
        tags=("upright",),
    ),
    # The go-down: a controlled descent from standing to Six-step's first
    # pose. Without it the combo blends 620 mm of fall into 24 frames, which is
    # near free fall: N collapses and mu = F/N spikes to 3.0. A dancer lowers
    # over about a second, knees folding and then a hand plant, so N stays
    # near bodyweight. Not a cycle, so it is tagged as a transition.
    Move(
        "Drop",
        1.0,
        [
            (0.00, _p((0, 0, 950), 0, 0, fl=STAND, fr=STAND)),
            (0.15, _p((0, -10, 850), 8, 0, fl=STAND, fr=STAND)),
            (0.30, _p((0, -30, 740), 18, 0, fl=STAND, fr=STAND)),
            (0.45, _p((0, -45, 620), 32, 0, fl=STAND, fr=STAND)),
            (0.60, _p((0, -55, 510), 45, 0, fl=STAND, fr=STAND)),
            (0.75, _p((0, -50, 380), 55, 0, hl=PLANT, fl=STAND, fr=STAND)),
            (0.88, _p((0, -30, 345), 60, 0, hl=PLANT, fl=(250, -140, GROUND, 1), fr=(-230, 170, GROUND, 1))),
            (1.00, _p((0, -20, 330), 60, 0, hl=PLANT, fl=(250, -140, GROUND, 1), fr=(-230, 170, GROUND, 1))),
        ],
        tags=("transition", "hand-plant"),
        loop=False,
    ),
    Move(
        "Six-step",
        2.4,
        [
            (0.00, _p((0, -20, 330), 60, 0, hl=PLANT, fl=(250, -140, GROUND, 1), fr=(-230, 170, GROUND, 1))),
            (0.10, _p((0, -20, 328.7), 60.5, 5.7, hl=(NAN, NAN, 0, 0.741), hr=(NAN, NAN, 0, 0.259), fl=(275, -130, 170, 1), fr=(-230, 170, GROUND, 1))),
            (0.18, _p((0, -20, 326.2), 61.3, 14.3, hl=(NAN, NAN, 0, 0.352), hr=(NAN, NAN, 0, 0.648), fl=(300, -120, GROUND, 1), fr=(-230, 170, GROUND, 1))),
            (0.22, _p((0, -20, 325.6), 61.6, 18.0, hl=(NAN, NAN, 0, 0.198), hr=(NAN, NAN, 0, 0.803), fl=(300, -120, GROUND, 1), fr=(-215, 185, 150, 1))),
            (0.30, _p((0, -20, 325), 62, 22, hr=PLANT, fl=(300, -120, GROUND, 1), fr=(-200, 200, GROUND, 1))),
            (0.40, _p((0, -20, 325), 62, 10.6, hl=(NAN, NAN, 0, 0.259), hr=(NAN, NAN, 0, 0.741), fl=(250, -160, 150, 1), fr=(-200, 200, GROUND, 1))),
            (0.48, _p((0, -20, 325), 62, -6.5, hl=(NAN, NAN, 0, 0.648), hr=(NAN, NAN, 0, 0.352), fl=(200, -200, GROUND, 1), fr=(-200, 200, GROUND, 1))),
            (0.52, _p((0, -20, 325), 62, -13.3, hl=(NAN, NAN, 0, 0.803), hr=(NAN, NAN, 0, 0.198), fl=(200, -200, GROUND, 1), fr=(-250, 160, 150, 1))),
            (0.60, _p((0, -20, 325), 62, -22, hl=PLANT, fl=(200, -200, GROUND, 1), fr=(-300, 120, GROUND, 1))),
            (0.72, _p((0, -20, 326.1), 61.6, -17.2, hl=PLANT, fl=(225, -170, 170, 1), fr=(-300, 120, GROUND, 1))),
            (0.80, _p((0, -20, 327.5), 61, -11, hl=PLANT, fl=(250, -140, GROUND, 1), fr=(-300, 120, GROUND, 1))),
            (0.88, _p((0, -20, 328.9), 60.4, -4.8, hl=PLANT, fl=(250, -140, GROUND, 1), fr=(-265, 145, 150, 1))),
            (1.00, _p((0, -20, 330), 60, 0, hl=PLANT, fl=(250, -140, GROUND, 1), fr=(-230, 170, GROUND, 1))),
        ],
        tags=("floor", "hand-plant"),
    ),
    Move(
        "Chair freeze",
        4.0,
        [
            (0.00, _p((0, 0, 620), 30, 0, fl=STAND, fr=STAND)),
            (0.12, _p((0, -10, 480), 62, 0, hl=(NAN, NAN, 0.0, 0.85), hr=(NAN, NAN, 0.0, 0.85), fl=STAND, fr=STAND)),
            (0.24, _p((0, -20, 405), 72, 0, hl=PLANT, hr=PLANT, fl=STAND, fr=STAND)),
            (0.38, _p((0, -20, 400), 72, 0, hl=PLANT, hr=PLANT, fl=(170, -380, 460, 1), fr=(-170, -380, 460, 1))),
            (0.64, _p((0, -20, 396), 74, 0, hl=PLANT, hr=PLANT, fl=(170, -380, 460, 1), fr=(-170, -380, 460, 1))),
            (0.78, _p((0, -20, 405), 72, 0, hl=PLANT, hr=PLANT, fl=STAND, fr=STAND)),
            (0.90, _p((0, -10, 480), 62, 0, hl=(NAN, NAN, 0.0, 0.15), hr=(NAN, NAN, 0.0, 0.15), fl=STAND, fr=STAND)),
            (1.00, _p((0, 0, 620), 30, 0, fl=STAND, fr=STAND)),
        ],
        tags=("freeze", "hand-plant"),
    ),
    # Windmill: a hand-pivot spin at real tempo. The legs keep one shape in the
    # body frame (a tuck and an extension that never twist the feet against the
    # shins), the yaw turns a full cycle, and the pelvis orbits so the centre of
    # mass stays over the planted hand. The roll over the shoulder is still not
    # modelled: the trunk is a 2-DOF (yaw, tilt) hinge, so the body spins around
    # the hand instead of rolling across the back. _WINDMILL_SPIN is measured
    # data (see its comment), guarded by
    # test_windmill_spin_matches_the_measured_orbit.
    Move(
        "Windmill",
        _WINDMILL_SECONDS,
        _windmill_keys(),
        tags=("powermove", "rotation"),
    ),
    # Support is continuous: each hand-off keeps both hands down for a moment
    # and the outgoing hand lifts only after the incoming one has landed. Keys
    # joined by a hand target that fades to a hang leave the body hanging from
    # two hands in mid-air between plants - the Flare was never supported.
    Move(
        "Flare",
        2.0,
        [
            (0.00, _p((0, 0, 400), 70, 0, hl=PLANT, fl=(260, 160, 620, 1), fr=(-260, 160, 620, 1))),
            (0.30, _p((0, 0, 396), 72, 120, hl=PLANT, hr=PLANT, fl=(300, -180, 660, 1), fr=(-220, 220, 600, 1))),
            (0.42, _p((0, 0, 396), 72, 166, hr=PLANT, fl=(278, -209, 644, 1), fr=(-242, 211, 616, 1))),
            (0.65, _p((0, 0, 396), 72, 250, hl=PLANT, hr=PLANT, fl=(220, -220, 600, 1), fr=(-300, 180, 660, 1))),
            (0.77, _p((0, 0, 397), 71.5, 288, hl=PLANT, fl=(228, -117, 603, 1), fr=(-292, 170, 652, 1))),
            (1.00, _p((0, 0, 400), 70, 360, hl=PLANT, fl=(260, 160, 620, 1), fr=(-260, 160, 620, 1))),
        ],
        tags=("powermove", "rotation"),
    ),
    Move(
        "Airflare",
        2.0,
        [
            (0.00, _p((0, 0, 470), 82, 0, hl=PLANT, fl=(220, 120, 760, 1), fr=(-220, 120, 790, 1))),
            (0.28, _p((0, 0, 476), 84, 110, hl=PLANT, fl=(260, -120, 820, 1), fr=(-200, 180, 810, 1))),
            (0.55, _p((0, 0, 480), 84, 220, hr=PLANT, fl=(200, -180, 780, 1), fr=(-260, 120, 820, 1))),
            (0.80, _p((0, 0, 474), 82, 310, hr=PLANT, fl=(240, 140, 740, 1), fr=(-220, 100, 740, 1))),
            (1.00, _p((0, 0, 470), 82, 360, hl=PLANT, fl=(220, 120, 760, 1), fr=(-220, 120, 790, 1))),
        ],
        tags=("powermove", "rotation", "airborne"),
    ),
)

BY_NAME = {m.name.lower(): m for m in MOVES}

# The default demo sequence, ordered by measured seam cost rather than by
# teaching order. Every adjacent pair was solved alone and its 24-frame blend
# read for peak mu and joint step; this order minimises the worse of the two
# against their gates (1.13, on Flare -> Chair). The next best is 1.21, and the
# library order is far behind.
COMBO: tuple[str, ...] = (
    "Toprock",
    "Drop",
    "Six-step",
    "Airflare",
    "Flare",
    "Chair freeze",
    "Windmill",
)


def get_move(name: str) -> Move:
    key = name.strip().lower().replace("_", "-").replace(" ", "-")
    for candidate, move in BY_NAME.items():
        if candidate.replace(" ", "-") == key:
            return move
    raise KeyError(f"unknown move: {name}. Known: {', '.join(m.name for m in MOVES)}")


def _smooth(t: float) -> float:
    return t * t * (3.0 - 2.0 * t)


def _lerp(a, b, w):
    return a * (1.0 - w) + b * w


_TARGET_FIELDS = {
    "hand_l": "l_hand",
    "hand_r": "r_hand",
    "foot_l": "l_ankle",
    "foot_r": "r_ankle",
}

# One scalar per authored degree of freedom: pelvis xyz, tilt, yaw, roll, and
# four (x, y, z, blend) targets. Interpolating the whole track at once is what
# keeps a plant from sliding while the pelvis moves.
_TRACK_WIDTH = 3 + 3 + 4 * 4


def _fill_target(target, anchor) -> np.ndarray:
    """Replace a NaN component with the anchor's coordinate before blending."""
    x, y, z, blend = target
    return np.array([anchor[0] if np.isnan(x) else x, anchor[1] if np.isnan(y) else y, z, blend])


def _key_tracks(move: Move) -> tuple[np.ndarray, np.ndarray]:
    """Return (key times, [K, _TRACK_WIDTH] track values)."""
    times = np.array([key[0] for key in move.keys], dtype=float)
    rows = []
    for _t, pose in move.keys:
        rows.append(
            np.concatenate(
                [
                    np.asarray(pose.pelvis, dtype=float),
                    [pose.tilt, pose.yaw, pose.roll],
                    _fill_target(pose.hand_l, anchor_for(pose, "l_hand")),
                    _fill_target(pose.hand_r, anchor_for(pose, "r_hand")),
                    _fill_target(pose.foot_l, anchor_for(pose, "l_ankle")),
                    _fill_target(pose.foot_r, anchor_for(pose, "r_ankle")),
                ]
            )
        )
    return times, np.stack(rows)


# Per-channel wrap period. Yaw is an angle that winds: Windmill, Flare and
# Airflare all run 0 -> 360, so its first and last values differ by a full turn
# while the pose they produce is identical. Everything else wraps only when the
# channel's own endpoints are equal.
_TRACK_PERIODS = np.array(
    [0.0, 0.0, 0.0, 0.0, 360.0, 0.0] + [0.0] * 16,
    dtype=float,
)


def _tangents(times: np.ndarray, values: np.ndarray) -> np.ndarray:
    """Catmull-Rom tangents, wrapped per channel when that channel is periodic.

    A move that returns to its first key is periodic, so the tangent at the
    seam must come from the key before it, not from a one-sided difference.
    Otherwise the loop pumps acceleration through a kink every cycle, which the
    solver reads as a force spike that no dancer produced.

    Periodicity is decided per channel, not for the whole track: a yaw ramp of
    0 -> 360 closes geometrically but is not a periodic value sequence, so it is
    wrapped by subtracting a full turn from the neighbour instead of by
    pretending its endpoints are equal.
    """
    n = len(times)
    if n < 2:
        return np.zeros_like(values)
    period = float(times[-1] - times[0])
    m = np.zeros_like(values)
    for c in range(values.shape[1]):
        col = values[:, c]
        wrap = _TRACK_PERIODS[c]
        if wrap <= 0.0:
            if abs(col[0] - col[-1]) > 1e-6 or period <= 0.0:
                wrap = 0.0
                loop = False
            else:
                loop = True
        else:
            loop = True

        def neighbour(i: int) -> tuple[float, float]:
            """Time and value one key away, wrapping when the channel loops."""
            if loop:
                j = (i - 1) % (n - 1)
                t = times[j]
                if i == 0:
                    t -= period
                v = col[j]
                if wrap > 0.0 and i == 0:
                    v -= np.floor((v - col[0]) / wrap + 0.5) * wrap
                return t, v
            j = max(i - 1, 0)
            return times[j], col[j]

        def forward(i: int) -> tuple[float, float]:
            if loop:
                j = (i + 1) % (n - 1)
                # Past the last distinct key the next one is key 0 of the next
                # cycle: without the period, span goes negative at the key
                # before the seam and the limiter zeroes a tangent that a
                # winding channel (yaw 0 -> 360) needs to keep spinning.
                wrapped = j == 0 or i == n - 1
                t = times[j] + (period if wrapped else 0.0)
                v = col[j]
                if wrap > 0.0 and wrapped:
                    v += np.floor((col[-1] - v) / wrap + 0.5) * wrap
                return t, v
            j = min(i + 1, n - 1)
            return times[j], col[j]

        for i in range(n):
            tm, vm = neighbour(i)
            ti, vi = times[i], col[i]
            tp, vp = forward(i)
            span = tp - tm
            m[i, c] = (vp - vm) / span if span > 1e-9 else 0.0

            # Fritsch-Carlson: cap the tangent at three times the neighbouring
            # secants. Plain Catmull-Rom overshoots on a channel that is bounded
            # — a blend above 1, a floor target below 0 — and `_pose_from_row`
            # clamps it flat, which puts a corner in the curve exactly at the
            # loop seam. Limiting keeps the segment inside its endpoints so the
            # clamp never fires and the seam stays C1.
            a = (vi - vm) / (ti - tm) if ti - tm > 1e-9 else 0.0
            b = (vp - vi) / (tp - ti) if tp - ti > 1e-9 else 0.0
            if a * b <= 0.0:
                m[i, c] = 0.0
            else:
                cap = 3.0 * min(abs(a), abs(b))
                m[i, c] = np.clip(m[i, c], -cap, cap)
    return m


def _pose_from_row(row: np.ndarray) -> Pose:
    def target(offset: int) -> tuple[float, float, float, float]:
        x, y, z, blend = row[offset : offset + 4]
        # A floor target cannot sink below the deck and a blend cannot leave
        # [0, 1]; spline overshoot is clamped here, once, in one place.
        return (float(x), float(y), float(max(z, 0.0)), float(np.clip(blend, 0.0, 1.0)))

    return Pose(
        pelvis=(float(row[0]), float(row[1]), float(row[2])),
        tilt=float(row[3]),
        yaw=float(row[4]),
        roll=float(row[5]),
        hand_l=target(6),
        hand_r=target(10),
        foot_l=target(14),
        foot_r=target(18),
    )


def _row_at(move: Move, u: float) -> np.ndarray:
    """Evaluate the move's key track at normalized time u, as a raw row.

    Keys are joined with a cubic Hermite fit (Catmull-Rom tangents) on every
    channel, so position and velocity are continuous across a key. Smoothstep
    per segment is C1 only inside a segment and stalls to zero velocity at every
    key, which reads as a stop-motion stutter and hides the acceleration that
    a real move carries through a plant.
    """
    u = float(np.clip(u, 0.0, 1.0))
    times, values = _key_tracks(move)
    if len(times) == 1:
        return values[0].copy()

    i = int(np.clip(np.searchsorted(times, u, side="right") - 1, 0, len(times) - 2))
    t0, t1 = float(times[i]), float(times[i + 1])
    h = t1 - t0
    s = 0.0 if h <= 0.0 else (u - t0) / h
    s2, s3 = s * s, s * s * s
    m = _tangents(times, values)
    return (
        (2.0 * s3 - 3.0 * s2 + 1.0) * values[i]
        + (s3 - 2.0 * s2 + s) * h * m[i]
        + (-2.0 * s3 + 3.0 * s2) * values[i + 1]
        + (s3 - s2) * h * m[i + 1]
    )


def sample_pose(move: Move, u: float) -> Pose:
    """Evaluate the move's key track at normalized time u in [0, 1]."""
    return _pose_from_row(_row_at(move, u))


def _seam_twist(
    first: dict, last: dict
) -> dict[str, float]:
    """Rotation each carried bend direction needs to land back on its start.

    Parallel transport is path-dependent: carry a pole around a closed cycle and
    it comes back rotated by the loop's holonomy. That is a real geometric
    effect, not a bug, but it means the last frame's elbow sits somewhere the
    first frame's does not. The rotation is measured here and spread back across
    the move, so the seam closes without flattening the interior motion.
    """
    out: dict[str, float] = {}
    for key, (axis_l, pole_l) in last.items():
        if key not in first:
            continue
        axis_0, pole_0 = first[key]
        a = _unit_axis(axis_0)
        if float(np.dot(a, _unit_axis(axis_l))) < 0.999:
            # The limb does not point the same way at both ends, so the move is
            # not cyclic for this chain and there is nothing to close.
            continue
        p0 = pole_0 - a * float(np.dot(pole_0, a))
        p1 = pole_l - a * float(np.dot(pole_l, a))
        n0, n1 = float(np.linalg.norm(p0)), float(np.linalg.norm(p1))
        if n0 < 1e-9 or n1 < 1e-9:
            continue
        p0, p1 = p0 / n0, p1 / n1
        angle = float(np.arctan2(np.dot(np.cross(p0, p1), a), np.dot(p0, p1)))
        if abs(angle) > 1e-9:
            out[key] = -angle
    return out


def _unit_axis(v: np.ndarray) -> np.ndarray:
    n = float(np.linalg.norm(v))
    return v / n if n > 1e-9 else np.array([0.0, 0.0, 1.0])


def _build_move(
    move: Move, height_mm: float, fps: float, twist_of=None, field: list | None = None
) -> tuple[np.ndarray, np.ndarray, dict, dict]:
    """One pass over the move. Returns (keypoints, reach, poles at 0, at last).

    `field`, when given, collects the carried bend directions after every
    frame, so a combo can adopt this move's own pole field instead of
    inheriting whatever the previous move left.
    """
    n = max(2, int(round(move.duration * fps)))
    frames = []
    reach = np.zeros(n)
    poles: dict[str, np.ndarray] = {}
    first: dict = {}
    for i in range(n):
        report: dict[str, tuple[float, float]] = {}
        pose = sample_pose(move, i / (n - 1))
        twist = twist_of(i, n) if twist_of is not None else None
        frames.append(build_keypoints(pose, height_mm, report, poles, twist))
        if i == 0:
            first = dict(poles)
        if field is not None:
            field.append(dict(poles))
        floor = [err for err, z in report.values() if z < 60.0]
        reach[i] = max(floor) if floor else 0.0
    return np.stack(frames), reach, first, dict(poles)


def _move_solution(
    move: Move, height_mm: float, fps: float = FPS
) -> tuple[np.ndarray, np.ndarray, list]:
    """Solve one move as it plays alone, and keep its per-frame pole field.

    Two passes. The first measures how far the carried pole state drifts around
    the cycle; the second replays the move with that drift spread evenly across
    the frames, so the last frame lands on the first frame's joint
    configuration. A move that genuinely does not close gets no twist and stays
    open, reported as open.
    """
    field: list = []
    probe, probe_reach, first, last = _build_move(move, height_mm, fps, field=field)
    twist = _seam_twist(first, last)
    if twist:

        def schedule(i: int, n: int) -> dict[str, float]:
            w = i / (n - 1)
            return {key: angle * w for key, angle in twist.items()}

        field = []
        probe, probe_reach, _, _ = _build_move(move, height_mm, fps, schedule, field=field)
    # The pole field is read off the poses, which the repair only translates,
    # so it is collected before the flight is made ballistic.
    probe, _ = ballistic_repair(probe, fps, contact_sets(probe))
    return probe, probe_reach, field


def build_move_keypoints(
    move: Move, height_mm: float, fps: float = FPS
) -> tuple[np.ndarray, np.ndarray]:
    """Return keypoints and the per-frame reach error of floor-planted targets."""
    return _move_solution(move, height_mm, fps)[:2]


def move_from_dict(data: dict) -> Move:
    """Build a Move from a plain dict (JSON-friendly, manual authoring)."""
    name = str(data.get("name", "Custom"))
    duration = float(data.get("duration", 2.0))
    if duration <= 0:
        raise ValueError("duration must be > 0")
    bpm = float(data.get("bpm", 120.0))
    tags = tuple(str(t) for t in data.get("tags", ("custom",)))
    keys = []
    for item in data.get("keys", []):
        u = float(item[0] if isinstance(item, (list, tuple)) else item["t"])
        raw = item[1] if isinstance(item, (list, tuple)) else item["pose"]
        keys.append((u, _pose_from_dict(raw)))
    if len(keys) < 2:
        raise ValueError("a move needs at least two keyframes")
    keys.sort(key=lambda k: k[0])
    return Move(name=name, duration=duration, keys=keys, bpm=bpm, tags=tags)


def _pose_from_dict(raw: dict | Pose) -> Pose:
    if isinstance(raw, Pose):
        return raw

    def vec3(v, default=(0.0, 0.0, 0.0)):
        if v is None:
            return tuple(float(x) for x in default)
        return (float(v[0]), float(v[1]), float(v[2]))

    def target(v, default=(0.0, 0.0, 0.0, 0.0)):
        if v is None:
            return tuple(float(x) for x in default)
        vals = list(v)
        while len(vals) < 4:
            vals.append(default[len(vals)])
        out = []
        for i, x in enumerate(vals[:4]):
            if x is None or (isinstance(x, str) and x.lower() == "nan"):
                out.append(float("nan") if i < 2 else float(default[i]))
            else:
                out.append(float(x))
        return tuple(out)

    return Pose(
        pelvis=vec3(raw.get("pelvis"), (0.0, 0.0, 900.0)),
        tilt=float(raw.get("tilt", 0.0)),
        yaw=float(raw.get("yaw", 0.0)),
        roll=float(raw.get("roll", 0.0)),
        hand_l=target(raw.get("hand_l"), (0.0, 0.0, 0.0, 0.0)),
        hand_r=target(raw.get("hand_r"), (0.0, 0.0, 0.0, 0.0)),
        foot_l=target(raw.get("foot_l"), (0.0, 0.0, 0.0, 0.0)),
        foot_r=target(raw.get("foot_r"), (0.0, 0.0, 0.0, 0.0)),
    )


def _jsonable(v):
    if isinstance(v, float) and np.isnan(v):
        return "nan"
    return v


def _pose_to_dict(pose: Pose) -> dict:
    return {
        "pelvis": [_jsonable(x) for x in pose.pelvis],
        "tilt": _jsonable(pose.tilt),
        "yaw": _jsonable(pose.yaw),
        "roll": _jsonable(pose.roll),
        "hand_l": [_jsonable(x) for x in pose.hand_l],
        "hand_r": [_jsonable(x) for x in pose.hand_r],
        "foot_l": [_jsonable(x) for x in pose.foot_l],
        "foot_r": [_jsonable(x) for x in pose.foot_r],
    }


def move_to_dict(move: Move) -> dict:
    return {
        "name": move.name,
        "duration": move.duration,
        "bpm": move.bpm,
        "tags": list(move.tags),
        "keys": [[u, _pose_to_dict(pose)] for u, pose in move.keys],
    }


def _min_reach(part: str) -> float:
    """Closest a limb can fold before its hinge reaches the anatomical stop."""
    if part == "hip":
        a, b, limit = SEG["thigh"], SEG["shank"], JOINT_LIMITS["knee"][1]
    else:
        a, b, limit = SEG["upper_arm"], SEG["forearm"] + SEG["hand"], JOINT_LIMITS["elbow"][1]
    interior = np.radians(180.0 - limit)  # flexion is measured from straight
    return float(np.sqrt(a * a + b * b - 2.0 * a * b * np.cos(interior)))


def _blend_rows(ra: np.ndarray, rb: np.ndarray, w: float) -> np.ndarray:
    """Cross-fade two track rows, keeping limb targets out of their own root.

    Everything is a straight lerp, except that a hand or foot target which
    would fold the limb past its hinge stop is pushed radially out from the
    shoulder or hip to the closest reach that stop allows. The straight path
    between an airborne foot and the floor can pass within a hand's width of
    the hip; the leg then folds shut and the knee's carried bend direction
    whips around, which reads as a foot snapping in one frame. Pushing out is
    continuous (the direction is the lerp's, never evaluated at zero length)
    and leaves every path that was already sane exactly as it was.
    """
    out = _lerp(ra, rb, w)

    def root(row: np.ndarray, part: str, sx: float) -> np.ndarray:
        r = rotation(row[4], row[3], row[5])
        local = np.array([sx * SEG[f"{part}_x"], 0.0, SEG[f"{part}_z"]])
        return np.asarray(row[0:3], dtype=float) + r @ local

    for off, part, sx in (
        (6, "shoulder", 1.0),
        (10, "shoulder", -1.0),
        (14, "hip", 1.0),
        (18, "hip", -1.0),
    ):
        ra_root, rb_root = root(ra, part, sx), root(rb, part, sx)
        va = np.asarray(ra[off : off + 3], dtype=float) - ra_root
        vb = np.asarray(rb[off : off + 3], dtype=float) - rb_root
        da, db = float(np.linalg.norm(va)), float(np.linalg.norm(vb))
        v = va * (1.0 - w) + vb * w
        d = float(np.linalg.norm(v))
        floor = min(da, db, _min_reach(part))
        if d < floor and d > 1e-9:
            base = ra_root * (1.0 - w) + rb_root * w
            out[off : off + 3] = base + v / d * floor
    return out


def build_combo_keypoints(
    moves: list[Move], height_mm: float, fps: float = FPS, blend_frames: int = 24
) -> tuple[np.ndarray, np.ndarray]:
    """Concatenate moves, cross-fading their *intentions* at each seam.

    Averaging joint positions between two moves is not a body: the midpoint of
    two configurations is shorter than either, and a combo built that way bent a
    shank to 213 mm of its 410. The seam therefore blends the authored track —
    pelvis, tilt, yaw, and where each hand and foot is reaching — and every frame
    is solved through the same IK as the rest of the library, so bones keep their
    length all the way through the join.

    Limb targets blend around their root (shoulder or hip), not in a straight
    line: a foot going from high in the air to the floor passes within a hand's
    width of its own hip on the straight path, folding the leg shut and whipping
    the knee a half turn as the pole's carrying rotation degenerates. Swinging
    the direction and lerping the reach keeps the limb at a sane distance the
    whole way.

    Yaw is blended the short way round, otherwise a move ending at 350 deg would
    spin a long way back to reach a next move starting at 5.
    """
    if len(moves) == 1:
        # A single move is a cycle, not a join: it keeps its seam-closing twist.
        return build_move_keypoints(moves[0], height_mm, fps)

    blocks = []
    for move in moves:
        n = max(2, int(round(move.duration * fps)))
        blocks.append(np.stack([_row_at(move, i / (n - 1)) for i in range(n)]))

    # Each move's own carried bend directions, solved alone. A pole carried
    # across a seam never returns to the next move's field on its own: parallel
    # transport preserves the angle between poles, so a 97 deg mismatch at the
    # seam stays 97 deg for the rest of the block, folding the knee to the
    # wrong side of the leg. The seam window hands over to the move's field.
    fields = [None] + [_move_solution(move, height_mm, fps)[2] for move in moves[1:]]

    rows = blocks[0]
    handoff: dict[int, tuple[int, int, float]] = {}
    for k, block in enumerate(blocks[1:], start=1):
        n = min(blend_frames, len(rows), len(block))
        # Shift the whole block onto the same turn of the yaw dial, not just the
        # blended part of it: shifting only the window leaves a full-turn jump
        # where the window ends, and the solver reads that as a whip the dancer
        # never made.
        block = block.copy()
        block[:, 4] += 360.0 * round((rows[len(rows) - n, 4] - block[0, 4]) / 360.0)
        for i in range(n):
            j = len(rows) - n + i
            w = _smooth((i + 1) / (n + 1))
            rows[j] = _blend_rows(rows[j], block[i], w)
            handoff[j] = (k, i, w)
        rows = np.concatenate([rows, block[n:]], axis=0)

    frames = []
    reach = np.zeros(len(rows))
    poles: dict[str, np.ndarray] = {}
    for i, row in enumerate(rows):
        report: dict[str, tuple[float, float]] = {}
        frames.append(build_keypoints(_pose_from_row(row), height_mm, report, poles))
        if i in handoff:
            k, li, w = handoff[i]
            field = fields[k][li]
            for key, (axis, pole) in poles.items():
                if key in field:
                    poles[key] = (axis, slerp(pole, field[key][1], w))
        floor = [err for err, z in report.values() if z < 60.0]
        reach[i] = max(floor) if floor else 0.0
    # A blend between two moves can lift every contact off the deck, so the
    # joined motion is repaired as a whole, not only its blocks.
    kp = np.stack(frames)
    frames, _ = ballistic_repair(kp, fps, contact_sets(kp))
    return frames, reach
