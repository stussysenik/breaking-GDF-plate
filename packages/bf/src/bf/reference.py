"""Constraint-resolved 3D reference from a 2D BRACE segment.

A single view fixes each bone's in-plane displacement ``d``; the bone length
``L`` fixes its total length, so depth along the bone is the remaining degree
of freedom ``+/-sqrt(L^2 - d^2)``. This module turns BRACE COCO-17 frames into
the 25-joint rig, calibrates per-bone lengths from the observed 2D spans, and
solves the fiber tree with constraint masks: contact sign stability,
symmetry, hinge ROM, head tracking, body structure, and the loop seam, with
branch continuity selecting among the admissible signs. ``d > L`` clamps
depth to zero and is counted as an ``impossible_projection``; an empty
constraint intersection names the frame and conflicting constraints as
``unsolved`` rather than silently relaxing them.

Provenance is ``single-view-constrained``: depth is inferred from the fiber
and constraints, not measured. BRACE is S-Lab 1.0 non-commercial research
data; nothing here redistributes source video or annotations, and the record
carries only derived keypoints and provenance.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import numpy as np
from scipy.ndimage import median_filter

from . import rig
from .brace import COCO, DIRECT, Segment, to_bf
from .depth import fiber_depth, solve_bone
from .lift import despike

REFERENCE_SCHEMA = "reference-1"
PROVENANCE = "single-view-constrained"
CONSTRAINT_ORDER = (
    "contact",
    "symmetry",
    "head_tracking",
    "body_structure",
    "rom",
    "seam",
)
LEVEL_NAMES = ("hip_level", "shoulder_level")
CONTACT_TOL_MM = 12.0  # rig.CONTACT_Z_MM at 1750 mm stature, scaled below
GROUND_TOL_MM = 80.0
LENGTH_QUANTILE = 0.95
LENGTH_MARGIN = 1.02
M_EPS = 1e-6
DESPIKE_WINDOW = 5
DESPIKE_K = 4.0

# Bilateral pairs: the right-side bone mirrors the already-solved left bone
# across the body's sagittal plane (x -> -x; depth y and height z unchanged).
SYM_PAIRS = {
    ("pelvis", "r_hip"): ("pelvis", "l_hip"),
    ("r_hip", "r_knee"): ("l_hip", "l_knee"),
    ("r_knee", "r_ankle"): ("l_knee", "l_ankle"),
    ("r_ankle", "r_heel"): ("l_ankle", "l_heel"),
    ("r_ankle", "r_toe"): ("l_ankle", "l_toe"),
    ("chest", "r_clavicle"): ("chest", "l_clavicle"),
    ("r_clavicle", "r_shoulder"): ("l_clavicle", "l_shoulder"),
    ("r_shoulder", "r_elbow"): ("l_shoulder", "l_elbow"),
    ("r_elbow", "r_wrist"): ("l_elbow", "l_wrist"),
    ("r_wrist", "r_hand"): ("l_wrist", "l_hand"),
}
MIRROR_JOINTS = (
    ("l_hip", "r_hip"),
    ("l_knee", "r_knee"),
    ("l_ankle", "r_ankle"),
    ("l_heel", "r_heel"),
    ("l_toe", "r_toe"),
    ("l_clavicle", "r_clavicle"),
    ("l_shoulder", "r_shoulder"),
    ("l_elbow", "r_elbow"),
    ("l_wrist", "r_wrist"),
    ("l_hand", "r_hand"),
)
HINGES = frozenset(
    {
        ("l_elbow", "l_wrist"),
        ("r_elbow", "r_wrist"),
        ("l_knee", "l_ankle"),
        ("r_knee", "r_ankle"),
    }
)
TRUNK_BONES = frozenset({("spine", "chest"), ("chest", "neck")})
HEAD_BONE = ("neck", "head")
ROM_MIN_DEG = 10.0
HEAD_MAX_DEG = 90.0
TRUNK_MAX_DEG = 85.0
PARENT = {b: a for a, b in rig.BONES}
CONTACT_JOINTS = tuple(rig.SURFACE_RADIUS_MM)


# ---------------------------------------------------------------------------
# Skeleton lengths and 2D reconstruction


def bone_lengths(height_mm: float = rig.BASE_HEIGHT_MM) -> dict[tuple[str, str], float]:
    """Rig bone lengths at ``height_mm``, measured from the rig itself."""
    kp = rig.build_keypoints(rig.Pose(pelvis=(0.0, 0.0, 1000.0)), height_mm)
    return {
        (a, b): float(np.linalg.norm(kp[rig.IDX[b]] - kp[rig.IDX[a]]))
        for a, b in rig.BONES
    }


def _fill_time(points: np.ndarray) -> np.ndarray:
    """Linear interpolation of missing observations along time, per joint."""
    out = np.array(points, dtype=float, copy=True)
    t = np.arange(out.shape[0])
    for j in range(out.shape[1]):
        for c in range(out.shape[2]):
            col = out[:, j, c]
            ok = np.isfinite(col)
            if not ok.any():
                continue
            if not ok.all():
                out[:, j, c] = np.interp(t, t[ok], col[ok])
    return out


def _angle_deg(a: np.ndarray, b: np.ndarray) -> float:
    na, nb = float(np.linalg.norm(a)), float(np.linalg.norm(b))
    if na <= 1e-9 or nb <= 1e-9:
        return 0.0
    c = float(np.dot(a, b) / (na * nb))
    return float(np.degrees(np.arccos(np.clip(c, -1.0, 1.0))))


def intersect_masks(masks: dict[str, set[int]]) -> tuple[list[int], list[str]]:
    """Intersect sign masks; an empty result names the conflicting constraints."""
    allowed = {1, -1}
    for mask in masks.values():
        allowed &= set(mask)
    if allowed:
        return sorted(allowed), []
    restrictive = sorted(k for k, m in masks.items() if len(set(m)) < 2)
    if len(restrictive) >= 2:
        return [], restrictive
    return [], sorted(masks)


def _reconstruct(xz: np.ndarray, scale: np.ndarray, s: float) -> np.ndarray:
    """Fill the 11 joints COCO-17 cannot name from rig proportions (in mm)."""
    out = xz.copy()
    idx = rig.IDX
    t = out.shape[0]

    def P(name: str) -> np.ndarray:
        return out[:, idx[name]]

    pelvis = P("pelvis")
    sh_mid = 0.5 * (P("l_shoulder") + P("r_shoulder"))
    head = P("head")
    out[:, idx["spine"]] = pelvis + (rig.SEG["spine_z"] / rig.SEG["shoulder_z"]) * (
        sh_mid - pelvis
    )
    out[:, idx["chest"]] = pelvis + (rig.SEG["chest_z"] / rig.SEG["shoulder_z"]) * (
        sh_mid - pelvis
    )
    out[:, idx["neck"]] = sh_mid + (
        (rig.SEG["neck_z"] - rig.SEG["shoulder_z"])
        / (rig.SEG["head_z"] - rig.SEG["shoulder_z"])
    ) * (head - sh_mid)
    chest = P("chest")
    for side in ("l", "r"):
        shoulder = P(f"{side}_shoulder")
        clav = np.empty((t, 2))
        # Mirror the rig's neutral clavicle: lateral offset at shoulder height.
        clav[:, 0] = chest[:, 0] + 0.55 * (shoulder[:, 0] - chest[:, 0])
        clav[:, 1] = shoulder[:, 1]
        out[:, idx[f"{side}_clavicle"]] = clav
        elbow, wrist = P(f"{side}_elbow"), P(f"{side}_wrist")
        out[:, idx[f"{side}_hand"]] = wrist + (rig.SEG["hand"] / rig.SEG["forearm"]) * (
            wrist - elbow
        )
        knee, ankle = P(f"{side}_knee"), P(f"{side}_ankle")
        shin = ankle - knee
        shin_len = np.maximum(np.linalg.norm(shin, axis=1), 1e-6)
        unit = shin / shin_len[:, None]
        perp = np.stack([-unit[:, 1], unit[:, 0]], axis=1)
        out[:, idx[f"{side}_heel"]] = ankle - 0.06 * shin_len[:, None] * perp
        out[:, idx[f"{side}_toe"]] = ankle + 0.18 * shin_len[:, None] * perp
    return out


def calibrate_lengths(
    xz: np.ndarray,
    height_mm: float = rig.BASE_HEIGHT_MM,
    quantile: float = LENGTH_QUANTILE,
    margin: float = LENGTH_MARGIN,
) -> dict[tuple[str, str], float]:
    """Per-bone lengths from observed 2D spans, pooled left/right.

    Single-view bone length is unidentifiable; the q-quantile of observed
    projected span is the subject-specific length prior. Left/right pairs
    share one length (human skeleton symmetry), and hands/feet take their
    rig-relative length from forearm/shank since COCO-17 does not observe
    them. A small ``margin`` keeps noise from pushing valid frames over ``L``.
    """
    idx = rig.IDX

    def spans(bones: list[tuple[str, str]]) -> np.ndarray:
        vals = [
            np.linalg.norm(
                xz[:, idx[b]] - xz[:, idx[a]],
                axis=1,
            )
            for a, b in bones
        ]
        return np.concatenate(vals)

    def q(bones: list[tuple[str, str]]) -> float:
        v = spans(bones)
        v = v[np.isfinite(v)]
        if len(v) == 0:
            raise ValueError("no finite 2D span to calibrate")
        return max(float(np.quantile(v, quantile)) * margin, 1e-3)

    rig_len = bone_lengths(height_mm)
    lengths: dict[tuple[str, str], float] = {}
    pooled = {
        "hip": [("pelvis", "l_hip"), ("pelvis", "r_hip")],
        "thigh": [("l_hip", "l_knee"), ("r_hip", "r_knee")],
        "shank": [("l_knee", "l_ankle"), ("r_knee", "r_ankle")],
        "upper_arm": [("l_shoulder", "l_elbow"), ("r_shoulder", "r_elbow")],
        "forearm": [("l_elbow", "l_wrist"), ("r_elbow", "r_wrist")],
        "clav_chest": [("chest", "l_clavicle"), ("chest", "r_clavicle")],
        "clav_shoulder": [("l_clavicle", "l_shoulder"), ("r_clavicle", "r_shoulder")],
    }
    for name, bones in pooled.items():
        L = q(bones)
        for bone in bones:
            lengths[bone] = L
    for bone in (
        ("pelvis", "spine"),
        ("spine", "chest"),
        ("chest", "neck"),
        ("neck", "head"),
    ):
        lengths[bone] = q([bone])
    forearm = lengths[("l_elbow", "l_wrist")]
    hand_ratio = rig_len[("l_wrist", "l_hand")] / rig_len[("l_elbow", "l_wrist")]
    for side in ("l", "r"):
        lengths[(f"{side}_wrist", f"{side}_hand")] = hand_ratio * forearm
    shank = lengths[("l_knee", "l_ankle")]
    heel_ratio = rig_len[("l_ankle", "l_heel")] / rig_len[("l_knee", "l_ankle")]
    toe_ratio = rig_len[("l_ankle", "l_toe")] / rig_len[("l_knee", "l_ankle")]
    for side in ("l", "r"):
        lengths[(f"{side}_ankle", f"{side}_heel")] = heel_ratio * shank
        lengths[(f"{side}_ankle", f"{side}_toe")] = toe_ratio * shank
    return lengths


def _normalise(seg: Segment, height_mm: float) -> dict[str, Any]:
    """Pelvis-anchored camera normalisation, 25-joint 2D reconstruction, deck."""
    s = height_mm / rig.BASE_HEIGHT_MM
    t = seg.frames
    if t < 3:
        raise ValueError(f"need at least 3 frames, got {t}")
    raw_px, _conf = to_bf(seg)
    px = _fill_time(raw_px)
    idx = rig.IDX
    for name in (*DIRECT, "pelvis"):
        if not np.isfinite(px[:, idx[name]]).all():
            raise ValueError(f"joint {name} is never observed")
    px = despike(px, window=DESPIKE_WINDOW, k=DESPIKE_K)

    def col(name: str) -> np.ndarray:
        return px[:, idx[name]]

    sh_mid_px = 0.5 * (col("l_shoulder") + col("r_shoulder"))
    hip_mid_px = col("pelvis")
    torso_vec = sh_mid_px - hip_mid_px
    torso_px = np.linalg.norm(torso_vec, axis=1)
    torso_len = rig.SEG["shoulder_z"] * s
    raw_scale = torso_len / np.maximum(torso_px, 1e-6)
    med = float(np.median(raw_scale))
    raw_scale = np.clip(raw_scale, 0.5 * med, 2.0 * med)
    win = min(9, t if t % 2 == 1 else t - 1)
    scale = median_filter(raw_scale, size=max(1, win), mode="nearest")
    scale = np.maximum(scale, 1e-6)

    # Abrupt torso-normal flips: compressed torso, scale jump, or axis reverse.
    unit = torso_vec / np.maximum(torso_px[:, None], 1e-6)
    flip = (torso_px < 0.55 * np.median(torso_px)) | (raw_scale < 0.7 * med)
    for f in range(1, t):
        if float(np.dot(unit[f], unit[f - 1])) < -0.2:
            flip[f] = True
        if abs(scale[f] / max(scale[f - 1], 1e-6) - 1.0) > 0.5:
            flip[f] = True

    u0 = float(np.median(hip_mid_px[:, 0]))
    v0 = float(np.median(hip_mid_px[:, 1]))
    xz = np.empty((t, rig.N, 2), dtype=float)
    xz[:, :, 0] = (px[:, :, 0] - u0) * scale[:, None]
    xz[:, :, 1] = (v0 - px[:, :, 1]) * scale[:, None]
    xz = _reconstruct(xz, scale, s)

    # The deck: lowest contact surface per frame, robust floor from the median.
    contact_idx = [idx[j] for j in CONTACT_JOINTS]
    radii = {j: rig.SURFACE_RADIUS_MM[j] * s for j in CONTACT_JOINTS}
    low = np.min(
        xz[:, contact_idx, 1] - np.array([radii[j] for j in CONTACT_JOINTS])[None, :],
        axis=1,
    )
    floor = float(np.median(low))
    ground_tol = GROUND_TOL_MM * s
    contact = np.abs(low - floor) <= ground_tol
    shift = np.where(contact, low, floor)
    xz[:, :, 1] -= shift[:, None]
    low_after = low - shift
    px_all = np.empty((t, rig.N, 2), dtype=float)
    px_all[:, :, 0] = xz[:, :, 0] / scale[:, None] + u0
    px_all[:, :, 1] = v0 - xz[:, :, 1] / scale[:, None]

    # Contact-height band after grounding (a joint's surface near the deck).
    band = rig.CONTACT_Z_MM * s
    heights = xz[:, contact_idx, 1] - np.array([radii[j] for j in CONTACT_JOINTS])[None, :]
    near_contact = np.zeros((t, rig.N), dtype=bool)
    for k, j in enumerate(CONTACT_JOINTS):
        near_contact[:, idx[j]] = heights[:, k] <= band

    return {
        "xz": xz,
        "px": px_all,
        "scale": scale,
        "raw_scale": raw_scale,
        "flip": flip,
        "u0": u0,
        "v0": v0,
        "contact": contact,
        "contact_mm": np.where(contact, 0.0, np.maximum(low_after, 0.0)),
        "near_contact": near_contact,
        "ground_shift_mm": shift,
    }


# ---------------------------------------------------------------------------
# Constrained fiber solve


def _solve_pass(
    xz: np.ndarray,
    lengths: dict[tuple[str, str], float],
    initial_dy: dict[tuple[str, str], float],
    contact: np.ndarray,
    near_contact: np.ndarray,
    cyclic: bool,
) -> dict[str, Any]:
    """One forward pass over the frames under the constraint family."""
    t, n = xz.shape[0], rig.N
    idx = rig.IDX
    kp = np.full((t, n, 3), np.nan)
    local_dy = np.full((t, n), np.nan)
    branch = np.zeros((t, n), dtype=int)
    margin = np.zeros((t, n))
    conf_bone = np.ones((t, n))
    head_deg = np.full(t, np.nan)
    struct_deg = np.full(t, np.nan)
    rom_min = np.full(t, np.nan)
    active: list[list[str]] = [[] for _ in range(t)]
    impossible: list[dict[str, Any]] = []
    unsolved: list[dict[str, Any]] = []
    prev: dict[tuple[str, str], float] = dict(initial_dy)

    for f in range(t):
        pos = kp[f]
        pos[idx["pelvis"]] = (xz[f, idx["pelvis"], 0], 0.0, xz[f, idx["pelvis"], 1])
        acts: set[str] = set()
        if cyclic and f == 0:
            acts.add("seam")
        if contact[f]:
            acts.add("contact")
        dyf: dict[tuple[str, str], float] = {}
        d2: dict[tuple[str, str], tuple[float, float]] = {}
        reasons: list[dict[str, Any]] = []

        for a, b in rig.BONES:
            pa = pos[idx[a]]
            if not np.isfinite(pa).all():
                pos[idx[b]] = np.nan
                continue
            dx = float(xz[f, idx[b], 0] - xz[f, idx[a], 0])
            dz = float(xz[f, idx[b], 1] - xz[f, idx[a], 1])
            d2[(a, b)] = (dx, dz)
            L = lengths[(a, b)]
            d = float(np.hypot(dx, dz))
            prior = float(prev.get((a, b), 0.0))
            masks: dict[str, set[int]] = {}

            # Contact: a planted deck joint keeps its depth sign from the prior
            # frame (branch stability on the support limb).
            if near_contact[f, idx[b]] and abs(prior) > M_EPS:
                masks["contact"] = {1 if prior > 0 else -1}

            # Symmetry: a near-mirror bilateral pair shares the left branch.
            if (a, b) in SYM_PAIRS:
                la, lb = SYM_PAIRS[(a, b)]
                if (la, lb) in dyf and (la, lb) in d2:
                    ldx, ldz = d2[(la, lb)]
                    ldy = dyf[(la, lb)]
                    ld = float(np.hypot(ldx, ldz))
                    near = (
                        abs(ldx + dx) <= 0.25 * max(abs(ldx), abs(dx), 1e-6)
                        and abs(ldz - dz) <= 0.25 * max(abs(ldz), abs(dz), 1e-6)
                        and abs(ld - d) <= 0.25 * max(ld, d, 1e-6)
                    ) or (
                        (a, b) == ("r_ankle", "r_heel")
                        or (a, b) == ("r_ankle", "r_toe")
                    )
                    if near and abs(ldy) > M_EPS:
                        masks["symmetry"] = {1 if ldy > 0 else -1}
                        acts.add("symmetry")

            parent_vec = None
            pp = PARENT.get(a)
            if pp is not None:
                candidate = pos[idx[a]] - pos[idx[pp]]
                if np.isfinite(candidate).all():
                    parent_vec = candidate
            has_parent = parent_vec is not None and float(np.linalg.norm(parent_vec)) > M_EPS

            if (a, b) in HINGES and has_parent:
                acts.add("rom")
                ok = set()
                for sign in (1, -1):
                    v = np.array([dx, sign * fiber_depth(L, d), dz])
                    if _angle_deg(-parent_vec, v) >= ROM_MIN_DEG:
                        ok.add(sign)
                masks["rom"] = ok
            if (a, b) == HEAD_BONE and has_parent:
                acts.add("head_tracking")
                ok = set()
                for sign in (1, -1):
                    v = np.array([dx, sign * fiber_depth(L, d), dz])
                    if _angle_deg(parent_vec, v) <= HEAD_MAX_DEG:
                        ok.add(sign)
                masks["head_tracking"] = ok
            if (a, b) in TRUNK_BONES and has_parent:
                acts.add("body_structure")
                ok = set()
                for sign in (1, -1):
                    v = np.array([dx, sign * fiber_depth(L, d), dz])
                    if _angle_deg(parent_vec, v) <= TRUNK_MAX_DEG:
                        ok.add(sign)
                masks["body_structure"] = ok

            if masks:
                allowed, conflicts = intersect_masks(masks)
                if not allowed:
                    reasons.append(
                        {
                            "bone": b,
                            "constraints": conflicts,
                            "in_plane_mm": round(d, 2),
                        }
                    )
                    pos[idx[b]] = np.nan
                    continue
            else:
                allowed = [1, -1]

            depth, imp = solve_bone(L, d, prior, allowed)
            if depth is None:
                reasons.append(
                    {"bone": b, "constraints": ["empty_fiber"], "in_plane_mm": round(d, 2)}
                )
                pos[idx[b]] = np.nan
                continue
            if imp:
                impossible.append(
                    {
                        "frame": int(f),
                        "bone": b,
                        "joint": b,
                        "in_plane_mm": round(d, 2),
                        "length_mm": round(L, 2),
                        "excess_mm": round(d - L, 2),
                    }
                )
            pos[idx[b]] = pa + np.array([dx, depth, dz])
            dyf[(a, b)] = depth
            local_dy[f, idx[b]] = depth
            branch[f, idx[b]] = 0 if depth == 0.0 else (1 if depth > 0 else -1)
            mag = abs(depth)
            if d >= L - M_EPS:
                conf_bone[f, idx[b]] = 1.0
                margin[f, idx[b]] = 0.0
            elif len(allowed) == 1:
                conf_bone[f, idx[b]] = 1.0
                margin[f, idx[b]] = mag
            else:
                mg = min(mag, abs(prior))
                margin[f, idx[b]] = mg
                conf_bone[f, idx[b]] = mg / max(mag, M_EPS)
            if abs(depth) > 1e-9:
                prev[(a, b)] = float(depth)

        if np.isfinite(pos).all():
            head_deg[f] = _angle_deg(
                pos[idx["neck"]] - pos[idx["chest"]],
                pos[idx["head"]] - pos[idx["neck"]],
            )
            s1 = _angle_deg(
                pos[idx["spine"]] - pos[idx["pelvis"]],
                pos[idx["chest"]] - pos[idx["spine"]],
            )
            s2 = _angle_deg(
                pos[idx["chest"]] - pos[idx["spine"]],
                pos[idx["neck"]] - pos[idx["chest"]],
            )
            struct_deg[f] = max(s1, s2)
            worst = 180.0
            for a, b in HINGES:
                pp = PARENT[a]
                ang = _angle_deg(pos[idx[a]] - pos[idx[pp]], pos[idx[b]] - pos[idx[a]])
                worst = min(worst, ang)
            rom_min[f] = worst
        else:
            bad_joints = [rig.JOINTS[j] for j in range(n) if not np.isfinite(pos[j]).all()]
            if not reasons:
                reasons.append({"constraints": ["unsolved_joint"], "joints": bad_joints})
            elif "joints" not in reasons[0]:
                reasons[0]["joints"] = bad_joints

        active[f] = [name for name in CONSTRAINT_ORDER if name in acts]
        if reasons:
            unsolved.append({"frame": int(f), "reasons": reasons})

    return {
        "kp": kp,
        "local_dy": local_dy,
        "branch": branch,
        "margin": margin,
        "confidence": conf_bone.mean(axis=1),
        "conf_bone": conf_bone,
        "head_deg": head_deg,
        "struct_deg": struct_deg,
        "rom_min": rom_min,
        "active": active,
        "impossible": impossible,
        "unsolved": unsolved,
    }


def _solve_frames(
    xz: np.ndarray,
    lengths: dict[tuple[str, str], float],
    contact: np.ndarray,
    near_contact: np.ndarray,
    cyclic: bool,
) -> tuple[dict[str, Any], float]:
    zero = {bone: 0.0 for bone in rig.BONES}
    first = _solve_pass(xz, lengths, zero, contact, near_contact, cyclic)
    if not cyclic:
        return first, 0.0
    # Second pass warms frame 0 from the last frame so the loop seam closes on
    # the same branch instead of a cold start flipping the opening pose.
    init = dict(zero)
    for a, b in rig.BONES:
        j = rig.IDX[b]
        v = first["local_dy"][-1, j]
        if np.isfinite(v):
            init[(a, b)] = float(v)
    second = _solve_pass(xz, lengths, init, contact, near_contact, True)
    seam = 0.0
    for a, b in rig.BONES:
        j = rig.IDX[b]
        d0, d1 = second["local_dy"][0, j], second["local_dy"][-1, j]
        if np.isfinite(d0) and np.isfinite(d1):
            seam += float((d1 - d0) ** 2)
    return second, float(np.sqrt(seam / len(rig.BONES)))


def _symmetry_residual(kp: np.ndarray, active: list[list[str]]) -> np.ndarray:
    t = kp.shape[0]
    out = np.zeros(t)
    idx = rig.IDX
    for f in range(t):
        if "symmetry" not in active[f]:
            continue
        worst = 0.0
        for lj, rj in MIRROR_JOINTS:
            yl, yr = kp[f, idx[lj], 1], kp[f, idx[rj], 1]
            if np.isfinite(yl) and np.isfinite(yr):
                worst = max(worst, abs(float(yr - yl)))
        out[f] = worst
    return out


def _jsonable(value: Any) -> Any:
    """Round floats and replace non-finite values with None for strict JSON."""
    if isinstance(value, dict):
        return {k: _jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_jsonable(v) for v in value]
    if isinstance(value, np.ndarray):
        return _jsonable(value.tolist())
    if isinstance(value, (np.floating, float)):
        x = float(value)
        return round(x, 6) if np.isfinite(x) else None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    return value


def build_reference(
    seg: Segment,
    *,
    move: str = "powermove",
    fps: float = 30.0,
    height_mm: float = rig.BASE_HEIGHT_MM,
    cyclic: bool = True,
) -> dict[str, Any]:
    """Solve one BRACE segment into a ``reference-1`` payload."""
    if not (fps > 0):
        raise ValueError("fps must be positive")
    if not (height_mm > 0):
        raise ValueError("height must be positive")
    norm = _normalise(seg, height_mm)
    xz = norm["xz"]
    t, n = xz.shape[0], rig.N
    idx = rig.IDX
    lengths = calibrate_lengths(xz, height_mm)
    solved, seam_mm = _solve_frames(
        xz, lengths, norm["contact"], norm["near_contact"], cyclic
    )
    kp = solved["kp"]
    s = height_mm / rig.BASE_HEIGHT_MM
    radii = np.array([rig.SURFACE_RADIUS_MM[j] * s for j in CONTACT_JOINTS])
    contact_idx = [idx[j] for j in CONTACT_JOINTS]

    # Residuals measured from the solved 3D keypoints.
    bone_err = np.full(t, np.nan)
    projection = np.full(t, np.nan)
    for f in range(t):
        worst_err = 0.0
        worst_proj = 0.0
        seen = False
        for a, b in rig.BONES:
            pa, pb = kp[f, idx[a]], kp[f, idx[b]]
            if not (np.isfinite(pa).all() and np.isfinite(pb).all()):
                continue
            seen = True
            L = lengths[(a, b)]
            L_obs = float(np.linalg.norm(pb - pa))
            worst_err = max(worst_err, abs(L_obs - L))
            worst_proj = max(worst_proj, max(0.0, L_obs - L))
        if seen:
            bone_err[f] = worst_err
            projection[f] = worst_proj

    hip_level = np.abs(kp[:, idx["l_hip"], 2] - kp[:, idx["r_hip"], 2])
    shoulder_level = np.abs(
        kp[:, idx["l_shoulder"], 2] - kp[:, idx["r_shoulder"], 2]
    )
    sym_mm = _symmetry_residual(kp, solved["active"])
    contact_mm = norm["contact_mm"]
    # Lowest contact surface height after solving (the Z plane is preserved).
    ground_clear = np.min(xz[:, contact_idx, 1] - radii[None, :], axis=1)

    depth = kp[:, :, 1].copy()
    impossible_frames = sorted({int(e["frame"]) for e in solved["impossible"]})
    counts = {name: 0 for name in CONSTRAINT_ORDER}
    for acts in solved["active"]:
        for name in acts:
            counts[name] = counts.get(name, 0) + 1

    payload: dict[str, Any] = {
        "schema": REFERENCE_SCHEMA,
        "id": f"{move}:{seg.segment}",
        "move": move,
        "provenance": PROVENANCE,
        "source": "brace",
        "license": "S-Lab-1.0 (non-commercial)",
        "segment": seg.segment,
        "video_id": seg.video_id,
        "move_label": seg.move,
        "brace_year": seg.year,
        "frame_start": int(seg.frame[0]),
        "frame_end": int(seg.frame[-1]),
        "fps": round(float(fps), 6),
        "frames": int(t),
        "subject_height_mm": round(float(height_mm), 3),
        "joints": list(rig.JOINTS),
        "bones": [[a, b] for a, b in rig.BONES],
        "bone_lengths_mm": {f"{a}>{b}": round(lengths[(a, b)], 3) for a, b in rig.BONES},
        "keypoints_2d": norm["px"],
        "keypoints_3d": kp,
        "depth_3d": depth,
        "local_depth_mm": solved["local_dy"],
        "depth_source": {
            name: ("root" if name == "pelvis" else "fiber") for name in rig.JOINTS
        },
        "depth_branch": solved["branch"].astype(int),
        "normalization": {
            "translate": "pelvis",
            "axes": "X right, Z up, Y depth (rig convention from lift.py)",
            "scale_source": "per-frame torso projection (shoulder midpoint to pelvis) vs rig shoulder_z, median-filtered",
            "scale_mm_per_px": norm["scale"],
            "raw_scale_mm_per_px": norm["raw_scale"],
            "pelvis_px_origin": [norm["u0"], norm["v0"]],
            "torso_flip_frames": [int(i) for i in np.where(norm["flip"])[0]],
            "deck_plane_mm": 0.0,
            "ground_shift_mm": norm["ground_shift_mm"],
            "contact_tol_mm": round(CONTACT_TOL_MM * s, 3),
            "ground_tol_mm": round(GROUND_TOL_MM * s, 3),
            "despike": {"window": DESPIKE_WINDOW, "k": DESPIKE_K},
            "length_calibration": {
                "quantile": LENGTH_QUANTILE,
                "margin": LENGTH_MARGIN,
                "pooled_bilateral": True,
            },
        },
        "constraints": {
            "order": list(CONSTRAINT_ORDER),
            "level_measures": list(LEVEL_NAMES),
            "active": solved["active"],
            "counts": counts,
            "contact_frames": int(np.sum(norm["contact"])),
        },
        "residuals": {
            "bone_length_mm": bone_err,
            "projection_mm": projection,
            "contact_mm": contact_mm,
            "ground_clearance_mm": ground_clear,
            "hip_level_mm": hip_level,
            "shoulder_level_mm": shoulder_level,
            "head_tracking_deg": solved["head_deg"],
            "body_structure_deg": solved["struct_deg"],
            "rom_min_deg": solved["rom_min"],
            "symmetry_mm": sym_mm,
            "seam_mm": round(float(seam_mm), 4),
        },
        "confidence": solved["confidence"],
        "sign_margin_mm": solved["margin"],
        "impossible_projection": {
            "count": len(solved["impossible"]),
            "frames": impossible_frames,
            "events": solved["impossible"],
        },
        "unsolved_frames": solved["unsolved"],
        "meta": {
            "requested_move": move,
            "brace_move_label": seg.move,
            "cyclic": bool(cyclic),
            "basis": "fiber-depth single view; no learned 3D lifter",
            "height_mm": round(float(height_mm), 3),
            "rig_scale": round(s, 6),
            "note": "depth is inferred from 2D projection plus constraints, not mocap",
        },
    }
    return _jsonable(payload)


# ---------------------------------------------------------------------------
# Validation and downstream motion export

_REQUIRED = (
    "schema",
    "provenance",
    "id",
    "move",
    "source",
    "license",
    "segment",
    "fps",
    "frames",
    "subject_height_mm",
    "joints",
    "bones",
    "keypoints_2d",
    "keypoints_3d",
    "depth_3d",
    "depth_source",
    "constraints",
    "residuals",
    "confidence",
    "impossible_projection",
    "unsolved_frames",
)
_RESIDUAL_KEYS = (
    "bone_length_mm",
    "projection_mm",
    "contact_mm",
    "hip_level_mm",
    "shoulder_level_mm",
    "head_tracking_deg",
    "body_structure_deg",
    "rom_min_deg",
    "symmetry_mm",
)


def validate_reference(data: Any) -> list[str]:
    """Every promise of the ``reference-1`` contract; empty means valid.

    Failures name the field and, when a keypoint is involved, its joint.
    """
    problems: list[str] = []
    if not isinstance(data, dict):
        return ["reference-1 must be a JSON object"]
    for key in _REQUIRED:
        if key not in data or data[key] is None:
            problems.append(f"missing {key}")
    if problems:
        return problems
    if data.get("schema") != REFERENCE_SCHEMA:
        problems.append(f"schema {data.get('schema')!r}, expected {REFERENCE_SCHEMA!r}")
    if data.get("provenance") != PROVENANCE:
        problems.append(
            f"provenance {data.get('provenance')!r}, expected {PROVENANCE!r}"
        )
    try:
        fps = float(data["fps"])
        if not np.isfinite(fps) or fps <= 0:
            problems.append("fps must be positive")
    except (TypeError, ValueError):
        problems.append("fps must be a number")

    joints = data["joints"]
    if not isinstance(joints, list) or not all(isinstance(j, str) for j in joints):
        return problems + ["joints must be a list of joint names"]
    jn = len(joints)
    try:
        k3 = np.asarray(data["keypoints_3d"], dtype=float)
        k2 = np.asarray(data["keypoints_2d"], dtype=float)
    except (TypeError, ValueError):
        return problems + ["keypoints must be rectangular numeric arrays"]
    if k3.ndim != 3 or k3.shape[2] != 3:
        return problems + [f"keypoints_3d must be (T,{jn},3), got {k3.shape}"]
    t = int(k3.shape[0])
    if k3.shape[1] != jn:
        problems.append(
            f"joints has {jn} names but keypoints_3d has {k3.shape[1]} joints"
        )
    if k2.shape != (t, jn, 2):
        problems.append(f"keypoints_2d must be ({t},{jn},2), got {k2.shape}")
    frames = data["frames"]
    try:
        if int(frames) != t:
            problems.append(f"frames says {frames}, keypoints_3d has {t}")
    except (TypeError, ValueError):
        problems.append("frames must be an integer")
    if t < 3:
        problems.append(f"need at least 3 frames, got {t}")

    unsolved = data.get("unsolved_frames")
    if not isinstance(unsolved, list):
        problems.append("unsolved_frames must be a list")
        unsolved = []
    bad_frames: set[int] = set()
    for u in unsolved:
        if isinstance(u, dict) and "frame" in u:
            try:
                bad_frames.add(int(u["frame"]))
            except (TypeError, ValueError):
                problems.append(f"unsolved_frames has non-integer frame {u.get('frame')!r}")
        else:
            problems.append("unsolved_frames entry missing frame")

    reach_j = min(jn, k3.shape[1]) if k3.ndim == 3 else jn
    for f in range(t):
        for j in range(reach_j):
            name = joints[j]
            if k2.ndim == 3 and f < k2.shape[0] and j < k2.shape[1]:
                if not np.isfinite(k2[f, j]).all():
                    problems.append(f"keypoints_2d[{f}][{name}] missing")
            if not np.isfinite(k3[f, j]).all() and f not in bad_frames:
                problems.append(f"keypoints_3d[{f}][{name}] missing")

    raw_depth = data["depth_3d"]
    if not isinstance(raw_depth, list):
        problems.append("depth_3d must be (T,J)")
    else:
        if len(raw_depth) != t:
            problems.append(f"depth_3d has {len(raw_depth)} frames, expected {t}")
        for f in range(min(t, len(raw_depth))):
            row = raw_depth[f]
            if not isinstance(row, list) or len(row) != jn:
                got = len(row) if isinstance(row, list) else "non-list"
                problems.append(f"depth_3d[{f}] has {got} entries for {jn} joints")
                continue
            for j in range(jn):
                name = joints[j]
                v = row[j]
                finite3 = bool(np.isfinite(k3[f, j]).all()) if j < k3.shape[1] else False
                if v is None:
                    if finite3 and f not in bad_frames:
                        problems.append(f"depth_3d[{f}][{name}] missing")
                    continue
                try:
                    dv = float(v)
                except (TypeError, ValueError):
                    problems.append(f"depth_3d[{f}][{name}] missing")
                    continue
                if not np.isfinite(dv):
                    if finite3 and f not in bad_frames:
                        problems.append(f"depth_3d[{f}][{name}] missing")
                    continue
                if finite3 and abs(dv - float(k3[f, j, 1])) > 0.05:
                    problems.append(
                        f"depth_3d[{f}][{name}] disagrees with keypoints_3d"
                    )

    depth_source = data["depth_source"]
    if not isinstance(depth_source, dict):
        problems.append("depth_source must be an object")
    else:
        for name in joints:
            if name not in depth_source or depth_source[name] in (None, ""):
                problems.append(f"depth_source missing joint {name}")

    residuals = data["residuals"]
    if not isinstance(residuals, dict):
        problems.append("residuals must be an object")
    else:
        for key in _RESIDUAL_KEYS:
            if key not in residuals:
                problems.append(f"residuals missing {key}")
            elif not isinstance(residuals[key], list) or len(residuals[key]) != t:
                problems.append(f"residuals.{key} must have {t} frames")
        if "seam_mm" not in residuals or residuals["seam_mm"] is None:
            problems.append("residuals missing seam_mm")

    confidence = data["confidence"]
    if not isinstance(confidence, list) or len(confidence) != t:
        problems.append(f"confidence must have {t} frames")
    imp = data["impossible_projection"]
    if not isinstance(imp, dict):
        problems.append("impossible_projection must be an object")
    else:
        if "count" not in imp:
            problems.append("impossible_projection missing count")
        if "frames" not in imp:
            problems.append("impossible_projection missing frames")
    return problems


def reference_motion(data: dict[str, Any], *, motion_id: str | None = None) -> Any:
    """Export a valid reference as a 3D ``motion-1`` Motion for the Studio."""
    from .motion import motion_from_keypoints

    problems = validate_reference(data)
    if problems:
        raise ValueError("invalid reference: " + "; ".join(problems))
    if data.get("unsolved_frames"):
        frames = ", ".join(str(u.get("frame")) for u in data["unsolved_frames"][:8])
        raise ValueError(f"reference has unsolved frames ({frames}); cannot export")
    kp = np.asarray(data["keypoints_3d"], dtype=float)
    return motion_from_keypoints(
        kp,
        float(data["fps"]),
        float(data.get("subject_height_mm", rig.BASE_HEIGHT_MM)),
        id=motion_id or str(data.get("segment") or data.get("id") or "reference"),
        name=f"{data.get('move', 'powermove')} {data.get('segment', '')}".strip(),
        source="brace",
        license=str(data.get("license", "S-Lab-1.0 (non-commercial)")),
        frame="deck",
        meta={
            "reference_schema": REFERENCE_SCHEMA,
            "provenance": PROVENANCE,
            "move": data.get("move"),
            "segment": data.get("segment"),
            "brace_video": data.get("video_id"),
            "brace_year": data.get("brace_year"),
            "note": "depth solved from single-view 2D fiber + constraints; not mocap",
        },
    )


def write_reference(data: dict[str, Any], path: str | Path) -> Path:
    problems = validate_reference(data)
    if problems:
        raise ValueError("invalid reference: " + "; ".join(problems))
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, separators=(",", ":"), allow_nan=False)
    path.write_text(payload)
    return path


def read_reference(path: str | Path) -> dict[str, Any]:
    path = Path(path)
    data = json.loads(path.read_text())
    problems = validate_reference(data)
    if problems:
        raise ValueError(f"{path.name}: " + "; ".join(problems))
    return data


def summary(data: dict[str, Any]) -> str:
    res = data["residuals"]

    def finite_mean(key: str) -> float:
        vals = [float(v) for v in res[key] if v is not None and np.isfinite(float(v))]
        return float(np.mean(vals)) if vals else float("nan")

    return (
        f"{data['move']} · {data['segment']} · {data['frames']} frames @ {data['fps']:g} fps\n"
        f"provenance {data['provenance']} · source {data['source']} ({data['license']})\n"
        f"impossible_projection {data['impossible_projection']['count']} · "
        f"unsolved {len(data['unsolved_frames'])} · "
        f"mean confidence {float(np.mean(data['confidence'])):.3f}\n"
        f"residuals mean: bone {finite_mean('bone_length_mm'):.2f} mm · "
        f"contact {finite_mean('contact_mm'):.2f} mm · "
        f"hip level {finite_mean('hip_level_mm'):.1f} mm · "
        f"shoulder level {finite_mean('shoulder_level_mm'):.1f} mm · "
        f"seam {float(res['seam_mm']):.2f} mm"
    )


# ---------------------------------------------------------------------------
# Local BRACE source lookup


def brace_dirs(explicit: str | Path | None = None) -> list[Path]:
    """Candidate local directories holding BRACE parquet shards."""
    if explicit:
        p = Path(explicit).expanduser()
        return [p] if p.is_dir() else [p.parent]
    env = os.environ.get("BF_BRACE_DIR")
    if env:
        p = Path(env).expanduser()
        if p.is_dir():
            return [p]
    root = Path(__file__).resolve().parents[4]
    return [
        root.parent / "breaking-lab" / "data" / "keypoints",
        root / "data" / "keypoints",
    ]


def brace_shards(explicit: str | Path | None = None) -> list[Path]:
    if explicit:
        p = Path(explicit).expanduser()
        if p.is_file():
            return [p]
        if p.is_dir():
            return sorted(p.glob("brace_*.parquet"))
        raise FileNotFoundError(f"BRACE parquet not found: {p}")
    for d in brace_dirs():
        if d.is_dir():
            shards = sorted(d.glob("brace_*.parquet"))
            if shards:
                return shards
    raise FileNotFoundError(
        "no BRACE parquet shards found; pass --parquet or set BF_BRACE_DIR"
    )


def resolve_segment(segment: str, parquet: str | Path | None = None) -> Segment:
    """Find one BRACE segment by id across local shards; refuse if absent."""
    from .brace import load as load_brace

    shards = brace_shards(parquet)
    if not shards:
        raise FileNotFoundError(f"no brace_*.parquet shards under {parquet}")
    try:
        import pandas as pd
    except ImportError:  # pathological install; fall back to full load
        pd = None
    for shard in shards:
        if pd is not None:
            try:
                segs = pd.read_parquet(shard, columns=["segment"])
            except Exception:
                segs = pd.read_parquet(shard)
            if not (segs["segment"].astype(str) == segment).any():
                continue
        found = load_brace(shard, segment=segment)
        if found:
            return found[0]
    raise LookupError(
        f"no BRACE segment {segment!r} in {', '.join(str(s) for s in shards)}"
    )
