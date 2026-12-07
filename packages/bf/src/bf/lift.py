"""Constrained 2D -> 3D lift: BRACE pixels become a rig-shaped trajectory.

The image plane is world X/Z (+Z up, the record's frame); depth is Y. Every
bone keeps the rig's nominal length, every observed joint keeps its pixel
position, and depth is what is left over: a limb seen shorter than it is must
be pointing at or away from the camera, and the sign is carried frame to frame
so the depth does not flip.

Two passes:
1. a tree placement that resolves depth per bone from foreshortening,
2. a position-based projection that enforces all 24 bone lengths and
   re-pins the observations.

The honest limits: BRACE is 2D, so depth sign is a continuity choice, not a
measurement; fps and body mass are inputs, not read from the data; and the
scale is fitted from bone lengths, not from a calibration object.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import rig
from .rig import BASE_HEIGHT_MM, BONES, IDX, N, JOINTS, Pose, build_keypoints

# The tree used to resolve depth. `@shoulder_mid` is virtual: it exists only to
# give the torso one measured axis, because the rig's chest is 40 mm below the
# shoulder line and pinning it to the shoulders would bend the spine.
TREE = (
    ("pelvis", "l_hip"),
    ("pelvis", "r_hip"),
    ("l_hip", "l_knee"),
    ("l_knee", "l_ankle"),
    ("r_hip", "r_knee"),
    ("r_knee", "r_ankle"),
    ("pelvis", "@shoulder_mid"),
    ("@shoulder_mid", "l_shoulder"),
    ("l_shoulder", "l_elbow"),
    ("l_elbow", "l_wrist"),
    ("@shoulder_mid", "r_shoulder"),
    ("r_shoulder", "r_elbow"),
    ("r_elbow", "r_wrist"),
    ("@shoulder_mid", "head"),
)
# Long, usually visible bones: their px/mm ratio is the scale estimate.
SCALE_EDGES = (
    ("l_shoulder", "l_elbow"),
    ("l_elbow", "l_wrist"),
    ("r_shoulder", "r_elbow"),
    ("r_elbow", "r_wrist"),
    ("l_hip", "l_knee"),
    ("l_knee", "l_ankle"),
    ("r_hip", "r_knee"),
    ("r_knee", "r_ankle"),
)


@dataclass
class LiftResult:
    keypoints: np.ndarray  # (T,25,3) mm, +Z up, deck at z = 0
    scale_mm_per_px: float
    bone_error_mm: float  # worst |bone - nominal| after projection
    reprojection_mm: float  # worst pinned-joint error, in mm
    clamped: int  # bone-frames whose 2D span exceeded the bone length

    def summary(self) -> str:
        return (
            f"scale {self.scale_mm_per_px:.3f} mm/px · bone {self.bone_error_mm:.1f} mm · "
            f"2D {self.reprojection_mm:.1f} mm · clamped {self.clamped}"
        )


def _neutral(height_mm: float = BASE_HEIGHT_MM) -> dict[str, np.ndarray]:
    kp = build_keypoints(Pose(pelvis=(0.0, 0.0, rig.BASE_PELVIS_Z)), height_mm)
    out = {name: kp[IDX[name]].copy() for name in JOINTS}
    out["@shoulder_mid"] = (out["l_shoulder"] + out["r_shoulder"]) / 2.0
    return out


def _lengths(height_mm: float = BASE_HEIGHT_MM) -> dict[tuple[str, str], float]:
    p = _neutral(height_mm)
    out = {(a, b): float(np.linalg.norm(p[b] - p[a])) for a, b in BONES}
    out.update({(a, b): float(np.linalg.norm(p[b] - p[a])) for a, b in TREE})
    return out


def _interp(points: np.ndarray) -> np.ndarray:
    """Fill NaNs across time per joint; joints never seen stay NaN."""
    out = points.copy()
    t = out.shape[0]
    x = np.arange(t)
    for j in range(out.shape[1]):
        for c in range(out.shape[2]):
            col = out[:, j, c]
            ok = ~np.isnan(col)
            if ok.sum() >= 2:
                out[:, j, c] = np.interp(x, x[ok], col[ok])
    return out


def despike(points: np.ndarray, window: int = 5, k: float = 4.0) -> np.ndarray:
    """Hampel filter: replace a point that jumps away from its local median.

    A pose detector loses a limb for one frame; that is not a 300 mm motion and
    must not become one after lifting. Only deviations beyond k robust sigmas
    are replaced, so genuine fast motion survives.
    """
    out = points.copy()
    half = window // 2
    t = out.shape[0]
    for j in range(out.shape[1]):
        for c in range(out.shape[2]):
            col = out[:, j, c]
            if np.isnan(col).all():
                continue
            for i in range(t):
                lo, hi = max(0, i - half), min(t, i + half + 1)
                win = col[lo:hi]
                win = win[~np.isnan(win)]
                if len(win) < 3:
                    continue
                m = float(np.median(win))
                mad = float(np.median(np.abs(win - m))) * 1.4826
                if mad > 0 and abs(col[i] - m) > k * mad and not np.isnan(col[i]):
                    out[i, j, c] = m
    return out


def estimate_scale(points: np.ndarray, height_mm: float = BASE_HEIGHT_MM, q: float = 0.9) -> float:
    """mm per pixel, from the ratio of pixel span to nominal bone length.

    The q-th percentile is used because a bone seen fully face-on is the honest
    case; a bone pointing at the camera is shorter on screen and must not make
    the whole body bigger.
    """
    lengths = _lengths(height_mm)
    ratios = []
    for a, b in SCALE_EDGES:
        pa, pb = points[:, IDX[a]], points[:, IDX[b]]
        ok = ~np.isnan(pa[:, 0]) & ~np.isnan(pb[:, 0])
        if ok.any():
            ratios.append(np.linalg.norm(pa[ok] - pb[ok], axis=1) / lengths[(a, b)])
    # pelvis -> shoulder midpoint, from the two shoulders.
    sh = (points[:, IDX["l_shoulder"]] + points[:, IDX["r_shoulder"]]) / 2.0
    pe = points[:, IDX["pelvis"]]
    ok = ~np.isnan(sh[:, 0]) & ~np.isnan(pe[:, 0])
    if ok.any():
        ratios.append(np.linalg.norm(sh[ok] - pe[ok], axis=1) / lengths[("pelvis", "@shoulder_mid")])
    if not ratios:
        raise ValueError("no observed bone to fit a scale from")
    # px per mm -> mm per px: the q-th percentile bone is taken as face-on.
    return 1.0 / float(np.quantile(np.concatenate(ratios), q))


def _place_tree(x: np.ndarray, obs: np.ndarray, lengths: dict, prev_dy: dict) -> np.ndarray:
    """Resolve depth along the tree. `obs` is world x,z with NaN where unseen."""
    pos = {name: x[IDX[name]].copy() for name in JOINTS}
    pos["@shoulder_mid"] = (pos["l_shoulder"] + pos["r_shoulder"]) / 2.0
    for parent, child in TREE:
        if child == "@shoulder_mid":
            if np.isnan(obs[[IDX["l_shoulder"], IDX["r_shoulder"]], 0]).any():
                continue
            cx, cz = obs[[IDX["l_shoulder"], IDX["r_shoulder"]], :2].mean(axis=0)
        else:
            j = IDX[child]
            if np.isnan(obs[j, 0]):
                continue
            cx, cz = obs[j]
        p = pos[parent]
        dx, dz = cx - p[0], cz - p[2]
        d2 = float(np.hypot(dx, dz))
        length = lengths[(parent, child)]
        if d2 > length:  # noise, or a wrong scale: keep the bone honest
            k = length / d2
            cx, cz = p[0] + dx * k, p[2] + dz * k
            d2 = length
        dy = float(np.sqrt(max(0.0, length * length - d2 * d2)))
        prev = prev_dy.get((parent, child), 0.0)
        sign = -1.0 if abs(-dy - prev) < abs(dy - prev) else 1.0
        prev_dy[(parent, child)] = sign * dy
        q = np.array([cx, p[1] + sign * dy, cz])
        if child == "@shoulder_mid":
            pos["@shoulder_mid"] = q
        else:
            pos[child] = q
    return np.stack([pos[name] for name in JOINTS])


def _project(x: np.ndarray, obs: np.ndarray, lengths: dict, iterations: int = 400) -> np.ndarray:
    """Position-based pass over the whole sequence: exact bone lengths, pinned
    observations. Vectorised over time so the iteration count is cheap."""
    pinned = ~np.isnan(obs[:, :, 0])
    x = x.copy()
    for _ in range(iterations):
        for a, b in BONES:
            ia, ib = IDX[a], IDX[b]
            d = x[:, ib] - x[:, ia]
            n = np.linalg.norm(d, axis=1)
            safe = n > 1e-9
            corr = np.zeros_like(d)
            corr[safe] = ((n[safe] - lengths[(a, b)]) / n[safe])[:, None] * d[safe]
            wa = 0.25 if a == "pelvis" else 1.0
            wb = 0.25 if b == "pelvis" else 1.0
            x[:, ia] += corr * (wa / (wa + wb))
            x[:, ib] -= corr * (wb / (wa + wb))
        x[:, :, 0] = np.where(pinned, obs[:, :, 0], x[:, :, 0])
        x[:, :, 2] = np.where(pinned, obs[:, :, 1], x[:, :, 2])
    return x


def lift(
    points: np.ndarray,
    height_mm: float = BASE_HEIGHT_MM,
    scale: float | None = None,
    iterations: int = 400,
    quantile: float = 0.9,
    spike_window: int = 0,
) -> LiftResult:
    """Lift (T,25,2) pixel observations into (T,25,3) millimetres."""
    if spike_window:
        points = despike(points, window=spike_window)
    points = _interp(np.asarray(points, dtype=np.float64))
    seen = ~np.isnan(points[:, :, 0])
    if not seen[:, IDX["pelvis"]].any():
        raise ValueError("pelvis is never observed")
    s = float(scale) if scale else estimate_scale(points, height_mm, q=quantile)

    # Image -> world: u right is +X, v down is -Z. Centre on the median pelvis.
    pe = points[:, IDX["pelvis"]]
    u0, v0 = np.nanmedian(pe[:, 0]), np.nanmedian(pe[:, 1])
    obs = np.stack([(points[:, :, 0] - u0) * s, (v0 - points[:, :, 1]) * s], axis=2)
    obs[~seen] = np.nan

    neutral = np.stack([_neutral(height_mm)[name] for name in JOINTS])
    lengths = _lengths(height_mm)
    frames = points.shape[0]
    raw = np.empty((frames, N, 3))
    prev_dy: dict = {}
    prev = None
    for t in range(frames):
        x = neutral.copy() if prev is None else prev.copy()
        if not np.isnan(obs[t, IDX["pelvis"], 0]):
            shift = np.array([obs[t, IDX["pelvis"], 0] - x[IDX["pelvis"], 0], 0.0,
                              obs[t, IDX["pelvis"], 1] - x[IDX["pelvis"], 2]])
            x += shift
        raw[t] = _place_tree(x, obs[t], lengths, prev_dy)
        prev = raw[t]
    out = _project(raw, obs, lengths, iterations)
    out[:, :, 1] -= out[:, IDX["pelvis"], 1][:, None]  # depth relative to the pelvis

    # Measure what the result claims, before the world is re-centred: the
    # shift below is a choice of origin, not an error.
    nominal = {(a, b): lengths[(a, b)] for a, b in BONES}
    bone_error = 0.0
    for a, b in BONES:
        bone_error = max(bone_error, float(np.abs(np.linalg.norm(out[:, IDX[b]] - out[:, IDX[a]], axis=1) - nominal[(a, b)]).max()))
    pin = ~np.isnan(obs[:, :, 0])
    reproj = 0.0
    if pin.any():
        reproj = float(np.abs(out[pin][:, [0, 2]] - obs[pin]).max())
    # Bones whose observed 2D span already exceeded their length: depth cannot fix them.
    clamped = 0
    for a, b in BONES:
        d2 = np.linalg.norm(obs[:, IDX[a]] - obs[:, IDX[b]], axis=1)
        clamped += int(np.nansum(d2 > nominal[(a, b)] + 1e-6))

    # The deck: the lowest contact surface over the segment defines z = 0.
    contacts = rig.CONTACT_IDX
    radius = rig.CONTACT_RADIUS
    floor = float(np.min(out[:, contacts, 2] - radius))
    out[:, :, 2] -= floor
    # Over the deck: centre on where the body actually loads it.
    out[:, :, 0] -= float(np.median(out[:, contacts, 0]))
    out[:, :, 1] -= float(np.median(out[:, contacts, 1]))
    return LiftResult(out, s, bone_error, reproj, clamped)
