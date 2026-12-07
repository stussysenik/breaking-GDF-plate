"""Exact-ground-truth bench for the 2D -> 3D lift.

`bf.bench` scores a lifted BRACE clip on what can be checked without knowing the
answer: bone lengths, joint steps, support, friction. That is necessary and it
is not sufficient, because BRACE has no 3D pose. A lifter can return a body that
reprojects perfectly, keeps every bone exact and is 600 mm wrong in depth, and
`bf.bench` cannot see it.

This module supplies the missing half. It takes a body whose 3D pose is known —
an authored move, or any `motion-1` file — projects it through a stated pinhole
camera at a stated elevation, azimuth, focal length, distance, noise and
dropout, and measures the lifted body against the pose that generated the
pixels. Nothing here is a claim about a real dancer: it is a ruler for the
geometry, and its tolerances are stated in millimetres and in percent of
stature.

The camera is `bf.solve`'s own model (`K`, world->camera `R`, centre `t`, Z up,
`v` down, divide by `-z`), so a benchmark result is directly comparable with
what the workbench draws.

Metrics, all after removing each frame's root translation (the world origin is
a gauge choice; the pose is not):

    mpjpe_mm      mean joint error vs ground truth, mm and % of stature
    depth_mae_mm  error along the camera's optical axis (the ambiguous axis)
    depth_sign    fraction of bones whose front/back order survives
    jitter        worst one-frame joint step, prediction / ground truth
    bone_mm       worst bone-length error of the lift
    reproj_mm     worst observed-joint 2D error of the lift

`feasibility` is the other half of the diagnosis: given only 2D pixels and the
rig's bone lengths, it reports the largest mm/px scale any rigid body could
have and how much that bound disagrees across bones. If the bound disagrees,
the 2D input is not one rigid body at one camera, and no lifter can be right.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from . import rig
from .lift import LiftResult, lift, stature_px
from .solve import look_at, project


@dataclass(frozen=True)
class CameraSpec:
    """A virtual camera. `elevation` is degrees above the horizontal."""

    elevation_deg: float = 0.0
    azimuth_deg: float = 0.0
    distance_mm: float = 9000.0
    f_px: float = 1400.0
    width: int = 1920
    height: int = 1080
    target_mm: tuple[float, float, float] = (0.0, 0.0, 900.0)

    def block(self) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """(K, R, centre) in `bf.solve`'s convention."""
        az = np.deg2rad(self.azimuth_deg)
        el = np.deg2rad(self.elevation_deg)
        direction = np.array(
            [np.sin(az) * np.cos(el), -np.cos(az) * np.cos(el), np.sin(el)]
        )
        target = np.asarray(self.target_mm, dtype=float)
        centre = target + direction * self.distance_mm
        K = np.array(
            [
                [self.f_px, 0.0, self.width / 2.0],
                [0.0, self.f_px, self.height / 2.0],
                [0.0, 0.0, 1.0],
            ]
        )
        return K, look_at(centre, target), centre


# Joints a COCO-17 detector can speak to, plus the hip midpoint the reader
# derives from the two hips. The heel and toe are NOT observed: the lift has to
# build them from the foot, exactly as it does on a real clip.
COCO_VISIBLE = (
    "pelvis",
    "head",
    "l_shoulder",
    "r_shoulder",
    "l_elbow",
    "r_elbow",
    "l_wrist",
    "r_wrist",
    "l_hip",
    "r_hip",
    "l_knee",
    "r_knee",
    "l_ankle",
    "r_ankle",
)


