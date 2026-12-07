"""The BRACE bridge and the constrained lift, on synthetic data.

No BRACE file is needed: a rig pose projected to pixels is the exact input the
dataset supplies, and the lift must recover it. The real dataset is a
development oracle, not a test fixture.
"""

import numpy as np
import pytest

from bf.brace import COCO, Segment, to_bf
from bf.lift import _bridge_teleports, despike, estimate_scale, lift, stature_px
from bf.rig import BASE_HEIGHT_MM, IDX, Pose, build_keypoints


def _segment(frames: int = 5) -> Segment:
    kp = build_keypoints(Pose(pelvis=(0.0, 0.0, 950.0), tilt=10.0, yaw=5.0))
    t = np.repeat(kp[None], frames, axis=0)
    points = np.zeros((frames, 17, 3))
    points[:, :, 2] = 0.9
    for name, j in COCO.items():
        bf = {"nose": "head"}.get(name, name)
        if bf in IDX:
            points[:, j, :2] = t[:, IDX[bf], [0, 2]]
        elif name == "l_hip":
            points[:, j, :2] = t[:, IDX["l_hip"], [0, 2]]
        elif name == "r_hip":
            points[:, j, :2] = t[:, IDX["r_hip"], [0, 2]]
        elif name == "nose":
            points[:, j, :2] = t[:, IDX["head"], [0, 2]]
    return Segment("2013", "v", "seg", "toprock", np.arange(frames), points, np.zeros((frames, 5)))


def test_to_bf_maps_coco_into_the_rig_vocabulary():
    seg = _segment()
    pts, conf = to_bf(seg)
    assert not np.isnan(pts[:, IDX["l_shoulder"], 0]).any()
    assert not np.isnan(pts[:, IDX["head"], 0]).any()
    # pelvis is the midpoint of the two hips, not a COCO joint
    mid = (pts[:, IDX["l_hip"]] + pts[:, IDX["r_hip"]]) / 2.0
    assert np.allclose(pts[:, IDX["pelvis"]], mid)
    assert (conf[:, IDX["l_shoulder"]] > 0).all()
    # the chest is not invented from the shoulders
    assert np.isnan(pts[:, IDX["chest"], 0]).all()


def test_lift_recovers_a_projected_pose():
    pose = Pose(
        pelvis=(100.0, -50.0, 1000.0),
        tilt=25.0,
        yaw=15.0,
        roll=8.0,
        hand_l=(250.0, 120.0, 0.0, 1.0),
        hand_r=(-200.0, 80.0, 0.0, 1.0),
        foot_l=(-80.0, 200.0, 90.0, 1.0),
        foot_r=(120.0, -150.0, 90.0, 1.0),
    )
    s = 0.5  # mm per px
    true = np.repeat(build_keypoints(pose)[None], 6, axis=0)
    pixels = np.stack([true[:, :, 0] / s + 500.0, -(true[:, :, 2] / s) + 400.0], axis=2)
    # 4000 iterations, not 400: the anthropometric trunk and limbs are longer,
    # so the position-based pass needs more sweeps to propagate the pin (bone
    # error 2.28 mm at 1200, 0.61 mm here). The tolerances are unchanged - this
    # is convergence, not a loosened assertion.
    res = lift(pixels, scale=s, iterations=4000)
    assert res.reprojection_mm < 1e-6  # every observed joint stays where it was
    assert res.bone_error_mm < 2.0  # the record's own bone gate
    assert res.clamped == 0


def test_lift_downweights_a_one_frame_outlier():
    pose = Pose(
        pelvis=(100.0, -50.0, 1000.0),
        tilt=25.0,
        yaw=15.0,
        roll=8.0,
        hand_l=(250.0, 120.0, 0.0, 1.0),
        hand_r=(-200.0, 80.0, 0.0, 1.0),
        foot_l=(-80.0, 200.0, 90.0, 1.0),
        foot_r=(120.0, -150.0, 90.0, 1.0),
    )
    s = 0.5
    true = np.repeat(build_keypoints(pose)[None], 9, axis=0)
    pixels = np.stack([true[:, :, 0] / s + 500.0, -(true[:, :, 2] / s) + 400.0], axis=2)
    pixels[4, IDX["l_ankle"]] += 300.0  # one detector loss: 150 mm in world
    res = lift(pixels, scale=s, iterations=400)
    assert res.bone_error_mm < 2.0  # the bone wins; the outlier bends nothing
    assert res.reprojection_mm > 50.0  # the outlier was dropped, not chased


def test_estimate_scale_is_mm_per_px():
    s = 0.5
    true = np.repeat(build_keypoints(Pose(pelvis=(0.0, 0.0, 1000.0)))[None], 4, axis=0)
    pixels = np.stack([true[:, :, 0] / s + 500.0, -(true[:, :, 2] / s) + 400.0], axis=2)
    # a flat frontal pose is fully face-on, so the fraction is a free parameter
    est = estimate_scale(pixels, q=1.0)
    assert est == pytest.approx(s, rel=1e-6)


def test_estimate_scale_never_shrinks_below_the_stature_anchor():
    s = 0.5
    true = np.repeat(build_keypoints(Pose(pelvis=(0.0, 0.0, 1000.0)))[None], 4, axis=0)
    pixels = np.stack([true[:, :, 0] / s + 500.0, -(true[:, :, 2] / s) + 400.0], axis=2)
    pixels[0, IDX["l_ankle"]] += 600.0  # one wild detection makes every bone fit at a tiny scale
    est = estimate_scale(pixels, q=1.0)
    assert est * stature_px(pixels) >= 0.5 * BASE_HEIGHT_MM - 1e-6


def test_despike_removes_a_one_frame_detector_loss():
    pts = np.zeros((9, 25, 2))
    pts[:, IDX["l_ankle"], 1] = np.arange(9) * 2.0
    pts[4, IDX["l_ankle"], 1] = 400.0  # one frame jumps away
    out = despike(pts, window=5, k=4.0)
    assert out[4, IDX["l_ankle"], 1] == pytest.approx(10.0)
    assert np.array_equal(out[:, IDX["l_ankle"], 1], [0, 2, 4, 6, 10, 10, 12, 14, 16])


def test_bridge_spreads_a_sustained_teleport():
    pts = np.zeros((40, 25, 2))
    pts[:, IDX["l_ankle"], 0] = np.arange(40) * 3.0
    pts[20:, IDX["l_ankle"], 0] += 900.0  # the track re-identifies 900 px away and stays
    out = _bridge_teleports(pts)
    assert np.isnan(out[20:29, IDX["l_ankle"], 0]).all()
    assert np.array_equal(out[:20], pts[:20]) and np.array_equal(out[29:], pts[29:])


def test_bridge_leaves_real_fast_motion_alone():
    pts = np.zeros((40, 25, 2))
    t = np.arange(40)
    pts[:, IDX["l_ankle"], 0] = -700.0 * np.exp(-((t - 20.0) ** 2) / 50.0)  # a fast kick: fast neighbours
    assert np.array_equal(_bridge_teleports(pts), pts)
