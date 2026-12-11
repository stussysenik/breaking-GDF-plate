"""The motion file: one dance move as rig joints over time.

The record (`.npz`) is a solved trial -- forces, verdicts, provenance. The
motion file is the animation alone: 25 joints in millimetres, a frame rate, the
rig that connects them. It is small enough for the browser and honest about
where it came from, so every producer writes it (an authored move, a lifted
BRACE segment, an imported capture) and every player reads it (the web
workbench, the studio, `bf vision`).

Schema ``motion-1``, JSON::

    {"schema": "motion-1", "id": "Toprock", "name": "Toprock",
     "source": "authored", "license": "repo", "frame": "deck",
     "fps": 60.0, "frames": 120, "duration_s": 2.0,
     "subject_height_mm": 1750.0,
     "joints": [...], "bones": [[0, 1], ...], "mass_fraction": [...],
     "keypoints": [[[x, y, z] * 25], ...],
     "camera": {...}, "floor_points": [[x, y, z], ...], "meta": {...}}

``frame`` says what the millimetres are relative to: ``deck`` is the solved
workbench frame (floor at z=0), ``capture`` is a raw gravity-aligned clip that
`bf vision` still has to align. Legacy files used ``frames`` for the keypoint
array and carried no schema; the reader accepts them, the writer always emits
``keypoints``.

``space`` says how to read the keypoints. ``"3d"`` (the default when absent) is
the shape above. ``"2d"`` is source-native pixels: ``keypoints`` is (T,J,2)
with ``joints`` naming the J joints, ``torso_scale`` is the per-frame torso
diagonal in pixels, and optional ``box`` (T,5) and ``gate`` (T,) carry the
detector box and the geometric plausibility flag. Pixels are not a metric
space, so 2D records never claim millimetres or a subject height.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from . import rig

MOTION_SCHEMA = "motion-1"
LEGACY_KEYS = ("frames", "keypoints")


@dataclass(frozen=True)
class Motion:
    keypoints: np.ndarray  # (T, 25, 3) millimetres, or (T, J, 2) pixels when space == "2d"
    fps: float
    subject_height_mm: float
    id: str = "motion"
    name: str = ""
    source: str = "unknown"
    license: str = ""
    frame: str = "deck"
    camera: dict | None = None
    floor_points: np.ndarray | None = None
    meta: dict = field(default_factory=dict)
    space: str = "3d"
    joints: tuple[str, ...] | None = None
    torso_scale: np.ndarray | None = None
    box: np.ndarray | None = None
    gate: np.ndarray | None = None

    @property
    def frames(self) -> int:
        return int(self.keypoints.shape[0])

    @property
    def duration_s(self) -> float:
        return self.frames / self.fps if self.fps > 0 else 0.0

    def payload(self) -> dict:
        if self.space == "2d":
            out = {
                "schema": MOTION_SCHEMA,
                "space": "2d",
                "units": "px",
                "id": self.id,
                "name": self.name or self.id,
                "source": self.source,
                "license": self.license,
                "fps": round(float(self.fps), 6),
                "frames": self.frames,
                "duration_s": round(self.duration_s, 6),
                "joints": list(self.joints or ()),
                "keypoints": np.round(np.asarray(self.keypoints, dtype=float), 3).tolist(),
                "torso_scale": np.round(np.asarray(self.torso_scale, dtype=float), 3).tolist()
                if self.torso_scale is not None
                else [],
                "meta": self.meta,
            }
            if self.box is not None:
                out["box"] = np.round(np.asarray(self.box, dtype=float), 3).tolist()
            if self.gate is not None:
                out["gate"] = [int(g) for g in self.gate]
            return out
        out = {
            "schema": MOTION_SCHEMA,
            "space": "3d",
            "id": self.id,
            "name": self.name or self.id,
            "source": self.source,
            "license": self.license,
            "frame": self.frame,
            "fps": round(float(self.fps), 6),
            "frames": self.frames,
            "duration_s": round(self.duration_s, 6),
            "subject_height_mm": round(float(self.subject_height_mm), 3),
            "joints": list(rig.JOINTS),
            "bones": [[int(rig.IDX[a]), int(rig.IDX[b])] for a, b in rig.BONES],
            "mass_fraction": [round(float(w), 6) for w in rig.MASS_FRACTION],
            "keypoints": np.round(np.asarray(self.keypoints, dtype=float), 3).tolist(),
            "meta": self.meta,
        }
        if self.camera:
            out["camera"] = self.camera
        if self.floor_points is not None:
            out["floor_points"] = np.round(np.asarray(self.floor_points), 3).tolist()
        return out

    def write(self, path: str | Path) -> Path:
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(self.payload(), separators=(",", ":")))
        return path


def motion_from_keypoints(
    keypoints: np.ndarray,
    fps: float,
    subject_height_mm: float = rig.BASE_HEIGHT_MM,
    *,
    id: str = "motion",
    name: str = "",
    source: str = "unknown",
    license: str = "",
    frame: str = "deck",
    camera: dict | None = None,
    floor_points: np.ndarray | None = None,
    meta: dict | None = None,
) -> Motion:
    kp = np.asarray(keypoints, dtype=float)
    if kp.ndim != 3 or kp.shape[1:] != (rig.N, 3):
        raise ValueError(f"keypoints must be (T,{rig.N},3), got {kp.shape}")
    return Motion(
        keypoints=kp,
        fps=float(fps),
        subject_height_mm=float(subject_height_mm),
        id=id,
        name=name,
        source=source,
        license=license,
        frame=frame,
        camera=camera,
        floor_points=floor_points,
        meta=dict(meta or {}),
    )


def motion_from_2d_keypoints(
    keypoints: np.ndarray,
    fps: float,
    *,
    joints: tuple[str, ...] | list[str],
    torso_scale: np.ndarray,
    box: np.ndarray | None = None,
    gate: np.ndarray | None = None,
    id: str = "motion-2d",
    name: str = "",
    source: str = "unknown",
    license: str = "",
    meta: dict | None = None,
) -> Motion:
    """A source-native 2D record: pixels, torso scale, no invented depth."""
    kp = np.asarray(keypoints, dtype=float)
    if kp.ndim != 3 or kp.shape[2] != 2:
        raise ValueError(f"2D keypoints must be (T,J,2), got {kp.shape}")
    if len(joints) != kp.shape[1]:
        raise ValueError(f"{len(joints)} joint names for {kp.shape[1]} keypoint columns")
    scale = np.asarray(torso_scale, dtype=float)
    if scale.shape != (kp.shape[0],):
        raise ValueError(f"torso_scale must be ({kp.shape[0]},), got {scale.shape}")
    return Motion(
        keypoints=kp,
        fps=float(fps),
        subject_height_mm=0.0,
        id=id,
        name=name,
        source=source,
        license=license,
        frame="image",
        meta=dict(meta or {}),
        space="2d",
        joints=tuple(joints),
        torso_scale=scale,
        box=None if box is None else np.asarray(box, dtype=float),
        gate=None if gate is None else np.asarray(gate, dtype=np.uint8),
    )


def motion_from_record(rec: dict, *, id: str | None = None) -> Motion:
    """A solved record's animation, without its forces or verdicts."""
    meta = dict(rec.get("meta") or {})
    moves = meta.get("moves") or []
    name = moves[0] if moves else "motion"
    camera = None
    if all(k in rec for k in ("K", "R", "t")):
        camera = {
            "K": np.asarray(rec["K"], dtype=float).round(6).tolist(),
            "R": np.asarray(rec["R"], dtype=float).round(6).tolist(),
            "t": np.asarray(rec["t"], dtype=float).round(6).tolist(),
        }
    keep = {k: meta[k] for k in ("source", "moves", "solver", "created", "loop") if k in meta}
    return motion_from_keypoints(
        np.asarray(rec["keypoints"], dtype=float),
        float(np.asarray(rec["fps"]).item()),
        float(np.asarray(rec["subject_height_mm"]).item()),
        id=id or name,
        name=name,
        source=str(meta.get("source", "record")),
        license=str(meta.get("license", "")),
        camera=camera,
        meta=keep,
    )


