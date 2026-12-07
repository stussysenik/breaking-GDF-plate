"""The trajectory lift: what it proves, and what it does not.

`bf.lift3d` is P1 built and measured but not promoted (its module docstring has
the numbers). These tests pin the parts that *are* true of it, so a later
learned prior can be compared against a known-good geometry.
"""

import numpy as np

from bf import rig
from bf.lift3d import _branch_search, _solve, lift_trajectory
from bf.liftbench import CameraSpec, COCO_VISIBLE, render
from bf.moves import build_move_keypoints, get_move
from bf.rig import BONES, IDX


def _clip(frames: int = 6, move: str = "Toprock") -> tuple[np.ndarray, CameraSpec]:
    kp, _reach = build_move_keypoints(get_move(move), rig.BASE_HEIGHT_MM)
    cam = CameraSpec(elevation_deg=15.0)
    return np.repeat(kp[:1], frames, axis=0), cam


def test_trajectory_lift_keeps_every_bone_and_every_pixel():
    """The two things it can actually guarantee, at 2 px and 2 mm."""
    truth, cam = _clip()
    pixels, observed = render(truth, cam)
    res = lift_trajectory(pixels)

    s = cam.distance_mm / cam.f_px
    assert res.bone_error_mm < 2.0
    assert res.reprojection_mm < 2.5 * s  # under ~2.5 px on a 6.4 mm/px camera
    # A clamped bone-frame is an observation discarded because its 2D span
    # exceeded the bone length. Zero is not a guarantee: the scale is a
    # quantile over spans, so it sits at or above the true scale whenever a
    # bone is face-on (measured 1.023x on this fixture), and any overshoot
    # clamps a face-on bone by definition. What must hold is that clamps stay
    # marginal; a collapsed scale would clamp most bone-frames.
    assert res.clamped <= 0.1 * len(pixels) * len(BONES)
    assert np.isfinite(res.keypoints).all()
    assert observed[IDX["l_wrist"]]  # a COCO joint really was observed


def test_trajectory_lift_finds_the_depth_it_was_started_from():
    """From the true body the solve stays there; it does not invent motion.

    This is the positive control for the negative result in the module
    docstring: the objective has the truth as a near-zero minimum, so a failure
    to reach it from a seed is a search problem, not a modelling one.
    """
    truth, cam = _clip(frames=8)
    pixels, observed = render(truth, cam)
    s = cam.distance_mm / cam.f_px
    u0 = np.nanmedian(pixels[:, IDX["pelvis"], 0])
    v0 = np.nanmedian(pixels[:, IDX["pelvis"], 1])
    u_mm = (pixels[:, :, 0] - u0) * s
    v_mm = (v0 - pixels[:, :, 1]) * s
    seen = ~np.isnan(pixels[:, :, 0])
    start = truth - np.array(
        [np.nanmedian(truth[:, IDX["pelvis"], 0]), 0.0, np.nanmedian(truth[:, IDX["pelvis"], 2])]
    )
    from bf.lift3d import _lengths

    lengths = _lengths()
    X, theta, dist, _voff, cost = _solve(
        start.copy(), u_mm, v_mm, seen, lengths, 0.0, cam.distance_mm, 0.0, rounds=2, iterations=200
    )
    drift = np.linalg.norm(
        X - X[:, IDX["pelvis"]][:, None, :] - (start - start[:, IDX["pelvis"]][:, None, :]), axis=2
    )
    # Observed joints only: the toe and heel are never measured, and the branch
    # search is allowed to reflect a foot that nothing in the image pins down.
    # `observed` is one per-joint mask, not per frame: indexing it with [0]
    # turns it into a scalar boolean and masks nothing.
    assert float(drift[:, observed].max()) < 5.0  # mm: it refines, not wanders
    # theta is the estimated camera elevation, seeded level: it must recover
    # the elevation the fixture rendered with, not stay at its seed.
    assert abs(np.degrees(theta) - cam.elevation_deg) < 1.0
    assert cost < 50.0


def test_branch_search_never_returns_a_worse_body():
    """The discrete step is a search, so every accepted pattern must be cheaper.

    A limb reflection preserves every bone length and, at a level camera, every
    pixel; it can only be rejected or accepted by the trajectory cost. If it
    could return something more expensive it would be a randomiser, not a
    solver.
    """
    from bf.lift3d import _lengths, _residual_cost

    truth, cam = _clip(frames=4)
    pixels, observed = render(truth, cam)
    s = cam.distance_mm / cam.f_px
    u_mm = (pixels[:, :, 0] - np.nanmedian(pixels[:, IDX["pelvis"], 0])) * s
    v_mm = (np.nanmedian(pixels[:, IDX["pelvis"], 1]) - pixels[:, :, 1]) * s
    seen = ~np.isnan(pixels[:, :, 0])
    lengths = _lengths()
    ia = np.array([IDX[a] for a, _ in BONES])
    ib = np.array([IDX[b] for _, b in BONES])
    L = np.array([lengths[(a, b)] for a, b in BONES])[None, :]
    sig = (2.0 * s, 1.0, 8.0)
    body = np.zeros((len(pixels), rig.N, 3))
    body[:, :, 0] = np.nan_to_num(u_mm)
    body[:, :, 2] = np.nan_to_num(v_mm)
    args = (u_mm, v_mm, seen, ia, ib, L, 0.0, cam.distance_mm, 0.0, sig)
    before = _residual_cost(body, *args)
    _out, after = _branch_search(body, before, args, width=4)
    assert after <= before
