"""The live solve endpoint: imported motion is re-solved from its keypoints."""

from __future__ import annotations

import numpy as np
import pytest

from bf.moves import MOVES, build_move_keypoints
from bf.serve import solve_request


def _capture(frames: int = 4) -> np.ndarray:
    kp, _ = build_move_keypoints(MOVES[0], 1750.0, 60.0)
    return np.repeat(kp[:1], frames, axis=0)


def test_keypoints_resolve_as_the_capture_they_came_from():
    bundle = solve_request(
        {},
        {"keypoints": _capture().tolist(), "fps": 60, "name": "cap", "source": "lafan1-bvh"},
    )
    assert bundle["source"] == "lafan1-bvh"
    r = bundle["records"][0]
    assert r["id"] == "cap"
    assert r["fps"] == pytest.approx(60.0)
    assert r["meta"]["source"] == "lafan1-bvh"
    assert r["frames"] == 4
    assert len(r["force"]) == 4


def test_keypoints_must_be_rig_shaped_and_finite():
    with pytest.raises(ValueError, match="keypoints must be"):
        solve_request({}, {"keypoints": [[0.0, 0.0, 0.0]]})
    bad = _capture()
    bad[0, 0, 0] = float("nan")
    with pytest.raises(ValueError, match="finite"):
        solve_request({}, {"keypoints": bad.tolist()})