def validate(data: dict) -> list[str]:
    """Everything the schema promises, checked. Empty means valid."""
    problems: list[str] = []
    schema = data.get("schema")
    if schema is not None and schema != MOTION_SCHEMA:
        problems.append(f"schema {schema!r}, expected {MOTION_SCHEMA!r}")
    space = data.get("space")
    if space not in (None, "3d", "2d"):
        problems.append(f"space {space!r}, expected '3d' or '2d'")
        return problems
    if space == "2d":
        return problems + _validate_2d(data)
    kp = data.get("keypoints", data.get("frames"))
    if kp is None:
        problems.append("missing keypoints")
        return problems
    a = np.asarray(kp, dtype=float)
    if a.ndim != 3 or a.shape[1:] != (rig.N, 3):
        problems.append(f"keypoints must be (T,{rig.N},3), got {a.shape}")
    if a.shape[0] < 3:
        problems.append(f"need at least 3 frames, got {a.shape[0]}")
    if not np.isfinite(a).all():
        problems.append("keypoints contain non-finite numbers")
    fps = data.get("fps")
    if fps is None or float(fps) <= 0:
        problems.append("fps must be positive")
    height = data.get("subject_height_mm")
    if height is None or float(height) <= 0:
        problems.append("subject_height_mm must be positive")
    if "frames" in data and "keypoints" in data and int(data["frames"]) != a.shape[0]:
        problems.append(f"frames says {data['frames']}, keypoints has {a.shape[0]}")
    joints = data.get("joints")
    if joints is not None and list(joints) != list(rig.JOINTS):
        missing = [n for n in rig.JOINTS if n not in joints]
        if missing:
            problems.append(f"missing joints {', '.join(missing)}")
    for a_i, b_i in data.get("bones") or []:
        if not (0 <= int(a_i) < rig.N and 0 <= int(b_i) < rig.N):
            problems.append(f"bone index out of range: {a_i}-{b_i}")
            break
    return problems


