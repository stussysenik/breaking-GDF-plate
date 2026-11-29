"""The mock's tokens, shared by the ImGui chrome and the GL viewport."""

from __future__ import annotations

from imgui_bundle import imgui

PAPER = (0.984, 0.980, 0.969)
SURFACE = (1.0, 1.0, 1.0)
INK = (0.090, 0.094, 0.102)
MUTED = (0.435, 0.435, 0.408)
LINE = (0.788, 0.773, 0.741)
HAIR = (0.894, 0.878, 0.847)
ACCENT = (0.651, 0.251, 0.173)
RUN = (0.039, 0.498, 0.353)
IDLE = (0.604, 0.588, 0.557)

DARK = {
    "paper": (0.082, 0.090, 0.102),
    "surface": (0.110, 0.122, 0.137),
    "ink": (0.910, 0.902, 0.875),
    "muted": (0.588, 0.573, 0.541),
    "line": (0.227, 0.239, 0.259),
    "hair": (0.161, 0.173, 0.192),
    "accent": (0.851, 0.410, 0.298),
    "run": (0.298, 0.788, 0.627),
    "idle": (0.404, 0.392, 0.369),
}


class Theme:
    def __init__(self, dark: bool = False) -> None:
        self.dark = dark
        self.c = dict(DARK) if dark else {
            "paper": PAPER, "surface": SURFACE, "ink": INK, "muted": MUTED,
            "line": LINE, "hair": HAIR, "accent": ACCENT, "run": RUN, "idle": IDLE,
        }

    def rgba(self, key: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
        r, g, b = self.c[key]
        return (r, g, b, alpha)

    def vec4(self, key: str, alpha: float = 1.0) -> imgui.ImVec4:
        return imgui.ImVec4(*self.rgba(key, alpha))

    def u32(self, key: str, alpha: float = 1.0) -> int:
        r, g, b, a = self.rgba(key, alpha)
        return imgui.color_convert_float4_to_u32((r, g, b, a))

    def apply(self) -> None:
        style = imgui.get_style()
        style.set_color_(imgui.Col_.text, self.vec4("ink"))
        style.set_color_(imgui.Col_.text_disabled, self.vec4("muted"))
        style.set_color_(imgui.Col_.window_bg, self.vec4("paper"))
        style.set_color_(imgui.Col_.child_bg, self.vec4("surface"))
        style.set_color_(imgui.Col_.frame_bg, self.vec4("surface"))
        style.set_color_(imgui.Col_.frame_bg_hovered, self.vec4("hair"))
        style.set_color_(imgui.Col_.frame_bg_active, self.vec4("hair"))
        style.set_color_(imgui.Col_.button, self.vec4("surface"))
        style.set_color_(imgui.Col_.button_hovered, self.vec4("hair"))
        style.set_color_(imgui.Col_.button_active, self.vec4("ink"))
        style.set_color_(imgui.Col_.border, self.vec4("line"))
        style.set_color_(imgui.Col_.separator, self.vec4("line"))
        style.set_color_(imgui.Col_.slider_grab, self.vec4("ink"))
        style.set_color_(imgui.Col_.check_mark, self.vec4("ink"))
        style.window_rounding = 3.0
        style.frame_rounding = 3.0
        style.item_spacing = (6.0, 3.0)
        style.window_padding = (12.0, 10.0)
