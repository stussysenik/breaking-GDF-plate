"""The prior's three claims: invariance, discrimination, finiteness."""

import numpy as np

from bf import rig
from bf.moves import build_move_keypoints, get_move
from bf.prior import PosePrior, canon


def _library() -> np.ndarray:
    poses = [build_move_keypoints(get_move(name), rig.BASE_HEIGHT_MM)[0] for name in ("Toprock", "Six-step", "Windmill")]
    return np.concatenate(poses, axis=0)


def _flip(X: np.ndarray, parent: str, subtree: tuple) -> np.ndarray:
    Y = X.copy()
    sub = [rig.IDX[n] for n in subtree]
    Y[:, sub, 1] = 2.0 * X[:, rig.IDX[parent], 1][:, None] - Y[:, sub, 1]
    return Y


def test_canon_is_invariant_to_world_placement():
    X = _library()[:20]
    rng = np.random.default_rng(0)
    q, _ = np.linalg.qr(rng.normal(size=(3, 3)))
    if np.linalg.det(q) < 0:
        q[:, 0] *= -1.0
    moved = 3.7 * (X @ q.T) + np.array([500.0, -1200.0, 300.0])
    assert np.allclose(canon(X), canon(moved), atol=1e-6)


def test_a_real_pose_scores_below_a_scrambled_one():
    lib = _library()
    prior = PosePrior.from_poses(lib, centers=32)
    real = lib[0]
    scrambled = real.copy()
    scrambled[rig.IDX["l_ankle"]], scrambled[rig.IDX["l_wrist"]] = (
        scrambled[rig.IDX["l_wrist"]],
        scrambled[rig.IDX["l_ankle"]],
    )
    assert prior.penalty(real[None]) < prior.penalty(scrambled[None])


def test_a_reflected_limb_is_less_human_than_the_real_one():
    # The branch search's exact choice: a limb reflected through its parent's
    # depth plane projects identically, so only the prior can prefer one.
    lib = _library()
    prior = PosePrior.from_poses(lib, centers=32)
    real = prior.distance(lib)
    flipped = prior.distance(_flip(lib, "l_shoulder", ("l_elbow", "l_wrist", "l_hand")))
    assert np.mean(flipped > real) >= 0.8


def test_degenerate_frames_stay_finite():
    lib = _library()
    prior = PosePrior.from_poses(lib, centers=32)
    X = np.repeat(lib[:1, :1], rig.N, axis=1)  # every joint on one point
    X[0, rig.IDX["chest"]] = X[0, rig.IDX["pelvis"]] + np.array([0.0, 0.0, 100.0])
    assert np.isfinite(prior.penalty(X))
