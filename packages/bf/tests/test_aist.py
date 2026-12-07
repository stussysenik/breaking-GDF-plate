"""The AIST++ adapter: SMPL body parameters drive the rig's own skeleton."""

import numpy as np
import pytest

from bf import aist, rig, vision


def clip(tmp_path, pose=None, trans=(0.0, 0.0, 0.0), frames=3, scaling=None, joints=None):
    """An AIST++-shaped npz: (T, 72) axis-angle poses and (T, 3) metres."""
    path = tmp_path / "clip.npz"
    path.parent.mkdir(parents=True, exist_ok=True)
    if joints is not None:
        np.savez(path, joints=np.asarray(joints, dtype=float))
        return path
    poses = np.zeros((frames, 72))
    for j, vec in (pose or {}).items():
        poses[:, 3 * j : 3 * j + 3] = vec
    arrays = dict(smpl_poses=poses, smpl_trans=np.tile(trans, (frames, 1)))
    if scaling is not None:
        arrays["smpl_scaling"] = np.array([scaling])
    np.savez(path, **arrays)
    return path


def test_t_pose_is_the_rig_rest_skeleton(tmp_path):
    kp = aist.load(clip(tmp_path)).keypoints[0]
    assert np.allclose(kp[rig.IDX["pelvis"]], [0, 0, 0])
    assert kp[rig.IDX["head"], 2] == pytest.approx(rig.SEG["head_z"])
    assert np.allclose(kp[rig.IDX["l_hip"]], [rig.SEG["hip_x"], 0, rig.SEG["hip_z"]])
    assert np.allclose(
        kp[rig.IDX["l_knee"]], [rig.SEG["hip_x"], 0, rig.SEG["hip_z"] - rig.SEG["thigh"]]
    )
    assert np.allclose(
        kp[rig.IDX["l_ankle"]],
        [rig.SEG["hip_x"], 0, rig.SEG["hip_z"] - rig.SEG["thigh"] - rig.SEG["shank"]],
    )
    assert kp[rig.IDX["l_elbow"], 0] == pytest.approx(
        rig.SEG["shoulder_x"] + rig.SEG["upper_arm"]
    )
    assert kp[rig.IDX["r_elbow"], 0] == pytest.approx(
        -(rig.SEG["shoulder_x"] + rig.SEG["upper_arm"])
    )


def test_root_translation_is_metres_in_z_up(tmp_path):
    # SMPL is Y-up: 1 m up is z = 1000 mm for the rig.
    kp = aist.load(clip(tmp_path, trans=(0.0, 1.0, 0.0))).keypoints[0]
    assert np.allclose(kp[rig.IDX["pelvis"]], [0, 0, 1000])
    assert kp[rig.IDX["head"], 2] == pytest.approx(1000 + rig.SEG["head_z"])


def test_smpl_scaling_scales_the_translation(tmp_path):
    kp = aist.load(clip(tmp_path, trans=(0.0, 1.0, 0.0), scaling=2.0)).keypoints[0]
    assert np.allclose(kp[rig.IDX["pelvis"]], [0, 0, 500])


def test_root_yaw_turns_the_hip_line(tmp_path):
    # 90 deg about SMPL Y is 90 deg about rig Z: +X swings onto +Y.
    kp = aist.load(clip(tmp_path, pose={0: (0, np.pi / 2, 0)})).keypoints[0]
    assert np.allclose(kp[rig.IDX["l_hip"]], [0, rig.SEG["hip_x"], rig.SEG["hip_z"]], atol=1e-9)
    assert np.allclose(kp[rig.IDX["r_hip"]], [0, -rig.SEG["hip_x"], rig.SEG["hip_z"]], atol=1e-9)


