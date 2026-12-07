"""Bounded IK and the 3D contact wrench split.

The two bridges from a rig motion to a physical statement:

- `solve_qpos` fits the articulated MJCF to the rig's site positions frame by
  frame with bounded damped least squares (`mj_jacSite` + `lsq_linear`). The
  bounds are the model's own stops, so the fit can never fold a knee past
  160 deg or a hip outside its cone: anatomy is a constraint, not a penalty.
- `wrench_split` distributes the net deck reaction and the required moment
  over the 36 load cells as a normal force plus a tangential force per cell,
  under a Coulomb cone. The force and moment sums are equality constraints,
  so the split closes `dH/dt = sum r x F` by construction; the cone is what
  the ADMM iterates converge to.

Units: mm and N at the boundary (the record's contract), metres inside
(MuJoCo's).
"""

from __future__ import annotations

import numpy as np

from . import record

# The solver's default floor friction (SolveConfig.friction), the MJCF deck's
# and this split's: one coefficient for one physical assumption.
MU = 1.2

# Row order of the wrench vector: force and moment (about the deck origin).
WRENCH_ROWS = ("Fz", "M0x", "M0y", "Fx", "Fy", "M0z")


def _step_bounds(model, data) -> tuple[np.ndarray, np.ndarray]:
    """Per-dof bounds on one IK step: joint stops, and a loose box on the root.

    Hinges are bounded by their own range minus the current angle, so the step
    can never leave the range. The free root is translation (metres) plus a
    rotation tangent (radians); a loose box is enough to let it follow a move
    while keeping one step from flipping the body.
    """
    import mujoco

    lb = np.full(model.nv, -np.inf)
    ub = np.full(model.nv, np.inf)
    for j in range(model.njnt):
        d = int(model.jnt_dofadr[j])
        adr = int(model.jnt_qposadr[j])
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_FREE:
            lb[d : d + 3], ub[d : d + 3] = -0.2, 0.2
            lb[d + 3 : d + 6], ub[d + 3 : d + 6] = -0.6, 0.6
        elif model.jnt_limited[j]:
            lo, hi = model.jnt_range[j]
            q = data.qpos[adr]
            lb[d], ub[d] = lo - q, hi - q
    return lb, ub


def _advance(model, qpos: np.ndarray, step: np.ndarray) -> None:
    """Apply a tangent-space step: hinges add, the free root integrates."""
    import mujoco

    for j in range(model.njnt):
        d = int(model.jnt_dofadr[j])
        adr = int(model.jnt_qposadr[j])
        if model.jnt_type[j] == mujoco.mjtJoint.mjJNT_FREE:
            qpos[adr : adr + 3] += step[d : d + 3]
            mujoco.mju_quatIntegrate(qpos[adr + 3 : adr + 7], step[d + 3 : d + 6], 1.0)
            mujoco.mju_normalize4(qpos[adr + 3 : adr + 7])
        else:
            qpos[adr] += step[d]


