"""MuJoCo cross-check of the centre-of-mass dynamics.

The analytic force and moment come from finite differences of the rig's COM and
angular momentum. MuJoCo computes the same wrench through its own spatial
algebra - the recursive Newton-Euler of the full articulated humanoid - over the
IK-fitted `qpos(t)`. Agreement is a real check of the reduction; disagreement is
reported per frame, never averaged away.

The model for the check uses the rig's own mass distribution (mass at each
joint, `mjcf.model(point_mass=True)`): with a capsule-distributed model the two
sides would differ by the mass model itself, and the check would measure that
difference instead of the reduction. Contact is disabled - this is a statement
about inertia, not about the floor.

What it does not validate: joint torques under contact. That needs the contact
model, which is the next phase.
"""

from __future__ import annotations

import numpy as np

from . import rig


def _gradient(v: np.ndarray, periodic: bool, dt: float) -> np.ndarray:
    """Central difference with the rig's wrap decision, per column."""
    if periodic:
        padded = np.pad(v, ((2, 2), (0, 0)), mode="wrap")[2:-2]
        return np.gradient(padded, dt, axis=0, edge_order=2)
    return np.gradient(v, dt, axis=0, edge_order=2)


def _omega_body(q: np.ndarray, dt: float, periodic: bool) -> np.ndarray:
    """Body-frame angular velocity from a quaternion path, [T, 3], rad/s.

    MuJoCo's free-joint rotational dofs are in the body frame
    (`mj_integratePos` multiplies the quaternion on the right), so the
    relative rotation is `q_lo^-1 * q_hi` and its axis-angle over the span is
    the velocity expressed where it is needed.
    """
    T = len(q)
    idx = np.arange(T)
    lo = idx - 1
    hi = idx + 1
    if periodic:
        lo %= T
        hi %= T
        span = np.full(T, 2.0)
    else:
        lo = np.maximum(lo, 0)
        hi = np.minimum(hi, T - 1)
        span = (hi - lo).astype(float)
    out = np.zeros((T, 3))
    for t in range(T):
        w1, x1, y1, z1 = q[lo[t]]
        w2, x2, y2, z2 = q[hi[t]]
        w = w1 * w2 + x1 * x2 + y1 * y2 + z1 * z2
        v = np.array(
            [
                w1 * x2 - x1 * w2 - y1 * z2 + z1 * y2,
                w1 * y2 - y1 * w2 - z1 * x2 + x1 * z2,
                w1 * z2 - z1 * w2 - x1 * y2 + y1 * x2,
            ]
        )
        n = np.linalg.norm(v)
        if n > 1e-12:
            out[t] = v / n * (2.0 * np.arctan2(n, w)) / (span[t] * dt)
    return out


def qvel_of(model, qpos: np.ndarray, fps: float, speed: float, periodic: bool) -> np.ndarray:
    """Generalized velocity of a qpos path, in MuJoCo's own convention.

    Linear root velocity is world metres/s, rotational is the body-frame
    angular velocity, hinges are angle rates - each component differentiated
    in the frame MuJoCo integrates it in, or the inverse dynamics would see a
    motion nobody made.
    """
    import mujoco

    dt = 1.0 / (fps * speed)
    T = len(qpos)
    vel = np.zeros((T, model.nv))
    for j in range(model.njnt):
        d = int(model.jnt_dofadr[j])
        adr = int(model.jnt_qposadr[j])
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_FREE:
            vel[:, d : d + 3] = _gradient(qpos[:, adr : adr + 3], periodic, dt)
            vel[:, d + 3 : d + 6] = _omega_body(qpos[:, adr + 3 : adr + 7], dt, periodic)
        else:
            vel[:, d] = _gradient(qpos[:, adr : adr + 1], periodic, dt)[:, 0]
    return vel


def articulated_wrench(
    keypoints: np.ndarray,
    mass_kg: float,
    fps: float,
    speed: float = 1.0,
    periodic: bool = True,
    height_mm: float = rig.BASE_HEIGHT_MM,
    iters: int = 20,
) -> dict:
    """The external wrench MuJoCo's articulated model needs, per frame.

    Returns `force` [T,3] N in world axes, `moment` [T,3] N m about the COM,
    the IK `qpos` [T,nq] and its per-frame residual in mm. The moment is the
    root torque rotated into the world and shifted from the pelvis to the COM:
    `M_com = M_root + (p - c) x F`.
    """
    import mujoco

    from . import mjcf, physics_solve

    model = mjcf.model(mass_kg=mass_kg, height_mm=height_mm, point_mass=True)
    # Inertia only: contact would put the floor's indeterminate reaction into
    # qfrc_inverse and the check would compare against the wrong wrench.
    model.geom_contype[:] = 0
    model.geom_conaffinity[:] = 0

    qpos, ik_mm = physics_solve.solve_qpos(model, keypoints, iters=iters)
    qvel = qvel_of(model, qpos, fps, speed, periodic)
    qacc = _gradient(qvel, periodic, 1.0 / (fps * speed))

    data = mujoco.MjData(model)
    frames = len(qpos)
    force = np.zeros((frames, 3))
    moment = np.zeros((frames, 3))
    for t in range(frames):
        data.qpos[:] = qpos[t]
        data.qvel[:] = qvel[t]
        data.qacc[:] = qacc[t]
        mujoco.mj_inverse(model, data)
        f = data.qfrc_inverse[:3]
        torque_world = data.xmat[1].reshape(3, 3) @ data.qfrc_inverse[3:6]
        force[t] = f
        moment[t] = torque_world + np.cross(data.qpos[:3] - data.subtree_com[1], f)
    return {"force": force, "moment": moment, "ik_mm": ik_mm, "qpos": qpos}
