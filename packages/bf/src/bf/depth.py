"""Depth as the negative space of a projected bone.

The 2D observation fixes the in-plane displacement of every bone; the
bone length fixes the total length, so the depth is the remainder
z = +/-sqrt(L^2 - d^2). The sign is the only ambiguity, and continuity
with the previous frame resolves it. Constraints (deck contact, symmetry,
seam periodicity) act as set intersection on top of this fiber.
"""

from __future__ import annotations

import math
from collections.abc import Sequence


def fiber_depth(length: float, in_plane: float) -> float:
    """Depth magnitude left of a bone of `length` projected to `in_plane`.

    An empty fiber (projection longer than the bone, a measurement error)
    clamps to zero rather than inventing an imaginary depth.
    """
    remainder = length * length - in_plane * in_plane
    if remainder <= 0.0:
        return 0.0
    return math.sqrt(remainder)


def choose_branch(magnitudes: Sequence[float], prior: Sequence[float]) -> list[float]:
    """Pick the sign of each depth magnitude closest to the prior.

    The prior is the previous frame's depth (continuity) or the mirrored
    half-cycle (symmetry); the branch that continues it wins.
    """
    if len(magnitudes) != len(prior):
        raise ValueError("magnitudes and prior must have equal length")
    return [
        magnitude if abs(magnitude - p) <= abs(-magnitude - p) else -magnitude
        for magnitude, p in zip(magnitudes, prior)
    ]
