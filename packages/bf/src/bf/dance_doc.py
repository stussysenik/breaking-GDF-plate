"""dance-doc-v1: editable choreography source of truth.

A .breakfloor.json is the Figma-like authoring document. It compiles into the
.npz trial record the solver and gates consume.
"""

from __future__ import annotations

import json
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np

from .moves import NAN, Move, _pose_from_dict, _pose_to_dict
from .rig import BASE_HEIGHT_MM

DANCE_DOC_SCHEMA = "dance-doc-v1"
DEFAULT_FPS = 60.0
DEFAULT_BPM = 120.0


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _slug(name: str) -> str:
    return "".join(ch.lower() if ch.isalnum() else "-" for ch in name).strip("-") or "move"


def create_blank_doc(
    *,
    id: str = "blank",
    name: str = "Blank",
    height_mm: float = BASE_HEIGHT_MM,
    mass_kg: float = 70.0,
    bpm: float = DEFAULT_BPM,
    fps: float = DEFAULT_FPS,
    duration_s: float = 2.0,
) -> dict[str, Any]:
    pose = {
        "pelvis": [0.0, 0.0, 950.0],
        "tilt": 0.0,
        "yaw": 0.0,
        "roll": 0.0,
        "spine_pitch": 0.0,
        "spine_twist": 0.0,
        "hand_l": [NAN, NAN, 0.0, 0.0],
        "hand_r": [NAN, NAN, 0.0, 0.0],
        "foot_l": [NAN, NAN, 90.0, 1.0],
        "foot_r": [NAN, NAN, 90.0, 1.0],
        "head_look": [0.0, 0.0, 1700.0, 0.0],
    }
    return {
        "schema": DANCE_DOC_SCHEMA,
        "id": id,
        "name": name,
        "bpm": float(bpm),
        "fps": float(fps),
        "duration_s": float(duration_s),
        "subject": {"height_mm": float(height_mm), "mass_kg": float(mass_kg)},
        "tracks": {
            "body": [{"u": 0.0, "pose": deepcopy(pose)}, {"u": 1.0, "pose": deepcopy(pose)}],
            "camera": [],
        },
        "pins": [],
        "compiled": None,
        "meta": {"created_at": _now_iso(), "updated_at": _now_iso(), "source": "authored"},
    }


def _is_nan(v: Any) -> bool:
    return v is None or (isinstance(v, str) and v.lower() == "nan") or (isinstance(v, (int, float)) and np.isnan(v))


def _num(v: Any, name: str) -> float:
    n = float(v)
    if not np.isfinite(n):
        raise ValueError(f"{name} must be finite")
    return n


def _target(v: Any, default: list[float]) -> list[Any]:
    a = list(v) if isinstance(v, (list, tuple)) else list(default)
    while len(a) < 4:
        a.append(default[len(a)])
    out: list[Any] = []
    for i in range(3):
        out.append(NAN if _is_nan(a[i]) else float(a[i]))
    out.append(float(a[3]))
    return out


def normalize_pose(pose: dict[str, Any] | None) -> dict[str, Any]:
    p = pose or {}
    pelvis = p.get("pelvis", [0.0, 0.0, 950.0])
    return {
        "pelvis": [float(pelvis[0]), float(pelvis[1]), float(pelvis[2])],
        "tilt": float(p.get("tilt", 0.0)),
        "yaw": float(p.get("yaw", 0.0)),
        "roll": float(p.get("roll", 0.0)),
        "spine_pitch": float(p.get("spine_pitch", 0.0)),
        "spine_twist": float(p.get("spine_twist", 0.0)),
        "hand_l": _target(p.get("hand_l"), [NAN, NAN, 0.0, 0.0]),
        "hand_r": _target(p.get("hand_r"), [NAN, NAN, 0.0, 0.0]),
        "foot_l": _target(p.get("foot_l"), [NAN, NAN, 90.0, 1.0]),
        "foot_r": _target(p.get("foot_r"), [NAN, NAN, 90.0, 1.0]),
        "head_look": _target(p.get("head_look"), [0.0, 0.0, 1700.0, 0.0]),
    }


def validate_dance_doc(doc: Any) -> list[str]:
    errs: list[str] = []
    if not isinstance(doc, dict):
        return ["document must be an object"]
    if doc.get("schema") != DANCE_DOC_SCHEMA:
        errs.append(f'schema must be "{DANCE_DOC_SCHEMA}"')
    for f in ("id", "name", "bpm", "fps", "duration_s", "subject", "tracks", "pins", "meta"):
        if f not in doc:
            errs.append(f"missing field: {f}")
    subject = doc.get("subject")
    if not isinstance(subject, dict):
        errs.append("subject must be an object")
    else:
        for k in ("height_mm", "mass_kg"):
            if k not in subject:
                errs.append(f"missing field: subject.{k}")
            else:
                try:
                    if not float(subject[k]) > 0:
                        errs.append(f"subject.{k} must be > 0")
                except Exception:
                    errs.append(f"subject.{k} must be > 0")
    tracks = doc.get("tracks")
    if not isinstance(tracks, dict):
        errs.append("tracks must be an object")
        body = None
        camera = None
    else:
        body = tracks.get("body")
        camera = tracks.get("camera")
    if not isinstance(body, list) or not body:
        errs.append("tracks.body must be a non-empty array")
    else:
        for i, kf in enumerate(body):
            if not isinstance(kf, dict):
                errs.append(f"tracks.body[{i}] must be an object")
                continue
            if "u" not in kf:
                errs.append(f"missing field: tracks.body[{i}].u")
            else:
                try:
                    u = float(kf["u"])
                    if not (0.0 <= u <= 1.0):
                        errs.append(f"tracks.body[{i}].u must be in 0..1")
                except Exception:
                    errs.append(f"tracks.body[{i}].u must be in 0..1")
            if "pose" not in kf:
                errs.append(f"missing field: tracks.body[{i}].pose")
    if not isinstance(camera, list):
        errs.append("tracks.camera must be an array")
    if not isinstance(doc.get("pins"), list):
        errs.append("pins must be an array")
    for k in ("duration_s", "fps"):
        try:
            if not float(doc.get(k, 0)) > 0:
                errs.append(f"{k} must be > 0")
        except Exception:
            errs.append(f"{k} must be > 0")
    return errs


