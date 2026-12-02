"""Trial record contract v1.

One file, one shape. The solver writes it, the editor and the web player read
it. Units are mm, N, s, kg; axes are right-handed with +Z up and the deck at
z = 0. Channel order inside a tile is fixed so hardware and software cannot
disagree silently.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

SCHEMA_VERSION = "1"
N_TILES = 9
CELLS_PER_TILE = 4
N_CELLS = 36
N_JOINTS = 25
TILE_PITCH_MM = 300.0
DECK_MM = 904.0
CELL_OFFSET_MM = 85.0
CHANNEL_ORDER = ("Q0", "Q1", "Q2", "Q3")
QUADRANTS = ((1, 1), (-1, 1), (-1, -1), (1, -1))
G_MM_S2 = 9810.0
MAX_CELL_BW = 5.0

REQUIRED_FIELDS = (
    "force",
    "keypoints",
    "K",
    "R",
    "t",
    "cue",
    "fps",
    "subject_mass_kg",
    "subject_height_mm",
    "gates",
    "meta",
)


def tile_centres() -> np.ndarray:
    """Nine tile centres on the deck, row-major (tile index = 3*iy + ix)."""
    steps = (-TILE_PITCH_MM, 0.0, TILE_PITCH_MM)
    return np.array([(x, y) for y in steps for x in steps], dtype=np.float64)


def cell_positions() -> np.ndarray:
    """36 cell centres in mm: tile centre plus quadrant offset."""
    out = []
    for cx, cy in tile_centres():
        for sx, sy in QUADRANTS:
            out.append((cx + sx * CELL_OFFSET_MM, cy + sy * CELL_OFFSET_MM))
    return np.array(out, dtype=np.float64)


def cell_index(tile: int, channel: int) -> int:
    return tile * CELLS_PER_TILE + channel


def bodyweight(mass_kg: float) -> float:
    return mass_kg * 9.81


def empty_gates(reason: str = "no result") -> dict:
    return {
        "gate1": {"status": "UNRUN", "reason": reason},
        "gate2": {"status": "UNRUN", "reason": "Moco muscle solve not run"},
        "gate3": {"status": "UNRUN", "reason": "no real breaking cohort"},
    }


def write_record(path: str | Path, **fields) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    missing = [f for f in REQUIRED_FIELDS if f not in fields]
    if missing:
        raise ValueError(f"missing fields: {', '.join(missing)}")
    payload = {k: np.asarray(v) for k, v in fields.items()}
    payload["gates"] = np.array(json.dumps(fields["gates"], sort_keys=True))
    payload["meta"] = np.array(json.dumps(fields["meta"], sort_keys=True))
    np.savez_compressed(path, **payload)
    return path


def read_record(path: str | Path) -> dict:
    with np.load(Path(path), allow_pickle=False) as z:
        rec = {k: z[k] for k in z.files}
    for key in ("gates", "meta"):
        if key in rec:
            rec[key] = json.loads(str(rec[key].item()))
    for key in ("fps", "cue", "subject_mass_kg", "subject_height_mm"):
        if key in rec:
            rec[key] = float(rec[key].item()) if key != "cue" else int(rec[key].item())
    return rec


def validate_record(rec: dict) -> list[str]:
    """Return one line per violation. Empty list means the record conforms."""
    bad: list[str] = []

    missing = [f for f in REQUIRED_FIELDS if f not in rec]
    if missing:
        return [f"missing field: {f}" for f in missing]

    force = np.asarray(rec["force"], dtype=np.float64)
    key = np.asarray(rec["keypoints"], dtype=np.float64)

    if force.ndim != 3 or force.shape[1:] != (N_TILES, CELLS_PER_TILE):
        bad.append(f"force shape: expected (T,{N_TILES},{CELLS_PER_TILE}), got {force.shape}")
    if key.ndim != 3 or key.shape[1:] != (N_JOINTS, 3):
        bad.append(f"keypoints shape: expected (T,{N_JOINTS},3), got {key.shape}")
    if force.ndim == 3 and key.ndim == 3 and force.shape[0] != key.shape[0]:
        bad.append(f"frame count: force {force.shape[0]} vs keypoints {key.shape[0]}")

    fps = float(np.asarray(rec["fps"]).item())
    if not fps > 0:
        bad.append(f"fps: expected > 0, got {fps}")

    meta = rec["meta"] if isinstance(rec["meta"], dict) else json.loads(str(rec["meta"]))
    if meta.get("channel_order") != list(CHANNEL_ORDER):
        bad.append(
            f"channel_order: expected {list(CHANNEL_ORDER)}, got {meta.get('channel_order')}"
        )

    if force.size:
        below = np.argwhere(force < -1.0)
        for t, tile, ch in below[:5]:
            bad.append(
                f"negative force: frame {int(t)} tile {int(tile)} {CHANNEL_ORDER[int(ch)]} = "
                f"{force[t, tile, ch]:.2f} N"
            )

    if key.size:
        off = np.abs(key[:, :, 2]).max()
        if off > 5000:
            bad.append(f"keypoints z: {off:.0f} mm is outside the working volume")

    # Optional in v1, but if present it must line up frame for frame: the spin
    # display reads it directly rather than re-deriving it in the browser.
    if "spin" in rec:
        spin = np.asarray(rec["spin"], dtype=np.float64)
        if spin.ndim != 2 or spin.shape[1] != 3:
            bad.append(f"spin shape: expected (T,3), got {spin.shape}")
        elif key.ndim == 3 and spin.shape[0] != key.shape[0]:
            bad.append(f"spin frames: {spin.shape[0]} vs keypoints {key.shape[0]}")

    # Optional v1.1: tangential shear force per cell (Fx,Fy) and per-frame mu demand.
    if "shear" in rec:
        shear = np.asarray(rec["shear"], dtype=np.float64)
        expected = (force.shape[0], N_TILES, CELLS_PER_TILE, 2) if force.ndim == 3 else None
        if shear.ndim != 4 or shear.shape[1:] != (N_TILES, CELLS_PER_TILE, 2):
            bad.append(f"shear shape: expected (T,{N_TILES},{CELLS_PER_TILE},2), got {shear.shape}")
        elif expected is not None and shear.shape[0] != expected[0]:
            bad.append(f"shear frames: {shear.shape[0]} vs force {expected[0]}")
        elif shear.size and not np.isfinite(shear).all():
            bad.append("shear values: expected finite numbers")

    if "mu_req" in rec:
        mu = np.asarray(rec["mu_req"], dtype=np.float64)
        if mu.ndim != 1:
            bad.append(f"mu_req shape: expected (T,), got {mu.shape}")
        elif key.ndim == 3 and mu.shape[0] != key.shape[0]:
            bad.append(f"mu_req frames: {mu.shape[0]} vs keypoints {key.shape[0]}")
        elif mu.size and (not np.isfinite(mu).all() or float(mu.min()) < -1e-6):
            bad.append(f"mu_req values: min {float(mu.min()):.3f}, must be finite and >= 0")

    return bad
