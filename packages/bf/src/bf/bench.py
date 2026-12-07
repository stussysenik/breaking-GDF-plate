"""The fixed bench: BRACE segments in, one comparable score out.

This is the `prepare.py` of the loop in this repo. The loop may change the
solver, the lift or the authored library; it may not change this file or the
bench set, or the number stops meaning anything.

Score, lower is better: the mean over segments of the five things Gate 1
already names, each normalised by its own limit.

    bone   max(0, bone_error - 2 mm) / 2      (the 2 mm bone gate)
    hinge  count of hinge violations
    snap   worst one-frame joint step / the height-scaled snap limit
    support  unsupported frames / frames
    slip   max(0, friction demanded - floor friction)

A segment that passes Gate 1 contributes zero. The terms are not a verdict:
they are a direction, and the verdict is still the gate's.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from . import rig
from .brace import Segment, to_bf
from .lift import LiftResult, lift, stature_px
from .solve import SolveConfig, solve_keypoints


@dataclass
class Trial:
    segment: str
    move: str
    frames: int
    lift: LiftResult
    gate: str
    body: float = 0.0
    numbers: dict = field(default_factory=dict)

    @property
    def penalty(self) -> float:
        n = self.numbers
        if not n:
            return 0.0
        snap_limit = 120.0 * (n.get("height_mm", rig.BASE_HEIGHT_MM) / rig.BASE_HEIGHT_MM)
        return (
            max(0.0, n["bone_dev_mm"] - 2.0) / 2.0
            + n["rom_violations"]
            + n["joint_step_mm"] / max(snap_limit, 1.0)
            + n["unsupported_frames"] / max(n["frames"], 1)
            + max(0.0, n["friction_req"] - n["friction"])
        )

    def line(self) -> str:
        n = self.numbers
        return (
            f"{self.move:<9} {self.segment:<32} {self.frames:>4}f "
            f"{self.lift.scale_mm_per_px:5.2f}mm/px body {self.body:4.2f}x "
            f"bone {n.get('bone_dev_mm', 0):6.1f} "
            f"rom {n.get('rom_violations', 0):2d} snap {n.get('joint_step_mm', 0):6.0f} "
            f"unsup {n.get('unsupported_frames', 0):4d} mu {n.get('friction_req', 0):5.2f} "
            f"{self.gate:<4} J {self.penalty:7.3f}"
        )


def trial(seg: Segment, cfg: SolveConfig | None = None, **lift_kwargs) -> Trial:
    points, _conf = to_bf(seg)
    res = lift(points, **lift_kwargs)
    cfg = cfg or SolveConfig(fps=30, cross_check=False)
    rec, _rep = solve_keypoints(res.keypoints, cfg)
    gate = rec["gates"]["gate1"]
    numbers = dict(gate.get("numbers", {}))
    numbers.setdefault("height_mm", cfg.height_mm)
    body = res.scale_mm_per_px * stature_px(points) / cfg.height_mm
    return Trial(seg.segment, seg.move, seg.frames, res, gate["status"], body, numbers)


def select(segments: list[Segment], per_family: int = 1) -> list[Segment]:
    """The bench set: the longest segments per family, one family each."""
    out = []
    for move in ("toprock", "footwork", "powermove"):
        family = [s for s in segments if s.move == move]
        family.sort(key=lambda s: (-s.frames, s.segment))
        out.extend(family[:per_family])
    return out


def run(segments: list[Segment], cfg: SolveConfig | None = None, **lift_kwargs) -> list[Trial]:
    return [trial(s, cfg, **lift_kwargs) for s in segments]


def score(trials: list[Trial]) -> float:
    return float(np.mean([t.penalty for t in trials])) if trials else float("inf")


def row(commit: str, trials: list[Trial], status: str, description: str) -> str:
    return "\t".join((commit, f"{score(trials):.6f}", status, description))