def move_to_dance_doc(move: Move, subject: dict[str, Any] | None = None) -> dict[str, Any]:
    s = subject or {"height_mm": BASE_HEIGHT_MM, "mass_kg": 70.0}
    doc = {
        "schema": DANCE_DOC_SCHEMA,
        "id": _slug(move.name),
        "name": move.name,
        "bpm": float(getattr(move, "bpm", DEFAULT_BPM)),
        "fps": float(DEFAULT_FPS),
        "duration_s": float(move.duration),
        "subject": {"height_mm": float(s.get("height_mm", BASE_HEIGHT_MM)), "mass_kg": float(s.get("mass_kg", 70.0))},
        "tracks": {
            "body": [{"u": float(u), "pose": normalize_pose(_pose_to_dict(pose))} for u, pose in move.keys],
            "camera": [],
        },
        "pins": [],
        "compiled": None,
        "meta": {"created_at": _now_iso(), "updated_at": _now_iso(), "source": "authored", "tags": list(getattr(move, "tags", ()))},
    }
    errs = validate_dance_doc(doc)
    if errs:
        raise ValueError("; ".join(errs))
    return doc


def dance_doc_to_move(doc: dict[str, Any]) -> Move:
    errs = validate_dance_doc(doc)
    if errs:
        raise ValueError("; ".join(errs))
    keys = []
    for kf in sorted(doc["tracks"]["body"], key=lambda k: float(k["u"])):
        pose = normalize_pose(kf["pose"])
        keys.append((float(kf["u"]), _pose_from_dict(pose)))
    return Move(
        name=str(doc.get("name", "Move")),
        duration=float(doc["duration_s"]),
        keys=keys,
        bpm=float(doc.get("bpm", DEFAULT_BPM)),
        tags=tuple(doc.get("meta", {}).get("tags", ())),
    )


def coerce_to_dance_doc(data: Any) -> dict[str, Any]:
    if isinstance(data, dict) and data.get("schema") == DANCE_DOC_SCHEMA:
        doc = deepcopy(data)
        doc["tracks"]["body"] = [{"u": float(k["u"]), "pose": normalize_pose(k.get("pose"))} for k in doc["tracks"].get("body", [])]
        doc["tracks"]["camera"] = list(doc["tracks"].get("camera", []))
        doc["pins"] = list(doc.get("pins", []))
        errs = validate_dance_doc(doc)
        if errs:
            raise ValueError("; ".join(errs))
        return doc
    if isinstance(data, dict) and isinstance(data.get("records"), list) and data["records"]:
        rec = data["records"][0]
        move = rec.get("meta", {}).get("move")
        if move:
            return move_to_dance_doc(Move(**{k: v for k, v in move.items() if k != "keys"}, keys=[(k[0], _pose_from_dict(k[1])) for k in move["keys"]]) if False else _move_from_raw(move), {"height_mm": rec.get("height_mm", BASE_HEIGHT_MM), "mass_kg": rec.get("mass_kg", 70.0)})
    if isinstance(data, dict) and "keypoints" in data and "force" in data:
        move = data.get("meta", {}).get("move")
        if move:
            return move_to_dance_doc(_move_from_raw(move), {"height_mm": data.get("height_mm", BASE_HEIGHT_MM), "mass_kg": data.get("mass_kg", 70.0)})
    if isinstance(data, dict) and "keys" in data and "duration" in data:
        return move_to_dance_doc(_move_from_raw(data))
    raise ValueError("unsupported document format")


def _move_from_raw(data: dict[str, Any]) -> Move:
    from .moves import move_from_dict
    return move_from_dict(data)


def read_dance_doc(path: str | Path) -> dict[str, Any]:
    data = json.loads(Path(path).read_text())
    return coerce_to_dance_doc(data)


def write_dance_doc(path: str | Path, doc: dict[str, Any]) -> Path:
    errs = validate_dance_doc(doc)
    if errs:
        raise ValueError("; ".join(errs))
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")
    return p


def export_starter_docs(out_dir: str | Path, moves: list[Move], subject: dict[str, Any] | None = None) -> list[Path]:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    paths = []
    for move in moves:
        doc = move_to_dance_doc(move, subject)
        paths.append(write_dance_doc(out / f"{_slug(move.name)}.breakfloor.json", doc))
    paths.append(write_dance_doc(out / "blank.breakfloor.json", create_blank_doc()))
    return paths
