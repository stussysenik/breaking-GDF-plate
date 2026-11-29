"""ImGui chrome. Nouns in title rows, values in controls, state in colour."""

from __future__ import annotations

import numpy as np
from imgui_bundle import imgui

from .. import gates, record
from ..moves import MOVES


def _window(name: str, pos: tuple, size: tuple) -> bool:
    imgui.set_next_window_pos(pos, imgui.Cond_.once)
    imgui.set_next_window_size(size, imgui.Cond_.once)
    flags = (
        imgui.WindowFlags_.no_resize
        | imgui.WindowFlags_.no_move
        | imgui.WindowFlags_.no_collapse
        | imgui.WindowFlags_.no_scrollbar
        | imgui.WindowFlags_.no_title_bar
    )
    imgui.begin(name, flags=flags)
    return True


def _label(text: str) -> None:
    imgui.text_colored(_state_theme.vec4("muted"), text)


_state_theme = None


def draw(state) -> None:
    global _state_theme
    _state_theme = state.theme

    w = state.width
    h = state.height
    left_w = 292
    right_w = 372
    header_h = 48
    footer_h = 36
    stage_w = w - left_w - right_w
    stage_h = h - header_h - footer_h

    # header
    _window("Header", (0, 0), (w, header_h))
    imgui.text_colored(state.theme.vec4("ink"), "BREAKFLOOR")
    imgui.same_line()
    _label("move workbench")
    imgui.same_line(w - 470)
    for name in ("Track", "Front", "Side", "Plan", "Force"):
        active = state.camera.view == name.lower()
        if imgui.button(name, (58, 24)):
            state.camera.preset(name.lower())
        imgui.same_line()
    if imgui.button("Dark" if not state.theme.dark else "Light", (54, 24)):
        state.dark = not state.dark
    imgui.end()

    # left: library + combo
    _window("Library", (0, header_h), (left_w, stage_h))
    _label("Move library")
    for m in MOVES:
        selected = m.name in state.combo
        if imgui.selectable(m.name, selected, 0, (left_w - 24, 24))[0]:
            state.toggle_move(m.name)
    imgui.separator()
    _label("Combo")
    for name in list(state.combo):
        imgui.text(f"- {name}")
    if imgui.button("Solve combo", (left_w - 24, 26)):
        state.request_solve()
    imgui.text_colored(state.theme.vec4("muted"), state.status)
    imgui.end()

    # centre: GL stage
    imgui.set_next_window_pos((left_w, header_h), imgui.Cond_.once)
    imgui.set_next_window_size((stage_w, stage_h), imgui.Cond_.once)
    flags = (
        imgui.WindowFlags_.no_resize
        | imgui.WindowFlags_.no_move
        | imgui.WindowFlags_.no_collapse
        | imgui.WindowFlags_.no_scrollbar
        | imgui.WindowFlags_.no_title_bar
    )
    imgui.begin("Stage", flags=flags)
    if state.viewport.texture is not None:
        imgui.image(
            imgui.ImTextureRef(state.viewport.texture.glo),
            imgui.ImVec2(float(stage_w - 16), float(stage_h - 34)),
            imgui.ImVec2(0.0, 1.0),
            imgui.ImVec2(1.0, 0.0),
        )
    imgui.end()

    # right: controls, gates, cells
    _window("Inspector", (left_w + stage_w, header_h), (right_w, stage_h))
    _label("Subject + deck")
    changed, state.mass = imgui.slider_float("Mass kg", state.mass, 30.0, 150.0, "%.0f")
    changed2, state.speed = imgui.slider_float("Speed", state.speed, 0.5, 2.0, "%.2f")
    changed3, state.friction = imgui.slider_float("Floor mu", state.friction, 0.3, 1.8, "%.2f")
    if changed or changed2 or changed3:
        state.request_solve()

    imgui.separator()
    _label("Gates")
    if state.report:
        for key in ("gate1", "gate2", "gate3"):
            g = state.report["gates"][key]
            col = {"PASS": "run", "FAIL": "accent", "UNRUN": "idle"}[g["status"]]
            imgui.text_colored(state.theme.vec4(col), f"{key.upper():6s} {g['status']}")
            imgui.text_colored(state.theme.vec4("muted"), g["reason"][:78])
    else:
        imgui.text_colored(state.theme.vec4("idle"), "no record")

    imgui.separator()
    _label("Cells  N / BW")
    force = np.asarray(state.record["force"]) if state.record else None
    frame = int(state.frame)
    if force is not None:
        values = force[min(frame, force.shape[0] - 1)].reshape(-1)
        bw = state.mass * 9.81
        peak = max(float(values.max()), 1.0)
        for tile in range(record.N_TILES):
            if imgui.button(f"T{tile:02d}", (60, 22)):
                state.selected_cell = tile * 4
            imgui.same_line()
            total = float(values[tile * 4 : tile * 4 + 4].sum())
            imgui.text(f"{total:6.0f}  {total / bw:4.2f}")
            imgui.same_line()
            imgui.progress_bar(total / peak, (90, 12))
    imgui.end()

    # footer: transport + scrub
    _window("Transport", (0, h - footer_h), (w, footer_h))
    imgui.text("Frame" if not state.playing else "Play")
    imgui.same_line()
    if imgui.button("Play" if not state.playing else "Pause", (58, 24)):
        state.playing = not state.playing
    imgui.same_line()
    if imgui.button("Step", (48, 24)):
        state.frame = min(state.frame + 1, state.total_frames - 1)
    imgui.same_line()
    if imgui.button("Reset", (48, 24)):
        state.frame = 0
    imgui.same_line()
    imgui.text(f"{state.frame:4d} / {state.total_frames}")
    imgui.same_line()
    changed4, state.frame = imgui.slider_int("##scrub", int(state.frame), 0, max(0, state.total_frames - 1))
    # Beat grid and move diamonds: one diamond per authored move, 4 beats apart.
    draw_list = imgui.get_window_draw_list()
    x0 = imgui.get_cursor_screen_pos().x
    x1 = x0 + max(40.0, w - 470.0)
    y = imgui.get_cursor_screen_pos().y + 8.0
    for beat in range(0, 33):
        x = x0 + (x1 - x0) * beat / 32.0
        col = state.theme.u32("line" if beat % 4 else "muted")
        draw_list.add_line((x, y), (x, y + 8), col, 1.0)
    names = state.combo or []
    for i, _name in enumerate(names):
        x = x0 + (x1 - x0) * (i + 0.5) / max(len(names), 1)
        draw_list.add_circle_filled((x, y + 4), 4.0, state.theme.u32("accent"), 12)
    imgui.end()
