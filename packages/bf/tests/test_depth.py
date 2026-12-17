"""Depth is the negative space of a projected bone.

A bone of length L projects to an in-plane displacement d; the depth is
the remainder z = +/-sqrt(L^2 - d^2). The sign is the only ambiguity, and
continuity with the previous frame resolves it. These tests pin the fiber
formula and the branch rule, including the round trip 3D -> 2D -> 3D.
"""

import math
import unittest

import numpy as np


class FiberDepthTest(unittest.TestCase):
    def test_remainder_is_pythagorean(self):
        from bf.depth import fiber_depth

        self.assertAlmostEqual(fiber_depth(500.0, 300.0), 400.0, places=9)
        self.assertAlmostEqual(fiber_depth(500.0, 0.0), 500.0, places=9)
        self.assertAlmostEqual(fiber_depth(500.0, 500.0), 0.0, places=9)

    def test_overshoot_clamps_to_zero(self):
        from bf.depth import fiber_depth

        # A projection longer than the bone is a measurement error; the
        # fiber is empty and the honest answer is zero depth, not NaN.
        self.assertEqual(fiber_depth(500.0, 520.0), 0.0)

    def test_round_trip_3d_to_2d_to_3d(self):
        from bf.depth import fiber_depth

        rng = np.random.default_rng(7)
        for _ in range(50):
            p = rng.normal(0.0, 400.0, size=3)
            # Side view: image plane is (y, z), depth is x.
            length = float(np.linalg.norm(p))
            in_plane = float(np.hypot(p[1], p[2]))
            self.assertAlmostEqual(fiber_depth(length, in_plane), abs(p[0]), places=9)


class BranchTest(unittest.TestCase):
    def test_continuity_picks_true_branch(self):
        from bf.depth import choose_branch

        magnitudes = [400.0, 250.0]
        prior = [390.0, -240.0]
        self.assertEqual(choose_branch(magnitudes, prior), [400.0, -250.0])

    def test_mirrored_branch_is_rejected(self):
        from bf.depth import choose_branch

        # The mirror of the truth is the only competitor; the prior that
        # continues the previous frame must beat it.
        truth = [380.0]
        mirror = [-380.0]
        prior = [370.0]
        got = choose_branch([380.0], prior)
        self.assertEqual(got, truth)
        self.assertNotEqual(got, mirror)


if __name__ == "__main__":
    unittest.main()
