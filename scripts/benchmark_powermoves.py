#!/usr/bin/env python3
"""Score every mechanism against a stored baseline.

The autoresearch loop needs a benchmark that can fail. Each mechanism is
expanded and gated by `generate_mechanism`, which is deterministic from the
files on disk, so runs are comparable. A regression is any clip that passed
and now fails, or any metric that worsened past tolerance in its own
direction. Exit 1 on regression.

    python3 scripts/benchmark_powermoves.py            # check
    python3 scripts/benchmark_powermoves.py --update   # accept current state
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "packages/bf/src"))

from bf import powermove  # noqa: E402

MECHS = ROOT / "data/mechanisms"
BASELINE = MECHS / "benchmark-baseline.json"

# direction: +1 means higher is better, -1 means lower is better.
METRICS = {
    "seam_pose_mm": -1,
    "seam_vel_mm_s": -1,
    "joint_step_mm": -1,
    "bone_dev_mm": -1,
    "surface_min_mm": +1,
    "trunk_min_mm": +1,
    "reach_mm": -1,
}
TOLERANCE = {"abs": 0.5, "rel": 0.01}


def score(name: str) -> dict:
    try:
        mech = powermove.load_mechanism(name)
    except Exception as exc:
        return {"ok": False, "reason": f"load: {exc}"}
    out = powermove.generate_mechanism(mech)
    if not out["ok"]:
        return {"ok": False, "reason": out["reason"]}
    return {"ok": True, "frames": out["frames"], "metrics": out["metrics"]}


def regressions(name: str, now: dict, base: dict) -> list[str]:
    if base.get("ok") and not now.get("ok"):
        return [f"{name}: was ok, now fails: {now.get('reason')}"]
    if not base.get("ok") or not now.get("ok"):
        return []
    out = []
    for metric, direction in METRICS.items():
        was = float(base["metrics"][metric])
        is_ = float(now["metrics"][metric])
        delta = (was - is_) * direction
        limit = TOLERANCE["abs"] + TOLERANCE["rel"] * abs(was)
        if delta > limit:
            out.append(f"{name}: {metric} {was} -> {is_}")
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--update", action="store_true", help="write the baseline")
    args = parser.parse_args()

    names = sorted(p.stem for p in MECHS.glob("*.json") if p != BASELINE)
    now = {name: score(name) for name in names}

    if args.update or not BASELINE.exists():
        BASELINE.write_text(json.dumps(now, indent=2, sort_keys=True) + "\n")
        print(f"baseline written: {BASELINE} ({len(now)} mechanisms)")
        return 0

    base = json.loads(BASELINE.read_text())
    bad = []
    for name in names:
        row = now[name]
        if row["ok"]:
            m = row["metrics"]
            print(
                f"{name:10s} ok  frames={row['frames']:4d} seam={m['seam_pose_mm']:8.2f}"
                f"/{m['seam_vel_mm_s']:8.2f} step={m['joint_step_mm']:7.2f}"
                f" bone={m['bone_dev_mm']:6.2f} surf={m['surface_min_mm']:7.2f}"
                f" trunk={m['trunk_min_mm']:7.1f} reach={m['reach_mm']:6.2f}"
            )
        else:
            print(f"{name:10s} FAIL {row['reason']}")
        bad += regressions(name, row, base.get(name, {"ok": False}))

    if bad:
        print("\nREGRESSIONS")
        for line in bad:
            print(f"- {line}")
        return 1
    print(f"\nno regression across {len(names)} mechanisms")
    return 0


if __name__ == "__main__":
    sys.exit(main())