def render(
    keypoints_mm: np.ndarray,
    camera: CameraSpec,
    *,
    noise_px: float = 0.0,
    dropout: float = 0.0,
    observed: tuple[str, ...] = COCO_VISIBLE,
    seed: int = 0,
) -> tuple[np.ndarray, np.ndarray]:
    """Project a known 3D body into (T,25,2) pixels, the shape `lift` eats.

    Unobserved joints are NaN, not filled: a lifter allowed to see the ground
    truth would score itself. `dropout` removes a random fraction of the
    observed joints per frame, which is what a broadcast detector does.
    """
    kp = np.asarray(keypoints_mm, dtype=np.float64)
    K, R, centre = camera.block()
    pixels, depth = project(K, R, centre, kp)
    if (depth <= 0.0).any():
        raise ValueError("a ground-truth joint is behind the camera; move it out")
    # `bf.lift` reads the image as u-right = +world-X. A pinhole camera on the
    # subject's +Y side has u-right = -X (forward x up), so the raw projection
    # is a left-right mirror of the body the lifter assumes, and grading
    # against it doubles every error: Toprock 16.7 % of stature as rendered,
    # 6.3 % once u is flipped about the principal point. The bench speaks the
    # lifter's convention; the depth axis and the camera geometry are untouched.
    pixels[..., 0] = 2.0 * K[0, 2] - pixels[..., 0]

    out = np.full(pixels.shape, np.nan)
    mask = np.array([name in observed for name in rig.JOINTS])
    out[:, mask] = pixels[:, mask]

    rng = np.random.default_rng(seed)
    if noise_px > 0.0:
        out[:, mask] += rng.normal(0.0, noise_px, size=(kp.shape[0], int(mask.sum()), 2))
    if dropout > 0.0:
        drop = rng.random((kp.shape[0], int(mask.sum()))) < dropout
        out[:, mask] = np.where(drop[..., None], np.nan, out[:, mask])
    return out, mask


