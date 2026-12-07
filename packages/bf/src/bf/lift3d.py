"""Trajectory-optimisation lift: pinhole rays, per-frame depth, smooth prior.

This is the P1 replacement for `bf.lift`, built and measured but **not
promoted**. It is kept beside the shipped tree lifter because the negative
result is the useful part: the geometry is right and the search is the problem.

What it does, in `docs/RESEARCH-2D3D.md` §3's terms: the whole (T, 25, 3) state
and a camera (elevation, distance, vertical offset) are solved together by
L-BFGS against a residual stack of

    pinhole reprojection   (robust Huber weights, IRLS between calls)
    bone length            exact anatomy, 1 mm
    second difference      the smoothness prior
    depth gauge            one frame-by-frame pelvis pin

and the discrete depth branch is searched by reflecting whole limbs through
the parent's depth plane (`_branch_search`, a beam over the 14 limb bits).

Measured on the exact-GT bench (`bf liftbench`, 6 moves x 4 elevations,
perfect pixels, 9 m camera, f = 1400):

    metric                 shipped tree lift      this solver
    bone length error      13.5 mm                0.03-0.32 mm
    one-frame jitter       up to 45x              0.88-1.99x
    reprojection           up to 161 mm           9-53 mm (~1-8 px)
    MPJPE (% stature)      mean 14.94 %           8.6 % (Toprock, level)
                                                  to 24.2 % (Windmill, 30 deg)
    depth sign agreement   0.41-0.77              0.50-0.96

The obstruction is not the model. Starting the same solve from the
ground-truth body drives the cost to 2.4 and leaves it there, while the same
solve from any image-derived seed stops at 250x that: the depth branch is a
genuine non-convex search over 24 signs, and the pixels of one camera at
120-380 mm of body depth do not pin them. Frame-to-frame continuity, a
whole-clip smoothness rule and a beam over limb reflections were each measured
and each recovered a *smooth* body that is not the dancer's. The next lever is
the learned prior (P3), not a better local optimiser.

That lever has since been built and measured: `bf.prior` is a nearest-centre
density over canonicalised rig poses fitted to CMU mocap, scored inside the
branch sweep (`w_prior`). On the full bench (16 trials, 4 px noise, 0.2
dropout) it moves this solver from 21.91 % to 20.19 % MPJPE at `w_prior=5` -
a real gain in the right direction, still behind the shipped tree lift's
16.24 %. The prior helps the branch; it does not yet rescue the continuous
solve.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np
from scipy.optimize import minimize

from . import rig
from .rig import BASE_HEIGHT_MM, BONES, IDX, N, JOINTS, Pose, build_keypoints

# The tree used to seed depth. `@shoulder_mid` is virtual: it exists only to
# give the torso one measured axis, because the rig's chest is 40 mm below the
# shoulder line and pinning it to the shoulders would bend the spine.
TREE = (
    ("pelvis", "l_hip"),
    ("pelvis", "r_hip"),
    ("l_hip", "l_knee"),
    ("l_knee", "l_ankle"),
    ("r_hip", "r_knee"),
    ("r_knee", "r_ankle"),
    ("pelvis", "@shoulder_mid"),
    ("@shoulder_mid", "l_shoulder"),
    ("l_shoulder", "l_elbow"),
    ("l_elbow", "l_wrist"),
    ("@shoulder_mid", "r_shoulder"),
    ("r_shoulder", "r_elbow"),
    ("r_elbow", "r_wrist"),
    ("@shoulder_mid", "head"),
)
# Long, usually visible bones: their px/mm ratio is the scale estimate.
SCALE_EDGES = (
    ("l_shoulder", "l_elbow"),
    ("l_elbow", "l_wrist"),
    ("r_shoulder", "r_elbow"),
    ("r_elbow", "r_wrist"),
    ("l_hip", "l_knee"),
    ("l_knee", "l_ankle"),
    ("r_hip", "r_knee"),
    ("r_knee", "r_ankle"),
)

_VAR_PER_FRAME = N * 3
_TRACE = bool(os.environ.get("BF_LIFT_TRACE"))


@dataclass
class LiftResult:
    keypoints: np.ndarray  # (T,25,3) mm, +Z up, deck at z = 0
    scale_mm_per_px: float
    bone_error_mm: float  # worst |bone - nominal| of the solved body
    reprojection_mm: float  # worst solved-joint error against its pixel, in mm
    clamped: int  # bone-frames whose observed 2D span exceeded the bone length
    pitch_deg: float = 0.0  # camera elevation the solve settled on
    cost: float = float("nan")  # final weighted residual sum
    distance_mm: float = float("nan")  # camera distance the solve settled on

    def summary(self) -> str:
        return (
            f"scale {self.scale_mm_per_px:.3f} mm/px · bone {self.bone_error_mm:.1f} mm · "
            f"2D {self.reprojection_mm:.1f} mm · clamped {self.clamped} · "
            f"pitch {self.pitch_deg:+.1f}° · cam {self.distance_mm:.0f} mm"
        )


def _neutral(height_mm: float = BASE_HEIGHT_MM) -> dict[str, np.ndarray]:
    kp = build_keypoints(Pose(pelvis=(0.0, 0.0, rig.BASE_PELVIS_Z)), height_mm)
    out = {name: kp[IDX[name]].copy() for name in JOINTS}
    out["@shoulder_mid"] = (out["l_shoulder"] + out["r_shoulder"]) / 2.0
    return out


def _lengths(height_mm: float = BASE_HEIGHT_MM) -> dict[tuple[str, str], float]:
    p = _neutral(height_mm)
    out = {(a, b): float(np.linalg.norm(p[b] - p[a])) for a, b in BONES}
    out.update({(a, b): float(np.linalg.norm(p[b] - p[a])) for a, b in TREE})
    return out


def _interp(points: np.ndarray) -> np.ndarray:
    """Fill NaNs across time per joint; joints never seen stay NaN."""
    out = points.copy()
    t = out.shape[0]
    x = np.arange(t)
    for j in range(out.shape[1]):
        for c in range(out.shape[2]):
            col = out[:, j, c]
            ok = ~np.isnan(col)
            if ok.sum() >= 2:
                out[:, j, c] = np.interp(x, x[ok], col[ok])
    return out


def despike(points: np.ndarray, window: int = 5, k: float = 4.0) -> np.ndarray:
    """Hampel filter: replace a point that jumps away from its local median.

    A pose detector loses a limb for one frame; that is not a 300 mm motion and
    must not become one after lifting. Only deviations beyond k robust sigmas
    are replaced, so genuine fast motion survives.
    """
    out = points.copy()
    half = window // 2
    t = out.shape[0]
    for j in range(out.shape[1]):
        for c in range(out.shape[2]):
            col = out[:, j, c]
            if np.isnan(col).all():
                continue
            for i in range(t):
                lo, hi = max(0, i - half), min(t, i + half + 1)
                win = col[lo:hi]
                win = win[~np.isnan(win)]
                if len(win) < 3:
                    continue
                m = float(np.median(win))
                mad = float(np.median(np.abs(win - m))) * 1.4826
                if mad > 0 and abs(col[i] - m) > k * mad and not np.isnan(col[i]):
                    out[i, j, c] = m
    return out


def stature_px(points: np.ndarray, q: float = 0.98) -> float:
    """Robust image-space extent of the observed body, in pixels.

    The bounding-box diagonal per frame, high-quantile over the segment: the
    least foreshortened configuration the dancer showed. It is a lower bound on
    the true stature in pixels, because joints sit inside the body.
    """
    ok = ~np.isnan(points[:, :, 0])
    u = np.where(ok, points[:, :, 0], np.nan)
    v = np.where(ok, points[:, :, 1], np.nan)
    du = np.nanmax(u, axis=1) - np.nanmin(u, axis=1)
    dv = np.nanmax(v, axis=1) - np.nanmin(v, axis=1)
    ext = np.hypot(du, dv)
    ext = ext[np.isfinite(ext)]
    return float(np.percentile(ext, q * 100.0)) if ext.size else float("nan")


def rigid_scale_bound(points: np.ndarray, height_mm: float = BASE_HEIGHT_MM, q: float = 0.9) -> float:
    """Largest mm/px a rigid body of this stature could have on these pixels.

    Every bone's pixel span is at most its length in pixels, so `nominal / span`
    is an upper bound on mm per pixel. The smallest bound over the bones is the
    one no rigid body can exceed. Only the long scale bones are consulted: a
    90 mm bone is a few pixels, so one noisy detection of it would pin the
    whole body small, while a 250 mm bone carries the same noise as a few per
    cent. A single camera cannot see a bone face-on in every frame, so `q`
    below 1 keeps one bad detection from collapsing the bound; at q = 1 this
    is the strict geometric limit of §2.4.
    """
    lengths = _lengths(height_mm)
    bounds = []
    for a, b in SCALE_EDGES:
        pa, pb = points[:, IDX[a]], points[:, IDX[b]]
        ok = ~np.isnan(pa[:, 0]) & ~np.isnan(pb[:, 0])
        if ok.sum() < 2:
            continue
        span = np.linalg.norm(pa[ok] - pb[ok], axis=1)
        longest = float(np.quantile(span, q))
        if longest > 0.0:
            bounds.append(lengths[(a, b)] / longest)
    return float(min(bounds)) if bounds else float("inf")


def estimate_scale(
    points: np.ndarray,
    height_mm: float = BASE_HEIGHT_MM,
    q: float = 0.9,
    min_body: float = 0.5,
    bound: bool = True,
) -> float:
    """mm per pixel, from the ratio of pixel span to nominal bone length.

    The q-th percentile is used because a bone seen fully face-on is the honest
    case; a bone pointing at the camera is shorter on screen and must not make
    the whole body bigger.

    One camera cannot tell a small dancer from a distant one, so the scale is
    unidentifiable on its own: the q quantile will happily shrink the body
    until every limb fits. `min_body` is the anchor assumption that stops that
    — the most extended observed frame covers at least that fraction of the
    assumed stature. It is a stated prior, not a measurement.

    `bound` caps the result at `rigid_scale_bound`: a scale above it makes some
    observed bone longer than the bone itself, which the lift can only "fix" by
    discarding the observation. The old free estimate did exactly that on 7.5 %
    of BRACE bone-frames.
    """
    lengths = _lengths(height_mm)
    ratios = []
    for a, b in SCALE_EDGES:
        pa, pb = points[:, IDX[a]], points[:, IDX[b]]
        ok = ~np.isnan(pa[:, 0]) & ~np.isnan(pb[:, 0])
        if ok.any():
            ratios.append(np.linalg.norm(pa[ok] - pb[ok], axis=1) / lengths[(a, b)])
    # pelvis -> shoulder midpoint, from the two shoulders.
    sh = (points[:, IDX["l_shoulder"]] + points[:, IDX["r_shoulder"]]) / 2.0
    pe = points[:, IDX["pelvis"]]
    ok = ~np.isnan(sh[:, 0]) & ~np.isnan(pe[:, 0])
    if ok.any():
        ratios.append(np.linalg.norm(sh[ok] - pe[ok], axis=1) / lengths[("pelvis", "@shoulder_mid")])
    if not ratios:
        raise ValueError("no observed bone to fit a scale from")
    # px per mm -> mm per px: the q-th percentile bone is taken as face-on.
    s = 1.0 / float(np.quantile(np.concatenate(ratios), q))
    ext = stature_px(points)
    if np.isfinite(ext) and ext > 0:
        s = max(s, min_body * height_mm / ext)
    if bound:
        limit = rigid_scale_bound(points, height_mm)
        if np.isfinite(limit) and limit > 0.0:
            s = min(s, limit)
    return s


def _place_tree(x: np.ndarray, obs: np.ndarray, lengths: dict, prev_dy: dict) -> np.ndarray:
    """Seed depth along the tree. `obs` is world x,z with NaN where unseen.

    Only an initial guess now: the solve below decides the branch over the whole
    trajectory, so a wrong sign here is a starting cost, not a verdict.
    """
    pos = {name: x[IDX[name]].copy() for name in JOINTS}
    pos["@shoulder_mid"] = (pos["l_shoulder"] + pos["r_shoulder"]) / 2.0
    for parent, child in TREE:
        if child == "@shoulder_mid":
            if np.isnan(obs[[IDX["l_shoulder"], IDX["r_shoulder"]], 0]).any():
                continue
            cx, cz = obs[[IDX["l_shoulder"], IDX["r_shoulder"]], :2].mean(axis=0)
        else:
            j = IDX[child]
            if np.isnan(obs[j, 0]):
                continue
            cx, cz = obs[j]
        p = pos[parent]
        dx, dz = cx - p[0], cz - p[2]
        d2 = float(np.hypot(dx, dz))
        length = lengths[(parent, child)]
        if d2 > length:  # noise, or a wrong scale: keep the bone honest
            k = length / d2
            cx, cz = p[0] + dx * k, p[2] + dz * k
            d2 = length
        dy = float(np.sqrt(max(0.0, length * length - d2 * d2)))
        prev = prev_dy.get((parent, child), 0.0)
        sign = -1.0 if abs(-dy - prev) < abs(dy - prev) else 1.0
        prev_dy[(parent, child)] = sign * dy
        q = np.array([cx, p[1] + sign * dy, cz])
        if child == "@shoulder_mid":
            pos["@shoulder_mid"] = q
        else:
            pos[child] = q
    return np.stack([pos[name] for name in JOINTS])


def _pin_xz(X: np.ndarray, obs_xz: np.ndarray, seen: np.ndarray, dist: float) -> np.ndarray:
    """Put an observed joint back on its pixel, at whatever depth it sits.

    A pinhole magnifies a joint `Y` millimetres nearer the camera by
    `dist / (dist + Y)`, so the plane coordinate that reprojects to a given
    pixel is `u_mm · (1 + Y/dist)`, not `u_mm`. Pinning the plane coordinate
    directly (orthographic) leaves a reprojection error of `|u·Y/dist|` — 13 mm
    on a 400 mm arm at 9 m — which the solve then has to spend. The seed is
    built at zero elevation, which is where this correction is exact.
    """
    stretch = 1.0 + X[..., 1] / dist
    out = X.copy()
    out[..., 0] = np.where(seen, obs_xz[..., 0] * stretch, X[..., 0])
    out[..., 2] = np.where(seen, obs_xz[..., 1] * stretch, X[..., 2])
    return out


def _pbd_seed(
    X: np.ndarray,
    obs_xz: np.ndarray,
    seen: np.ndarray,
    lengths: dict,
    dist: float = 9000.0,
    sweeps: int = 200,
) -> np.ndarray:
    """Close every bone while holding the observed joints on their pixels.

    `_place_tree` only walks the 14 tree edges, so the spine, chest, neck,
    clavicles, hands, heels and toes start wherever the neutral pose put them —
    a 342 mm bone error on frame one.

    The observed joints must be *frozen*, not merely pinned. With each observed
    joint on its pixel and every bone at its length, the out-of-plane component
    of each bone is forced to `±sqrt(L² − d²)`: only its **sign** is free. That
    makes the seed exactly one discrete depth pattern away from the truth, which
    the branch sweep can search. Letting the pins move (the first version of
    this function) instead spread that error over every bone and left the solve
    in a basin 500× worse than the truth's.
    """
    out = X.copy()
    weight = (~seen).astype(float)  # 0 where the pixel is a measurement
    for _ in range(sweeps):
        for a, b in BONES:
            ia, ib = IDX[a], IDX[b]
            d = out[:, ib] - out[:, ia]
            n = np.linalg.norm(d, axis=1)
            safe = n > 1e-9
            corr = np.zeros_like(d)
            corr[safe] = ((n[safe] - lengths[(a, b)]) / n[safe])[:, None] * d[safe]
            wa = weight[:, ia][:, None]
            wb = weight[:, ib][:, None]
            tot = wa + wb
            safe_w = tot[:, 0] > 1e-9
            out[:, ia] += np.where(safe_w[:, None], corr * (wa / np.maximum(tot, 1e-9)), 0.0)
            out[:, ib] -= np.where(safe_w[:, None], corr * (wb / np.maximum(tot, 1e-9)), 0.0)
        out = _pin_xz(out, obs_xz, seen, dist)
    return out


# The bone graph is a tree rooted at the pelvis; these are the limbs whose
# depth can be reflected independently. `_branch_search` uses it.
def _subtrees() -> list[tuple[int, np.ndarray]]:
    children: dict[str, list[str]] = {name: [] for name in JOINTS}
    for a, b in BONES:
        children[a].append(b)
    out: list[tuple[int, np.ndarray]] = []
    for name in JOINTS:
        if name == "pelvis":
            continue
        kids = [name]
        i = 0
        while i < len(kids):
            kids.extend(k for k in children[kids[i]] if k != name)
            i += 1
        parent = next(a for a, b in BONES if b == name)
        out.append((IDX[parent], np.array([IDX[k] for k in kids], dtype=int)))
    return out


# Big limbs first: a beam that decides an arm before the chest wastes its width.
_SUBTREES = sorted(_subtrees(), key=lambda item: -len(item[1]))


def _branch_search(X: np.ndarray, cost: float, args: tuple, width: int = 6) -> tuple[np.ndarray, float]:
    """Beam search over the 14 limb-depth bits, scored by the trajectory cost.

    With the observed joints on their pixels and the bones at length, each
    bone's out-of-plane component is `±sqrt(L² − d²)`: the seed is exactly one
    binary pattern away from any other body that also fits the image. A
    one-flip-at-a-time sweep is a coordinate descent on those bits and stops at
    the first local minimum; this keeps the best `width` partial patterns at
    every level, which is what turns a 0.51 depth-sign agreement into a real
    choice. 2·width·14 cost evaluations, ~0.3 s on a 120-frame clip.
    """
    beam = [(cost, X)]
    for parent, subtree in _SUBTREES:
        cands: list[tuple[float, np.ndarray]] = []
        for c, body in beam:
            cands.append((c, body))
            flipped = body.copy()
            flipped[:, subtree, 1] = 2.0 * body[:, parent, 1][:, None] - flipped[:, subtree, 1]
            cands.append((_residual_cost(flipped, *args), flipped))
        cands.sort(key=lambda item: item[0])
        beam = cands[:width]
    return beam[0][1], beam[0][0]


def _reproj(X, theta, dist, v_off, u_mm, v_mm) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Pinhole reprojection residuals in millimetres at the reference plane.

    A camera at distance `dist` with elevation `theta` sees a point that is
    `dep` away at the scale dist/dep, so a limb nearer the camera is magnified.
    That magnification is the only depth signal one view carries, and an
    orthographic model (which this module used before) throws it away: with it,
    depth is a discrete branch nothing but smoothness can choose.
    """
    sin_t, cos_t = np.sin(theta), np.cos(theta)
    a = X[:, :, 1] * sin_t + X[:, :, 2] * cos_t
    dep = X[:, :, 1] * cos_t - X[:, :, 2] * sin_t + dist
    dep = np.maximum(dep, 1.0)
    return dist * X[:, :, 0] / dep - u_mm, dist * a / dep - v_mm - v_off, dep


