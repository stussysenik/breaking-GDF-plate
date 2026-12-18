"""The mv-bundle-1 writer: paired views, one relative pose per instant, residuals.

A *take* is one npz (see `read_take`) and a bundle is its JSON form: `T_AB` and
`K` written row-major, joints per view, and the pixel Sampson residual of every
joint recomputed here from the pose stored beside it. The residual is the
product, so it is never copied from an experiment: `recompute_residuals` reads
a finished bundle back and must reproduce every stored number.

Two views cannot fix scale, so the world frame is named: the default take is
view A with a unit baseline, metric only after the rig fit scales it.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .geometry import epipolar_residual

MIN_VISIBILITY = 0.5
FORMAT = "mv-bundle-1"


@dataclass(frozen=True)
class Take:
    """Everything one bundle needs, already paired by instant.

    ``R``/``tvec`` are B-from-A (x_B = R x_A + t), the convention of
    ``geometry.epipolar_residual``. ``tvec`` may carry any nonzero scale: the
    Sampson distance is scale-free, and the bundle stores it unchanged.
    """

    take_A: str
    take_B: str
    fps: float
    d: np.ndarray  # (N,) seconds, B time = A time - d
    K_A: np.ndarray  # (3, 3) pixels
    K_B: np.ndarray
    t: np.ndarray  # (N,) seconds
    R: np.ndarray  # (N, 3, 3)
    tvec: np.ndarray  # (N, 3)
    xy_A: np.ndarray  # (N, J, 2) pixels
    xy_B: np.ndarray
    vis_A: np.ndarray  # (N, J)
    vis_B: np.ndarray
    room: np.ndarray | None = None  # (N, M, 3) view-A points
    joint_names: tuple[str, ...] | None = None
    source: str | None = None
    world_frame: str | None = None


def _str(z, key, default=None):
    if key not in z.files:
        return default
    v = z[key]
    return str(v.item()) if v.ndim == 0 else str(v)


def read_take(path) -> Take:
    """Load and check a take npz; a mismatch is refused, never broadcast."""
    z = np.load(str(path))
    take_A, take_B = _str(z, "take_A"), _str(z, "take_B")
    if not take_A or not take_B:
        raise ValueError("take npz must name take_A and take_B")
    fps = float(z["fps"])
    if not fps > 0:
        raise ValueError(f"fps must be positive, got {fps}")
    K_A, K_B = np.asarray(z["K_A"], float), np.asarray(z["K_B"], float)
    for name, K in (("K_A", K_A), ("K_B", K_B)):
        if K.shape != (3, 3):
            raise ValueError(f"{name} must be 3x3, got {K.shape}")
    t = np.asarray(z["t"], float).ravel()
    n = len(t)
    R, tvec = np.asarray(z["R"], float), np.asarray(z["tvec"], float)
    xy_A, xy_B = np.asarray(z["xy_A"], float), np.asarray(z["xy_B"], float)
    vis_A, vis_B = np.asarray(z["vis_A"], float), np.asarray(z["vis_B"], float)
    for name, a, shape in (
        ("R", R, (n, 3, 3)),
        ("tvec", tvec, (n, 3)),
        ("xy_A", xy_A, None),
        ("xy_B", xy_B, None),
        ("vis_A", vis_A, None),
        ("vis_B", vis_B, None),
    ):
        if (shape is not None and a.shape != shape) or a.shape[0] != n:
            raise ValueError(f"{name} must be {shape or f'({n}, ...)'}, got {a.shape}")
    if xy_A.ndim != 3 or xy_A.shape[2] != 2 or xy_B.shape != xy_A.shape:
        raise ValueError(f"xy_A {xy_A.shape} and xy_B {xy_B.shape} must both be (N, J, 2) with one J")
    if vis_A.shape != xy_A.shape[:2] or vis_B.shape != xy_A.shape[:2]:
        raise ValueError("visibility must be (N, J), one row per joint")
    d = np.asarray(z["d"], float).ravel()
    if d.size == 1:
        d = np.full(n, float(d[0]))
    if d.shape != (n,):
        raise ValueError(f"d must be a scalar or (N,), got {d.shape}")
    room = np.asarray(z["room"], float) if "room" in z.files else None
    if room is not None and (room.ndim != 3 or room.shape[0] != n or room.shape[2] != 3):
        raise ValueError(f"room must be (N, M, 3), got {room.shape}")
    names = tuple(str(s) for s in z["joint_names"]) if "joint_names" in z.files else None
    if names is not None and len(names) != xy_A.shape[1]:
        raise ValueError(f"joint_names has {len(names)} names but poses have {xy_A.shape[1]} joints")
    return Take(
        take_A=take_A,
        take_B=take_B,
        fps=fps,
        d=d,
        K_A=K_A,
        K_B=K_B,
        t=t,
        R=R,
        tvec=tvec,
        xy_A=xy_A,
        xy_B=xy_B,
        vis_A=vis_A,
        vis_B=vis_B,
        room=room,
        joint_names=names,
        source=_str(z, "source"),
        world_frame=_str(z, "world_frame"),
    )


def T_AB(R, tvec) -> np.ndarray:
    """Row-major 4x4 from rotation and translation, B from A."""
    T = np.eye(4)
    T[:3, :3] = R
    T[:3, 3] = tvec
    return T


def residual_px(K_A, K_B, T, x_A, x_B) -> float | None:
    """Pixel Sampson distance; None when the pair is degenerate (epipole)."""
    r2 = epipolar_residual(K_A, K_B, T[:3, :3], T[:3, 3], x_A, x_B)
    return float(np.sqrt(r2)) if np.isfinite(r2) and r2 >= 0 else None


def _visible(vis, xy) -> bool:
    return bool(vis > MIN_VISIBILITY and np.all(np.isfinite(xy)))


def build_bundle(take: Take) -> dict:
    """JSON-ready bundle; every residual is computed from the pose written with it."""
    instants = []
    for i in range(len(take.t)):
        T = T_AB(take.R[i], take.tvec[i])
        residuals = []
        for k in range(take.xy_A.shape[1]):
            if _visible(take.vis_A[i, k], take.xy_A[i, k]) and _visible(take.vis_B[i, k], take.xy_B[i, k]):
                residuals.append(residual_px(take.K_A, take.K_B, T, take.xy_A[i, k], take.xy_B[i, k]))
            else:
                residuals.append(None)
        instants.append(
            {
                "t": float(take.t[i]),
                "d": float(take.d[i]),
                "T_AB": [float(v) for v in T.ravel()],
                "K_A": [float(v) for v in take.K_A.ravel()],
                "K_B": [float(v) for v in take.K_B.ravel()],
                # NaN rows are padding: a take with a ragged cloud stores a fixed
                # width, and an unprojected point is absent, not the origin.
                "room": []
                if take.room is None
                else [[float(v) for v in p] for p in take.room[i] if np.all(np.isfinite(p))],
                "joints_A": [
                    {"xy": [float(v) for v in take.xy_A[i, k]], "visibility": float(take.vis_A[i, k])}
                    for k in range(take.xy_A.shape[1])
                ],
                "joints_B": [
                    {"xy": [float(v) for v in take.xy_B[i, k]], "visibility": float(take.vis_B[i, k])}
                    for k in range(take.xy_B.shape[1])
                ],
                "residuals_px": residuals,
            }
        )
    bundle = {
        "format": FORMAT,
        "units": {"world": "m", "image": "px"},
        "take_A": take.take_A,
        "take_B": take.take_B,
        "fps": float(take.fps),
        "instants": instants,
    }
    if take.joint_names is not None:
        bundle["joint_names"] = list(take.joint_names)
    if take.source is not None:
        bundle["source"] = take.source
    if take.world_frame is not None:
        bundle["world_frame"] = take.world_frame
    return bundle


def write_bundle(bundle: dict, path) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w") as f:
        json.dump(bundle, f, separators=(",", ":"), allow_nan=False)
        f.write("\n")


def read_bundle(path) -> dict:
    with Path(path).open() as f:
        return json.load(f)


def recompute_residuals(bundle: dict):
    """(instant, joint, residual) recomputed from each instant's stored pose.

    A stored None stays None: absence is a visibility fact, not a number to
    invent. Every other entry is recomputed from `T_AB`, `K_A`, `K_B` and the
    two stored joints, never read from `residuals_px`.
    """
    out = []
    for i, inst in enumerate(bundle["instants"]):
        T = np.asarray(inst["T_AB"], float).reshape(4, 4)
        K_A = np.asarray(inst["K_A"], float).reshape(3, 3)
        K_B = np.asarray(inst["K_B"], float).reshape(3, 3)
        for k, stored in enumerate(inst["residuals_px"]):
            if stored is None:
                out.append((i, k, None))
                continue
            out.append(
                (
                    i,
                    k,
                    residual_px(K_A, K_B, T, inst["joints_A"][k]["xy"], inst["joints_B"][k]["xy"]),
                )
            )
    return out


__all__ = [
    "FORMAT",
    "MIN_VISIBILITY",
    "Take",
    "T_AB",
    "build_bundle",
    "read_bundle",
    "read_take",
    "recompute_residuals",
    "residual_px",
    "write_bundle",
]