def solve_qpos(
    model,
    targets_mm: np.ndarray,
    *,
    iters: int = 20,
    tol_mm: float = 0.05,
    damping: float = 1e-3,
    weights: np.ndarray | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    """Fit the model to site targets, frame by frame, warm-started.

    `targets_mm` is [T, nsite, 3] in rig order (`rig.JOINTS`). Returns the
    solved qpos [T, nq] and the per-frame max site residual in mm. A frame
    that cannot be reached within the stops returns its best pose and an
    honest residual, never a silent clamp dressed as a fit.
    """
    import mujoco

    target = np.asarray(targets_mm, dtype=np.float64) * 1e-3
    frames, sites, _ = target.shape
    if sites != model.nsite:
        raise ValueError(f"expected {model.nsite} sites, got {sites}")
    w = np.ones(sites) if weights is None else np.asarray(weights, dtype=np.float64)
    data = mujoco.MjData(model)
    qpos = np.tile(np.asarray(model.qpos0, dtype=np.float64), (frames, 1))
    residual = np.full(frames, np.inf)
    jacp = np.zeros((3, model.nv))
    rows = 3 * sites
    for t in range(frames):
        data.qpos[:] = qpos[t]
        for _ in range(iters):
            mujoco.mj_forward(model, data)
            err = target[t] - data.site_xpos
            residual[t] = float(np.abs(err).max() * 1000.0)
            if residual[t] <= tol_mm:
                break
            J = np.zeros((rows + model.nv, model.nv))
            b = np.zeros(rows + model.nv)
            for s in range(sites):
                mujoco.mj_jacSite(model, data, jacp, None, s)
                J[3 * s : 3 * s + 3] = w[s] * jacp
                b[3 * s : 3 * s + 3] = w[s] * err[s]
            J[rows:] = np.sqrt(damping) * np.eye(model.nv)
            lb, ub = _step_bounds(model, data)
            step = _bounded_step(J, b, lb, ub)
            _advance(model, data.qpos, step)
        qpos[t] = data.qpos
    return qpos, residual


def _bounded_step(J: np.ndarray, b: np.ndarray, lb: np.ndarray, ub: np.ndarray) -> np.ndarray:
    """The bounded least-squares step, through scipy's trust-region solver."""
    from scipy.optimize import lsq_linear

    return lsq_linear(J, b, bounds=(lb, ub), method="trf", lsq_solver="exact").x


def wrench_matrix(cells_mm: np.ndarray | None = None) -> np.ndarray:
    """[6, 3n] map from per-cell (N, sx, sy) to (Fz, M0x, M0y, Fx, Fy, M0z).

    Moments are about the deck origin, so the matrix is a constant of the
    deck, not of the frame: a cell at (x, y, 0) carrying (sx, sy, N) applies
    `M = r x F = (yN, -xN, x sy - y sx)`.
    """
    cells = record.cell_positions() if cells_mm is None else np.asarray(cells_mm)
    x = cells[:, 0] / 1000.0
    y = cells[:, 1] / 1000.0
    i = np.arange(len(x))
    A = np.zeros((6, 3 * len(x)))
    A[0, 3 * i] = 1.0
    A[1, 3 * i] = y
    A[2, 3 * i] = -x
    A[3, 3 * i + 1] = 1.0
    A[4, 3 * i + 2] = 1.0
    A[5, 3 * i + 1] = x
    A[5, 3 * i] = -y
    return A


def wrench_target(
    force_n: np.ndarray, hdot_nm: np.ndarray, com_mm: np.ndarray
) -> np.ndarray:
    """The 6-vector the cell field must sum to, per frame.

    `force_n` is the net deck reaction on the body, `hdot_nm` the rate of
    angular momentum about the COM. A moment shifts between the COM and the
    deck origin by `M_O = M_C + c x F`, with c the COM.
    """
    f = np.asarray(force_n, dtype=np.float64)
    h = np.asarray(hdot_nm, dtype=np.float64)
    c = np.asarray(com_mm, dtype=np.float64) / 1000.0
    m0 = h + np.cross(c, f)
    return np.stack(
        [f[:, 2], m0[:, 0], m0[:, 1], f[:, 0], f[:, 1], m0[:, 2]], axis=1
    )


def _project_cone(x: np.ndarray, mu: float) -> np.ndarray:
    """Project each cell's (N, sx, sy) onto `N >= 0, |s| <= mu N`.

    The cone is the product of a half-space and a second-order cone per
    cell, and its projection is closed-form: clamp to the cone's surface
    when outside, keep the point when inside.
    """
    n = x[..., 0::3]
    s = np.stack([x[..., 1::3], x[..., 2::3]], axis=-1)
    sn = np.linalg.norm(s, axis=-1)
    inside = (n >= 0.0) & (sn <= mu * n)
    n_star = np.maximum((n + mu * sn) / (1.0 + mu * mu), 0.0)
    scale = np.where(sn > 0.0, mu * n_star / np.maximum(sn, 1e-12), 0.0)
    out = x.copy()
    out[..., 0::3] = np.where(inside, n, n_star)
    out[..., 1::3] = np.where(inside, s[..., 0], scale * s[..., 0])
    out[..., 2::3] = np.where(inside, s[..., 1], scale * s[..., 1])
    return out


def wrench_split(
    force_n: np.ndarray,
    hdot_nm: np.ndarray,
    com_mm: np.ndarray,
    prior_force: np.ndarray,
    prior_shear: np.ndarray | None = None,
    *,
    mu: float = MU,
    iters: int = 200,
    rho: float = 1.0,
) -> tuple[np.ndarray, np.ndarray]:
    """Split a net reaction over the cells as normal + tangential force.

    ADMM over `min 1/2 ||x - x0||^2` subject to `A x = b` (the force and
    moment sums) and the per-cell Coulomb cone. The affine step is exact, so
    the returned field closes the wrench to machine precision whatever the
    iteration count; the cone is the converged half. An infeasible demand
    (more shear than `mu` times the normal load can supply) is reported by
    `cone_gap`, never by a quietly broken closure.

    `prior_force` is [T, 9, 4] (the existing cell split) and `prior_shear`
    [T, 9, 4, 2] (optional; zero shear is assumed proportional to the normal
    prior). Returns the solved `force [T,9,4]` and `shear [T,9,4,2]`.
    """
    cells = record.cell_positions()
    A = wrench_matrix(cells)
    aat_inv = np.linalg.inv(A @ A.T)
    b = wrench_target(force_n, hdot_nm, com_mm)
    frames = len(b)
    f0 = np.asarray(prior_force, dtype=np.float64).reshape(frames, -1)
    if prior_shear is None:
        fz = np.maximum(b[:, 0:1], 1e-9)
        s0 = (f0 / fz)[..., None] * b[:, None, 3:5]
    else:
        s0 = np.asarray(prior_shear, dtype=np.float64).reshape(frames, -1, 2)
    x0 = np.concatenate([f0[..., None], s0], axis=-1).reshape(frames, -1)
    x = x0.copy()
    z = x.copy()
    u = np.zeros_like(x)
    for _ in range(iters):
        x_tilde = (x0 + rho * (z - u)) / (1.0 + rho)
        x = x_tilde - (x_tilde @ A.T - b) @ aat_inv @ A
        z = _project_cone(x + u, mu)
        u += x - z
    force = x[:, 0::3].reshape(frames, record.N_TILES, record.CELLS_PER_TILE)
    shear = (
        np.stack([x[:, 1::3], x[:, 2::3]], axis=-1)
        .reshape(frames, record.N_TILES, record.CELLS_PER_TILE, 2)
    )
    return force, shear


def wrench_of(force: np.ndarray, shear: np.ndarray) -> np.ndarray:
    """The 6-vector a cell field applies: force and moment about the deck origin."""
    frames = len(force)
    x = np.concatenate(
        [force.reshape(frames, -1, 1), shear.reshape(frames, -1, 2)], axis=-1
    ).reshape(frames, -1)
    return x @ wrench_matrix().T


def cone_gap(force: np.ndarray, shear: np.ndarray, mu: float = MU) -> np.ndarray:
    """Per-frame worst excess of |shear| over `mu * N`, N in [T,9,4]."""
    n = np.asarray(force).reshape(len(force), -1)
    s = np.linalg.norm(np.asarray(shear).reshape(len(force), -1, 2), axis=-1)
    return np.maximum(s - mu * n, 0.0).max(axis=1)