def _validate_2d(data: dict) -> list[str]:
    """The 2D promises: pixels, named joints, one torso scale per frame."""
    problems: list[str] = []
    kp = data.get("keypoints")
    if kp is None:
        return ["missing keypoints"]
    a = np.asarray(kp, dtype=float)
    if a.ndim != 3 or a.shape[2] != 2:
        problems.append(f"2D keypoints must be (T,J,2), got {a.shape}")
        return problems
    if a.shape[0] < 3:
        problems.append(f"need at least 3 frames, got {a.shape[0]}")
    if not np.isfinite(a).all():
        problems.append("keypoints contain non-finite numbers")
    joints = data.get("joints")
    if not joints or len(joints) != a.shape[1]:
        problems.append(f"joints must name the {a.shape[1]} keypoint columns")
    fps = data.get("fps")
    if fps is None or float(fps) <= 0:
        problems.append("fps must be positive")
    scale = data.get("torso_scale")
    if scale is None or np.asarray(scale, dtype=float).shape != (a.shape[0],):
        problems.append(f"torso_scale must be ({a.shape[0]},)")
    if "box" in data and np.asarray(data["box"], dtype=float).shape != (a.shape[0], 5):
        problems.append(f"box must be ({a.shape[0]},5)")
    if "gate" in data and np.asarray(data["gate"]).shape != (a.shape[0],):
        problems.append(f"gate must be ({a.shape[0]},)")
    if "frames" in data and int(data["frames"]) != a.shape[0]:
        problems.append(f"frames says {data['frames']}, keypoints has {a.shape[0]}")
    return problems


def read(path: str | Path) -> Motion:
    path = Path(path)
    data = json.loads(path.read_text())
    problems = validate(data)
    if problems:
        raise ValueError(f"{path.name}: " + "; ".join(problems))
    kp = np.asarray(data.get("keypoints", data.get("frames")), dtype=float)
    if data.get("space") == "2d":
        return Motion(
            keypoints=kp,
            fps=float(data["fps"]),
            subject_height_mm=0.0,
            id=str(data.get("id") or path.stem),
            name=str(data.get("name") or ""),
            source=str(data.get("source") or "unknown"),
            license=str(data.get("license") or ""),
            frame="image",
            meta=dict(data.get("meta") or {}),
            space="2d",
            joints=tuple(data.get("joints") or ()),
            torso_scale=np.asarray(data["torso_scale"], dtype=float),
            box=np.asarray(data["box"], dtype=float) if data.get("box") is not None else None,
            gate=np.asarray(data["gate"], dtype=np.uint8) if data.get("gate") is not None else None,
        )
    return Motion(
        keypoints=kp,
        fps=float(data["fps"]),
        subject_height_mm=float(data["subject_height_mm"]),
        id=str(data.get("id") or path.stem),
        name=str(data.get("name") or ""),
        source=str(data.get("source") or "unknown"),
        license=str(data.get("license") or ""),
        frame=str(data.get("frame") or "capture"),
        camera=data.get("camera"),
        floor_points=(
            np.asarray(data["floor_points"], dtype=float)
            if data.get("floor_points") is not None
            else None
        ),
        meta=dict(data.get("meta") or {}),
    )
