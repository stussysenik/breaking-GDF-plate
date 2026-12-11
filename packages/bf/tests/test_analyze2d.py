"""2D records are pixels and honesty: named joints, a torso ruler, no depth."""

import json
from pathlib import Path

import numpy as np
import pytest

from bf import analyze2d, motion
from bf.brace import COCO, COCO17

# The one fixture the Python and TypeScript 2D analysis both read.
GOLDEN = (
    Path(__file__).resolve().parents[3]
    / "packages"
    / "contracts"
    / "fixtures"
    / "analyze2d_golden.json"
)


def _pose(t: int = 60, scale: float = 100.0) -> np.ndarray:
    """A symmetric standing COCO pose in pixels; torso diagonal == scale."""
    p = np.zeros((t, 17, 2))
    s = scale
    p[:, COCO["l_shoulder"]] = (-0.4 * s, 0.0)
    p[:, COCO["r_shoulder"]] = (0.4 * s, 0.0)
    p[:, COCO["l_hip"]] = (-0.32 * s, 1.0 * s)
    p[:, COCO["r_hip"]] = (0.32 * s, 1.0 * s)
    p[:, COCO["l_elbow"]] = (-0.4 * s, 0.6 * s)
    p[:, COCO["r_elbow"]] = (0.4 * s, 0.6 * s)
    p[:, COCO["l_wrist"]] = (-0.4 * s, 1.1 * s)
    p[:, COCO["r_wrist"]] = (0.4 * s, 1.1 * s)
    p[:, COCO["l_knee"]] = (-0.32 * s, 1.9 * s)
    p[:, COCO["r_knee"]] = (0.32 * s, 1.9 * s)
    p[:, COCO["l_ankle"]] = (-0.32 * s, 2.75 * s)
    p[:, COCO["r_ankle"]] = (0.32 * s, 2.75 * s)
    p[:, COCO["nose"]] = (0.0, -0.3 * s)
    return p


def _record(tmp_path, points, scale=None, box=None, license="S-Lab-1.0 (non-commercial)"):
    m = motion.motion_from_2d_keypoints(
        points,
        30.0,
        joints=COCO17,
        torso_scale=scale if scale is not None else analyze2d.torso_scale(points),
        box=box,
        id="seg",
        name="powermove seg",
        source="brace",
        license=license,
    )
    return m, m.write(tmp_path / "seg.2d.motion.json")


def test_2d_round_trip_keeps_pixels_scale_and_licence(tmp_path):
    m, path = _record(tmp_path, _pose())
    back = motion.read(path)
    assert back.space == "2d"
    assert back.joints == COCO17
    assert np.allclose(back.keypoints, m.keypoints, atol=1e-3)
    assert np.allclose(back.torso_scale, m.torso_scale, atol=1e-3)
    assert back.license == "S-Lab-1.0 (non-commercial)"
    assert back.subject_height_mm == 0.0


def test_legacy_3d_without_space_reads_as_3d(tmp_path):
    from bf import rig

    kp = np.repeat(rig.build_keypoints(rig.Pose(pelvis=(0.0, 0.0, 950.0)))[None], 5, axis=0)
    m = motion.motion_from_keypoints(kp, 60.0, 1750.0)
    path = m.write(tmp_path / "clip.json")
    data = json.loads(path.read_text())
    del data["space"]
    path.write_text(json.dumps(data))
    assert motion.read(path).space == "3d"


def test_constant_score_is_not_a_gate(tmp_path):
    # The torso collapses (hips on shoulders); nothing may pass on "confidence".
    points = _pose()
    points[:, COCO["l_hip"]] = points[:, COCO["l_shoulder"]]
    points[:, COCO["r_hip"]] = points[:, COCO["r_shoulder"]]
    scale = analyze2d.torso_scale(points)
    ok, reasons = analyze2d.gate(points, scale)
    assert not ok.any()
    assert reasons["torso_floor"] == len(points)


def test_normalization_makes_scale_irrelevant():
    a = _pose(scale=100.0)
    b = _pose(scale=250.0)
    na = analyze2d.normalize(a, analyze2d.torso_scale(a))
    nb = analyze2d.normalize(b, analyze2d.torso_scale(b))
    assert np.allclose(na, nb)


