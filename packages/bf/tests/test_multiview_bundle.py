"""The mv-bundle-1 writer: a take in, a self-describing bundle out.

The load-bearing invariant is that a bundle's residual is reproducible from
the bundle alone: `recompute_residuals` reads the stored pose, intrinsics and
joints - never the stored residual - and the test holds it to 1e-9. A joint
either view did not see stays None: absence is a fact, not a number to invent.
The header (format, units, take ids, fps) is pinned too, because the Studio
loader refuses a bundle that does not declare it.
"""

import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

MIN_VIS = 0.5


def _take(**overrides):
    """Two instants, three joints, a small rotation and a 1 m baseline."""
    from bf.multiview.bundle import Take

    theta = np.deg2rad(12.0)
    R = np.array([[np.cos(theta), 0, np.sin(theta)], [0, 1, 0], [-np.sin(theta), 0, np.cos(theta)]])
    n, j = 2, 3
    xy_A = np.array(
        [
            [[100.0, 200.0], [110.0, 210.0], [120.0, 220.0]],
            [[101.0, 201.0], [111.0, 211.0], [121.0, 221.0]],
        ]
    )
    xy_B = xy_A + np.array([60.0, -15.0])
    vis_A = np.array([[0.9, 0.9, 0.2], [0.9, 0.4, 0.9]])
    vis_B = np.array([[0.9, 0.9, 0.9], [0.9, 0.9, 0.9]])
    fields = dict(
        take_A="T2A",
        take_B="T2B",
        fps=1.0,
        d=np.full(n, -5.0),
        K_A=np.array([[720.0, 0, 480], [0, 720.0, 270], [0, 0, 1]]),
        K_B=np.array([[720.0, 0, 480], [0, 720.0, 270], [0, 0, 1]]),
        t=np.array([10.0, 11.0]),
        R=np.stack([R, R]),
        tvec=np.tile([1.0, 0.0, 0.0], (n, 1)),
        xy_A=xy_A,
        xy_B=xy_B,
        vis_A=vis_A,
        vis_B=vis_B,
        joint_names=("left_hip", "right_hip", "neck"),
        source="test take",
        world_frame="camera_A",
    )
    fields.update(overrides)
    return Take(**fields)


class TestTake(unittest.TestCase):
    def test_a_take_round_trips_through_npz(self):
        from bf.multiview.bundle import read_take

        take = _take()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "take.npz"
            np.savez(
                path,
                take_A=take.take_A,
                take_B=take.take_B,
                fps=take.fps,
                d=take.d,
                K_A=take.K_A,
                K_B=take.K_B,
                t=take.t,
                R=take.R,
                tvec=take.tvec,
                xy_A=take.xy_A,
                xy_B=take.xy_B,
                vis_A=take.vis_A,
                vis_B=take.vis_B,
                joint_names=np.array(take.joint_names),
                source=take.source,
                world_frame=take.world_frame,
            )
            back = read_take(path)
        self.assertEqual(back.take_A, "T2A")
        self.assertEqual(back.joint_names, take.joint_names)
        np.testing.assert_allclose(back.R, take.R)
        np.testing.assert_allclose(back.d, take.d)

    def test_a_joint_count_mismatch_is_refused(self):
        from bf.multiview.bundle import read_take

        take = _take()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "bad.npz"
            np.savez(
                path,
                take_A=take.take_A,
                take_B=take.take_B,
                fps=take.fps,
                d=take.d,
                K_A=take.K_A,
                K_B=take.K_B,
                t=take.t,
                R=take.R,
                tvec=take.tvec,
                xy_A=take.xy_A,
                xy_B=take.xy_B[:, :2],
                vis_A=take.vis_A,
                vis_B=take.vis_B,
            )
            with self.assertRaisesRegex(ValueError, r"xy_B"):
                read_take(path)


class TestBundle(unittest.TestCase):
    def test_header_is_self_describing(self):
        from bf.multiview.bundle import build_bundle

        b = build_bundle(_take())
        self.assertEqual(b["format"], "mv-bundle-1")
        self.assertEqual(b["units"], {"world": "m", "image": "px"})
        self.assertEqual((b["take_A"], b["take_B"]), ("T2A", "T2B"))
        self.assertEqual(b["fps"], 1.0)
        self.assertEqual(b["joint_names"], ["left_hip", "right_hip", "neck"])
        self.assertEqual(b["world_frame"], "camera_A")
        self.assertEqual(len(b["instants"]), 2)
        inst = b["instants"][0]
        self.assertEqual(len(inst["T_AB"]), 16)
        self.assertEqual(len(inst["K_A"]), 9)
        self.assertEqual(inst["d"], -5.0)
        T = np.asarray(inst["T_AB"]).reshape(4, 4)
        np.testing.assert_allclose(T[:3, :3], _take().R[0])
        np.testing.assert_allclose(T[:3, 3], [1.0, 0.0, 0.0])

    def test_every_stored_residual_recomputes_within_1e_9(self):
        from bf.multiview.bundle import build_bundle, read_bundle, recompute_residuals, write_bundle

        bundle = build_bundle(_take())
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "out" / "t2.json"
            write_bundle(bundle, path)
            back = read_bundle(path)
        stored = [(i, k, r) for i, inst in enumerate(back["instants"]) for k, r in enumerate(inst["residuals_px"])]
        recomputed = recompute_residuals(back)
        self.assertEqual(len(stored), len(recomputed))
        seen = 0
        for (i, k, r), (i2, k2, r2) in zip(stored, recomputed):
            self.assertEqual((i, k), (i2, k2))
            if r is None:
                self.assertIsNone(r2)
            else:
                seen += 1
                self.assertIsNotNone(r2)
                self.assertLessEqual(abs(r - r2), 1e-9, f"instant {i} joint {k}")
        self.assertGreater(seen, 0)

    def test_absence_is_visibility_not_an_invented_number(self):
        from bf.multiview.bundle import build_bundle

        b = build_bundle(_take())
        # instant 0 joint 2: vis_A 0.2 -> None; instant 1 joint 1: vis_B 0.4 -> None
        self.assertIsNone(b["instants"][0]["residuals_px"][2])
        self.assertIsNone(b["instants"][1]["residuals_px"][1])
        self.assertIsNotNone(b["instants"][0]["residuals_px"][0])

    def test_residual_is_the_pixel_sampson_distance(self):
        from bf.multiview import geometry
        from bf.multiview.bundle import residual_px, T_AB

        K, R, t = _take().K_A, _take().R[0], _take().tvec[0]
        T = T_AB(R, t)
        a, b = np.array([100.0, 200.0]), np.array([160.0, 185.0])
        want = np.sqrt(geometry.epipolar_residual(K, K, R, t, a, b))
        got = residual_px(K, K, T, a, b)
        self.assertAlmostEqual(got, want, places=12)

    def test_a_projected_correspondence_has_no_residual(self):
        from bf.multiview.bundle import residual_px, T_AB

        take = _take()
        K = take.K_A
        X = np.array([0.4, 0.1, 5.0])
        P_A = K @ np.hstack([np.eye(3), np.zeros((3, 1))])
        P_B = K @ np.hstack([take.R[0], take.tvec[0][:, None]])
        u = P_A @ np.append(X, 1.0)
        v = P_B @ np.append(X, 1.0)
        x_A, x_B = u[:2] / u[2], v[:2] / v[2]
        self.assertLess(residual_px(K, K, T_AB(take.R[0], take.tvec[0]), x_A, x_B), 1e-9)


if __name__ == "__main__":
    unittest.main()
