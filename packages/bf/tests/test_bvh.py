"""The BVH adapter: a capture becomes rig joints without losing the body."""

from pathlib import Path

import numpy as np
import pytest

from bf import bvh, rig

CMU = Path(__file__).resolve().parents[3] / "data" / "mocap" / "cmu" / "85_05.bvh"

SMALL = """HIERARCHY
ROOT Root
{
    OFFSET 0 0 0
    CHANNELS 6 Xposition Yposition Zposition Zrotation Yrotation Xrotation
    JOINT Child
    {
        OFFSET 0 10 0
        CHANNELS 3 Zrotation Yrotation Xrotation
        End Site
        {
            OFFSET 0 5 0
        }
    }
}
MOTION
Frames: 1
Frame Time: 0.0333333
0 0 0 90 0 0 0 0 0
"""


def test_parses_the_hierarchy():
    b = bvh.parse(SMALL)
    assert b.root.name == "Root"
    assert b.root.channels[:3] == ("Xposition", "Yposition", "Zposition")
    child = b.root.children[0]
    assert child.name == "Child"
    assert np.allclose(child.offset, [0, 10, 0])
    end = child.children[0]
    assert end.name == "Child_end"
    assert end.channels == ()
    assert b.frames.shape == (1, 9)
    assert b.fps == pytest.approx(30.0, rel=1e-4)


def test_fk_rotates_offsets_through_the_chain():
    # Root turned 90 deg about Z: the child offset (0,10,0) swings to (-10,0,0);
    # the end site inherits that rotation too, so its (0,5,0) adds (-5,0,0).
    pos = bvh.fk(bvh.parse(SMALL), 0)
    assert np.allclose(pos["Root"], [0, 0, 0])
    assert np.allclose(pos["Child"], [-10, 0, 0], atol=1e-9)
    assert np.allclose(pos["Child_end"], [-15, 0, 0], atol=1e-9)


def test_y_up_becomes_z_up():
    # BVH is Y-up; the rig is Z-up. Height keeps its sign, BVH depth flips.
    assert np.allclose(bvh.to_rig_frame(np.array([1.0, 2.0, 3.0])), [1.0, -3.0, 2.0])


@pytest.mark.skipif(not CMU.exists(), reason="CMU mocap not downloaded")
def test_the_sole_is_flat_in_the_rest_pose():
    """The foot bone is pitched even at rest; the sole must not inherit it.

    The BVH foot bone runs ankle -> toe base, and the ankle sits above the
    sole, so the bone points ~25 deg down in a flat stance. Feeding it to the
    foot construction as the sole direction drove the rig toe ~90 mm under
    the real toe. With every channel zero (the rest pose) the sole is level:
    toe and heel sit exactly foot_height below the ankle.
    """
    b = bvh.parse(CMU.read_text())
    rest = bvh.Bvh(b.root, b.fps, np.zeros((1, b.channel_count)))
    kp = bvh.keypoints(rest)[0]
    for side in ("l", "r"):
        ankle = kp[rig.IDX[f"{side}_ankle"], 2]
        for part in ("toe", "heel"):
            assert kp[rig.IDX[f"{side}_{part}"], 2] == pytest.approx(
                ankle - rig.SEG["foot_height"], abs=1e-6
            )


def test_a_leading_initialization_frame_is_dropped():
    """Frame 0 of a CMU clip holds the root but not the limbs: it snaps."""
    smooth = np.zeros((5, rig.N, 3))
    smooth[:, :, 0] = (np.arange(5) * 10.0)[:, None]
    assert len(bvh.drop_init_frame(smooth)) == 5
    snap = smooth.copy()
    snap[0, 0, 0] = -2000.0
    dropped = bvh.drop_init_frame(snap)
    assert len(dropped) == 4
    assert np.array_equal(dropped, smooth[1:])


@pytest.mark.skipif(not CMU.exists(), reason="CMU mocap not downloaded")
def test_cmu_breakdance_maps_every_rig_joint():
    m = bvh.load(CMU)
    assert m.frames > 100
    assert m.fps == pytest.approx(120.0, rel=1e-3)
    assert m.frame == "capture"
    assert m.subject_height_mm == rig.BASE_HEIGHT_MM
    kp = m.keypoints
    assert kp.shape[1:] == (rig.N, 3)
    assert np.isfinite(kp).all()
    # The first kept frame stands upright: head above pelvis above toes.
    f0 = kp[0]
    assert f0[rig.IDX["head"], 2] > f0[rig.IDX["pelvis"], 2] > f0[rig.IDX["l_toe"], 2]
    # Rigid mapping: every rig bone keeps its length on every frame.
    for a, b in rig.BONES:
        lengths = np.linalg.norm(kp[:, rig.IDX[b]] - kp[:, rig.IDX[a]], axis=1)
        assert lengths.max() - lengths.min() < 1e-4 * max(lengths.mean(), 1.0)
