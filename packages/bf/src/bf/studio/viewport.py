"""ModernGL viewport: deck, 36 cells, rig, contact markers, CoP, force heatmap."""

from __future__ import annotations

import numpy as np
import moderngl

from .. import record, rig
from .theme import Theme

VERTEX = """
#version 330 core
in vec3 position;
in vec3 color;
uniform mat4 mvp;
uniform float point_size;
out vec3 v_color;
void main() {
    v_color = color;
    gl_Position = mvp * vec4(position, 1.0);
    gl_PointSize = point_size;
}
"""

FRAGMENT = """
#version 330 core
in vec3 v_color;
out vec4 frag;
void main() { frag = vec4(v_color, 1.0); }
"""


def _perspective(fovy: float, aspect: float, near: float, far: float) -> np.ndarray:
    f = 1.0 / np.tan(fovy / 2.0)
    m = np.zeros((4, 4))
    m[0, 0] = f / aspect
    m[1, 1] = f
    m[2, 2] = (far + near) / (near - far)
    m[2, 3] = 2.0 * far * near / (near - far)
    # Row-major, matching `_look_at`: the perspective divide lives in the last
    # row. These two entries were transposed, which is why the stage drew a
    # correct-looking rig at 1/13 scale.
    m[3, 2] = -1.0
    return m


def _look_at(eye: np.ndarray, target: np.ndarray, up: np.ndarray) -> np.ndarray:
    z = eye - target
    z = z / max(float(np.linalg.norm(z)), 1e-9)
    x = np.cross(up, z)
    x = x / max(float(np.linalg.norm(x)), 1e-9)
    y = np.cross(z, x)
    m = np.eye(4)
    m[0, :3], m[1, :3], m[2, :3] = x, y, z
    m[:3, 3] = -np.array([np.dot(x, eye), np.dot(y, eye), np.dot(z, eye)])
    return m


class Camera:
    def __init__(self) -> None:
        self.yaw = 35.0
        self.pitch = 24.0
        self.distance = 2600.0
        self.target = np.array([0.0, 0.0, 500.0])
        self.view = "track"

    def preset(self, name: str) -> None:
        self.view = name
        presets = {
            "track": (35.0, 24.0, 2600.0, [0.0, 0.0, 500.0]),
            "front": (0.0, 6.0, 2400.0, [0.0, 0.0, 620.0]),
            "side": (90.0, 6.0, 2400.0, [0.0, 0.0, 620.0]),
            "plan": (0.0, 89.9, 2000.0, [0.0, 0.0, 0.0]),
            "force": (20.0, 55.0, 2200.0, [0.0, 0.0, 100.0]),
        }
        self.yaw, self.pitch, self.distance, t = presets[name]
        self.target = np.array(t)

    def orbit(self, dx: float, dy: float) -> None:
        self.yaw += dx * 0.35
        self.pitch = float(np.clip(self.pitch + dy * 0.25, -89.0, 89.0))

    def zoom(self, amount: float) -> None:
        self.distance = float(np.clip(self.distance * (1.0 + amount * 0.001), 500.0, 8000.0))

    def matrix(self, width: int, height: int) -> np.ndarray:
        a = np.deg2rad(self.yaw)
        b = np.deg2rad(self.pitch)
        eye = self.target + self.distance * np.array([
            np.sin(a) * np.cos(b), -np.cos(a) * np.cos(b), np.sin(b)
        ])
        return _perspective(np.deg2rad(42.0), max(width, 1) / max(height, 1), 10.0, 20000.0) @ _look_at(
            eye, self.target, np.array([0.0, 0.0, 1.0])
        )


