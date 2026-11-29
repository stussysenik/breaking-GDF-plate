"""Gate verdicts: PASS, FAIL, UNRUN — never a pass without a computed number."""

from __future__ import annotations

import numpy as np

MAX_RESIDUAL_PCT = 5.0
MAX_COP_ERR_MM = 10.0
MAX_CELL_BW = 5.0
MAX_REACH_MM = 2.0
MAX_JOINT_STEP_MM = 120.0
# The snap limit is a linear speed of a joint tip, so it scales with the body:
# the same joint rotation moves a longer limb further in the same frame. Judging
# a taller subject against a 1750 mm ruler would fail them for their height.
REF_HEIGHT_MM = 1750.0


def joint_step_limit(height_mm: float = REF_HEIGHT_MM) -> float:
    return MAX_JOINT_STEP_MM * height_mm / REF_HEIGHT_MM


def gate1(
    *,
    height_mm: float = REF_HEIGHT_MM,
    residual_pct: float,
    cop_err_mm: float,
    peak_bw: float,
    peak_cell: str,
    min_force_n: float,
    reach_mm: float,
    joint_step_mm: float,
    max_friction_req: float,
    friction: float,
    frames: int,
    unsupported_frames: int,
    cross_check: str,
    rom_violations: int = 0,
    rom_detail: str = "",
    max_elbow_deg: float = 0.0,
    max_knee_deg: float = 0.0,
    min_elbow_deg: float = 0.0,
    min_knee_deg: float = 0.0,
    h_peak: float = 0.0,
    hz_peak: float = 0.0,
    spin_torque_nm: float = 0.0,
    tipping_torque_nm: float = 0.0,
    vertical_torque_nm: float = 0.0,
) -> dict:
    failures: list[str] = []
    if residual_pct > MAX_RESIDUAL_PCT:
        failures.append(f"Newton residual {residual_pct:.1f}% > {MAX_RESIDUAL_PCT:.0f}%")
    if cop_err_mm > MAX_COP_ERR_MM:
        failures.append(f"CoP error {cop_err_mm:.1f} mm > {MAX_COP_ERR_MM:.0f} mm")
    if peak_bw > MAX_CELL_BW:
        failures.append(f"{peak_cell} at {peak_bw:.2f} BW > {MAX_CELL_BW:.1f} BW")
    if reach_mm > MAX_REACH_MM:
        failures.append(f"unreachable target: {reach_mm:.1f} mm beyond the body")
    step_limit = joint_step_limit(height_mm)
    if joint_step_mm > step_limit:
        failures.append(
            f"snap: a joint moves {joint_step_mm:.0f} mm in one frame "
            f"(limit {step_limit:.0f} at {height_mm:.0f} mm)"
        )
    if unsupported_frames > 0:
        failures.append(
            f"{unsupported_frames} frames need support with no contact (non-ballistic flight)"
        )
    if min_force_n < -1.0:
        failures.append(f"tension {min_force_n:.1f} N: the floor cannot pull")
    if max_friction_req > friction:
        failures.append(
            f"slip: needs mu {max_friction_req:.2f} > floor {friction:.2f}"
        )
    # A hinge that folds past its stop is not a hard move, it is a broken body.
    # The limits are on the joint, not on the athlete, so this fails rather than
    # warns: nothing downstream can be trusted from a pose a knee cannot reach.
    if rom_violations > 0:
        failures.append(f"hinge out of range: {rom_detail}")
    return {
        "status": "FAIL" if failures else "PASS",
        "numbers": {
            "residual_pct": round(float(residual_pct), 3),
            "cop_err_mm": round(float(cop_err_mm), 3),
            "peak_bw": round(float(peak_bw), 3),
            "peak_cell": peak_cell,
            "min_force_n": round(float(min_force_n), 2),
            "reach_mm": round(float(reach_mm), 2),
            "joint_step_mm": round(float(joint_step_mm), 1),
            "friction_req": round(float(max_friction_req), 3),
            "friction": round(float(friction), 3),
            "frames": int(frames),
            "unsupported_frames": int(unsupported_frames),
            "cross_check": cross_check,
            "rom_violations": int(rom_violations),
            "max_elbow_deg": round(float(max_elbow_deg), 1),
            "max_knee_deg": round(float(max_knee_deg), 1),
            "min_elbow_deg": round(float(min_elbow_deg), 1),
            "min_knee_deg": round(float(min_knee_deg), 1),
            "h_peak": round(float(h_peak), 3),
            "hz_peak": round(float(hz_peak), 3),
            "spin_torque_nm": round(float(spin_torque_nm), 2),
            "tipping_torque_nm": round(float(tipping_torque_nm), 2),
            "vertical_torque_nm": round(float(vertical_torque_nm), 4),
        },
        "reason": "; ".join(failures)
        if failures
        else "Newton, CoP, cell limit, grip hold, hinge range",
    }


def gate2(reason: str = "Moco muscle solve not run") -> dict:
    return {"status": "UNRUN", "reason": reason, "numbers": {}}


def gate3(reason: str = "no real breaking cohort") -> dict:
    return {
        "status": "UNRUN",
        "reason": reason + ": simulation cannot satisfy a cohort match",
        "numbers": {},
    }


def verdicts(**gate1_numbers) -> dict:
    return {
        "gate1": gate1(**gate1_numbers),
        "gate2": gate2(),
        "gate3": gate3(),
    }


def summarise(gates: dict) -> str:
    parts = []
    for key in ("gate1", "gate2", "gate3"):
        g = gates[key]
        parts.append(f"{key.upper()} {g['status']}")
    return " · ".join(parts)


def peak_cell_label(force: np.ndarray, mass_kg: float) -> tuple[float, str]:
    """Return (peak bodyweight in any cell, 'T05/Q2' label)."""
    if force.size == 0:
        return 0.0, "-"
    flat = force.reshape(force.shape[0], -1)
    t, c = np.unravel_index(int(np.argmax(flat)), flat.shape)
    tile, channel = divmod(int(c), 4)
    bw = flat[t, c] / (mass_kg * 9.81)
    return float(bw), f"T{tile:02d}/Q{channel}"
