"""Winding belongs to the channel that winds.

A multi-rev expansion adds a turn per revolution so the clip keeps
winding instead of replaying. That is right for a channel whose authored
cycle completes a turn (windmill roll: 0 -> 337.5) and wrong for one that
does not (windmill yaw: 0 at every key), where the added turn piles into
the last key interval and spins the trunk 360 degrees in a few frames.
"""

import unittest

import numpy as np


class WindingTest(unittest.TestCase):
    def test_constant_yaw_does_not_wind(self):
        from bf import moves, powermove

        mech = powermove.load_mechanism("windmill")
        move = powermove.mechanism_to_move(mech)
        yaws = [moves.sample_pose(move, u / 200.0).yaw for u in range(201)]
        # Authored yaw is constant, so no turn is owed at any revolution
        # boundary; a catch-up ramp shows up as a large yaw far from zero.
        self.assertLess(float(np.max(np.abs(yaws))), 1e-6, msg=f"yaw ramps: {np.max(np.abs(yaws)):.1f}")

    def test_roll_keeps_winding(self):
        from bf import moves, powermove

        mech = powermove.load_mechanism("windmill")
        move = powermove.mechanism_to_move(mech)
        rolls = [moves.sample_pose(move, u / 200.0).roll for u in range(201)]
        self.assertAlmostEqual(rolls[-1] - rolls[0], 360.0 * mech.revolutions, delta=1.0)
        self.assertTrue(np.all(np.diff(rolls) > 0.0), msg="roll must be monotone")


class SeamVelocityEstimatorTest(unittest.TestCase):
    def test_smooth_loop_at_an_extremum_reports_no_velocity_step(self):
        """A cosine loop is C1 by construction, even with the seam at its peak.

        First differences straddle the extremum by one frame of curvature, so
        they read `2 * slope` as a velocity step: for this probe about
        24 000 mm/s of pure sampling. A second-order one-sided estimate reads
        the derivative, not the extremum, so the same seam must report ~0.
        """
        import numpy as np

        from bf import rig

        n = 64
        t = np.arange(n) / (n - 1)
        x = 2000.0 * np.cos(2.0 * np.pi * t)
        kp = np.zeros((n, len(rig.JOINTS), 3))
        kp[:, :, 0] = x[:, None]
        pose_gap, vel_gap = rig.seam_gaps(kp, 60.0)
        self.assertLess(pose_gap, 1e-6)
        self.assertLess(vel_gap, 50.0, msg=f"a smooth extremum reads {vel_gap:.1f} mm/s")

    def test_a_true_corner_still_reports_its_velocity_step(self):
        import numpy as np

        from bf import rig

        n = 32
        i = np.arange(n)
        x = 200.0 * np.minimum(i, n - 1 - i)
        kp = np.zeros((n, len(rig.JOINTS), 3))
        kp[:, :, 0] = x[:, None]
        _, vel_gap = rig.seam_gaps(kp, 60.0)
        self.assertGreater(vel_gap, 10000.0)


class SeamTangentTest(unittest.TestCase):
    def test_periodic_channels_have_one_tangent_at_the_seam(self):
        """Key 0 and the closing key are the same pose of the next cycle.

        The tangent at each must come from the same pair of neighbours, or
        the loop pumps a velocity step through the seam every cycle: the
        forward neighbour of the closing key is key 1, not key 0 itself.
        """
        from bf import moves, powermove

        mech = powermove.load_mechanism("windmill")
        move = powermove.mechanism_to_move(mech)
        t, v = moves._key_tracks(move)
        m = moves._tangents(t, v)
        gap = np.abs(m[0] - m[-1])
        self.assertLess(float(gap.max()), 1.0, msg=dict(zip(range(v.shape[1]), np.round(gap, 1))))


if __name__ == "__main__":
    unittest.main()