def test_symmetry_is_zero_for_a_mirrored_pose():
    points = _pose()
    norm = analyze2d.normalize(points, analyze2d.torso_scale(points))
    assert np.median(analyze2d.symmetry(norm)) < 1e-9


def test_contact_runs_find_the_floor():
    points = _pose()
    floor = points[:, COCO["l_ankle"], 1].mean()
    box = np.tile(np.array([0.0, floor - 200.0, 300.0, 200.0, 1.0]), (len(points), 1))
    ok = np.ones(len(points), dtype=bool)
    runs = analyze2d.contact_runs(points, box, ok)
    assert runs == [(0, len(points) - 1)]


def test_refuse_names_the_missing_depth():
    with pytest.raises(ValueError, match="depth"):
        analyze2d.refuse("spin")


def test_dtw_identity_is_zero():
    a = _pose()[:, :, :2].reshape(60, -1)
    assert analyze2d.dtw(a, a) == 0.0


def test_sidecar_carries_coverage_and_refusals(tmp_path):
    m, _ = _record(tmp_path, _pose())
    out = analyze2d.analyze(m)
    assert out["space"] == "2d"
    assert "cop" in out["unavailable"]
    for key in ("symmetry", "contact", "tempo"):
        assert "coverage" in out[key]
    assert 0.0 <= out["gate"]["coverage"] <= 1.0


def test_golden_vectors():
    """The shared fixture both languages must read (TS side: analytics2d.test.ts)."""
    fx = json.loads(GOLDEN.read_text())
    points = np.asarray(fx["points"], dtype=float)
    box = np.asarray(fx["box"], dtype=float)
    exp = fx["expected"]
    scale = analyze2d.torso_scale(points)
    ok, reasons = analyze2d.gate(points, scale)
    norm = analyze2d.normalize(points, scale)
    assert round(float(np.median(scale)), 6) == exp["torso_median"]
    assert int(ok.sum()) == exp["gate_passed"]
    assert {k: v for k, v in sorted(reasons.items()) if v} == exp["gate_reasons"]
    assert round(float(np.median(analyze2d.symmetry(norm)[ok])), 6) == exp["symmetry_median"]
    assert [[int(a), int(b)] for a, b in analyze2d.contact_runs(points, box, ok)] == exp["contact_runs"]


def test_tempo_respects_the_period_floor():
    # A 2-frame alternation is jitter: without the floor the autocorrelation
    # calls it a 900 bpm beat at 30 fps.
    jitter = np.array([0.0, 1.0] * 40)
    assert analyze2d.dominant_period(jitter) == 2
    lag = analyze2d.dominant_period(jitter, min_lag=9)
    assert lag is None or lag >= 9
    t = np.arange(160)
    assert analyze2d.dominant_period(np.sin(2 * np.pi * t / 20), min_lag=9) == 20


def test_2d_intake_never_lifts_and_keeps_the_licence(tmp_path, monkeypatch):
    from bf import cli, lift
    from bf.brace import Segment

    t = 6
    pts2 = _pose(t=t)
    seg = Segment(
        year="2021",
        video_id="vid-1",
        segment="seg-1",
        move="powermove",
        frame=np.arange(t),
        points=np.concatenate([pts2, np.ones((t, 17, 1))], axis=2),  # constant score
        box=np.tile(np.array([0.0, 0.0, 300.0, 275.0, 1.0]), (t, 1)),
    )
    monkeypatch.setattr("bf.brace.load", lambda *a, **k: [seg])

    def boom(*a, **k):
        raise AssertionError("the 2D path must never call the 3D lift")

    monkeypatch.setattr(lift, "lift", boom)
    out = tmp_path / "seg.2d.motion.json"
    assert cli.main(["brace", "motion", "unused.parquet", "--space", "2d", "--out", str(out)]) == 0
    back = motion.read(out)
    assert back.space == "2d"
    assert back.joints == COCO17
    assert back.license == "S-Lab-1.0 (non-commercial)"
    assert np.allclose(back.keypoints, pts2, atol=1e-3)
