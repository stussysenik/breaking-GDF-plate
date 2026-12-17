"""The audio sync gate: sign convention, the overlap gate, and alias honesty.

A lag is a claim about which instant of B pairs with which instant of A. The
convention is pinned here: `d > 0` means B started later, pairing
`A[t] <-> B[t-d]`. The overlap gate is pinned with a case on both sides of the
boundary, because a few seconds of overlap can correlate by chance (measured
on this footage: 0.76 at 4.1 s of overlap - an artifact that outscored every
true candidate). And a looping track is shown to produce a family of equally
good lags: the score alone cannot choose between them, which is why sync is a
gate, not a number.
"""

import unittest

import numpy as np

FS = 16000


def _signal(seconds=90.0, seed=0):
    """Broadband test audio: noise plus gated tones, deterministic."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * FS)) / FS
    x = 0.05 * rng.standard_normal(len(t))
    gate = np.sin(2 * np.pi * 0.13 * t) > 0
    for f in (220.0, 330.0, 440.0, 880.0):
        x += 0.1 * np.sin(2 * np.pi * f * t) * gate
    return x


class TestMel(unittest.TestCase):
    def test_filterbank_shape_and_nonnegative(self):
        from bf.multiview import sync

        fb = sync.mel_filterbank(FS, 2 * (FS // sync.FPS))
        self.assertEqual(fb.shape, (40, FS // sync.FPS + 1))
        self.assertTrue((fb >= 0).all())
        self.assertTrue((fb.max(axis=1) > 0).all())


class TestLagConvention(unittest.TestCase):
    def test_positive_lag_means_b_started_later(self):
        from bf.multiview import sync

        x = _signal()
        k = int(3.0 * FS)  # B's clock starts 3 s after A's
        b = np.concatenate([x[k:], np.zeros(k)])
        A, B = sync.logmel(x, FS), sync.logmel(b, FS)
        best = sync.lag_scan(A, B, step_s=0.5, top=1)[0]
        self.assertAlmostEqual(best[1], 3.0, delta=0.5)


class TestOverlapGate(unittest.TestCase):
    def test_short_overlap_is_refused_long_overlap_is_scored(self):
        from bf.multiview import sync

        x = _signal()
        A = sync.logmel(x, FS)
        B = sync.logmel(x, FS)
        self.assertIsNotNone(sync.windowed_ncc(A, B, int(25 * sync.FPS)))
        self.assertIsNone(sync.windowed_ncc(A, B, int(35 * sync.FPS)))


class TestAliasFamily(unittest.TestCase):
    def test_a_loop_gives_a_family_of_equal_peaks(self):
        from bf.multiview import sync

        loop = _signal(10.0, seed=1)
        x = np.tile(loop, 9)
        A = sync.logmel(x, FS)
        B = sync.logmel(x, FS)
        peaks = sync.lag_scan(A, B, step_s=1.0, top=6)
        lags = [lag for _, lag in peaks]
        scores = [s for s, _ in peaks]
        # Every multiple of the loop period matches equally, and a stationary
        # loop matches at both signs: with no unique event there is no sign.
        self.assertGreaterEqual(len(peaks), 3)
        for lag in lags:
            self.assertAlmostEqual(abs(lag) % 10.0, 0.0, delta=1.0)
        self.assertLess(max(scores) - min(scores), 0.05)


if __name__ == "__main__":
    unittest.main()