class Viewport:
    def __init__(self, ctx: moderngl.Context) -> None:
        self.ctx = ctx
        self.program = ctx.program(vertex_shader=VERTEX, fragment_shader=FRAGMENT)
        self.mvp = self.program["mvp"]
        self.point_size = self.program["point_size"]
        self.lines = np.zeros(0, dtype=np.float32)
        self.points = np.zeros(0, dtype=np.float32)
        self.line_vao = None
        self.point_vao = None
        self.fbo = None
        self.texture = None
        self.size = (0, 0)

    def resize(self, width: int, height: int) -> None:
        w, h = max(1, int(width)), max(1, int(height))
        if (w, h) == self.size:
            return
        self.size = (w, h)
        if self.texture:
            self.texture.release()
        if self.fbo:
            self.fbo.release()
        self.texture = self.ctx.texture((w, h), 4)
        self.fbo = self.ctx.framebuffer([self.texture])

    def _line(self, a: np.ndarray, b: np.ndarray, color: tuple) -> None:
        self.lines.extend([*a, *color, *b, *color])

    def _point(self, p: np.ndarray, color: tuple) -> None:
        self.points.extend([*p, *color])

    def _rect(self, cx: float, cy: float, half: float, z: float, color: tuple) -> None:
        c = np.array([
            [cx - half, cy - half, z], [cx + half, cy - half, z],
            [cx + half, cy + half, z], [cx - half, cy + half, z],
        ])
        for i in range(4):
            self._line(c[i], c[(i + 1) % 4], color)

    def _build(self, record_data: dict | None, frame: int, theme: Theme, selected: int) -> None:
        self.lines = []
        self.points = []
        ink = theme.c["ink"]
        hair = theme.c["hair"]
        line = theme.c["line"]
        accent = theme.c["accent"]
        run = theme.c["run"]

        half = record.DECK_MM / 2.0
        self._rect(0.0, 0.0, half, 0.0, ink)
        for cx, cy in record.tile_centres():
            self._rect(float(cx), float(cy), 135.0, 1.0, line)

        force = None
        bw = 1.0
        if record_data is not None:
            f = np.asarray(record_data["force"])
            t = int(np.clip(frame, 0, f.shape[0] - 1))
            force = f[t].reshape(-1)
            mass = float(np.asarray(record_data["subject_mass_kg"]).item())
            bw = mass * 9.81

        cells = record.cell_positions()
        peak = max(float(force.max()) if force is not None else 0.0, 1.0)
        for i, (cx, cy) in enumerate(cells):
            f = float(force[i]) if force is not None else 0.0
            ratio = f / peak
            # monochrome surface; colour marks load only
            col = (
                ink[0] * (1.0 - ratio) + accent[0] * ratio,
                ink[1] * (1.0 - ratio) + accent[1] * ratio,
                ink[2] * (1.0 - ratio) + accent[2] * ratio,
            )
            self._rect(float(cx), float(cy), 55.0, 2.0, col if f > 1.0 else hair)
            if i == selected:
                self._rect(float(cx), float(cy), 66.0, 3.0, run)

        self._line(np.array([-half, 0.0, 0.0]), np.array([half, 0.0, 0.0]), hair)
        self._line(np.array([0.0, -half, 0.0]), np.array([0.0, half, 0.0]), hair)

        if record_data is not None:
            kp = np.asarray(record_data["keypoints"])
            t = int(np.clip(frame, 0, kp.shape[0] - 1))
            pose = kp[t]
            for a, b in rig.BONES:
                self._line(pose[rig.IDX[a]], pose[rig.IDX[b]], ink)
            for i in rig.CONTACT_IDX:
                p = pose[i]
                self._point(p, accent if p[2] < 12.0 else hair)
            com = (pose * rig.MASS_FRACTION[:, None]).sum(axis=0)
            self._point(com, run)
            for side in ("l", "r"):
                for kind in ("toe", "heel"):
                    p = pose[rig.IDX[f"{side}_{kind}"]]
                    if p[2] < 12.0:
                        self._point(np.array([p[0], p[1], 4.0]), accent)
            if force is not None and force.sum() > 1.0:
                cop = (cells * force[:, None]).sum(axis=0) / force.sum()
                self._point(np.array([cop[0], cop[1], 8.0]), run)

        self.lines = np.asarray(self.lines, dtype=np.float32).reshape(-1, 6)
        self.points = np.asarray(self.points, dtype=np.float32).reshape(-1, 6)

    def render(self, camera: Camera, record_data: dict | None, frame: int, theme: Theme, selected: int) -> None:
        w, h = self.size
        self._build(record_data, frame, theme, selected)
        self.fbo.use()
        self.fbo.clear(*theme.c["surface"], 1.0)
        self.ctx.enable(moderngl.DEPTH_TEST)
        # The matrix is built row-major (v' = M v); GL reads a uniform mat4 in
        # column-major order, so it must be transposed on upload.
        self.mvp.write(camera.matrix(w, h).astype(np.float32).T.tobytes())
        if len(self.lines):
            vbo = self.ctx.buffer(self.lines.tobytes())
            vao = self.ctx.vertex_array(self.program, [(vbo, "3f 3f", "position", "color")])
            self.point_size.value = 1.0
            vao.render(moderngl.LINES)
            vao.release()
            vbo.release()
        if len(self.points):
            vbo = self.ctx.buffer(self.points.tobytes())
            vao = self.ctx.vertex_array(self.program, [(vbo, "3f 3f", "position", "color")])
            self.point_size.value = 7.0
            vao.render(moderngl.POINTS)
            vao.release()
            vbo.release()
