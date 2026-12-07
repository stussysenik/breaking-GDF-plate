"""The motion file: animation in, animation out, and a schema that says no."""

import json

import numpy as np
import pytest

from bf import motion, rig
from bf.moves import get_move
from bf.solve import SolveConfig, solve


def _kp(frames: int = 5) -> np.ndarray:
    pose = rig.Pose(pelvis=(0.0, 0.0, 950.0), tilt=10.0, yaw=5.0)
    return np.repeat(rig.build_keypoints(pose)[None], frames, axis=0)


def test_round_trip_keeps_the_animation(tmp_path):
    m = motion.motion_from_keypoints(
        _kp(), 60.0, 1750.0, id="Toprock", source="authored", license="repo"
    )
    path = m.write(tmp_path / "toprock.motion.json")
    back = motion.read(path)
    assert back.frames == 5
    assert back.fps == 60.0
    assert back.id == "Toprock"
    assert back.source == "authored"
    assert back.frame == "deck"
    assert np.allclose(back.keypoints, m.keypoints, atol=1e-3)
    assert json.loads(path.read_text())["schema"] == motion.MOTION_SCHEMA


def test_validate_names_every_broken_promise():
    bad = {
        "schema": "motion-1",
        "fps": 0,
        "subject_height_mm": 1750,
        "keypoints": np.zeros((5, 24, 3)).tolist(),
        "frames": 9,
        "bones": [[0, 99]],
    }
    problems = " ".join(motion.validate(bad))
    assert "keypoints must be" in problems
    assert "fps must be positive" in problems
    assert "bone index out of range" in problems


def test_validate_accepts_the_rig_shape():
    good = {
        "schema": "motion-1",
        "fps": 30,
        "subject_height_mm": 1750,
        "joints": list(rig.JOINTS),
        "bones": [[0, 1]],
        "keypoints": _kp().tolist(),
    }
    assert motion.validate(good) == []


def test_legacy_frames_field_still_reads(tmp_path):
    path = tmp_path / "clip.json"
    path.write_text(
        json.dumps({"fps": 60.0, "subject_height_mm": 1860.0, "frames": _kp().tolist()})
    )
    m = motion.read(path)
    assert m.frames == 5
    assert m.frame == "capture"
    assert m.source == "unknown"


def test_record_becomes_a_motion_without_its_forces():
    rec, _rep = solve([get_move("Toprock")], SolveConfig(fps=60.0))
    m = motion.motion_from_record(rec)
    assert m.frames == rec["keypoints"].shape[0]
    assert m.fps == 60.0
    assert m.source == "authored"
    assert m.camera is not None and "K" in m.camera
    assert "force" not in m.payload()


def test_cli_inspects_a_motion_file(tmp_path, capsys):
    from bf import cli

    path = motion.motion_from_keypoints(_kp(), 30.0, id="Six-step").write(tmp_path / "m.json")
    assert cli.main(["motion", "inspect", str(path)]) == 0
    out = capsys.readouterr().out
    assert "Six-step" in out
    assert "5 frames" in out
