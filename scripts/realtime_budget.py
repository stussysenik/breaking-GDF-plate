"""Per-frame budget for the live tier: pose -> triangulate -> smooth.

The offline pipeline's expensive steps (SfM, lag search, assignment) exist to
repair an unconstrained capture; once the rig is calibrated and synced, the
per-frame cost is what this script times. Content does not change inference
cost, so real frames are optional and synthetic ones are the honest default.

Stages timed separately, then summed for 2 and 3 views (pose runs once per
view; everything after it runs once):
  pose      MediaPipe on one view, model_complexity=1
  triang    DLT for 17 joints from two 3x4 projection matrices (per-joint SVD)
  smooth    one EMA step over the 17 triangled joints

Usage: /tmp/rf/venv/bin/python scripts/realtime_budget.py [frames_dir] [--iters 40]
"""

from __future__ import annotations

import argparse
import time
from pathlib import Path

import numpy as np


def load_frames(dir_path: Path | None, n: int) -> list[np.ndarray]:
    if dir_path is None:
        rng = np.random.default_rng(0)
        return [rng.integers(0, 255, (540, 960, 3), dtype=np.uint8) for _ in range(n)]
    import cv2

    paths = sorted(p for p in dir_path.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"})
    if not paths:
        raise SystemExit(f"no frames in {dir_path}")
    frames = []
    for p in paths[:n]:
        img = cv2.imread(str(p))
        frames.append(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    return frames


def stats(samples: list[float]) -> tuple[float, float]:
    a = np.asarray(samples) * 1e3
    return float(np.median(a)), float(np.percentile(a, 95))


def project(P: np.ndarray, X: np.ndarray) -> np.ndarray:
    h = np.hstack([X, np.ones((len(X), 1))]) @ P.T
    return h[:, :2] / h[:, 2:3]


def triangulate(P1: np.ndarray, P2: np.ndarray, x1: np.ndarray, x2: np.ndarray) -> np.ndarray:
    out = []
    for (u1, v1), (u2, v2) in zip(x1, x2):
        A = np.array(
            [
                u1 * P1[2] - P1[0],
                v1 * P1[2] - P1[1],
                u2 * P2[2] - P2[0],
                v2 * P2[2] - P2[1],
            ]
        )
        _, _, vt = np.linalg.svd(A)
        X = vt[-1]
        out.append(X[:3] / X[3])
    return np.asarray(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("frames_dir", nargs="?", type=Path, default=None)
    ap.add_argument("--iters", type=int, default=40)
    ap.add_argument("--views", type=int, nargs="+", default=[2, 3])
    args = ap.parse_args()

    import mediapipe as mp

    frames = load_frames(args.frames_dir, args.iters)
    pose = mp.solutions.pose.Pose(static_image_mode=False, model_complexity=1)

    # One view of the pose stage, warm model.
    pose.process(frames[0])
    pose_times: list[float] = []
    for img in frames:
        t0 = time.perf_counter()
        pose.process(img)
        pose_times.append(time.perf_counter() - t0)
    pose.median, pose.p95 = stats(pose_times)  # type: ignore[attr-defined]

    # A plausible calibrated pair: f = 720 at 960 wide, 1 m baseline along x.
    K = np.array([[720.0, 0, 480.0], [0, 720.0, 270.0], [0, 0, 1.0]])
    P1 = K @ np.hstack([np.eye(3), np.zeros((3, 1))])
    P2 = K @ np.hstack([np.eye(3), np.array([[-1.0], [0.0], [0.0]])])
    rng = np.random.default_rng(1)
    X = rng.normal(size=(17, 3)) + [0.0, 0.0, 4.0]
    x1, x2 = project(P1, X) + rng.normal(scale=0.5, size=(17, 2)), project(P2, X) + rng.normal(
        scale=0.5, size=(17, 2)
    )

    tri_times: list[float] = []
    for _ in range(200):
        t0 = time.perf_counter()
        Y = triangulate(P1, P2, x1, x2)
        tri_times.append(time.perf_counter() - t0)
    tri_med, tri_p95 = stats(tri_times)

    state = np.zeros((17, 3))
    smooth_times: list[float] = []
    for _ in range(200):
        t0 = time.perf_counter()
        state += 0.5 * (Y - state)
        smooth_times.append(time.perf_counter() - t0)
    sm_med, sm_p95 = stats(smooth_times)

    print(f"frames: {'real ' + str(args.frames_dir) if args.frames_dir else 'synthetic'} x {len(frames)}")
    print(f"{'stage':<22}{'median ms':>10}{'p95 ms':>9}")
    print(f"{'pose (one view)':<22}{pose.median:>10.2f}{pose.p95:>9.2f}")
    print(f"{'triangulate 17 joints':<22}{tri_med:>10.3f}{tri_p95:>9.3f}")
    print(f"{'smooth 17 joints':<22}{sm_med:>10.3f}{sm_p95:>9.3f}")
    print()
    for views in args.views:
        total = views * pose.median + tri_med + sm_med
        print(f"{views} views: {total:6.2f} ms/frame -> {1000.0 / total:6.1f} fps (30 fps budget = 33.3 ms)")


if __name__ == "__main__":
    main()
