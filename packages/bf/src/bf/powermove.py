"""Generic data-driven powermove generator.

Reads mechanism specifications from `data/mechanisms/<move>.json` and expands
them through one shared kinematic path into Pose keys and 25-joint IK keys.
No per-move conditional branches exist here: a new move is a new JSON file.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

import numpy as np

from . import moves, rig

ROOT = Path(__file__).resolve().parents[4]
MECHANISMS_DIR = ROOT / "data" / "mechanisms"
MAX_STAGE_FRAMES = 600
MAX_REACH_ERR_MM = 2.5

LIMB_KEYS = ("hand_l", "hand_r", "foot_l", "foot_r")
SIDE_SWAP = {"l": "r", "r": "l"}


@dataclass
class ContactInterval:
    joint: str
    start: float
    end: float
    mode: str = "pin"
    load_share: float = 1.0
    anchor: str = "pivot"
    offset_mm: tuple[float, float] = (0.0, 0.0)
    z_mm: float = 0.0
    orbit_radius_mm: float = 0.0
    orbit_phase_deg: float = 0.0


@dataclass
class LimbProgram:
    hang_offset: tuple[float, float, float] = (0.0, 0.0, -400.0)
    amp: tuple[float, float, float] = (0.0, 0.0, 0.0)
    phase_deg: float = 0.0
    freq: int = 1
    counter_roll: float = 0.0
    contact_intervals: list[ContactInterval] = field(default_factory=list)


@dataclass
class OrbitSpec:
    radius_mm: float = 110.0
    height_mm: float = 300.0
    height_amp_mm: float = 0.0
    height_phase_deg: float = 0.0
    height_freq: int = 1
    phase_offset_deg: float = 0.0
    plane_tilt_deg: float = 0.0


@dataclass
class YawSpec:
    direction: int = 1
    swing_deg: float = 0.0
    start_deg: float = 0.0


@dataclass
class TrunkSpec:
    tilt_deg: float = 75.0
    tilt_amp_deg: float = 0.0
    tilt_phase_deg: float = 0.0
    roll_deg: float = 0.0
    roll_amp_deg: float = 0.0
    roll_phase_deg: float = 0.0
    roll_turns: int = 0
    twist_deg: float = 0.0


@dataclass
class PowermoveMechanism:
    name: str
    slug: str
    summary: str = ""
    closed: bool = True
    authored_plant_side: str = "left"
    plant_side: str = "left"
    revolutions: int = 4
    seconds_per_rev: float = 0.84
    tempo_range: tuple[float, float] = (0.45, 2.0)
    bpm: float = 120.0
    fps: float = 60.0
    key_step: int = 3
    samples_per_rev: int = 16
    pivot: tuple[float, float, float] = (0.0, 0.0, 0.0)
    orbit: OrbitSpec = field(default_factory=OrbitSpec)
    yaw: YawSpec = field(default_factory=YawSpec)
    trunk: TrunkSpec = field(default_factory=TrunkSpec)
    limbs: dict[str, LimbProgram] = field(default_factory=dict)
    extra_contacts: list[ContactInterval] = field(default_factory=list)
    tags: tuple[str, ...] = ("powermove", "rotation")
    pose_overrides: list[dict[str, Any]] | None = None
    # Authored one-cycle key poses: `u` in cycle units, then pelvis / tilt /
    # yaw / roll / limb targets in deck millimetres. When present these replace
    # the trigonometric sampler; the cycle is repeated for every revolution.
    key_poses: list[dict[str, Any]] | None = None


def _tuple3(v: Any, default: tuple[float, float, float]) -> tuple[float, float, float]:
    if not isinstance(v, (list, tuple)) or len(v) < 3:
        return default
    return (float(v[0]), float(v[1]), float(v[2]))


def _tuple2(v: Any, default: tuple[float, float]) -> tuple[float, float]:
    if not isinstance(v, (list, tuple)) or len(v) < 2:
        return default
    return (float(v[0]), float(v[1]))


def _parse_interval(raw: dict[str, Any]) -> ContactInterval:
    return ContactInterval(
        joint=str(raw.get("joint", "")),
        start=float(raw.get("start", 0.0)),
        end=float(raw.get("end", 0.0)),
        mode="slip" if str(raw.get("mode", "pin")) == "slip" else "pin",
        load_share=float(raw.get("load_share", 1.0)),
        anchor=str(raw.get("anchor", "pivot")),
        offset_mm=_tuple2(raw.get("offset_mm"), (0.0, 0.0)),
        z_mm=float(raw.get("z_mm", 0.0)),
        orbit_radius_mm=float(raw.get("orbit_radius_mm", 0.0)),
        orbit_phase_deg=float(raw.get("orbit_phase_deg", 0.0)),
    )


def _parse_key_pose(raw: dict[str, Any]) -> dict[str, Any]:
    """One authored cycle key: `u` in [0, 1) plus pose fields in deck mm."""
    if "u" not in raw:
        raise ValueError("key_poses entry missing 'u'")
    out: dict[str, Any] = {"u": float(raw["u"])}
    if not (0.0 <= out["u"] < 1.0):
        raise ValueError(f"key_poses u {out['u']} outside [0, 1)")
    for field in ("tilt", "yaw", "roll"):
        if field in raw:
            out[field] = float(raw[field])
    if "pelvis" in raw:
        out["pelvis"] = list(_tuple3(raw["pelvis"], (0.0, 0.0, 0.0)))
    for limb in LIMB_KEYS:
        if limb not in raw:
            continue
        vals = raw[limb]
        if not isinstance(vals, (list, tuple)) or len(vals) < 4:
            raise ValueError(f"key_poses {limb} needs [x, y, z, blend]")
        x, y, z, blend = (None if v is None else float(v) for v in vals[:4])
        # null x/y means "under the anchor joint"; z and blend cannot be null
        # because `_fill_target` resolves only the deck plane.
        out[limb] = [x, y, 0.0 if z is None else z, 1.0 if blend is None else blend]
    return out


def _parse_limb(raw: dict[str, Any] | None) -> LimbProgram:
    if not isinstance(raw, dict):
        return LimbProgram()
    intervals = [
        _parse_interval(item)
        for item in (raw.get("contact_intervals") or [])
        if isinstance(item, dict)
    ]
    return LimbProgram(
        hang_offset=_tuple3(raw.get("hang_offset"), (0.0, 0.0, -400.0)),
        amp=_tuple3(raw.get("amp"), (0.0, 0.0, 0.0)),
        phase_deg=float(raw.get("phase_deg", 0.0)),
        freq=max(1, int(raw.get("freq", 1))),
        counter_roll=float(raw.get("counter_roll", 0.0)),
        contact_intervals=intervals,
    )


def mechanism_from_dict(data: dict[str, Any]) -> PowermoveMechanism:
    """Parse a mechanism dict; unknown fields are ignored on read."""
    if not isinstance(data, dict):
        raise ValueError("mechanism must be a JSON object")
    name = str(data.get("name") or "").strip()
    if not name:
        raise ValueError("mechanism missing required field 'name'")
    slug = str(data.get("slug") or name.lower().replace(" ", "-")).strip()

    orb_raw = data.get("orbit") if isinstance(data.get("orbit"), dict) else {}
    yaw_raw = data.get("yaw") if isinstance(data.get("yaw"), dict) else {}
    trk_raw = data.get("trunk") if isinstance(data.get("trunk"), dict) else {}
    limbs_raw = data.get("limbs") if isinstance(data.get("limbs"), dict) else {}

    tempo = data.get("tempo_range")
    tempo_range = _tuple2(tempo, (0.45, 2.0)) if isinstance(tempo, (list, tuple)) else (0.45, 2.0)

    authored = str(data.get("authored_plant_side") or data.get("plant_side") or "left").lower()
    plant = str(data.get("plant_side") or authored).lower()

    limbs = {key: _parse_limb(limbs_raw.get(key)) for key in LIMB_KEYS}
    extra = [
        _parse_interval(item)
        for item in (data.get("extra_contacts") or [])
        if isinstance(item, dict)
    ]
    overrides = data.get("pose_overrides")
    if not isinstance(overrides, list):
        overrides = None

    key_poses = data.get("key_poses")
    if not isinstance(key_poses, list):
        key_poses = None
    else:
        key_poses = [_parse_key_pose(item) for item in key_poses if isinstance(item, dict)]

    return PowermoveMechanism(
        name=name,
        slug=slug,
        summary=str(data.get("summary") or ""),
        closed=bool(data.get("closed", True)),
        authored_plant_side="right" if authored == "right" else "left",
        plant_side="right" if plant == "right" else "left",
        revolutions=int(data.get("revolutions", 4)),
        seconds_per_rev=float(data.get("seconds_per_rev", 0.84)),
        tempo_range=tempo_range,
        bpm=float(data.get("bpm", 120.0)),
        fps=float(data.get("fps", 60.0)),
        key_step=int(data.get("key_step", 3)),
        samples_per_rev=int(data.get("samples_per_rev", 16)),
        pivot=_tuple3(data.get("pivot"), (0.0, 0.0, 0.0)),
        orbit=OrbitSpec(
            radius_mm=float(orb_raw.get("radius_mm", 110.0)),
            height_mm=float(orb_raw.get("height_mm", 300.0)),
            height_amp_mm=float(orb_raw.get("height_amp_mm", 0.0)),
            height_phase_deg=float(orb_raw.get("height_phase_deg", 0.0)),
            height_freq=max(1, int(orb_raw.get("height_freq", 1))),
            phase_offset_deg=float(orb_raw.get("phase_offset_deg", 0.0)),
            plane_tilt_deg=float(orb_raw.get("plane_tilt_deg", 0.0)),
        ),
        yaw=YawSpec(
            direction=-1 if int(yaw_raw.get("direction", 1)) < 0 else 1,
            swing_deg=float(yaw_raw.get("swing_deg", 0.0)),
            start_deg=float(yaw_raw.get("start_deg", 0.0)),
        ),
        trunk=TrunkSpec(
            tilt_deg=float(trk_raw.get("tilt_deg", 75.0)),
            tilt_amp_deg=float(trk_raw.get("tilt_amp_deg", 0.0)),
            tilt_phase_deg=float(trk_raw.get("tilt_phase_deg", 0.0)),
            roll_deg=float(trk_raw.get("roll_deg", 0.0)),
            roll_amp_deg=float(trk_raw.get("roll_amp_deg", 0.0)),
            roll_phase_deg=float(trk_raw.get("roll_phase_deg", 0.0)),
            roll_turns=int(trk_raw.get("roll_turns", 0)),
            twist_deg=float(trk_raw.get("twist_deg", 0.0)),
        ),
        limbs=limbs,
        extra_contacts=extra,
        tags=tuple(str(t) for t in (data.get("tags") or ("powermove", "rotation"))),
        pose_overrides=overrides,
        key_poses=key_poses,
    )


def mechanism_to_dict(mech: PowermoveMechanism) -> dict[str, Any]:
    out = asdict(mech)
    out["tags"] = list(mech.tags)
    out["tempo_range"] = list(mech.tempo_range)
    out["pivot"] = list(mech.pivot)
    if out.get("pose_overrides") is None:
        out.pop("pose_overrides", None)
    if out.get("key_poses") is None:
        out.pop("key_poses", None)
    return out


def read_mechanism(path: str | Path) -> PowermoveMechanism:
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    return mechanism_from_dict(raw)


def write_mechanism(mech: PowermoveMechanism, path: str | Path) -> Path:
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(mechanism_to_dict(mech), indent=2) + "\n", encoding="utf-8")
    return out


def list_mechanisms(directory: Path = MECHANISMS_DIR) -> list[PowermoveMechanism]:
    if not directory.exists():
        return []
    items: list[PowermoveMechanism] = []
    for p in sorted(directory.glob("*.json")):
        try:
            items.append(read_mechanism(p))
        except Exception:
            continue
    return items


def load_mechanism(name_or_slug: str, directory: Path = MECHANISMS_DIR) -> PowermoveMechanism:
    key = name_or_slug.strip().lower().replace("_", "-").replace(" ", "-")
    for m in list_mechanisms(directory):
        if m.slug.lower() == key or m.name.lower().replace(" ", "-") == key:
            return m
    raise KeyError(f"unknown mechanism: {name_or_slug}")


def _validate_mechanism(mech: PowermoveMechanism) -> dict[str, Any] | None:
    if not mech.name.strip():
        return {"ok": False, "reason": "mechanism: missing required field 'name'"}
    if mech.plant_side not in ("left", "right"):
        return {"ok": False, "reason": f"mechanism: invalid plant_side {mech.plant_side!r}"}
    nums = (
        ("revolutions", mech.revolutions),
        ("seconds_per_rev", mech.seconds_per_rev),
        ("fps", mech.fps),
        ("bpm", mech.bpm),
        ("orbit.radius_mm", mech.orbit.radius_mm),
        ("orbit.height_mm", mech.orbit.height_mm),
        ("trunk.tilt_deg", mech.trunk.tilt_deg),
        ("pivot[0]", mech.pivot[0]),
        ("pivot[1]", mech.pivot[1]),
        ("pivot[2]", mech.pivot[2]),
    )
    for label, val in nums:
        if not np.isfinite(val):
            return {"ok": False, "reason": f"mechanism: {label} is not finite"}
    if mech.revolutions < 1 or mech.revolutions > 16:
        return {"ok": False, "reason": f"mechanism: revolutions {mech.revolutions} outside 1..16"}
    if mech.fps < 1.0 or mech.fps > 240.0:
        return {"ok": False, "reason": f"mechanism: fps {mech.fps} outside 1..240"}
    lo, hi = mech.tempo_range
    if mech.seconds_per_rev < lo - 1e-6 or mech.seconds_per_rev > hi + 1e-6:
        return {
            "ok": False,
            "reason": (
                f"tempo: {mech.seconds_per_rev:.2f} s/rev outside {mech.name} range "
                f"[{lo:.2f}, {hi:.2f}] s/rev"
            ),
        }
    frames = int(round(mech.revolutions * mech.seconds_per_rev * mech.fps)) + 1
    if frames > MAX_STAGE_FRAMES:
        return {
            "ok": False,
            "reason": (
                f"frames: {frames} exceeds the {MAX_STAGE_FRAMES}-frame stage cap — "
                "fewer revolutions or faster tempo"
            ),
        }
    if mech.orbit.radius_mm < 0.0:
        return {"ok": False, "reason": "mechanism: orbit.radius_mm must be >= 0"}
    if mech.orbit.height_mm < 50.0:
        return {"ok": False, "reason": "mechanism: orbit.height_mm must be >= 50 mm"}

    all_intervals = [
        iv
        for limb in mech.limbs.values()
        for iv in limb.contact_intervals
    ] + list(mech.extra_contacts)
    for iv in all_intervals:
        if not (0.0 <= iv.start <= 1.0 and 0.0 <= iv.end <= 1.0):
            return {
                "ok": False,
                "reason": f"contact: {iv.joint} interval [{iv.start}, {iv.end}] outside [0, 1]",
                "joint": iv.joint,
            }
        if iv.load_share < 0.0 or not np.isfinite(iv.load_share):
            return {
                "ok": False,
                "reason": f"contact: {iv.joint} invalid load_share {iv.load_share}",
                "joint": iv.joint,
            }
    if mech.key_poses:
        if len(mech.key_poses) < 2:
            return {"ok": False, "reason": "key_poses: need at least two authored keys"}
        first = min(float(k["u"]) for k in mech.key_poses)
        if first > 1e-9:
            return {"ok": False, "reason": "key_poses: the first key must be u=0"}
    if not all_intervals:
        return {"ok": False, "reason": "contacts: mechanism declares no support intervals"}
    return None


def _swap_joint(joint: str) -> str:
    if joint.startswith("l_"):
        return "r_" + joint[2:]
    if joint.startswith("r_"):
        return "l_" + joint[2:]
    return joint


def _mirror_interval(iv: ContactInterval) -> ContactInterval:
    return ContactInterval(
        joint=_swap_joint(iv.joint),
        start=iv.start,
        end=iv.end,
        mode=iv.mode,
        load_share=iv.load_share,
        anchor=iv.anchor,
        offset_mm=(-iv.offset_mm[0], iv.offset_mm[1]),
        z_mm=iv.z_mm,
        orbit_radius_mm=iv.orbit_radius_mm,
        orbit_phase_deg=180.0 - iv.orbit_phase_deg,
    )


def _mirror_key_pose(raw: dict[str, Any]) -> dict[str, Any]:
    """Mirror an authored key pose: swap sides, flip x, yaw and roll."""
    out = dict(raw)
    if "pelvis" in raw:
        x, y, z = raw["pelvis"]
        out["pelvis"] = [-x, y, z]
    for field in ("yaw", "roll"):
        if field in raw:
            out[field] = -raw[field]
    for src, dst in (("hand_l", "hand_r"), ("foot_l", "foot_r")):
        a, b = raw.get(src), raw.get(dst)

        def flip(v):
            x, y, z, blend = v
            return [x if x is None else -x, y, z, blend]

        if a is None:
            out.pop(dst, None)
        else:
            out[dst] = flip(a)
        if b is None:
            out.pop(src, None)
        else:
            out[src] = flip(b)
    return out


def _oriented_mechanism(mech: PowermoveMechanism) -> PowermoveMechanism:
    """Return a copy oriented for `mech.plant_side` without mutating input."""
    if mech.plant_side == mech.authored_plant_side:
        return mech
    swap = {"hand_l": "hand_r", "hand_r": "hand_l", "foot_l": "foot_r", "foot_r": "foot_l"}
    new_limbs: dict[str, LimbProgram] = {}
    for key, src_key in swap.items():
        lp = mech.limbs.get(src_key) or LimbProgram()
        new_limbs[key] = LimbProgram(
            hang_offset=(-lp.hang_offset[0], lp.hang_offset[1], lp.hang_offset[2]),
            amp=(-lp.amp[0], lp.amp[1], lp.amp[2]),
            phase_deg=lp.phase_deg,
            freq=lp.freq,
            counter_roll=lp.counter_roll,
            contact_intervals=[_mirror_interval(iv) for iv in lp.contact_intervals],
        )
    return PowermoveMechanism(
        name=mech.name,
        slug=mech.slug,
        summary=mech.summary,
        closed=mech.closed,
        authored_plant_side=mech.authored_plant_side,
        plant_side=mech.plant_side,
        revolutions=mech.revolutions,
        seconds_per_rev=mech.seconds_per_rev,
        tempo_range=mech.tempo_range,
        bpm=mech.bpm,
        fps=mech.fps,
        key_step=mech.key_step,
        samples_per_rev=mech.samples_per_rev,
        pivot=(-mech.pivot[0], mech.pivot[1], mech.pivot[2]),
        orbit=OrbitSpec(
            radius_mm=mech.orbit.radius_mm,
            height_mm=mech.orbit.height_mm,
            height_amp_mm=mech.orbit.height_amp_mm,
            height_phase_deg=mech.orbit.height_phase_deg,
            height_freq=mech.orbit.height_freq,
            phase_offset_deg=180.0 - mech.orbit.phase_offset_deg,
            plane_tilt_deg=-mech.orbit.plane_tilt_deg,
        ),
        yaw=YawSpec(
            direction=-mech.yaw.direction,
            swing_deg=-mech.yaw.swing_deg,
            start_deg=-mech.yaw.start_deg,
        ),
        trunk=TrunkSpec(
            tilt_deg=mech.trunk.tilt_deg,
            tilt_amp_deg=mech.trunk.tilt_amp_deg,
            tilt_phase_deg=mech.trunk.tilt_phase_deg,
            roll_deg=-mech.trunk.roll_deg,
            roll_amp_deg=-mech.trunk.roll_amp_deg,
            roll_phase_deg=mech.trunk.roll_phase_deg,
            roll_turns=-mech.trunk.roll_turns,
            twist_deg=-mech.trunk.twist_deg,
        ),
        limbs=new_limbs,
        extra_contacts=[_mirror_interval(iv) for iv in mech.extra_contacts],
        tags=mech.tags,
        pose_overrides=mech.pose_overrides,
        key_poses=[_mirror_key_pose(k) for k in mech.key_poses] if mech.key_poses else None,
    )


def _interval_weight(u_cyc: float, iv: ContactInterval) -> float:
    span = (iv.end - iv.start) % 1.0
    if span <= 1e-6 and abs(iv.end - iv.start) > 0.5:
        span = 1.0
    if abs(iv.end - iv.start) >= 0.999 or span >= 0.999:
        return 1.0
    if span <= 1e-6:
        return 0.0
    d = (u_cyc - iv.start) % 1.0
    if d > span:
        return 0.0
    edge = min(0.22, span * 0.45)
    if edge <= 1e-6:
        return 1.0
    if d < edge:
        return float(0.5 * (1.0 - np.cos(np.pi * d / edge)))
    if d > span - edge:
        return float(0.5 * (1.0 - np.cos(np.pi * (span - d) / edge)))
    return 1.0


def _limb_target(
    limb_key: str,
    prog: LimbProgram,
    u_cyc: float,
    pelvis: np.ndarray,
    rot: np.ndarray,
    roll_deg: float,
    pivot: tuple[float, float, float],
    yaw_dir: int,
) -> tuple[float, float, float, float]:
    joint_name = moves._TARGET_FIELDS[limb_key]
    ground_z = rig.ground_height(joint_name)
    phi = np.deg2rad(prog.phase_deg)
    ang = 2.0 * np.pi * prog.freq * u_cyc + phi
    local = np.array(
        [
            prog.hang_offset[0] + prog.amp[0] * np.cos(ang),
            prog.hang_offset[1] + prog.amp[1] * np.sin(ang),
            prog.hang_offset[2] + prog.amp[2] * np.cos(ang),
        ],
        dtype=float,
    )
    if abs(prog.counter_roll) > 1e-6:
        cr = np.deg2rad(-prog.counter_roll * roll_deg)
        c, s = np.cos(cr), np.sin(cr)
        local = np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]]) @ local
    world_air = pelvis + rot @ local
    world_air[2] = max(float(world_air[2]), ground_z + 65.0)

    # Keep every target inside 92% of its chain: a near-straight limb leaves
    # the elbow/knee azimuth ill-conditioned and the carried pole pops.
    is_hand = limb_key.startswith("hand")
    seg_x = rig.SEG["shoulder_x"] if is_hand else rig.SEG["hip_x"]
    seg_z = rig.SEG["shoulder_z"] if is_hand else rig.SEG["hip_z"]
    chain = (
        rig.SEG["upper_arm"] + rig.SEG["forearm"] + rig.SEG["hand"]
        if is_hand
        else rig.SEG["thigh"] + rig.SEG["shank"]
    )
    anchor_side = 1.0 if limb_key.endswith("_l") else -1.0
    anchor_world = pelvis + rot @ np.array([anchor_side * seg_x, 0.0, seg_z])

    def reach_clamp(pos: np.ndarray) -> tuple[float, float, float, float]:
        delta = pos - anchor_world
        dist = float(np.linalg.norm(delta))
        cap = 0.92 * float(chain)
        if dist > cap and dist > 1e-9:
            pos = anchor_world + delta * (cap / dist)
        return (float(pos[0]), float(pos[1]), float(pos[2]), 1.0)

    weights = [_interval_weight(u_cyc, iv) for iv in prog.contact_intervals]
    w_sum = float(sum(weights))
    if w_sum <= 1e-4:
        return reach_clamp(world_air)

    deck_xy = np.zeros(2, dtype=float)
    deck_z = 0.0
    side = 1.0 if limb_key.endswith("_l") else -1.0
    for w, iv in zip(weights, prog.contact_intervals):
        if w <= 0.0:
            continue
        if iv.anchor in ("shoulder", "hip"):
            # Hand/foot directly under its own shoulder/hip: the deck point
            # rides the body, so replanting stays inside arm reach by
            # construction (the PLANT/STAND targets of the authored moves).
            seg_x = rig.SEG["shoulder_x"] if iv.anchor == "shoulder" else rig.SEG["hip_x"]
            seg_z = rig.SEG["shoulder_z"] if iv.anchor == "shoulder" else rig.SEG["hip_z"]
            anchor_world = pelvis + rot @ np.array([side * seg_x, 0.0, seg_z])
            deck_xy[0] += w * (anchor_world[0] + iv.offset_mm[0])
            deck_xy[1] += w * (anchor_world[1] + iv.offset_mm[1])
        else:
            ang_o = 2.0 * np.pi * yaw_dir * u_cyc + np.deg2rad(iv.orbit_phase_deg)
            ox = iv.offset_mm[0] + iv.orbit_radius_mm * np.cos(ang_o)
            oy = iv.offset_mm[1] + iv.orbit_radius_mm * np.sin(ang_o)
            deck_xy[0] += w * (pivot[0] + ox)
            deck_xy[1] += w * (pivot[1] + oy)
        z_target = iv.z_mm if abs(iv.z_mm) > 0.5 else ground_z
        deck_z += w * z_target
    deck_xy /= w_sum
    deck_z /= w_sum
    w_eff = min(1.0, w_sum)

    t = min(1.0, w_eff / 0.85)
    t = t * t * (3.0 - 2.0 * t)  # C1 at both ends: no velocity snap into the pin
    if t >= 1.0:
        return reach_clamp(np.array([deck_xy[0], deck_xy[1], deck_z]))
    pos = world_air * (1.0 - t) + np.array([deck_xy[0], deck_xy[1], deck_z]) * t
    pos[2] = max(float(pos[2]), ground_z + 2.0)
    return reach_clamp(pos)


def _pose_for_u(mech: PowermoveMechanism, u_global: float) -> rig.Pose:
    revs = max(1, mech.revolutions)
    u_cyc = (u_global * revs) % 1.0
    # At the exact seam u_global == 1.0, keep u_cyc == 0.0 for exact closure.
    if abs(u_global - 1.0) < 1e-12:
        u_cyc = 0.0

    ang_orb = 2.0 * np.pi * mech.yaw.direction * u_cyc + np.deg2rad(mech.orbit.phase_offset_deg)
    ox = mech.orbit.radius_mm * np.cos(ang_orb)
    oy = mech.orbit.radius_mm * np.sin(ang_orb)
    hz = (
        mech.orbit.height_mm
        + mech.orbit.height_amp_mm
        * np.cos(
            mech.orbit.height_freq * 2.0 * np.pi * u_cyc
            + np.deg2rad(mech.orbit.height_phase_deg)
        )
        + mech.orbit.radius_mm * np.sin(np.deg2rad(mech.orbit.plane_tilt_deg)) * np.sin(ang_orb)
    )
    pelvis = np.array(
        [mech.pivot[0] + ox, mech.pivot[1] + oy, max(80.0, hz)],
        dtype=float,
    )

    yaw = (
        mech.yaw.start_deg
        + mech.yaw.direction * (360.0 * revs * u_global + mech.yaw.swing_deg * np.sin(2.0 * np.pi * u_cyc))
    )
    tilt = mech.trunk.tilt_deg + mech.trunk.tilt_amp_deg * np.cos(
        2.0 * np.pi * u_cyc + np.deg2rad(mech.trunk.tilt_phase_deg)
    )
    roll = (
        mech.trunk.roll_deg
        + mech.trunk.roll_turns * 360.0 * revs * u_global
        + mech.trunk.roll_amp_deg * np.sin(2.0 * np.pi * u_cyc + np.deg2rad(mech.trunk.roll_phase_deg))
        + mech.trunk.twist_deg * np.sin(4.0 * np.pi * u_cyc)
    )
    rot = rig.rotation(yaw, tilt, roll)

    targets = {
        key: _limb_target(
            key,
            mech.limbs.get(key) or LimbProgram(),
            u_cyc,
            pelvis,
            rot,
            roll,
            mech.pivot,
            mech.yaw.direction,
        )
        for key in LIMB_KEYS
    }
    return rig.Pose(
        pelvis=(float(pelvis[0]), float(pelvis[1]), float(pelvis[2])),
        tilt=float(tilt),
        yaw=float(yaw),
        roll=float(roll),
        hand_l=targets["hand_l"],
        hand_r=targets["hand_r"],
        foot_l=targets["foot_l"],
        foot_r=targets["foot_r"],
    )


def _apply_override(pose: rig.Pose, ov: dict[str, Any]) -> rig.Pose:
    def targ(cur, raw):
        if not isinstance(raw, (list, tuple)) or len(raw) < 4:
            return cur
        return tuple(float("nan") if x is None else float(x) for x in raw[:4])

    return rig.Pose(
        pelvis=_tuple3(ov.get("pelvis"), pose.pelvis),
        tilt=float(ov["tilt"]) if "tilt" in ov else pose.tilt,
        yaw=float(ov["yaw"]) if "yaw" in ov else pose.yaw,
        roll=float(ov["roll"]) if "roll" in ov else pose.roll,
        hand_l=targ(pose.hand_l, ov.get("hand_l")),
        hand_r=targ(pose.hand_r, ov.get("hand_r")),
        foot_l=targ(pose.foot_l, ov.get("foot_l")),
        foot_r=targ(pose.foot_r, ov.get("foot_r")),
    )


def _key_pose(
    mech: PowermoveMechanism,
    raw: dict[str, Any],
    rev: int,
    revs: int,
    winds: dict[str, int] | None = None,
) -> rig.Pose:
    """Materialize one authored key at revolution `rev` (0-based)."""
    nan = float("nan")
    winds = winds or {}
    base = _pose_for_u(mech, (rev + float(raw["u"])) / revs)

    def targ(name: str):
        if name not in raw:
            return getattr(base, name)
        x, y, z, blend = raw[name]
        return (
            nan if x is None else x,
            nan if y is None else y,
            z,
            blend,
        )

    return rig.Pose(
        pelvis=tuple(raw.get("pelvis", base.pelvis)),
        tilt=float(raw.get("tilt", base.tilt)),
        # Authored angles are one-cycle absolutes; every revolution adds a
        # turn so a multi-rev clip keeps winding instead of replaying the
        # same pose. Only a channel that actually winds over the cycle gets
        # the turn: adding it to a constant channel piles 360 degrees into
        # the last key interval and spins the trunk in a few frames.
        yaw=float(raw["yaw"]) + 360.0 * winds.get("yaw", 0) * rev if "yaw" in raw else base.yaw,
        roll=float(raw["roll"]) + 360.0 * winds.get("roll", 0) * rev if "roll" in raw else base.roll,
        hand_l=targ("hand_l"),
        hand_r=targ("hand_r"),
        foot_l=targ("foot_l"),
        foot_r=targ("foot_r"),
    )


def _contact_windows(mech: PowermoveMechanism, revs: int) -> tuple[rig.ContactWindow, ...]:
    """The mechanism's contact schedule, expanded to whole-move phase.

    Intervals are authored per cycle and the move repeats the cycle `revs`
    times, so each interval appears once per revolution at
    `(rev + phase) / revs`. An interval that wraps the cycle is split at the
    seam rather than carried as a negative span.
    """
    intervals = [
        iv for limb in mech.limbs.values() for iv in limb.contact_intervals
    ] + list(mech.extra_contacts)
    windows: list[rig.ContactWindow] = []
    for iv in intervals:
        spans = (
            [(iv.start, iv.end)]
            if iv.end >= iv.start
            else [(iv.start, 1.0), (0.0, iv.end)]
        )
        for rev in range(revs):
            for a, b in spans:
                windows.append(
                    rig.ContactWindow(
                        iv.joint, (rev + a) / revs, (rev + b) / revs, iv.mode
                    )
                )
    return tuple(windows)


def mechanism_to_move(mech: PowermoveMechanism) -> moves.Move:
    """Compile a mechanism into a `bf.moves.Move`."""
    oriented = _oriented_mechanism(mech)
    revs = max(1, oriented.revolutions)
    if oriented.key_poses:
        base = sorted(oriented.key_poses, key=lambda k: float(k["u"]))

        def winding(channel: str) -> int:
            vals = [float(k[channel]) for k in base if channel in k]
            if len(vals) < 2:
                return 0
            return int(round((vals[-1] - vals[0]) / 360.0))

        winds = {channel: winding(channel) for channel in ("yaw", "roll")}
        keys = [
            (
                (rev + float(raw["u"])) / revs,
                _key_pose(oriented, raw, rev, revs, winds),
            )
            for rev in range(revs)
            for raw in base
        ]
        # Close the loop exactly: the last key is the first pose one full set
        # of turns later, so position repeats and only the winding advances.
        keys.append((1.0, _key_pose(oriented, base[0], revs, revs, winds)))
    else:
        total_samples = max(4, revs * max(4, oriented.samples_per_rev))
        keys = []
        for i in range(total_samples + 1):
            u = i / total_samples
            keys.append((u, _pose_for_u(oriented, u)))
    if oriented.pose_overrides:
        for ov in oriented.pose_overrides:
            if not isinstance(ov, dict) or "u" not in ov:
                continue
            uo = float(np.clip(float(ov["u"]), 0.0, 1.0))
            idx = int(np.argmin([abs(k[0] - uo) for k in keys]))
            keys[idx] = (keys[idx][0], _apply_override(keys[idx][1], ov))
        if oriented.closed and len(keys) >= 2:
            # Keep the final pose identical to first mod 360 yaw/roll turns.
            p0 = keys[0][1]
            plast = keys[-1][1]
            keys[-1] = (
                1.0,
                rig.Pose(
                    pelvis=p0.pelvis,
                    tilt=p0.tilt,
                    yaw=plast.yaw,
                    roll=plast.roll,
                    hand_l=p0.hand_l,
                    hand_r=p0.hand_r,
                    foot_l=p0.foot_l,
                    foot_r=p0.foot_r,
                ),
            )

    duration = oriented.revolutions * oriented.seconds_per_rev
    return moves.Move(
        name=oriented.name,
        duration=duration,
        keys=keys,
        bpm=oriented.bpm,
        tags=oriented.tags,
        loop=oriented.closed,
        contacts=_contact_windows(oriented, revs),
    )


def _pose_to_json(pose: rig.Pose, frame: int, u: float) -> dict[str, Any]:
    def t_json(vals):
        return [None if (isinstance(x, float) and np.isnan(x)) else round(float(x), 3) for x in vals]

    return {
        "frame": int(frame),
        "u": round(float(u), 6),
        "pelvis": [round(float(x), 3) for x in pose.pelvis],
        "tilt": round(float(pose.tilt), 3),
        "yaw": round(float(pose.yaw), 3),
        "roll": round(float(pose.roll), 3),
        "hand_l": t_json(pose.hand_l),
        "hand_r": t_json(pose.hand_r),
        "foot_l": t_json(pose.foot_l),
        "foot_r": t_json(pose.foot_r),
    }


def _collect_contacts(mech: PowermoveMechanism) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for key in LIMB_KEYS:
        lp = mech.limbs.get(key)
        if not lp:
            continue
        for iv in lp.contact_intervals:
            out.append(asdict(iv))
    for iv in mech.extra_contacts:
        out.append(asdict(iv))
    return out


def generate_mechanism(
    mech_or_dict: PowermoveMechanism | dict[str, Any],
    *,
    height_mm: float = rig.BASE_HEIGHT_MM,
) -> dict[str, Any]:
    """Expand a mechanism into Pose keys and 25-joint IK keys.

    Returns `{ok: True, ...}` or `{ok: False, reason, frame?, joint?}`.
    """
    try:
        mech = (
            mech_or_dict
            if isinstance(mech_or_dict, PowermoveMechanism)
            else mechanism_from_dict(mech_or_dict)
        )
    except Exception as exc:
        return {"ok": False, "reason": f"mechanism: {exc}"}

    bad = _validate_mechanism(mech)
    if bad is not None:
        return bad

    oriented = _oriented_mechanism(mech)
    move = mechanism_to_move(oriented)
    kp, reach = moves.build_move_keypoints(move, height_mm=height_mm, fps=oriented.fps)

    # Check IK reach strictly on deck-planted frames and name the offending joint/frame.
    if reach.size and float(reach.max()) > MAX_REACH_ERR_MM:
        worst_f = int(np.argmax(reach))
        pose_f = moves.sample_pose(move, worst_f / max(1, len(kp) - 1))
        rep: dict[str, tuple[float, float]] = {}
        rig.build_keypoints(pose_f, height_mm=height_mm, report=rep)
        worst_joint = max(rep, key=lambda j: rep[j][0]) if rep else "hand_l"
        return {
            "ok": False,
            "reason": (
                f"reach: {worst_joint} is {float(reach[worst_f]):.1f} mm past limb reach "
                f"at frame {worst_f}"
            ),
            "frame": worst_f,
            "joint": worst_joint,
        }

    # Check floor penetration on solved body.
    surf = rig.floor_penetration(kp)
    if surf["min_mm"] < -5.0:
        return {
            "ok": False,
            "reason": (
                f"floor: {surf['joint']} penetrates deck by {-surf['min_mm']:.1f} mm "
                f"at frame {surf['frame']}"
            ),
            "frame": int(surf["frame"]),
            "joint": str(surf["joint"]),
        }

    n_frames = int(kp.shape[0])
    step = max(1, int(oriented.key_step))
    key_indices = list(range(0, n_frames, step))
    if key_indices[-1] != n_frames - 1:
        key_indices.append(n_frames - 1)

    pose_keys = [
        _pose_to_json(
            moves.sample_pose(move, f / max(1, n_frames - 1)),
            f,
            f / max(1, n_frames - 1),
        )
        for f in key_indices
    ]
    studio_keys = [
        {"frame": int(f), "pose": np.round(kp[f], 3).tolist()}
        for f in key_indices
    ]

    seam_pose_mm, seam_vel_mm_s = rig.seam_gaps(kp, oriented.fps)
    joint_step_mm = (
        float(np.linalg.norm(np.diff(kp, axis=0), axis=2).max()) if n_frames > 1 else 0.0
    )
    bones = rig.bone_lengths(kp)
    trunk = rig.trunk_clearance(kp)

    return {
        "ok": True,
        "mechanism": mechanism_to_dict(mech),
        "frames": n_frames,
        "fps": float(oriented.fps),
        "joints": list(rig.JOINTS),
        "pose_keys": pose_keys,
        "keys": studio_keys,
        "keypoints": np.round(kp, 2).tolist(),
        "contacts": _collect_contacts(oriented),
        "metrics": {
            "seam_pose_mm": round(float(seam_pose_mm), 4),
            "seam_vel_mm_s": round(float(seam_vel_mm_s), 2),
            "joint_step_mm": round(float(joint_step_mm), 2),
            "bone_dev_mm": round(float(bones["max_mm"]), 3),
            "surface_min_mm": round(float(surf["min_mm"]), 2),
            "trunk_min_mm": round(float(trunk["min_mm"]), 1),
            "reach_mm": round(float(reach.max()) if reach.size else 0.0, 2),
        },
    }
