"""Cross-view agreement baseline: one estimator, one measure, one JSON.

For every paired instant whose room residual is under the gate, pair A[t] with
B[round(t - d)] and measure each joint's pixel Sampson residual under the
refined T_AB. Identity is whatever the estimator found (the most prominent
dancer per view) - this is the number the identity stage must beat, not
correct for it.

Same-measure discipline: every estimator (mediapipe, rtmpose, sapiens) runs
through this script with `--estimator <name>` and the same take/pose arrays, so
a table difference is the estimator, not the harness.

Usage (repo root):
  python scripts/pose_baseline.py --out /tmp/rf/baseline-mediapipe.json
The take npz is /tmp/rf/tab.npz-shaped (t, R, tvec, res) and the pose npz is
/tmp/rf/pose_all.npz-shaped (<tag>_xy, <tag>_vis for t2a and t2b).
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "packages/bf/src"))
from bf.multiview.geometry import epipolar_residual  # noqa: E402

TAKE = "/tmp/rf/tab.npz"
POSES = "/tmp/rf/pose_all.npz"
VISIBILITY = 0.5  # a joint counts when both views see it above this


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--take", default=TAKE)
    ap.add_argument("--poses", default=POSES)
    ap.add_argument("--estimator", default="mediapipe")
    ap.add_argument("--f", type=float, default=720.0, help="focal px at --width")
    ap.add_argument("--width", type=int, default=960)
    ap.add_argument("--height", type=int, default=540)
    ap.add_argument("--d", type=float, default=-5.0, help="B time = A time - d")
    ap.add_argument("--room-gate", type=float, default=5.0, help="max room residual px")
    ap.add_argument("--joints", help="comma-separated joint indices to score (default: all)")
    ap.add_argument("--out", help="JSON path; stdout summary when omitted")
    args = ap.parse_args()

    K = np.array([[args.f, 0, args.width / 2], [0, args.f, args.height / 2], [0, 0, 1]])
    take = np.load(args.take)
    poses = np.load(args.poses)
    joints = [int(j) for j in args.joints.split(",")] if args.joints else range(poses["t2a_xy"].shape[1])
    rows = []
    for t, R, tvec, room in zip(take["t"], take["R"], take["tvec"], take["res"]):
        if room >= args.room_gate:
            continue
        b = round(int(t) - args.d)
        if b < 0 or b >= len(poses["t2b_xy"]):
            continue
        res = []
        for k in joints:
            if poses["t2a_vis"][t, k] > VISIBILITY and poses["t2b_vis"][b, k] > VISIBILITY:
                r = epipolar_residual(K, K, R, tvec, poses["t2a_xy"][t, k], poses["t2b_xy"][b, k])
                res.append(float(np.sqrt(r)))
        if res:
            rows.append({"t": int(t), "b": int(b), "room_px": float(room),
                         "median_px": float(np.median(res)), "joints": res})

    joint_medians = [np.median(r["joints"]) for r in rows]
    all_joints = np.concatenate([r["joints"] for r in rows]) if rows else np.array([])
    rng = np.random.default_rng(0)
    boot = [np.median(np.concatenate([rows[i]["joints"] for i in rng.integers(0, len(rows), len(rows))]))
            for _ in range(500)] if rows else []
    report = {
        "estimator": args.estimator,
        "measure": "sampson_px",
        "d": args.d,
        "room_gate_px": args.room_gate,
        "f_px": args.f,
        "joints_scored": len(list(joints)),
        "accepted_instants": len(rows),
        "paired_joints": int(all_joints.size),
        "median_px": float(np.median(all_joints)) if all_joints.size else None,
        "median_ci95_px": [float(np.percentile(boot, 2.5)), float(np.percentile(boot, 97.5))] if boot else None,
        "p10_px": float(np.percentile(all_joints, 10)) if all_joints.size else None,
        "p90_px": float(np.percentile(all_joints, 90)) if all_joints.size else None,
        "instant_median_px": float(np.median(joint_medians)) if joint_medians else None,
        "rows": rows,
    }
    text = json.dumps(report, indent=1)
    if args.out:
        Path(args.out).write_text(text + "\n")
        print(f"{args.estimator}: {len(rows)} instants, {all_joints.size} joints, "
              f"median {report['median_px']:.1f} px -> {args.out}")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