def test_knee_bend_moves_the_ankle_forward(tmp_path):
    kp = aist.load(clip(tmp_path, pose={4: (np.pi / 2, 0, 0)})).keypoints[0]
    knee = kp[rig.IDX["l_knee"]]
    ankle = kp[rig.IDX["l_ankle"]]
    assert np.allclose(ankle, knee + [0, rig.SEG["shank"], 0], atol=1e-9)


def test_unmapped_joint_rotations_are_folded_into_the_child(tmp_path):
    # spine2 (6) and spine3 (9) both turn the chest; with only 9 mapped, the
    # product of the two must land exactly where one composed rotation does.
    def path(name):
        return tmp_path / name

    both = aist.load(clip(path("both"), pose={6: (np.pi / 4, 0, 0), 9: (np.pi / 4, 0, 0)})).keypoints[0]
    single = aist.load(clip(path("single"), pose={9: (np.pi / 2, 0, 0)})).keypoints[0]
    assert np.allclose(both, single)


def test_foot_is_constructed_from_the_toe_direction(tmp_path):
    kp = aist.load(clip(tmp_path)).keypoints[0]
    ankle, heel, toe = kp[rig.IDX["l_ankle"]], kp[rig.IDX["l_heel"]], kp[rig.IDX["l_toe"]]
    assert toe[1] > heel[1]  # forward
    assert np.linalg.norm(toe - heel) == pytest.approx(
        rig.SEG["foot_front"] + rig.SEG["foot_back"]
    )
    # ankle, heel and toe share one plane: the sole is rigid.
    assert np.dot(np.cross(toe - ankle, heel - ankle), toe - heel) == pytest.approx(0, abs=1e-6)
    assert heel[2] < ankle[2] and toe[2] < ankle[2]  # the sole hangs under the ankle


def test_load_tags_the_research_licence(tmp_path):
    m = aist.load(clip(tmp_path))
    assert m.frame == "capture"
    assert m.fps == pytest.approx(60.0)
    assert m.source == "smpl"
    assert "AIST-research" in m.license and "non-commercial" in m.license
    assert m.subject_height_mm == rig.BASE_HEIGHT_MM
    assert m.floor_points is not None and len(m.floor_points) > 0


def test_vision_routes_npz_to_the_aist_adapter(tmp_path):
    path = clip(tmp_path)
    motion = vision.load_motion(path)
    assert motion["extractor"] == "aist smpl"
    assert motion["source_name"] == "clip"
    assert motion["fps"] == pytest.approx(60.0)


def test_joint_positions_override_the_fk(tmp_path):
    joints = np.zeros((2, 24, 3))
    joints[:, 1] = (1.0, 0.5, 0.0)  # l_hip, SMPL metres, Y-up
    kp = aist.load(clip(tmp_path, joints=joints)).keypoints[0]
    assert np.allclose(kp[rig.IDX["l_hip"]], [1000, 0, 500])


def test_a_foreign_npz_is_refused_by_name(tmp_path):
    path = tmp_path / "record.npz"
    np.savez(path, foo=np.zeros(3))
    with pytest.raises(ValueError, match="smpl_poses"):
        aist.load(path)


def test_a_solved_record_is_named_not_mistaken_for_a_clip(tmp_path):
    path = tmp_path / "trial.npz"
    np.savez(path, force=np.zeros(9), gates=np.array("{}"))
    with pytest.raises(ValueError, match="solved record"):
        aist.load(path)


def test_the_clip_fps_is_read_when_present(tmp_path):
    path = tmp_path / "clip30.npz"
    np.savez(
        path,
        smpl_poses=np.zeros((2, 72)),
        smpl_trans=np.zeros((2, 3)),
        fps=np.array([30.0]),
    )
    assert aist.load(path).fps == pytest.approx(30.0)


def test_mismatched_frames_are_refused(tmp_path):
    path = tmp_path / "clip.npz"
    np.savez(path, smpl_poses=np.zeros((3, 72)), smpl_trans=np.zeros((2, 3)))
    with pytest.raises(ValueError, match="frames"):
        aist.load(path)