def _residual_cost(X, u_mm, v_mm, seen, ia, ib, L, theta, dist, v_off, sig, prior=None, w_prior=0.0) -> float:
    """Weighted sum of squares, used by the branch sweep."""
    sp, sb, sa = sig
    ru, rv, _dep = _reproj(X, theta, dist, v_off, u_mm, v_mm)
    obs = (ru * ru + rv * rv) / sp**2
    cost = float(np.nansum(np.where(seen, obs, 0.0)))
    d = X[:, ib] - X[:, ia]
    n = np.linalg.norm(d, axis=2)
    cost += float((((n - L) / sb) ** 2).sum())
    if len(X) > 2:
        acc = X[1:-1] - 0.5 * (X[:-2] + X[2:])
        cost += float(((2.0 * acc / sa) ** 2).sum())
    cost += float(((X[:, IDX["pelvis"], 1] / 30.0) ** 2).sum())
    if prior is not None and w_prior:
        cost += w_prior * len(X) * prior.penalty(X)
    return cost


def _objective(x: np.ndarray, data: tuple, w_obs: np.ndarray) -> tuple[float, np.ndarray]:
    """Residual stack and its exact gradient.

    Unknowns are the flattened (T,25,3) state, the camera elevation, the camera
    distance and one vertical image offset. The reprojection weight `w_obs` is
    frozen for the call (IRLS): the robust loss is re-weighted between calls
    rather than being redefined inside one, so the gradient is always the
    gradient of the cost being reported.
    """
    u_mm, v_mm, seen, ia, ib, L, sig, nv = data
    sp, sb, sa = sig
    X = x[:nv].reshape(-1, N, 3)
    theta, dist, v_off = float(x[nv]), float(x[nv + 1]), float(x[nv + 2])
    sin_t, cos_t = np.sin(theta), np.cos(theta)
    g = np.zeros_like(x)
    gX = g[:nv].reshape(-1, N, 3)
    inv_sp2 = 1.0 / sp**2

    # --- reprojection (pinhole) -------------------------------------------
    a = X[:, :, 1] * sin_t + X[:, :, 2] * cos_t
    dep = np.maximum(X[:, :, 1] * cos_t - X[:, :, 2] * sin_t + dist, 1.0)
    inv_dep = 1.0 / dep
    ru = dist * X[:, :, 0] * inv_dep - u_mm
    rv = dist * a * inv_dep - v_mm - v_off
    # Unobserved joints have NaN pixels; their weight is zero, but 0 * NaN is
    # still NaN, so the residual itself has to be finite.
    ru = np.where(seen, ru, 0.0)
    rv = np.where(seen, rv, 0.0)
    w2 = np.where(seen, w_obs * w_obs, 0.0)
    f_obs = float(np.sum(w2 * (ru * ru + rv * rv)) * inv_sp2)
    c = 2.0 * w2 * inv_sp2
    q = dist * inv_dep * inv_dep

    # d ru / d X
    gX[..., 0] += c * (dist * inv_dep)
    gX[..., 1] += c * (-q * X[..., 0] * cos_t)
    gX[..., 2] += c * (q * X[..., 0] * sin_t)
    # d ru / d theta, d dist, d v_off
    g[nv] += float(np.sum(w2 * ru * (q * X[..., 0] * a))) * 2.0 * inv_sp2
    g[nv + 1] += float(np.sum(w2 * ru * (X[..., 0] * (dep - dist) * inv_dep * inv_dep))) * 2.0 * inv_sp2
    # d rv / d X
    gX[..., 1] += c * (dist * sin_t * inv_dep - q * a * cos_t)
    gX[..., 2] += c * (dist * cos_t * inv_dep + q * a * sin_t)
    g[nv] += float(np.sum(w2 * rv * (dist * ((dep - dist) * dep + a * a) / (dep * dep)))) * 2.0 * inv_sp2
    g[nv + 1] += float(np.sum(w2 * rv * (a * (dep - dist) * inv_dep * inv_dep))) * 2.0 * inv_sp2
    g[nv + 2] += float(np.sum(w2 * rv * -1.0)) * 2.0 * inv_sp2

    # --- bone lengths -----------------------------------------------------
    d = X[:, ib] - X[:, ia]
    n = np.linalg.norm(d, axis=2)
    u = d / np.maximum(n, 1e-9)[:, :, None]
    r = (n - L) / sb
    f_bone = float((r * r).sum())
    cb = (2.0 * r / sb)[:, :, None] * u
    np.add.at(gX, (slice(None), ia), -cb)
    np.add.at(gX, (slice(None), ib), cb)

    # --- second difference ------------------------------------------------
    f_acc = 0.0
    if len(X) > 2:
        acc = X[1:-1] - 0.5 * (X[:-2] + X[2:])
        rr = 2.0 * acc / sa
        f_acc = float((rr * rr).sum())
        ca = 2.0 * rr / sa
        np.add.at(gX, (slice(1, len(X) - 1),), 2.0 * ca)
        np.add.at(gX, (slice(0, len(X) - 2),), -ca)
        np.add.at(gX, (slice(2, len(X)),), -ca)

    # --- depth gauge ------------------------------------------------------
    y = X[:, IDX["pelvis"], 1] / 30.0
    f_gauge = float((y * y).sum())
    gX[:, IDX["pelvis"], 1] += 2.0 * y / 30.0

    return f_obs + f_bone + f_acc + f_gauge, g


