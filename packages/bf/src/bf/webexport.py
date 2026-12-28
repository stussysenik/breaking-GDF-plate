"""Compile trial records into the compact JSON the browser player reads.

The .npz stays the source of truth. These files are a lossy view: two decimals
of millimetres and newtons, optionally strided frames. Nothing is recomputed.
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import numpy as np

from . import record
from .rig import BONES, IDX, JOINTS, MASS_FRACTION

WEB_SCHEMA = "web-2"


def _check_exportable(rec: dict, where: str = "web bundle") -> None:
    """The web bundle ships publicly: 3D records with a shippable licence only.

    BRACE is S-Lab 1.0 non-commercial, so nothing derived from it may enter
    apps/web/records.json, and a 2D motion carries no forces or gates for the
    browser player to read.
    """
    meta = rec.get("meta") or {}
    if str(meta.get("space", "3d")) == "2d":
        raise ValueError(f"refusing a 2D motion in the {where}: the browser player reads 3D records")
    lic = str(meta.get("license") or "")
    if "non-commercial" in lic.lower() or "noncommercial" in lic.lower():
        raise ValueError(f"refusing non-commercial data in the {where}: licence {lic!r}")


def _common(rec: dict) -> dict:
    """Geometry every record shares; written once per bundle, not per move."""
    return {
        "joints": list(JOINTS),
        "mass_fraction": [round(float(w), 6) for w in MASS_FRACTION],
        "bones": [[int(IDX[a]), int(IDX[b])] for a, b in BONES],
        "cells": record.cell_positions().round(2).tolist(),
        "tile_centres": record.tile_centres().round(2).tolist(),
        "channel_order": list(record.CHANNEL_ORDER),
        "deck_mm": record.DECK_MM,
        "tile_pitch_mm": record.TILE_PITCH_MM,
        "cell_offset_mm": record.CELL_OFFSET_MM,
        "K": np.asarray(rec["K"], dtype=float).round(6).tolist(),
        "R": np.asarray(rec["R"], dtype=float).round(6).tolist(),
        "t": np.asarray(rec["t"], dtype=float).round(6).tolist(),
    }


def _frames(rec: dict, stride: int) -> dict:
    """The per-frame arrays, strided and rounded."""
    force = np.asarray(rec["force"], dtype=np.float64)[::stride]
    keys = np.asarray(rec["keypoints"], dtype=np.float64)[::stride]
    out = {
        "fps": float(np.asarray(rec["fps"]).item()) / stride,
        "frames": int(force.shape[0]),
        "mass_kg": float(np.asarray(rec["subject_mass_kg"]).item()),
        "height_mm": float(np.asarray(rec["subject_height_mm"]).item()),
        "cue": int(np.asarray(rec["cue"]).item()) // stride,
        "keypoints": np.round(keys, 2).tolist(),
        "force": np.round(force, 2).tolist(),
        "gates": rec["gates"],
        "meta": rec["meta"],
    }
    if "spin" in rec:
        spin = np.asarray(rec["spin"], dtype=np.float64)[::stride]
        out["spin"] = np.round(spin, 3).tolist()
    if "mu_req" in rec:
        mu = np.asarray(rec["mu_req"], dtype=np.float64)[::stride]
        out["mu_req"] = np.round(mu, 3).tolist()
    if "grip" in rec:
        grip = np.asarray(rec["grip"], dtype=np.float64)[::stride]
        out["grip"] = np.rint(grip).astype(int).tolist()
    if "dcop" in rec:
        dc = np.asarray(rec["dcop"], dtype=np.float64)[::stride]
        # NaN means "no CoP this frame"; JSON has no NaN, so it becomes null.
        out["dcop"] = [[round(float(v), 1) if np.isfinite(v) else None for v in row] for row in dc]
    if "authoring" in rec:
        out["authoring"] = rec["authoring"]
    return out


def export_web(path: str | Path, out: str | Path, stride: int = 1) -> Path:
    """One record, one file. Kept for a single shared trial."""
    rec = record.read_record(path)
    _check_exportable(rec)
    if stride < 1:
        raise ValueError("stride must be >= 1")
    payload = {
        "schema": WEB_SCHEMA,
        "source": Path(path).name,
        **_common(rec),
        **_frames(rec, stride),
    }
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, separators=(",", ":")))
    return out


def bundle_payload(
    entries: list[tuple[str, list[str], dict]], stride: int = 1, source: str = "authored"
) -> dict:
    """Build the bundle object. The static export and the live solver share it.

    `entries` is a list of (id, tags, record). Geometry is written once; each
    entry carries only its own frames and verdicts. `source` is the bundle's
    provenance: an authored move library, or the capture a re-solve came from.
    """
    if stride < 1:
        raise ValueError("stride must be >= 1")
    if not entries:
        raise ValueError("no records to export")
    for _rid, _tags, rec in entries:
        _check_exportable(rec)
    first = entries[0][2]
    return {
        "schema": WEB_SCHEMA,
        "built": date.today().isoformat(),
        "solver": first["meta"].get("solver", "bf"),
        "source": source,
        **_common(first),
        "records": [
            {"id": rid, "name": rid, "tags": list(tags), **_frames(rec, stride)}
            for rid, tags, rec in entries
        ],
    }


def export_bundle(entries: list[tuple[str, list[str], dict]], out: str | Path, stride: int = 1) -> Path:
    """Write every record into one file so the viewer animates them all."""
    payload = bundle_payload(entries, stride)
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, separators=(",", ":")))
    return out
