import numpy as np

from bf.moves import MOVES, build_move_keypoints
from bf.solve import SolveConfig, _authoring_block, input_hash, solve, solve_keypoints


def _static(frames=4, z_offset=0.0):
    kp, _ = build_move_keypoints(MOVES[0], 1750.0, 60.0)
    kp = np.repeat(kp[:1], frames, axis=0)
    kp[:, :, 2] += z_offset
    return kp


def test_input_hash_stable_under_reordered_keys():
    a = {"mass_kg": 70.0, "height_mm": 1750.0, "friction": 1.2, "speed": 1.0, "fps": 60.0, "keypoints": [[[0, 0, 0]]], "macros": {}}
    b = {"macros": {}, "fps": 60.0, "speed": 1.0, "friction": 1.2, "height_mm": 1750.0, "mass_kg": 70.0, "keypoints": [[[0, 0, 0]]]}
    assert input_hash(a) == input_hash(b)


def test_insufficient_frames_omits_roles():
    rec, _ = solve_keypoints(_static(frames=3), SolveConfig(), source="test")
    a = rec["authoring"]
    # 3 frames is enough for analysis
    assert a["limb_roles"] is not None
    # direct block with frames<3
    block = _authoring_block(
        kp=_static(frames=2)[:2],
        cfg=SolveConfig(),
        com=np.zeros((2, 3)),
        contacts=[np.array([], dtype=int), np.array([], dtype=int)],
        total_fz=np.zeros(2),
        mu_req=np.zeros(2),
        mu_joint=np.full(2, -1),
        grip=np.zeros((2, 25, 2)),
        force_xy=np.zeros((2, 2)),
        analysis_block=None,
        frames=2,
    )
    assert block["limb_roles"] is None
    assert "three frames" in (block["attribution_unavailable"] or "")


def test_airborne_reports_null_support():
    # ballistic: give an upward velocity then free fall (constant accel -g) by constructing
    # a simple parabolic z trajectory for a static pose in the air with no contacts.
    kp = _static(frames=6, z_offset=800.0)
    # make it actually ballistic: z(t) = z0 + v0*t - 0.5*g*t^2
    fps = 60.0
    g = 9.81 * 1000  # mm/s^2
    v0 = 2000.0  # mm/s upward
    for t in range(6):
        dt = t / fps
        kp[t, :, 2] += v0 * dt - 0.5 * g * dt * dt
    rec, _ = solve_keypoints(kp, SolveConfig(fps=fps), source="test")
    a = rec["authoring"]
    f = a["frames"]
    assert any(f["airborne"])
    for i, air in enumerate(f["airborne"]):
        if air:
            assert f["support"]["active_joints"][i] == []
            assert f["support"]["pivot_mm"][i] is None


def test_driving_and_assistive_roles_measured():
    rec, _ = solve([MOVES[0]], SolveConfig())
    roles = rec["authoring"]["limb_roles"]
    assert isinstance(roles, list)
    names = {r["limb"] for r in roles}
    assert names == {"arm.L", "arm.R", "leg.L", "leg.R", "torso", "head"}
    rec2, _ = solve([next(m for m in MOVES if m.name == "Drop")], SolveConfig())
    roles2 = rec2["authoring"]["limb_roles"]
    assert any(r["role"] == "driving" for r in roles2)
    for r in roles2:
        assert r["role"] in {"driving", "assistive", "neutral"}
        assert "drive_impulse_n_m_s" in r
        assert "contact_force_share_pct" in r


def test_authoring_block_present_on_solve():
    rec, _ = solve([MOVES[0]], SolveConfig())
    a = rec["authoring"]
    assert len(a["input_hash"]) == 16
    assert a["params"]["friction"] == 1.2
    assert len(a["frames"]["com_mm"]) == rec["force"].shape[0]
    assert len(a["frames"]["mu_req"]) == rec["force"].shape[0]
