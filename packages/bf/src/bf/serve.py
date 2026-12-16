"""`bf serve` — the static workbench plus the one thing a browser cannot do.

The page is a static site. This command adds a live solve endpoint, so the
subject can be a real body: pick a height and a mass and the physics is
re-solved, not rescaled. Everything it returns is the same `web-2` bundle the
static build writes, so the page keeps one code path and one record contract.

Loopback by default. No writes, no state beyond an in-memory solve cache.
"""

from __future__ import annotations

import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import numpy as np

from .analyze_pm import analyze_powermove
from .moves import MOVES, get_move, move_from_dict
from .powermove import (
    generate_mechanism,
    list_mechanisms,
    load_mechanism,
    mechanism_to_dict,
    mechanism_to_move,
)
from .rig import BASE_HEIGHT_MM, BONES, JOINTS, MASS_FRACTION
from .solve import SolveConfig, solve, solve_keypoints
from .webexport import bundle_payload

CACHE_LIMIT = 64


class Cache:
    """Solve results keyed by their inputs. A slider drag re-asks for the same
    key repeatedly, so a small map removes most of the latency."""

    def __init__(self, limit: int = CACHE_LIMIT) -> None:
        self._data: dict[tuple, bytes] = {}
        self._lock = threading.Lock()
        self.limit = limit

    def get(self, key: tuple) -> bytes | None:
        with self._lock:
            return self._data.get(key)

    def put(self, key: tuple, value: bytes) -> None:
        with self._lock:
            if len(self._data) >= self.limit:
                self._data.pop(next(iter(self._data)))
            self._data[key] = value


def _clamp(value: float, low: float, high: float) -> float:
    return float(min(max(value, low), high))


def _number(params: dict, name: str, default: float, low: float, high: float) -> float:
    try:
        return _clamp(float(params.get(name, [default])[0]), low, high)
    except (TypeError, ValueError):
        return default


def _all_moves() -> list:
    return list(MOVES) + [mechanism_to_move(m) for m in list_mechanisms()]


def _move_list(spec: str) -> list:
    if not spec.strip() or spec.strip().lower() == "all":
        return _all_moves()
    return [get_move(part) for part in spec.split(",") if part.strip()]


def solve_request(query: dict, custom: dict | None = None) -> dict:
    """Turn query parameters into a bundle. Raises KeyError on an unknown move."""
    mass = _number(query, "mass", 70.0, 30.0, 160.0)
    height_cm = _number(query, "height", BASE_HEIGHT_MM / 10.0, 130.0, 220.0)
    friction = _number(query, "floor", 1.2, 0.2, 2.0)
    speed = _number(query, "speed", 1.0, 0.25, 3.0)
    cfg = SolveConfig(
        mass_kg=mass,
        height_mm=height_cm * 10.0,
        speed=speed,
        friction=friction,
    )

    entries: list[tuple[str, list[str], dict]] = []
    if custom and custom.get("keypoints"):
        # Imported motion (a capture in the rig's own joint order) is re-solved
        # from its keypoints: there is no authored intention to look up by name.
        kp = np.asarray(custom["keypoints"], dtype=np.float64)
        if kp.ndim != 3 or kp.shape[1:] != (len(JOINTS), 3) or kp.shape[0] < 2:
            raise ValueError(f"keypoints must be (frames, {len(JOINTS)}, 3) with at least 2 frames")
        if not np.isfinite(kp).all():
            raise ValueError("keypoints must be finite")
        cfg.fps = _clamp(float(custom.get("fps", 60.0)), 1.0, 240.0)
        name = str(custom.get("name") or "capture")
        source = str(custom.get("source") or "capture")
        rec, _rep = solve_keypoints(kp, cfg, source=source)
        entries.append((name, ["capture"], rec))
        return bundle_payload(entries, source=source)

    if custom and custom.get("move"):
        move = move_from_dict(custom["move"])
        rec, _rep = solve([move], cfg)
        rec["meta"]["move"] = custom["move"]
        rec["meta"]["source"] = "authored-custom"
        entries.append((move.name, list(move.tags), rec))
        return bundle_payload(entries)

    for move in _move_list(query.get("moves", ["all"])[0]):
        rec, _rep = solve([move], cfg)
        entries.append((move.name, list(move.tags), rec))

    combo_spec = query.get("combo", [""])[0].strip()
    if combo_spec:
        combo = _move_list(combo_spec)
        rec, _rep = solve(combo, cfg)
        entries.append(("Combo · " + " → ".join(m.name for m in combo), ["combo"], rec))

    return bundle_payload(entries)


