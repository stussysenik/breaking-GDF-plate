"""The numerics every stage after SfM shares, pinned by their invariants.

Triangulation is a midpoint of two rays and carries a covariance: depth
error grows with the square of depth, so the test states that scaling
rather than a magic number. The epipolar residual is the gate that decides
whether a joint pair is even worth triangulating. The similarity alignment
is how two independent room clouds meet - with a known answer injected
and noise around it.
"""

import unittest

import numpy as np


def _cams():
    """Two cameras, 1 m apart along x, second looking back at the same scene."""
    K = np.array([[800.0, 0, 320], [0, 800.0, 240], [0, 0, 1]])
    R1, t1 = np.eye(3), np.zeros(3)
    # second camera at (1, 0, 0), rotated ~20 deg around y toward the point
    theta = np.deg2rad(20)
    R2 = np.array([[np.cos(theta), 0, np.sin(theta)], [0, 1, 0], [-np.sin(theta), 0, np.cos(theta)]])
    t2 = np.array([1.0, 0.0, 0.0])
    return K, (R1, t1), (R2, t2)


def _project(K, R, t, X):
    x = K @ (R @ X + t)
    return x[:2] / x[2]


class TestTriangulation(unittest.TestCase):
    def test_a_point_in_front_is_recovered(self):
        from bf.multiview import geometry

        K, (R1, t1), (R2, t2) = _cams()
        X = np.array([0.3, 0.2, 6.0])
        x1, x2 = _project(K, R1, t1, X), _project(K, R2, t2, X)
        P1 = K @ np.hstack([R1, t1[:, None]])
        P2 = K @ np.hstack([R2, t2[:, None]])
        out = geometry.triangulate_point(P1, P2, x1, x2)
        self.assertTrue(out.in_front)
        np.testing.assert_allclose(out.X, X, atol=1e-6)

    def test_a_point_behind_is_refused(self):
        from bf.multiview import geometry

        K, (R1, t1), (R2, t2) = _cams()
        X = np.array([0.3, 0.2, -6.0])  # behind both cameras
        x1, x2 = _project(K, R1, t1, X), _project(K, R2, t2, X)
        P1 = K @ np.hstack([R1, t1[:, None]])
        P2 = K @ np.hstack([R2, t2[:, None]])
        out = geometry.triangulate_point(P1, P2, x1, x2)
        self.assertFalse(out.in_front)

    def test_depth_sigma_scales_with_the_square_of_depth(self):
        from bf.multiview import geometry

        # sigma_z ~ z^2 sigma_d / (f b): doubling z must quadruple sigma_z
        near = geometry.depth_sigma(z=5.0, sigma_px=1.0, f_px=800.0, baseline_m=1.0)
        far = geometry.depth_sigma(z=10.0, sigma_px=1.0, f_px=800.0, baseline_m=1.0)
        self.assertAlmostEqual(far / near, 4.0, places=6)
        # and a wider baseline halves it
        wide = geometry.depth_sigma(z=5.0, sigma_px=1.0, f_px=800.0, baseline_m=2.0)
        self.assertAlmostEqual(near / wide, 2.0, places=6)


class TestEpipolarResidual(unittest.TestCase):
    def test_consistent_pair_is_near_zero_and_noise_grows_it(self):
        from bf.multiview import geometry

        K, (R1, t1), (R2, t2) = _cams()
        X = np.array([0.3, 0.2, 6.0])
        x1, x2 = _project(K, R1, t1, X), _project(K, R2, t2, X)
        # relative pose cam2_from_cam1
        R = R2 @ R1.T
        t = t2 - R @ t1
        r0 = geometry.epipolar_residual(K, K, R, t, x1, x2)
        self.assertLess(r0, 1e-9)
        r1 = geometry.epipolar_residual(K, K, R, t, x1, x2 + np.array([3.0, -2.0]))
        self.assertGreater(r1, 1.0)


class TestSimilarityAlignment(unittest.TestCase):
    def test_known_similarity_is_recovered(self):
        from bf.multiview import geometry

        rng = np.random.default_rng(0)
        X = rng.standard_normal((40, 3)) * np.array([2.0, 1.5, 3.0])
        s = 2.5
        th = 0.7
        R = np.array([[np.cos(th), -np.sin(th), 0], [np.sin(th), np.cos(th), 0], [0, 0, 1.0]])
        t = np.array([1.0, -2.0, 0.5])
        Y = (s * (R @ X.T)).T + t + rng.standard_normal(X.shape) * 1e-3
        out = geometry.align_sim3d(X, Y)
        np.testing.assert_allclose(out.scale, s, rtol=1e-3)
        np.testing.assert_allclose(out.R, R, atol=1e-3)
        np.testing.assert_allclose(out.t, t, atol=1e-2)

    def test_outliers_are_rejected(self):
        from bf.multiview import geometry

        rng = np.random.default_rng(1)
        X = rng.standard_normal((60, 3))
        Y = X * 1.5 + np.array([0.3, 0.1, -0.2])
        Y[:12] += rng.standard_normal((12, 3)) * 5.0  # 20 % gross outliers
        out = geometry.align_sim3d(X, Y, with_ransac=True)
        self.assertAlmostEqual(out.scale, 1.5, places=2)
        self.assertGreaterEqual(out.inlier_ratio, 0.75)


if __name__ == "__main__":
    unittest.main()