def _root_aligned(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """a - b after removing each frame's pelvis."""
    ra = a - a[:, rig.IDX["pelvis"]][:, None, :]
    rb = b - b[:, rig.IDX["pelvis"]][:, None, :]
    return ra - rb


def metrics(
    predicted_mm: np.ndarray,
    truth_mm: np.ndarray,
    *,
    camera: CameraSpec,
    observed: np.ndarray | None = None,
    lift_result: LiftResult | None = None,
    height_mm: float = rig.BASE_HEIGHT_MM,
) -> dict:
    """Compare a lifted body with the body that produced its pixels."""
    pred = np.asarray(predicted_mm, dtype=np.float64)
    true = np.asarray(truth_mm, dtype=np.float64)
    if pred.shape != true.shape:
        raise ValueError(f"predicted {pred.shape} vs truth {true.shape}")
    err = _root_aligned(pred, true)

    # The optical axis is the ambiguous direction. With one camera, motion along
    # it is what a 2D projection cannot see; that is the error this bench exists
    # to expose, so it is measured on its own, not buried in the mean.
    _K, R, _c = camera.block()
    back = R[2]
    back = back / np.linalg.norm(back)
    depth_err = (err * back[None, None, :]).sum(axis=2)

    pairs = [pair for pair in rig.BONES if pair[1] not in ("l_hip", "r_hip")]
    sign_hits, sign_total = 0, 0
    for parent, child in pairs:
        dp = (pred[:, rig.IDX[child]] - pred[:, rig.IDX[parent]]) @ back
        dt = (true[:, rig.IDX[child]] - true[:, rig.IDX[parent]]) @ back
        live = np.abs(dt) > 20.0
        sign_hits += int((np.sign(dp[live]) == np.sign(dt[live])).sum())
        sign_total += int(live.sum())

    def steps(kp: np.ndarray) -> float:
        return float(np.linalg.norm(np.diff(kp, axis=0), axis=2).max())

    norm = np.linalg.norm(err, axis=2)
    out = {
        "frames": int(len(pred)),
        "mpjpe_mm": float(norm.mean()),
        "mpjpe_pct": float(norm.mean() / height_mm * 100.0),
        # A mean over 25 joints dilutes one limb that is 300 mm wrong. Report
        # the worst joint too: that is the elbow a viewer sees.
        "worst_joint_mm": float(norm.max()),
        "depth_mae_mm": float(np.abs(depth_err).mean()),
        "depth_worst_mm": float(np.abs(depth_err).max()),
        "depth_sign": float(sign_hits / sign_total) if sign_total else float("nan"),
        "jitter": steps(pred) / steps(true) if steps(true) > 1e-9 else float("nan"),
        "bone_mm": float(lift_result.bone_error_mm) if lift_result else float("nan"),
        "reproj_mm": float(lift_result.reprojection_mm) if lift_result else float("nan"),
        "clamped": int(lift_result.clamped) if lift_result else 0,
    }
    if observed is not None:
        out["mpjpe_observed_mm"] = float(
            np.linalg.norm(err[:, observed], axis=2).mean()
        )
    return out


@dataclass
class Trial:
    name: str
    camera: CameraSpec
    result: LiftResult
    numbers: dict = field(default_factory=dict)

    def line(self) -> str:
        n = self.numbers
        return (
            f"{self.name:<12} el {self.camera.elevation_deg:4.0f}° "
            f"az {self.camera.azimuth_deg:4.0f}° "
            f"MPJPE {n['mpjpe_mm']:7.1f} mm {n['mpjpe_pct']:5.1f}% "
            f"worst {n['worst_joint_mm']:6.1f} "
            f"depth {n['depth_mae_mm']:6.1f} mm "
            f"sign {n['depth_sign']:4.2f} "
            f"jitter {n['jitter']:5.2f}× "
            f"scale {n['scale_ratio']:4.2f}× "
            f"bone {n['bone_mm']:5.1f} mm"
        )


def trial(
    keypoints_mm: np.ndarray,
    name: str,
    camera: CameraSpec,
    *,
    height_mm: float = rig.BASE_HEIGHT_MM,
    noise_px: float = 0.0,
    dropout: float = 0.0,
    seed: int = 0,
    lift_kwargs: dict | None = None,
    solver: str = "tree",
) -> Trial:
    """Project known 3D, lift it back, and measure the difference.

    `solver` selects the lifter under test: `tree` is the shipped one, and
    `trajectory` is `bf.lift3d` (P1, measured and not promoted - see its
    module docstring for why). The bench outside this argument is immutable.
    """
    pixels, observed = render(
        keypoints_mm, camera, noise_px=noise_px, dropout=dropout, seed=seed
    )
    kw = dict(lift_kwargs or {})
    if solver == "trajectory":
        from .lift3d import lift_trajectory as runner

        res = runner(pixels, height_mm=height_mm, **kw)
    elif solver == "tree":
        res = lift(pixels, height_mm=height_mm, **kw)
    else:
        raise ValueError(f"unknown lifter {solver!r}; expected 'tree' or 'trajectory'")
    numbers = metrics(
        res.keypoints,
        keypoints_mm,
        camera=camera,
        observed=observed,
        lift_result=res,
        height_mm=height_mm,
    )
    # What the lift thought a pixel was worth, against what it was. A lifter
    # whose scale is wrong cannot be right in depth even with perfect pixels.
    true_scale = camera.distance_mm / camera.f_px
    numbers["scale_ratio"] = res.scale_mm_per_px / true_scale
    return Trial(name, camera, res, numbers)


def feasibility(
    points_px: np.ndarray,
    height_mm: float = rig.BASE_HEIGHT_MM,
    q: float = 1.0,
) -> dict:
    """What a rigid body says about the scale, from 2D alone.

    For every bone, the largest pixel length it ever shows is a lower bound on
    its pixel length and therefore an upper bound `nominal_mm / max_px` on mm
    per pixel. A rigid body seen by one camera obeys every one of those bounds
    at the same scale. Their spread is the honest measure of how far the 2D
    keypoints are from one body at one scale — before any lifter runs.

    Returns the admissible scale, the per-bone bounds' spread, and how many
    bone-frames would be clamped by a skeleton that keeps its lengths.
    """
    pts = np.asarray(points_px, dtype=np.float64)
    neutral = rig.build_keypoints(
        rig.Pose(pelvis=(0.0, 0.0, rig.BASE_PELVIS_Z)), height_mm=height_mm
    )
    bounds = {}
    for a, b in rig.BONES:
        pa, pb = pts[:, rig.IDX[a]], pts[:, rig.IDX[b]]
        ok = ~np.isnan(pa[:, 0]) & ~np.isnan(pb[:, 0])
        if not ok.any():
            continue
        nominal = float(np.linalg.norm(neutral[rig.IDX[b]] - neutral[rig.IDX[a]]))
        length_px = np.linalg.norm(pa[ok] - pb[ok], axis=1)
        # `q` below 1 makes the bound robust to one bad detection, which is
        # what a real detector produces; `q=1` is the strict geometric bound.
        longest = float(np.quantile(length_px, q))
        if longest > 0.0:
            bounds[(a, b)] = nominal / longest
    if not bounds:
        raise ValueError("no bone is observed in both endpoints")
    values = np.array(list(bounds.values()))
    admissible = float(values.min())
    # A bone is only fully face-on in some frame; until then its own bound is
    # loose. This ratio is therefore a statement about coverage (how much of
    # the skeleton the clip ever showed flat to the camera), not about the 2D
    # being wrong; it approaches 1 as the clip shows every bone face-on.
    spread = float(np.percentile(values, 90) / max(np.percentile(values, 10), 1e-9))
    return {
        "admissible_mm_per_px": admissible,
        "body_scale": admissible * stature_px(pts) / height_mm,
        "foreshortening_spread_p90_p10": spread,
        "bones": len(bounds),
    }
