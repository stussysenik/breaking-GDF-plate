"""Authored key poses are a contract: expand, close, refuse, mirror.

A mechanism with `key_poses` is authored pose by pose, not by orbit
parameters. Four promises hold that contract together: one key per authored
pose per revolution plus an exact seam, a seam that repeats the first pose
with only the winding advanced, a refusal when the first key is not u=0, and
a mirror that swaps sides and flips the handed channels.
"""

import json
import unittest

import numpy as np


def _windmill():
    from bf import powermove

    return powermove.load_mechanism("windmill")


class KeyPoseExpansionTest(unittest.TestCase):
    def test_one_key_per_pose_per_rev_plus_the_seam(self):
        from bf import powermove

        mech = _windmill()
        self.assertTrue(mech.key_poses)
        move = powermove.mechanism_to_move(mech)
        self.assertEqual(len(move.keys), len(mech.key_poses) * mech.revolutions + 1)
        us = [u for u, _ in move.keys]
        self.assertEqual(us[0], 0.0)
        self.assertEqual(us[-1], 1.0)
        self.assertTrue(np.all(np.diff(us) > 0.0), msg="key times must be strictly increasing")

    def test_seam_repeats_the_first_pose_with_only_the_winding_advanced(self):
        from bf import powermove

        mech = _windmill()
        move = powermove.mechanism_to_move(mech)
        first, last = move.keys[0][1], move.keys[-1][1]
        self.assertEqual(first.pelvis, last.pelvis)
        self.assertEqual(first.tilt, last.tilt)
        self.assertEqual(first.hand_l, last.hand_l)
        self.assertEqual(first.hand_r, last.hand_r)
        self.assertEqual(first.foot_l, last.foot_l)
        self.assertEqual(first.foot_r, last.foot_r)
        # Windmill winds roll (0 -> 337.5 over the cycle) and not yaw (constant
        # 0), so the seam advances roll by a full turn per revolution and yaw
        # not at all.
        self.assertAlmostEqual(last.roll - first.roll, 360.0 * mech.revolutions, delta=1e-6)
        self.assertAlmostEqual(last.yaw - first.yaw, 0.0, delta=1e-6)


class KeyPoseRefusalTest(unittest.TestCase):
    def test_first_key_must_be_u_zero(self):
        from bf import powermove

        raw = json.loads((powermove.MECHANISMS_DIR / "windmill.json").read_text())
        raw["key_poses"] = sorted(raw["key_poses"], key=lambda k: float(k["u"]))
        raw["key_poses"][0]["u"] = 0.25
        res = powermove.generate_mechanism(raw)
        self.assertFalse(res["ok"])
        self.assertIn("first key must be u=0", res["reason"])

    def test_one_key_is_not_a_cycle(self):
        from bf import powermove

        raw = json.loads((powermove.MECHANISMS_DIR / "windmill.json").read_text())
        raw["key_poses"] = raw["key_poses"][:1]
        res = powermove.generate_mechanism(raw)
        self.assertFalse(res["ok"])
        self.assertIn("at least two", res["reason"])


class KeyPoseMirrorTest(unittest.TestCase):
    def test_mirror_swaps_sides_and_flips_handed_channels(self):
        from bf import powermove

        key = {
            "u": 0.25,
            "pelvis": [12.0, -3.0, 400.0],
            "yaw": 10.0,
            "roll": -20.0,
            "hand_l": [100.0, 5.0, 0.0, 1.0],
            "foot_r": [80.0, -5.0, 0.0, 0.5],
        }
        got = powermove._mirror_key_pose(key)
        self.assertEqual(got["pelvis"], [-12.0, -3.0, 400.0])
        self.assertEqual(got["yaw"], -10.0)
        self.assertEqual(got["roll"], 20.0)
        self.assertEqual(got["hand_r"], [-100.0, 5.0, 0.0, 1.0])
        self.assertEqual(got["foot_l"], [-80.0, -5.0, 0.0, 0.5])
        self.assertNotIn("hand_l", got)
        self.assertNotIn("foot_r", got)
        # Mirroring is its own inverse.
        self.assertEqual(powermove._mirror_key_pose(got), key)


if __name__ == "__main__":
    unittest.main()
