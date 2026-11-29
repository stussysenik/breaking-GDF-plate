"""MuJoCo cross-check of the centre-of-mass dynamics.

The analytic force comes from finite differences of the COM. MuJoCo computes the
same quantity through its own spatial algebra on a free body with the rig's mass
and inertia. Agreement is a real check of the reduction; disagreement is
reported per frame, never averaged away.

This validates COM dynamics, not joint torques: a full inverse solve needs the
contact model, which is the next phase.
"""

from __future__ import annotations

import numpy as np

from . import rig


def _model_xml(mass_kg: float, inertia: np.ndarray) -> str:
    i = np.maximum(inertia, 1e-6)
    return f"""
<mujoco model="bf-com">
  <option gravity="0 0 -9.81" timestep="0.001"/>
  <worldbody>
    <body name="com" pos="0 0 0">
      <freejoint/>
      <inertial pos="0 0 0" mass="{mass_kg:.6f}" diaginertia="{i[0]:.8f} {i[1]:.8f} {i[2]:.8f}"/>
      <geom type="sphere" size="0.05" contype="0" conaffinity="0" mass="0"/>
    </body>
  </worldbody>
</mujoco>
"""


def com_forces(
    keypoints: np.ndarray,
    mass_kg: float,
    fps: float,
    speed: float = 1.0,
    periodic: bool = True,
) -> np.ndarray:
    """Return the force MuJoCo says the floor must supply, per frame, in N.

    `periodic` must match the analytic path exactly, or the two disagree at the
    ends of a non-looping combo and the check reports a difference it created.
    """
    import mujoco

    com_mm, vel, acc = rig.com_derivatives(keypoints, fps, speed, periodic=periodic)
    com = com_mm / 1000.0

    model = mujoco.MjModel.from_xml_string(_model_xml(mass_kg, rig.mass_inertia(mass_kg)))
    data = mujoco.MjData(model)
    out = np.zeros_like(com)
    for t in range(com.shape[0]):
        data.qpos[:] = 0.0
        data.qpos[0:3] = com[t]
        data.qpos[3] = 1.0
        data.qvel[:] = 0.0
        data.qvel[0:3] = vel[t]
        data.qacc[:] = 0.0
        data.qacc[0:3] = acc[t]
        mujoco.mj_inverse(model, data)
        out[t] = data.qfrc_inverse[0:3]
    return out