def _solve(
    X: np.ndarray,
    u_mm: np.ndarray,
    v_mm: np.ndarray,
    seen: np.ndarray,
    lengths: dict,
    theta: float,
    dist: float,
    v_off: float,
    *,
    rounds: int = 4,
    iterations: int = 400,
    sigma_px: float = 8.0,
    sigma_bone: float = 1.0,
    sigma_accel: float = 8.0,
    prior=None,
    w_prior: float = 0.0,
) -> tuple[np.ndarray, float, float, float, float]:
    """Alternate a continuous solve with the discrete branch sweep."""
    T = X.shape[0]
    ia = np.array([IDX[a] for a, _ in BONES])
    ib = np.array([IDX[b] for _, b in BONES])
    L = np.array([lengths[(a, b)] for a, b in BONES])[None, :]
    sig = (sigma_px, sigma_bone, sigma_accel)
    nv = T * _VAR_PER_FRAME
    data = (u_mm, v_mm, seen, ia, ib, L, sig, nv)
    bounds = [(None, None)] * nv + [(-0.7, 0.7), (2.0e3, 6.0e4), (None, None)]

    x = np.concatenate([X.reshape(-1), [theta, dist, v_off]])
    cost = _residual_cost(X, u_mm, v_mm, seen, ia, ib, L, theta, dist, v_off, sig, prior, w_prior)
    # A generous Huber cut: real detectors lose a joint by hundreds of mm, but
    # ordinary dance motion must not be quietly down-weighted just because it
    # is fast, or the prior wins by smoothing the dancer away.
    cut = 6.0 * sigma_px
    for _round in range(rounds):
        # Huber weights from the residual the current state actually has.
        Xc = x[:nv].reshape(-1, N, 3)
        ru, rv, _dep = _reproj(Xc, float(x[nv]), float(x[nv + 1]), float(x[nv + 2]), u_mm, v_mm)
        r2 = np.hypot(ru, rv)
        # A full-grid weight: unobserved joints carry 0 and are driven by the
        # bone and smoothness terms alone.
        w = np.where(
            seen,
            np.where(r2 > cut, np.sqrt(cut / np.maximum(r2, 1e-9)), 1.0),
            0.0,
        )

        res = minimize(
            _objective,
            x,
            args=(data, w),
            jac=True,
            method="L-BFGS-B",
            bounds=bounds,
            options={"maxiter": iterations, "maxcor": 12, "ftol": 1e-14, "gtol": 1e-9},
        )
        x = res.x
        X = x[:nv].reshape(-1, N, 3)
        theta, dist, v_off = float(x[nv]), float(x[nv + 1]), float(x[nv + 2])
        cost = _residual_cost(X, u_mm, v_mm, seen, ia, ib, L, theta, dist, v_off, sig, prior, w_prior)
        if _TRACE:
            n_now = np.linalg.norm(X[:, ib] - X[:, ia], axis=2)
            print(
                f"  round {_round} iters {res.nit:4d} cost {cost:12.4e} "
                f"bone {np.abs(n_now - L).max():6.2f} pitch {np.degrees(theta):+5.1f}° "
                f"dist {dist:7.0f} v_off {v_off:7.1f}"
            )
        args = (u_mm, v_mm, seen, ia, ib, L, theta, dist, v_off, sig, prior, w_prior)
        X, cost = _branch_search(X, cost, args)
        x = np.concatenate([X.reshape(-1), [theta, dist, v_off]])
    return X, theta, dist, v_off, cost


