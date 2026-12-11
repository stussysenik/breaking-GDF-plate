"""2D analysis that never pretends to have depth.

BRACE keypoint scores are a constant 1.0, so confidence cannot accept or
reject a frame; occlusion is inferred from geometry instead. Every distance is
divided by the per-frame torso scale, every metric is computed only over frames
that passed the gate, and every metric reports the coverage it was computed
over. What needs depth is refused by name, not approximated.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

from .brace import COCO, COCO17
from .motion import Motion

# Plausible bone length / torso scale bands, in torso-diagonal units. Standing
# ratios are ~0.6 (upper arm), ~0.5 (forearm), ~0.9 (thigh), ~0.85 (shin),
# ~0.8 (shoulder width), ~0.65 (hip width). Foreshortening can shrink a bone to
# nothing, so the floor is low; the ceiling is generous because a torso tilted
# toward the camera under-measures the diagonal and inflates every ratio.
BONE_BANDS = {
    ("l_shoulder", "l_elbow"): (0.05, 1.1),
    ("r_shoulder", "r_elbow"): (0.05, 1.1),
    ("l_elbow", "l_wrist"): (0.04, 1.0),
    ("r_elbow", "r_wrist"): (0.04, 1.0),
    ("l_hip", "l_knee"): (0.08, 1.6),
    ("r_hip", "r_knee"): (0.08, 1.6),
    ("l_knee", "l_ankle"): (0.08, 1.5),
    ("r_knee", "r_ankle"): (0.08, 1.5),
    ("l_shoulder", "r_shoulder"): (0.3, 1.4),
    ("l_hip", "r_hip"): (0.2, 1.2),
}

# Contact tolerance as a fraction of box height. The detector box is padded:
# on BRACE its bottom sits a median 18% of the box height below the lowest
# joint (p90 27%), so a tight tolerance finds almost nothing. 0.25 is the
# stated proxy, not a measured floor -- contact timing inherits that bias.
CONTACT_FRAC = 0.25

# A "beat" faster than this is detector jitter, not tempo: 0.3 s is 200 bpm.
# Without the floor the autocorrelation picks lag 2 on a jittery hip track.
MIN_PERIOD_S = 0.3

# Below this the torso is a detection artefact, not a body: the diagonal is
# under a tenth of a typical limb span.
TORSO_FLOOR_PX = 8.0

# Mirrored pairs for the symmetry metric.
PAIRS = (
    ("l_shoulder", "r_shoulder"),
    ("l_elbow", "r_elbow"),
    ("l_wrist", "r_wrist"),
    ("l_hip", "r_hip"),
    ("l_knee", "r_knee"),
    ("l_ankle", "r_ankle"),
)

# Quantities a single uncalibrated view cannot carry, and why.
UNAVAILABLE_2D = {
    "cop": "centre of pressure needs floor contact forces, which 2D keypoints do not carry",
    "spin": "spin about the vertical axis needs depth",
    "hinge_rom": "3D hinge range of motion needs depth",
    "force": "force needs mass and 3D contacts",
    "mm": "absolute millimetres need a calibration object, not a torso proxy",
}


def refuse(name: str) -> None:
    """Raise with the named reason a 2D record cannot answer a 3D question."""
    if name in UNAVAILABLE_2D:
        raise ValueError(f"{name}: {UNAVAILABLE_2D[name]}")
    raise ValueError(f"{name}: not part of the 2D analysis")


def torso_scale(points: np.ndarray) -> np.ndarray:
    """(T,) shoulder midpoint to hip midpoint distance, pixels."""
    sh = (points[:, COCO["l_shoulder"]] + points[:, COCO["r_shoulder"]]) / 2.0
    hp = (points[:, COCO["l_hip"]] + points[:, COCO["r_hip"]]) / 2.0
    return np.linalg.norm(sh - hp, axis=1)


def normalize(points: np.ndarray, scale: np.ndarray) -> np.ndarray:
    """Divide every frame by its torso scale; pixels become torso units."""
    return points / np.maximum(scale, 1e-9)[:, None, None]


def gate(points: np.ndarray, scale: np.ndarray) -> tuple[np.ndarray, dict[str, int]]:
    """(T,) plausibility flags and the count of frames each rule rejected.

    A frame passes when the torso is measurable and every named bone lies in
    its band. Rules are counted independently so the sidecar can say why.
    """
    t = points.shape[0]
    ok = scale >= TORSO_FLOOR_PX
    reasons = {"torso_floor": int((~ok).sum())}
    norm = normalize(points, scale)
    for (a, b), (lo, hi) in BONE_BANDS.items():
        d = np.linalg.norm(norm[:, COCO[a]] - norm[:, COCO[b]], axis=1)
        bad = (d < lo) | (d > hi)
        reasons[f"{a}-{b}"] = int((ok & bad).sum())
        ok &= ~bad
    return ok, reasons


def symmetry(points: np.ndarray) -> np.ndarray:
    """(T,) mirrored left/right mismatch about the hip midpoint, torso units."""
    cx = (points[:, COCO["l_hip"], 0] + points[:, COCO["r_hip"], 0]) / 2.0
    err = []
    for a, b in PAIRS:
        pa, pb = points[:, COCO[a]], points[:, COCO[b]]
        mirror = np.stack([2.0 * cx - pb[:, 0], pb[:, 1]], axis=1)
        err.append(np.linalg.norm(pa - mirror, axis=1))
    return np.mean(err, axis=0)


def contact_runs(
    points: np.ndarray, box: np.ndarray | None, ok: np.ndarray
) -> list[tuple[int, int]]:
    """Runs of frames where a body part is on the box's floor line.

    The floor is the box bottom; ankles and head count as contacts because
    powermoves rest on both. A run is (first frame, last frame) inclusive.
    """
    if box is None:
        return []
    floor = box[:, 1] + box[:, 3]
    tol = CONTACT_FRAC * np.maximum(box[:, 3], 1e-9)
    near = np.zeros(points.shape[0], dtype=bool)
    for name in ("l_ankle", "r_ankle", "nose"):
        near |= points[:, COCO[name], 1] >= floor - tol
    near &= ok
    runs, start = [], None
    for i, v in enumerate(near):
        if v and start is None:
            start = i
        elif not v and start is not None:
            runs.append((start, i - 1))
            start = None
    if start is not None:
        runs.append((start, len(near) - 1))
    return runs


def dominant_period(signal: np.ndarray, min_lag: int = 2) -> int | None:
    """Frame period from the autocorrelation peak, or None when too short."""
    x = signal - np.mean(signal)
    n = len(x)
    if n < 8 or not np.any(x):
        return None
    ac = np.correlate(x, x, mode="full")[n - 1 :]
    ac /= max(ac[0], 1e-12)
    lo, hi = max(2, int(min_lag)), n // 2
    if lo >= hi:
        return None
    lag = lo + int(np.argmax(ac[lo:hi]))
    return lag if ac[lag] > 0.2 else None


def dtw(a: np.ndarray, b: np.ndarray) -> float:
    """Squared-distance DTW cost between two (T, D) sequences, per frame."""
    cost = np.full((len(a) + 1, len(b) + 1), np.inf)
    cost[0, 0] = 0.0
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            d = float(np.sum((a[i - 1] - b[j - 1]) ** 2))
            cost[i, j] = d + min(cost[i - 1, j], cost[i, j - 1], cost[i - 1, j - 1])
    return float(cost[len(a), len(b)] / (len(a) + len(b)))


def analyze(m: Motion, reference: Motion | None = None) -> dict:
    """The 2D sidecar: every metric with its coverage, and what is refused."""
    if m.space != "2d":
        raise ValueError("analyze2d reads a space='2d' motion only")
    points = np.asarray(m.keypoints, dtype=float)
    scale = torso_scale(points)
    ok, reasons = gate(points, scale)
    norm = normalize(points, scale)
    coverage = float(ok.mean()) if len(ok) else 0.0

    sym = symmetry(norm)
    sym_value = float(np.median(sym[ok])) if ok.any() else float("nan")

    runs = contact_runs(points, m.box, ok)
    contact_frames = int(sum(b - a + 1 for a, b in runs))
    hip_y = (points[:, COCO["l_hip"], 1] + points[:, COCO["r_hip"], 1]) / 2.0
    fps = float(m.fps)
    period = dominant_period(hip_y[ok], min_lag=round(MIN_PERIOD_S * fps)) if ok.sum() >= 8 else None

    out = {
        "id": m.id,
        "source": m.source,
        "license": m.license,
        "space": "2d",
        "units": "px",
        "frames": int(len(points)),
        "fps": fps,
        "gate": {
            "passed": int(ok.sum()),
            "coverage": round(coverage, 4),
            "reasons": {k: v for k, v in reasons.items() if v},
        },
        "torso_scale_px": {
            "median": round(float(np.median(scale)), 3),
            "min": round(float(scale.min()), 3),
            "max": round(float(scale.max()), 3),
        },
        "symmetry": {"value": round(sym_value, 4), "coverage": round(coverage, 4)},
        "contact": {
            "runs": runs,
            "frames": contact_frames,
            "coverage": round(contact_frames / max(int(ok.sum()), 1), 4),
        },
        "tempo": {
            "frames": int(len(points)),
            "duration_s": round(len(points) / fps, 3) if fps > 0 else None,
            "period_frames": period,
            "bpm": round(60.0 * fps / period, 2) if period and fps > 0 else None,
            "coverage": round(coverage, 4),
        },
        "unavailable": UNAVAILABLE_2D,
        "meta": m.meta,
    }
    if reference is not None:
        if reference.space != "2d":
            raise ValueError("reference must be a space='2d' motion")
        ref = np.asarray(reference.keypoints, dtype=float)
        ref_norm = normalize(ref, torso_scale(ref))
        out["reference"] = {
            "id": reference.id,
            "dtw": round(dtw(norm[ok], ref_norm), 5),
            "coverage": round(coverage, 4),
        }
    return out


def write_sidecar(m: Motion, path: str | Path, reference: Motion | None = None) -> Path:
    import json

    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(analyze(m, reference), separators=(",", ":")))
    return path
