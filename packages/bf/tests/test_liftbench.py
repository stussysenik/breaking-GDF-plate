"""The lift bench must measure 3D, and must not measure itself.

The BRACE bench is a self-consistency score: a lift can be exactly wrong in
depth and still pass it. These tests pin that this bench sees what the other
one cannot — a pure depth error — and that its camera is the solver's camera.
"""

import numpy as np
import pytest

from bf import rig
from bf.liftbench import CameraSpec, COCO_VISIBLE, feasibility, metrics, render
from bf.moves import build_move_keypoints, get_move


def _body(frames: int = 4) -> np.ndarray:
    kp, _reach = build_move_keypoints(get_move("Toprock"), rig.BASE_HEIGHT_MM)
    return np.repeat(kp[:1], frames, axis=0)


def test_render_projects_through_the_solvers_camera():
    """Same camera as `bf.solve`, with u mirrored into the lifter's convention.

    `bf.lift` reads u-right as +world-X and a pinhole on the subject's +Y side
    puts +X on the left. Grading the raw projection mirrors the body, which
    doubled every error before this test pinned the flip.
    """
    from bf.solve import project

    kp = _body()
    cam = CameraSpec(elevation_deg=20.0, azimuth_deg=10.0)
    pixels, observed = render(kp, cam)
    K, R, centre = cam.block()
    want, depth = project(K, R, centre, kp)
    mask = np.array([name in COCO_VISIBLE for name in rig.JOINTS])
    assert (depth > 0).all()
    assert np.allclose(pixels[:, mask][:, :, 1], want[:, mask][:, :, 1])
    assert np.allclose(pixels[:, mask][:, :, 0], 2.0 * K[0, 2] - want[:, mask][:, :, 0])
    assert np.isnan(pixels[:, ~mask]).all()
    # the heel and toe are not something a COCO-17 detector reports
    assert not observed[rig.IDX["l_heel"]]


def test_perfect_prediction_scores_zero():
    kp = _body()
    cam = CameraSpec(elevation_deg=25.0, azimuth_deg=-15.0)
    n = metrics(kp, kp, camera=cam)
    assert n["mpjpe_mm"] == 0.0
    assert n["depth_mae_mm"] == 0.0
    assert n["depth_sign"] == 1.0
    # a still body has no step to compare, so jitter is undefined, not 1
    assert np.isnan(n["jitter"])


def test_a_depth_only_error_is_visible():
    """The failure the BRACE bench cannot see: depth with the image unchanged."""
    kp = _body()
    cam = CameraSpec(elevation_deg=0.0, azimuth_deg=0.0, distance_mm=1.0e7)
    wrong = kp.copy()
    wrong[:, rig.IDX["l_wrist"], 1] += 300.0
    wrong[:, rig.IDX["l_hand"], 1] += 300.0
    n = metrics(wrong, kp, camera=cam)
    assert n["depth_worst_mm"] > 250.0
    assert n["depth_mae_mm"] > 20.0
    # a far camera is orthographic along Y: the image did not move at all
    pixels, _ = render(kp, cam)
    moved, _ = render(wrong, cam)
    assert np.nanmax(np.abs(pixels - moved)) < 1e-6


def test_feasibility_recovers_a_projected_scale():
    kp = _body()
    cam = CameraSpec(elevation_deg=0.0, azimuth_deg=0.0, distance_mm=1.0e7)
    pixels, _ = render(kp, cam)
    true_scale = cam.distance_mm / cam.f_px  # mm per px for a pinhole
    got = feasibility(pixels)
    assert got["admissible_mm_per_px"] == pytest.approx(true_scale, rel=0.02)
    assert got["foreshortening_spread_p90_p10"] >= 1.0


def test_feasibility_scales_with_the_pixels():
    kp = _body()
    cam = CameraSpec()
    pixels, _ = render(kp, cam)
    base = feasibility(pixels)["admissible_mm_per_px"]
    doubled = feasibility(pixels * 2.0)["admissible_mm_per_px"]
    assert doubled == pytest.approx(base / 2.0, rel=1e-9)