def make_handler(directory: Path, cache: Cache):
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(directory), **kwargs)

        def log_message(self, fmt, *args):  # quieter: one line, no reverse lookup
            print(f"{self.address_string()} {fmt % args}", flush=True)

        def _json(self, payload: dict, status: int = 200) -> None:
            body = json.dumps(payload, separators=(",", ":")).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _read_json(self) -> dict:
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                length = 0
            raw = self.rfile.read(max(0, length))
            if not raw:
                return {}
            try:
                return json.loads(raw.decode("utf-8"))
            except json.JSONDecodeError:
                return {}

        def do_GET(self):  # noqa: N802 - http.server API
            parsed = urlparse(self.path)
            if parsed.path == "/health":
                self._json({"ok": True, "solver": "bf", "moves": [m.name for m in _all_moves()]})
                return
            if parsed.path == "/mechanisms":
                self._json(
                    {
                        "ok": True,
                        "mechanisms": [mechanism_to_dict(m) for m in list_mechanisms()],
                    }
                )
                return
            if parsed.path == "/rig":
                # One source of truth for joint names and bone edges: the solver's own rig.
                self._json({
                    "ok": True,
                    "joints": list(JOINTS),
                    "bones": [list(b) for b in BONES],
                    "mass_fraction": [float(m) for m in MASS_FRACTION],
                    "base_height_mm": BASE_HEIGHT_MM,
                })
                return
            if parsed.path != "/solve":
                super().do_GET()
                return

            query = parse_qs(parsed.query)
            key = (
                query.get("moves", ["all"])[0],
                query.get("combo", [""])[0],
                _number(query, "mass", 70.0, 30.0, 160.0),
                _number(query, "height", 175.0, 130.0, 220.0),
                _number(query, "floor", 1.2, 0.2, 2.0),
                _number(query, "speed", 1.0, 0.25, 3.0),
            )
            body = cache.get(key)
            if body is None:
                try:
                    body = json.dumps(solve_request(query), separators=(",", ":")).encode()
                except KeyError as exc:
                    self._json({"error": str(exc).strip("'\"")}, 400)
                    return
                except Exception as exc:  # noqa: BLE001 - report, never traceback
                    self._json({"error": f"{type(exc).__name__}: {exc}"}, 500)
                    return
                cache.put(key, body)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):  # noqa: N802 - http.server API
            parsed = urlparse(self.path)
            if parsed.path == "/generate":
                payload = self._read_json()
                height_mm = float(payload.get("height_mm") or BASE_HEIGHT_MM)
                try:
                    if isinstance(payload.get("mechanism"), dict):
                        res = generate_mechanism(payload["mechanism"], height_mm=height_mm)
                    elif payload.get("name"):
                        mech = load_mechanism(str(payload["name"]))
                        if "revolutions" in payload:
                            mech.revolutions = int(payload["revolutions"])
                        if "seconds_per_rev" in payload:
                            mech.seconds_per_rev = float(payload["seconds_per_rev"])
                        if "plant_side" in payload:
                            mech.plant_side = str(payload["plant_side"])
                        if "key_step" in payload:
                            mech.key_step = int(payload["key_step"])
                        res = generate_mechanism(mech, height_mm=height_mm)
                    else:
                        res = {"ok": False, "reason": "generate: provide 'mechanism' or 'name'"}
                except KeyError as exc:
                    res = {"ok": False, "reason": str(exc).strip("'\"")}
                except Exception as exc:  # noqa: BLE001 - report, never traceback
                    res = {"ok": False, "reason": f"{type(exc).__name__}: {exc}"}
                self._json(res, 200 if res.get("ok") else 400)
                return
            if parsed.path == "/analyze":
                payload = self._read_json()
                try:
                    kp = np.asarray(payload.get("keypoints"), dtype=np.float64)
                    if kp.ndim != 3 or kp.shape[1:] != (len(JOINTS), 3) or kp.shape[0] < 3:
                        raise ValueError(f"keypoints must be (frames, {len(JOINTS)}, 3) with at least 3 frames")
                    analysis = analyze_powermove(
                        kp,
                        mass_kg=float(payload.get("mass_kg", 70.0)),
                        fps=float(payload.get("fps", 60.0)),
                    )
                    self._json({"ok": True, "analysis": analysis})
                except Exception as exc:  # noqa: BLE001
                    self._json({"ok": False, "reason": f"{type(exc).__name__}: {exc}"}, 400)
                return
            if parsed.path != "/solve":
                self._json({"error": "not found"}, 404)
                return
            query = parse_qs(parsed.query)
            payload = self._read_json()
            try:
                body = json.dumps(solve_request(query, payload), separators=(",", ":")).encode()
            except (KeyError, ValueError, TypeError) as exc:
                self._json({"error": str(exc).strip("'\"")}, 400)
                return
            except Exception as exc:  # noqa: BLE001 - report, never traceback
                self._json({"error": f"{type(exc).__name__}: {exc}"}, 500)
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

    return Handler


def run(
    host: str = "127.0.0.1",
    port: int = 8765,
    directory: str | Path = "apps/web",
) -> int:
    root = Path(directory).resolve()
    if not (root / "index.html").exists():
        print(f"no index.html in {root}", flush=True)
        return 2
    handler = make_handler(root, Cache())
    server = ThreadingHTTPServer((host, port), handler)
    print(f"bf serve: http://{host}:{port}/  (live solve at /solve)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0
