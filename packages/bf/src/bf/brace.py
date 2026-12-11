"""BRACE reference keypoints: real breaking motion as a 2D prior.

BRACE (the Breakdown Competition Dataset) is COCO-17 keypoints per video frame,
labelled toprock / footwork / powermove. It is S-Lab 1.0 **non-commercial**, so
this reader is a development tool only: nothing derived from it ships in the
product, and the `brace` extra is what makes it runnable.

The solver is already in mm, 3D and target-driven. BRACE is px, 2D and observed.
`to_bf` is the bridge between the two vocabularies; `bf.lift` is the bridge
between the two geometries.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np

# COCO-17, in the order BRACE stores them (flattened x, y, score).
COCO17 = (
    "nose",
    "l_eye",
    "r_eye",
    "l_ear",
    "r_ear",
    "l_shoulder",
    "r_shoulder",
    "l_elbow",
    "r_elbow",
    "l_wrist",
    "r_wrist",
    "l_hip",
    "r_hip",
    "l_knee",
    "r_knee",
    "l_ankle",
    "r_ankle",
)
COCO = {name: i for i, name in enumerate(COCO17)}

# bf joint <- COCO joint, for the joints COCO names directly.
DIRECT = {
    "head": "nose",
    "l_shoulder": "l_shoulder",
    "r_shoulder": "r_shoulder",
    "l_elbow": "l_elbow",
    "r_elbow": "r_elbow",
    "l_wrist": "l_wrist",
    "r_wrist": "r_wrist",
    "l_hip": "l_hip",
    "r_hip": "r_hip",
    "l_knee": "l_knee",
    "r_knee": "r_knee",
    "l_ankle": "l_ankle",
    "r_ankle": "r_ankle",
}


@dataclass(frozen=True)
class Segment:
    """One labelled BRACE segment: frames of COCO-17 keypoints and boxes."""

    year: str
    video_id: str
    segment: str
    move: str
    frame: np.ndarray  # (T,) int, ascending
    points: np.ndarray  # (T,17,3) px x, px y, score
    box: np.ndarray  # (T,5) x, y, w, h, score

    @property
    def frames(self) -> int:
        return int(self.points.shape[0])

    def __repr__(self) -> str:  # one line per segment is the whole point of list
        return f"{self.segment}  {self.move:<9} {self.frames:>4} frames"


def load(
    path: str | Path,
    *,
    year: str | None = None,
    video: str | None = None,
    move: str | None = None,
    segment: str | None = None,
) -> list[Segment]:
    """Read one BRACE parquet shard, optionally filtered, as `Segment`s."""
    import pandas as pd

    df = pd.read_parquet(Path(path))
    for column, value in (("year", year), ("video_id", video), ("move", move), ("segment", segment)):
        if value is not None:
            df = df[df[column] == value]
    out: list[Segment] = []
    keys = ("year", "video_id", "segment", "move")
    for (seg_year, video_id, seg_id, move_id), g in df.sort_values("frame").groupby(
        list(keys), sort=False
    ):
        points = np.stack(
            [np.asarray(k, dtype=np.float64).reshape(len(COCO17), 3) for k in g["keypoints"]]
        )
        box = np.stack([np.asarray(b, dtype=np.float64).reshape(5) for b in g["box"]])
        out.append(
            Segment(
                year=str(seg_year),
                video_id=str(video_id),
                segment=str(seg_id),
                move=str(move_id),
                frame=g["frame"].to_numpy(dtype=np.int64),
                points=points,
                box=box,
            )
        )
    return out


def to_bf(seg: Segment, min_score: float = 0.1) -> tuple[np.ndarray, np.ndarray]:
    """(T,25,2) pixel points and (T,25) confidence in the rig's joint order.

    Only joints COCO can speak to are filled. `pelvis` is the midpoint of the
    hips (the root the lift hangs from); everything else is NaN with zero
    confidence, for `bf.lift` to fill from the skeleton.
    """
    from .rig import IDX, JOINTS

    t = seg.frames
    pts = np.full((t, len(JOINTS), 2), np.nan)
    conf = np.zeros((t, len(JOINTS)))
    for name, coco in DIRECT.items():
        j = COCO[coco]
        ok = seg.points[:, j, 2] >= min_score
        pts[ok, IDX[name]] = seg.points[ok, j, :2]
        conf[ok, IDX[name]] = seg.points[ok, j, 2]

    # The pelvis is the root the whole lift hangs from; it is the midpoint of
    # the hips. The chest is deliberately NOT derived here: pinning it to the
    # shoulder line fights the 300 mm spine and bends the torso.
    for name, a, b in (("pelvis", "l_hip", "r_hip"),):
        ia, ib = COCO[a], COCO[b]
        ok = (seg.points[:, ia, 2] >= min_score) & (seg.points[:, ib, 2] >= min_score)
        pts[ok, IDX[name]] = (seg.points[ok, ia, :2] + seg.points[ok, ib, :2]) / 2.0
        conf[ok, IDX[name]] = np.minimum(seg.points[ok, ia, 2], seg.points[ok, ib, 2])
    return pts, conf


def to_2d(seg: Segment) -> tuple[np.ndarray, np.ndarray]:
    """(T,17,2) COCO pixel points and (T,) torso scale, no lift.

    The torso scale is the shoulder midpoint to hip midpoint distance: the one
    per-frame ruler a monocular view offers. It is a proxy for apparent size,
    not a calibration, and it is what makes distances comparable across the
    camera's zoom and cuts.
    """
    pts = seg.points[:, :, :2].copy()
    sh = (seg.points[:, COCO["l_shoulder"], :2] + seg.points[:, COCO["r_shoulder"], :2]) / 2.0
    hp = (seg.points[:, COCO["l_hip"], :2] + seg.points[:, COCO["r_hip"], :2]) / 2.0
    return pts, np.linalg.norm(sh - hp, axis=1)
