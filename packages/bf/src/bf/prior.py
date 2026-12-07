"""A pose prior over the rig's own joints, learned from real 3D mocap.

The depth branch of a single-view lift is the one thing pixels do not pin:
a limb reflected through its parent's depth plane reprojects identically.
Smoothness alone then picks a smooth body that is not the dancer's
(`bf.lift3d` measures this). This prior supplies the missing knowledge in
its cheapest honest form: a nonparametric density over canonicalised rig
poses, fitted to real human motion (CMU BVH through `bf.bvh`).

Every frame is canonicalised before it is compared: pelvis at the origin,
hips along +x, spine in the xy plane (so facing and roll drop out), then
scaled by the frame's RMS joint radius (so stature drops out). The density
is the distance to the nearest of `k` k-means centres of that space,
normalised by the library's own mean nearest-centre distance, so an
in-distribution pose scores ~1. Nearest-centre beats a PCA Gaussian here
because the pose set is multimodal: a Gaussian's discarded directions are
free, and a reflected limb hides in them (measured: flip/real ratio 1.1-1.2
for the Gaussian, 1.6 and 94-98 % correct sign for this one).
"""

from __future__ import annotations

import numpy as np

from . import rig

_EPS = 1e-9


def _unit(v: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, _EPS)


def canon(X: np.ndarray) -> np.ndarray:
    """(T, 25, 3) mm -> (T, 75) rotation/translation/scale-invariant poses."""
    X = np.asarray(X, dtype=np.float64)
    rel = X - X[:, rig.IDX["pelvis"]][:, None, :]
    e1 = _unit(X[:, rig.IDX["l_hip"]] - X[:, rig.IDX["r_hip"]])
    spine = X[:, rig.IDX["chest"]] - X[:, rig.IDX["pelvis"]]
    e2 = spine - (spine * e1).sum(1, keepdims=True) * e1
    # Degenerate frame (spine parallel to the hip axis): fall back to world up.
    bad = np.linalg.norm(e2, axis=1) < _EPS
    if bad.any():
        up = np.tile([0.0, 0.0, 1.0], (int(bad.sum()), 1))
        alt = up - (up * e1[bad]).sum(1, keepdims=True) * e1[bad]
        e2[bad] = alt
    e2 = _unit(e2)
    e3 = np.cross(e1, e2)
    basis = np.stack([e1, e2, e3], axis=1)  # rows are the body axes
    body = np.einsum("tij,tnj->tni", basis, rel)
    rms = np.sqrt((body**2).sum(2).mean(1))
    body = body / np.maximum(rms, _EPS)[:, None, None]
    return body.reshape(len(X), -1)


def _nn2(Z: np.ndarray, C: np.ndarray, chunk: int = 512) -> np.ndarray:
    """Squared distance from each row of Z to its nearest centre in C."""
    out = np.empty(len(Z))
    for i in range(0, len(Z), chunk):
        part = Z[i : i + chunk]
        d2 = ((part[:, None, :] - C[None]) ** 2).sum(2)
        out[i : i + chunk] = d2.min(1)
    return out


def _kmeans(Z: np.ndarray, k: int, iterations: int, seed: int, chunk: int = 512) -> np.ndarray:
    rng = np.random.default_rng(seed)
    C = Z[rng.choice(len(Z), min(k, len(Z)), replace=False)].copy()
    for _ in range(iterations):
        idx = np.concatenate(
            [
                np.argmin(((Z[i : i + chunk, None, :] - C[None]) ** 2).sum(2), 1)
                for i in range(0, len(Z), chunk)
            ]
        )
        moved = False
        for j in range(len(C)):
            m = idx == j
            if m.any():
                new = Z[m].mean(0)
                moved |= not np.allclose(new, C[j])
                C[j] = new
        if not moved:
            break
    return C


class PosePrior:
    """Nearest-centre density over canonicalised rig poses."""

    def __init__(self, centers: np.ndarray, scale: float):
        self.centers = centers
        self.scale = float(scale)

    @classmethod
    def from_poses(cls, poses: np.ndarray, centers: int = 256, iterations: int = 15, seed: int = 0) -> PosePrior:
        """Fit to (S, 25, 3) real poses."""
        Z = canon(poses)
        C = _kmeans(Z, centers, iterations, seed)
        scale = float(np.sqrt(_nn2(Z, C).mean()))
        return cls(C, max(scale, _EPS))

    def distance(self, X: np.ndarray) -> np.ndarray:
        """Per-frame nearest-centre distance, ~1 for in-distribution poses."""
        return np.sqrt(_nn2(canon(X), self.centers)) / self.scale

    def penalty(self, X: np.ndarray) -> float:
        d = self.distance(X)
        return float((d * d).mean())
