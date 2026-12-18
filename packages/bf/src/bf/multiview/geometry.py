"""The numerics every stage after SfM shares.

Triangulation returns the midpoint of the two rays plus both depths, so a
point behind either camera is refused instead of silently folded in front.
`depth_sigma` states the uncertainty law the gates use: depth error grows
with the square of depth and falls with baseline and focal length.
`epipolar_residual` is the pixel Sampson distance - the gate that decides
whether a joint pair is worth triangulating. `align_sim3d` is Umeyama,
optionally with RANSAC, the way two independently reconstructed room clouds
meet.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Triangulation:
    X: np.ndarray  # midpoint of the two rays, world coordinates
    depth1: float  # z in camera 1
    depth2: float  # z in camera 2
    in_front: bool  # both depths strictly positive
    angle_deg: float  # between the two rays, the parallax that sets accuracy


@dataclass(frozen=True)
class Sim3:
    scale: float
    R: np.ndarray
    t: np.ndarray
    inlier_ratio: float


def _depth(P, X_h):
    return float(P[2] @ X_h)


def triangulate_point(P1, P2, x1, x2) -> Triangulation:
    """Midpoint of the two rays through x1, x2, with depths and parallax."""
    A = np.array(
        [
            x1[0] * P1[2] - P1[0],
            x1[1] * P1[2] - P1[1],
            x2[0] * P2[2] - P2[0],
            x2[1] * P2[2] - P2[1],
        ]
    )
    _, _, vt = np.linalg.svd(A)
    X_h = vt[-1]
    X_h = X_h / X_h[3]
    X = X_h[:3]
    z1, z2 = _depth(P1, X_h), _depth(P2, X_h)
    # camera centers from P = K R [I | -C], then the rays are X - C
    C1 = -np.linalg.inv(P1[:3, :3]) @ P1[:3, 3]
    C2 = -np.linalg.inv(P2[:3, :3]) @ P2[:3, 3]
    u1, u2 = X - C1, X - C2
    cos = u1 @ u2 / (np.linalg.norm(u1) * np.linalg.norm(u2) + 1e-12)
    angle = float(np.degrees(np.arccos(np.clip(cos, -1.0, 1.0))))
    return Triangulation(X=X, depth1=z1, depth2=z2, in_front=z1 > 0 and z2 > 0, angle_deg=angle)


def depth_sigma(z, sigma_px, f_px, baseline_m):
    """sigma_z ~ z^2 sigma_d / (f b): the law behind every depth gate."""
    return z * z * sigma_px / (f_px * baseline_m)


def epipolar_residual(K1, K2, R, t, x1, x2):
    """Pixel Sampson distance of one correspondence under cam2_from_cam1."""
    tx = np.array([[0, -t[2], t[1]], [t[2], 0, -t[0]], [-t[1], t[0], 0]])
    E = tx @ R
    F = np.linalg.inv(K2).T @ E @ np.linalg.inv(K1)
    x1h = np.append(x1, 1.0)
    x2h = np.append(x2, 1.0)
    Fx1 = F @ x1h
    Ftx2 = F.T @ x2h
    return float((x2h @ Fx1) ** 2 / (Fx1[0] ** 2 + Fx1[1] ** 2 + Ftx2[0] ** 2 + Ftx2[1] ** 2))


def _umeyama(X, Y):
    n = len(X)
    mx, my = X.mean(0), Y.mean(0)
    Xc, Yc = X - mx, Y - my
    cov = Yc.T @ Xc / n
    U, S, Vt = np.linalg.svd(cov)
    D = np.eye(3)
    if np.linalg.det(U) * np.linalg.det(Vt) < 0:
        D[2, 2] = -1.0
    R = U @ D @ Vt
    var_x = (Xc**2).sum() / n
    scale = float(np.trace(np.diag(S) @ D) / var_x)
    t = my - scale * R @ mx
    return scale, R, t


def align_sim3d(X, Y, with_ransac=False, thresh=None, iterations=200, seed=0):
    """Y ~ s R X + t. RANSAC when the correspondence set is dirty."""
    X = np.asarray(X, dtype=float)
    Y = np.asarray(Y, dtype=float)
    if not with_ransac:
        s, R, t = _umeyama(X, Y)
        return Sim3(scale=s, R=R, t=t, inlier_ratio=1.0)
    if thresh is None:
        thresh = 0.05 * np.median(np.linalg.norm(Y - Y.mean(0), axis=1))
    rng = np.random.default_rng(seed)
    best = None
    for _ in range(iterations):
        idx = rng.choice(len(X), 4, replace=False)
        s, R, t = _umeyama(X[idx], Y[idx])
        res = np.linalg.norm(((s * (R @ X.T)).T + t) - Y, axis=1)
        n_in = int((res < thresh).sum())
        if best is None or n_in > best[0]:
            best = (n_in, res < thresh)
    mask = best[1]
    s, R, t = _umeyama(X[mask], Y[mask])
    return Sim3(scale=s, R=R, t=t, inlier_ratio=float(mask.mean()))


__all__ = [
    "Sim3",
    "Triangulation",
    "align_sim3d",
    "depth_sigma",
    "epipolar_residual",
    "triangulate_point",
]