def lift_trajectory(
    points: np.ndarray,
    height_mm: float = BASE_HEIGHT_MM,
    scale: float | None = None,
    # Optimizer passes: four alternations of L-BFGS (<=300 iterations each) and
    # the branch sweep. The old position-based pass needed 1200 straight
    # sweeps; this is a second-order solve, and the number is convergence.
    iterations: int = 300,
    quantile: float = 0.9,
    spike_window: int = 0,
    sigma_accel: float = 8.0,
    prior=None,
    w_prior: float = 0.0,
) -> LiftResult:
    """Lift (T,25,2) pixel observations into (T,25,3) mm by trajectory solve."""
    if spike_window:
        points = despike(points, window=spike_window)
    points = _interp(np.asarray(points, dtype=np.float64))
    seen = ~np.isnan(points[:, :, 0])
    if not seen[:, IDX["pelvis"]].any():
        raise ValueError("pelvis is never observed")
    s = float(scale) if scale else estimate_scale(points, height_mm, q=quantile)

    # Image -> world: u right is +X, v down is -Z. Centre on the median pelvis.
    pe = points[:, IDX["pelvis"]]
    u0, v0 = np.nanmedian(pe[:, 0]), np.nanmedian(pe[:, 1])
    u_mm = (points[:, :, 0] - u0) * s
    v_mm = (v0 - points[:, :, 1]) * s

    neutral = np.stack([_neutral(height_mm)[name] for name in JOINTS])
    lengths = _lengths(height_mm)
    frames = points.shape[0]

    obs_xz = np.stack([u_mm, v_mm], axis=2)
    raw = np.empty((frames, N, 3))
    prev_dy: dict = {}
    prev = None
    for t in range(frames):
        x = neutral.copy() if prev is None else prev.copy()
        if not np.isnan(obs_xz[t, IDX["pelvis"], 0]):
            x += np.array(
                [
                    obs_xz[t, IDX["pelvis"], 0] - x[IDX["pelvis"], 0],
                    0.0,
                    obs_xz[t, IDX["pelvis"], 1] - x[IDX["pelvis"], 2],
                ]
            )
        raw[t] = _place_tree(x, obs_xz[t], lengths, prev_dy)
        prev = raw[t]
    raw = _pbd_seed(raw, obs_xz, seen, lengths, 9000.0)

    # A broadcast camera stands several metres away; 9 m is the bench's own
    # distance and a fair start for an unknown one. The solve moves it.
    X, theta, dist, v_off, cost = _solve(
        raw,
        u_mm,
        v_mm,
        seen,
        lengths,
        0.0,
        9000.0,
        0.0,
        iterations=iterations,
        sigma_px=max(2.0 * s, 3.0),
        sigma_accel=sigma_accel,
        prior=prior,
        w_prior=w_prior,
    )
    X[:, :, 1] -= X[:, IDX["pelvis"], 1][:, None]  # depth relative to the pelvis

    # Measure what the result claims, before the world is re-centred: the shift
    # below is a choice of origin, not an error.
    nominal = {(a, b): lengths[(a, b)] for a, b in BONES}
    bone_error = 0.0
    for a, b in BONES:
        bone_error = max(
            bone_error,
            float(
                np.abs(
                    np.linalg.norm(X[:, IDX[b]] - X[:, IDX[a]], axis=1) - nominal[(a, b)]
                ).max()
            ),
        )
    reproj = 0.0
    if seen.any():
        pu, pv, _dep = _reproj(X, theta, dist, v_off, u_mm, v_mm)
        reproj = float(np.hypot(pu, pv)[seen].max())
    # Bones whose observed 2D span already exceeded their length: depth cannot
    # fix them, and a scale above the rigid bound is what makes them.
    clamped = 0
    for a, b in BONES:
        d2 = np.linalg.norm(obs_xz[:, IDX[a]] - obs_xz[:, IDX[b]], axis=1)
        clamped += int(np.nansum(d2 > nominal[(a, b)] + 1e-6))

    # The deck: the lowest contact surface over the segment defines z = 0.
    contacts = rig.CONTACT_IDX
    radius = rig.CONTACT_RADIUS
    floor = float(np.min(X[:, contacts, 2] - radius))
    X[:, :, 2] -= floor
    # Over the deck: centre on where the body actually loads it.
    X[:, :, 0] -= float(np.median(X[:, contacts, 0]))
    X[:, :, 1] -= float(np.median(X[:, contacts, 1]))
    return LiftResult(
        X, s, bone_error, reproj, clamped, float(np.degrees(theta)), cost, dist
    )
