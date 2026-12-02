"""`bf vision` — imported camera motion into the same record authored moves use.

A monocular clip gives posed joints in a world with no idea where the deck is:
offset, scaled in metres, maybe turned about the vertical. Three deterministic
steps turn that into this repo's contract, and only the first two are camera
work. The capture is assumed gravity-aligned about +Z — GVHMR and WHAC both
emit it that way — so "down" is a known direction and only the floor's height,
tilt about the horizontal and in-plane yaw are unknown:

1. find the floor plane the contacts lie on and align it to the deck plane;
2. scale the body from the capture's stature to the subject we are solving for;
3. hand the trajectory to the same force solver the authored moves use.

Extraction itself — GVHMR, SMPL-X, a GPU — is deliberately not vendored: it is a
licence-gated model download and a job for the capture machine, not for the
solver. `extract_available()` reports whether it is installed here, and `bf
vision` refuses a video rather than pretending to have read one.

Motion files carry frames of 25 rig joints in millimetres, the frame rate, the
subject's measured stature, and optionally the camera the clip was shot with::

    {"fps": 60, "subject_height_mm": 1860,
     "joints": ["pelvis", "spine", ...],          # optional, default rig order
     "frames": [[[x, y, z] * 25], ...],
     "camera": {"K": [[...]], "R": [[...]], "t": [...]}}   # optional
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from . import dance_doc, rig
from .moves import Move, _pose_from_dict
from .solve import CAMERA_CENTRES_MM, camera_block

# A contact is any joint within this distance of the frame's lowest joint. A
# breakdance clip always has something on the floor, so the lowest joint is the
# support; the tolerance keeps the heel and toe of a planted foot together.
# A contact is a joint that got within this of the floor. It is deliberately
# tight: a foot that swings through 40 mm is a near miss, not a support, and
# admitting near misses tilts the fitted deck by about a degree.
CONTACT_TOL_MM = 20.0
MIN_CONTACT_POINTS = 12
# A fitted floor that the contacts miss by more than this is not a floor. It is
# a clip with no ground in it, and aligning to it would tilt the deck.
MAX_FLOOR_RESIDUAL_MM = 40.0
# A plane needs two in-plane directions. Below this minor extent the contact
# cloud is a line, every plane through it fits equally well, and the normal the
# SVD returns is noise.
MIN_PLANAR_SPAN_MM = 20.0


def extract_available() -> tuple[bool, str]:
    """Whether this machine can run the vision extractor (GVHMR + SMPL-X)."""
    try:
        import torch  # noqa: F401
    except Exception:  # noqa: BLE001 - absence is the answer, not an error
        return False, "torch is not installed"
    try:
        import gvhmr  # noqa: F401
    except Exception:  # noqa: BLE001
        return False, (
            "GVHMR is not installed (licence-gated weights + SMPL-X model files); "
            "run the extractor on the capture machine and pass its joints to bf vision"
        )
    return True, "gvhmr"


def contact_cloud(keypoints: np.ndarray, tol_mm: float = CONTACT_TOL_MM) -> np.ndarray:
    """The points that are touching the floor somewhere in the clip.

    The lowest point anywhere in the clip is the floor; every joint that came
    within `tol_mm` of it is a contact. A *per-frame* minimum would be wrong:
    in a windmill the lowest joint of a mid-air frame is 300 mm up, and fitting
    the floor through those tilts the deck by degrees.

    This filters on world z, so it needs a gravity-aligned capture. A clip whose
    up axis is unknown must be levelled first (that is what a capture tool's
    "world space" output is for); `align_to_floor` itself takes any point cloud.
    """
    kp = np.asarray(keypoints, dtype=float)
    if kp.ndim != 3 or kp.shape[2] != 3:
        raise ValueError(f"keypoints must be (frames, joints, 3), got {kp.shape}")
    floor = float(kp[:, :, 2].min())
    return kp[kp[:, :, 2] <= floor + tol_mm]


def fit_plane(
    points: np.ndarray, iterations: int = 4, clip: float = 3.0
) -> tuple[np.ndarray, np.ndarray, float]:
    """Robust least-squares plane: (unit normal up, centroid, worst inlier mm).

    A contact cloud is not a survey: fingertips sit a few millimetres above the
    deck and a foot rolls. The fit drops points further than `clip` robust
    standard deviations from the plane and refits, so one raised hand cannot
    tilt the floor. It also refuses a cloud that spans only a line — three
    collinear points define infinitely many planes, and the smallest-singular
    vector of a line is whichever one the noise picked.
    """
    p = np.asarray(points, dtype=float)
    if len(p) < 3:
        raise ValueError(f"need at least 3 contact points, got {len(p)}")
    keep = np.ones(len(p), dtype=bool)
    normal = np.array([0.0, 0.0, 1.0])
    centroid = p.mean(axis=0)
    for _ in range(max(1, iterations)):
        q = p[keep]
        if len(q) < 3:
            break
        centroid = q.mean(axis=0)
        _, _s, vt = np.linalg.svd(q - centroid)
        normal = vt[-1]
        d = (p - centroid) @ normal
        dev = np.abs(d - np.median(d[keep]))
        spread = 1.4826 * float(np.median(dev[keep]))
        threshold = max(clip * spread, 2.0)
        nxt = dev <= threshold
        if nxt.sum() == keep.sum() or nxt.sum() < 3:
            break
        keep = nxt

    if normal[2] < 0.0:
        normal = -normal
    residual = float(np.abs((p[keep] - centroid) @ normal).max())

    # Planar span: how far the inliers reach in the plane's two directions.
    # A rank-1 cloud cannot choose a normal, so it cannot choose a deck.
    basis = np.linalg.svd(p[keep] - centroid, full_matrices=False)[2][:2]
    span = np.ptp((p[keep] - centroid) @ basis.T, axis=0)
    if float(span.min()) < MIN_PLANAR_SPAN_MM:
        raise ValueError(
            f"contacts span {span.min():.0f} mm across the floor "
            f"(need {MIN_PLANAR_SPAN_MM:.0f}); a line of points cannot fix a plane. "
            "Pass floor_points or a clip where the dancer moves over the deck."
        )
    return normal, centroid, residual


def align_to_floor(
    points: np.ndarray, deck_xy: tuple[float, float] = (0.0, 0.0)
) -> dict:
    """Rigid transform taking the fitted floor plane to the deck plane z = 0.

    This is the whole of the "camera to physics" alignment: one rotation that
    carries the measured floor normal onto +Z and one translation that puts the
    contact centroid over the deck. With no deck corners in the clip the in-plane
    yaw is a gauge freedom, so it is left at zero and reported as such — guessing
    it would silently rotate the dancer's force direction.
    """
    normal, centroid, residual = fit_plane(points)
    rotation = rig.swing_rotation(normal, np.array([0.0, 0.0, 1.0]))
    offset = np.array([deck_xy[0], deck_xy[1], 0.0]) - rotation @ centroid
    tilt = float(np.degrees(np.arccos(np.clip(float(normal[2]), -1.0, 1.0))))
    return {
        "R": rotation,
        "offset": offset,
        "normal": normal,
        "residual_mm": round(residual, 3),
        "tilt_deg": round(tilt, 3),
        "yaw_deg": 0.0,
    }


def apply_alignment(keypoints: np.ndarray, alignment: dict) -> np.ndarray:
    kp = np.asarray(keypoints, dtype=float)
    return kp @ alignment["R"].T + alignment["offset"]


def scale_to_height(keypoints: np.ndarray, from_mm: float, to_mm: float) -> np.ndarray:
    """Scale a captured body about the deck plane to the subject's stature.

    About z = 0, so a foot that was on the floor stays on the floor: the body
    grows upward and around its own footprint.
    """
    if from_mm <= 0:
        raise ValueError(f"capture stature must be positive, got {from_mm}")
    return np.asarray(keypoints, dtype=float) * (float(to_mm) / float(from_mm))


def load_motion(path: str | Path) -> dict:
    """Read a posed-joint file and check it against the 25-joint rig."""
    path = Path(path)
    if path.suffix.lower() in {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm"}:
        ok, reason = extract_available()
        raise ValueError(
            f"{path.name} is a video and this machine cannot pose it: {reason}"
            + ("" if ok else ". Nothing was guessed from the pixels.")
        )
    data = json.loads(path.read_text())
    for key in ("fps", "frames", "subject_height_mm"):
        if key not in data:
            raise ValueError(f"{path.name}: missing {key}")
    kp = np.asarray(data["frames"], dtype=float)
    names = list(data.get("joints") or rig.JOINTS)
    if names != list(rig.JOINTS):
        missing = [n for n in rig.JOINTS if n not in names]
        if missing:
            raise ValueError(f"{path.name}: missing joints {', '.join(missing)}")
    if kp.ndim != 3 or kp.shape[1:] != (rig.N, 3):
        raise ValueError(
            f"{path.name}: frames must be (T,{rig.N},3), got {kp.shape}"
        )
    if len(kp) < 3:
        raise ValueError(f"{path.name}: need at least 3 frames, got {len(kp)}")
    if float(data["fps"]) <= 0:
        raise ValueError(f"{path.name}: fps must be positive")
    return {
        "keypoints": kp,
        "fps": float(data["fps"]),
        "subject_height_mm": float(data["subject_height_mm"]),
        "camera": data.get("camera"),
        "floor_points": data.get("floor_points"),
        "source_name": data.get("source") or path.stem,
    }


def retarget(
    path: str | Path, height_mm: float | None = None
) -> tuple[np.ndarray, dict]:
    """Posed joints -> 25 rig joints in deck millimetres at the target stature."""
    motion = load_motion(path)
    target_mm = motion["subject_height_mm"] if height_mm is None else float(height_mm)
    raw = motion["keypoints"]
    cloud = (
        np.asarray(motion["floor_points"], dtype=float)
        if motion["floor_points"] is not None
        else contact_cloud(raw)
    )
    if len(cloud) < MIN_CONTACT_POINTS:
        raise ValueError(
            f"only {len(cloud)} contact points; cannot fit a floor. "
            "Add floor_points to the motion file."
        )
    alignment = align_to_floor(cloud)
    if alignment["residual_mm"] > MAX_FLOOR_RESIDUAL_MM:
        raise ValueError(
            f"contacts scatter {alignment['residual_mm']:.0f} mm off the fitted floor "
            f"(limit {MAX_FLOOR_RESIDUAL_MM:.0f}); the clip may be airborne throughout. "
            "Pass floor_points to say where the deck is."
        )
    kp = apply_alignment(raw, alignment)
    kp = scale_to_height(kp, motion["subject_height_mm"], target_mm)
    metadata = {
        "fps": motion["fps"],
        "capture_height_mm": round(motion["subject_height_mm"], 1),
        "aligned_tilt_deg": alignment["tilt_deg"],
        "aligned_yaw_deg": alignment["yaw_deg"],
        "floor_residual_mm": alignment["residual_mm"],
        "floor_points": int(len(cloud)),
        "retarget": f"{motion['subject_height_mm']:.0f} -> {target_mm:.0f} mm",
        "extractor": "external (GVHMR/SMPL-X on the capture machine)",
        "capture": motion["source_name"],
    }
    camera = motion["camera"]
    if camera and {"K", "R", "t"} <= set(camera):
        metadata["camera"] = "from capture"
        K = np.asarray(camera["K"], dtype=float)
        R = np.asarray(camera["R"], dtype=float)
        t = np.asarray(camera["t"], dtype=float)
    else:
        metadata["camera"] = "rig default"
        K, R, t = camera_block()
    metadata["_K"], metadata["_R"], metadata["_t"] = K, R, t
    return kp, metadata


__all__ = [
    "CONTACT_TOL_MM",
    "align_to_floor",
    "apply_alignment",
    "contact_cloud",
    "extract_available",
    "fit_plane",
    "load_motion",
    "retarget",
    "scale_to_height",
    "CAMERA_CENTRES_MM",
]

def keypoints_to_dance_doc(keypoints: np.ndarray, fps: float, subject_height_mm: float, mass_kg: float = 70.0, name: str = 'Vision import') -> dict:
    kp = np.asarray(keypoints, dtype=float)
    n = kp.shape[0]
    picks = np.unique(np.linspace(0, n-1, min(8, n)).astype(int))
    keys = []
    for i in picks:
        u = float(i) / max(1, n-1)
        com = kp[i].mean(axis=0)
        pose = {
            'pelvis': [float(com[0]), float(com[1]), float(com[2])],
            'tilt': 0.0, 'yaw': 0.0, 'roll': 0.0, 'spine_pitch': 0.0, 'spine_twist': 0.0,
            'hand_l': [float(kp[i, rig.IDX["l_hand"],0]), float(kp[i, rig.IDX["l_hand"],1]), float(kp[i, rig.IDX["l_hand"],2]), 1.0],
            'hand_r': [float(kp[i, rig.IDX["r_hand"],0]), float(kp[i, rig.IDX["r_hand"],1]), float(kp[i, rig.IDX["r_hand"],2]), 1.0],
            'foot_l': [float(kp[i, rig.IDX["l_ankle"],0]), float(kp[i, rig.IDX["l_ankle"],1]), float(kp[i, rig.IDX["l_ankle"],2]), 1.0],
            'foot_r': [float(kp[i, rig.IDX["r_ankle"],0]), float(kp[i, rig.IDX["r_ankle"],1]), float(kp[i, rig.IDX["r_ankle"],2]), 1.0],
            'head_look': [0.0, 0.0, 1700.0, 0.0],
        }
        keys.append({'u': u, 'pose': pose})
    doc = {
        'schema': dance_doc.DANCE_DOC_SCHEMA,
        'id': name.lower().replace(' ','-'),
        'name': name,
        'bpm': 120.0,
        'fps': float(fps),
        'duration_s': float(max(0.1, (n-1)/max(fps,1))),
        'subject': {'height_mm': float(subject_height_mm), 'mass_kg': float(mass_kg)},
        'tracks': {'body': keys, 'camera': []},
        'pins': [],
        'compiled': None,
        'meta': {'created_at': dance_doc._now_iso(), 'updated_at': dance_doc._now_iso(), 'source': 'vision'},
    }
    errs = dance_doc.validate_dance_doc(doc)
    if errs: raise ValueError('; '.join(errs))
    return doc
