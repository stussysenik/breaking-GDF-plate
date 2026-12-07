"""Desktop workbench entry point: GLFW + ImGui + ModernGL, solver off-thread.

Diagnostic inspection only: the product surface is `apps/web`, served by
`bf serve`. This window stays a developer tool; new user features go there.
"""

from __future__ import annotations

import queue
import struct
import threading
import time
import zlib
from pathlib import Path

import glfw
import moderngl
import numpy as np
from imgui_bundle import imgui
from imgui_bundle.python_backends.glfw_backend import GlfwRenderer

from .. import record
from ..moves import get_move
from ..solve import SolveConfig, solve
from . import panels
from .theme import Theme
from .viewport import Camera, Viewport


def _png(path: str | Path, pixels: bytes, width: int, height: int) -> None:
    rows = []
    for y in range(height - 1, -1, -1):
        rows.append(b"\x00" + pixels[y * width * 4 : (y + 1) * width * 4])

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data)) + tag + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    blob = b"\x89PNG\r\n\x1a\n"
    blob += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    blob += chunk(b"IDAT", zlib.compress(b"".join(rows), 6))
    blob += chunk(b"IEND", b"")
    Path(path).write_bytes(blob)


def _capture(fb, width: int, height: int) -> tuple[bytes, int, int]:
    """Read the framebuffer as tightly packed RGBA rows.

    Some drivers return fewer rows than asked for, so the row count comes from
    the byte count rather than from the request.
    """
    # moderngl reads 3 components per pixel unless told otherwise, and the PNG
    # writer above stores RGBA. A 3-byte read interpreted as 4 bytes shifts every
    # row and tiles the capture.
    data = bytes(fb.read(viewport=(0, 0, int(width), int(height)), components=4))
    rows = min(int(height), len(data) // (int(width) * 4))
    return data[: rows * int(width) * 4], int(width), rows


class Worker:
    """One pending request. A newer solve replaces an older one."""

    def __init__(self) -> None:
        self.queue: queue.Queue = queue.Queue()
        self.generation = 0
        self.result: tuple[int, dict, dict] | None = None
        threading.Thread(target=self._loop, daemon=True).start()

    def request(self, combo: list[str], mass: float, speed: float, friction: float) -> int:
        while not self.queue.empty():
            try:
                self.queue.get_nowait()
            except queue.Empty:
                break
        self.generation += 1
        self.queue.put((self.generation, combo, mass, speed, friction))
        return self.generation

    def _loop(self) -> None:
        while True:
            gen, combo, mass, speed, friction = self.queue.get()
            try:
                moves = [get_move(name) for name in combo]
                rec, rep = solve(moves, SolveConfig(mass_kg=mass, speed=speed, friction=friction))
                self.result = (gen, rec, rep)
            except Exception as exc:  # noqa: BLE001 - surface the error in chrome
                self.result = (gen, None, {"error": str(exc)})


class State:
    def __init__(self, viewport: Viewport, width: int, height: int) -> None:
        self.viewport = viewport
        self.camera = Camera()
        self.theme = Theme()
        self.dark = False
        self.width = width
        self.height = height
        self.combo = ["Toprock"]
        self.mass = 70.0
        self.speed = 1.0
        self.friction = 1.2
        self.record: dict | None = None
        self.report: dict | None = None
        self.total_frames = 1
        self.frame = 0
        self.playing = False
        self.selected_cell = -1
        self.status = "ready"
        self.worker = Worker()
        self.request_solve()

    def toggle_move(self, name: str) -> None:
        if name in self.combo:
            self.combo.remove(name)
        else:
            self.combo.append(name)
        if not self.combo:
            self.combo = [name]

    def request_solve(self) -> None:
        self.status = "solving"
        self.worker.request(list(self.combo), self.mass, self.speed, self.friction)

    def poll(self) -> None:
        result = self.worker.result
        if result is None:
            return
        gen, rec, rep = result
        self.worker.result = None
        if rec is None:
            self.status = f"error: {rep['error'][:60]}"
            return
        if "error" in rep:
            self.status = rep["error"][:60]
            return
        self.record = rec
        self.report = rep
        self.total_frames = max(1, int(np.asarray(rec["force"]).shape[0]))
        self.frame = min(self.frame, self.total_frames - 1)
        self.status = f"{self.total_frames} frames · {rep['gates']['gate1']['status']}"


def run(
    record_path: str | None = None,
    shot: str | None = None,
    frames: int = 6,
    width: int = 1440,
    height: int = 900,
    shot_dir: str = "docs/mocks/2026-11-29-break-workbench",
) -> int:
    if not glfw.init():
        print("glfw init failed", flush=True)
        return 2
    glfw.window_hint(glfw.CONTEXT_VERSION_MAJOR, 3)
    glfw.window_hint(glfw.CONTEXT_VERSION_MINOR, 3)
    glfw.window_hint(glfw.OPENGL_PROFILE, glfw.OPENGL_CORE_PROFILE)
    glfw.window_hint(glfw.VISIBLE, 0 if shot else 1)
    window = glfw.create_window(width, height, "BREAKFLOOR — move workbench", None, None)
    if window is None:
        print("window creation failed", flush=True)
        glfw.terminate()
        return 2
    glfw.make_context_current(window)
    ctx = moderngl.create_context()
    ctx.enable(moderngl.DEPTH_TEST)

    imgui.create_context()
    backend = GlfwRenderer(window)
    io = imgui.get_io()
    fw, fh = glfw.get_framebuffer_size(window)
    # The framebuffer is 2x the window on a Retina display. ImGui lays out in
    # logical points and multiplies by this scale when it rasterises, so it must
    # be the real ratio: leaving it at 1.0 drew the whole UI into the bottom-left
    # quarter of the frame and the capture looked tiled. It is set after the
    # backend exists because the backend's constructor resets both fields.
    scale_x = fw / float(max(width, 1))
    scale_y = fh / float(max(height, 1))
    io.display_size = (float(width), float(height))
    io.display_framebuffer_scale = (scale_x, scale_y)

    viewport = Viewport(ctx)
    viewport.resize(int((width - 664) * scale_x), int((height - 84) * scale_y))
    state = State(viewport, width, height)
    state.theme.apply()
    if record_path:
        rec = record.read_record(record_path)
        state.record = rec
        state.report = {
            "gates": rec["gates"],
            "frames": int(np.asarray(rec["force"]).shape[0]),
        }
        state.total_frames = state.report["frames"]
        state.status = Path(record_path).name

    shot_count = int(shot) if shot else 0
    count = 0
    while not glfw.window_should_close(window):
        glfw.make_context_current(window)
        if not shot_count:
            backend.process_inputs()
        else:
            io.display_size = (float(width), float(height))
        state.poll()
        if state.playing:
            state.frame = (state.frame + 1) % state.total_frames
        state.poll()
        imgui.new_frame()
        if state.dark != state.theme.dark:
            state.theme = Theme(state.dark)
            state.theme.apply()
        viewport.render(
            state.camera, state.record, state.frame, state.theme, state.selected_cell
        )
        panels.draw(state)

        imgui.render()
        ctx.screen.use()
        ctx.screen.clear(*state.theme.c["paper"], 1.0)
        backend.render(imgui.get_draw_data())
        glfw.swap_buffers(window)
        glfw.poll_events()

        if shot_count:
            # The first solve runs off-thread; a capture taken before it lands
            # shows an empty stage and "no record".
            deadline = time.time() + 30.0
            while state.record is None and time.time() < deadline:
                state.poll()
                glfw.poll_events()
                time.sleep(0.02)
            count += 1
            state.frame = min(count, state.total_frames - 1)
            if count >= shot_count:
                ctx.finish()
                fw, fh = ctx.screen.size
                pixels, w, rows = _capture(ctx.screen, fw, fh)
                print(f"framebuffer {fw}x{fh}, capture {w}x{rows}", flush=True)
                out = Path(shot_dir)
                out.mkdir(parents=True, exist_ok=True)
                _png(out / "studio-shot.png", pixels, w, rows)
                sw, sh = viewport.size
                stage, sw, sr = _capture(viewport.fbo, sw, sh)
                _png(out / "studio-stage.png", stage, sw, sr)
                print(f"wrote {out / 'studio-shot.png'} and {out / 'studio-stage.png'}", flush=True)
                break
        if not shot_count:
            glfw.swap_interval(1)

    try:
        backend.shutdown()
    except Exception:  # noqa: BLE001 - PyOpenGL teardown after context close
        pass
    glfw.destroy_window(window)
    glfw.terminate()
    return 0
