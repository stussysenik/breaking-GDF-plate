"""bf command line: one concern per command, every phase runnable on its own."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

from . import __version__, dance_doc, gates, record
from .moves import MOVES, get_move
from .solve import SolveConfig, solve, solve_dance_doc, solve_keypoints

ROOT = Path(__file__).resolve().parents[4]
DATA = ROOT / "data" / "records"


def _slug(moves) -> str:
    return "-".join(m.name.lower().replace(" ", "-") for m in moves)


def _parse_moves(spec: str):
    if spec.strip().lower() == "all":
        return list(MOVES)
    return [get_move(part) for part in spec.split(",") if part.strip()]


def cmd_moves_list(_args) -> int:
    print(f"{'move':14s} {'dur':>5s} {'frames':>6s}  tags")
    for m in MOVES:
        print(f"{m.name:14s} {m.duration:5.1f} {m.frames:6d}  {', '.join(m.tags)}")
    return 0


def cmd_moves_play(args) -> int:
    move = get_move(args.name)
    rec, rep = solve([move], SolveConfig(mass_kg=args.mass, speed=args.speed))
    force = np.asarray(rec["force"]).reshape(rec["force"].shape[0], -1)
    step = max(1, force.shape[0] // 12)
    print(f"{move.name}: {rep['frames']} frames, {rep['duration_s']} s")
    print(f"{'frame':>6s} {'tile':>4s} {'peak N':>8s} {'peak BW':>8s}")
    bw = args.mass * 9.81
    for t in range(0, force.shape[0], step):
        row = force[t]
        tile = int(np.argmax(row.reshape(9, 4).sum(axis=1)))
        print(f"{t:6d} {tile:4d} {row.max():8.1f} {row.max() / bw:8.2f}")
    print(gates.summarise(rep["gates"]))
    return 0


def cmd_solve(args) -> int:
    cfg = SolveConfig(
        mass_kg=args.mass,
        height_mm=args.height,
        speed=args.speed,
        friction=args.friction,
        cross_check=not args.no_cross_check,
    )
    target = Path(args.move)
    if target.exists() and target.suffix == ".json":
        doc = dance_doc.read_dance_doc(target)
        rec, rep = solve_dance_doc(doc, cfg)
        out = Path(args.out) if args.out else DATA / f"{doc['id']}-{args.mass:.0f}kg.npz"
        moves = []
    else:
        moves = _parse_moves(args.move)
        rec, rep = solve(moves, cfg)
        out = Path(args.out) if args.out else DATA / f"{_slug(moves)}-{args.mass:.0f}kg.npz"
    record.write_record(out, **rec)
    problems = record.validate_record(record.read_record(out))
    if problems:
        for p in problems:
            print(f"INVALID {p}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(rep, indent=2))
    else:
        print(f"wrote {out}")
        print(
            f"{rep['frames']} frames · {rep['duration_s']} s · "
            f"peak {rep['peak_bw']:.2f} BW at {rep['peak_cell']}"
        )
        print(
            f"Newton {rep['residual_pct']:.3f}% ({rep['cross_check']}) · "
            f"CoP {rep['cop_err_mm']:.1f} mm · mu {rep['friction_req']:.2f}"
        )
        print(gates.summarise(rep["gates"]))
    return 0 if rep["gates"]["gate1"]["status"] != "FAIL" or args.allow_fail else 1


def cmd_validate(args) -> int:
    try:
        rec = record.read_record(args.file)
    except Exception as exc:  # noqa: BLE001 - report, never traceback
        print(f"cannot read {args.file}: {exc}", file=sys.stderr)
        return 2
    problems = record.validate_record(rec)
    if not problems:
        print(f"OK {args.file}: {rec['force'].shape[0]} frames, conforming")
        return 0
    for p in problems:
        print(f"INVALID {p}", file=sys.stderr)
    return 1


def cmd_report(args) -> int:
    rec = record.read_record(args.file)
    print(json.dumps(rec["meta"], indent=2, sort_keys=True))
    print(json.dumps(rec["gates"], indent=2, sort_keys=True))
    force = np.asarray(rec["force"], dtype=float)
    bw = float(rec["subject_mass_kg"]) * 9.81
    print(f"frames {force.shape[0]} · peak {force.max():.1f} N = {force.max() / bw:.2f} BW")
    return 0


def cmd_export_web(args) -> int:
    from .webexport import export_web

    out = Path(args.out) if args.out else Path(args.file).with_suffix(".web.json")
    export_web(args.file, out, stride=args.stride)
    print(f"wrote {out}")
    return 0


def _dance_doc_path(move) -> str:
    return move.name.lower().replace(" ", "-") + ".breakfloor.json"


def cmd_export_doc(args) -> int:
    moves = _parse_moves(args.move)
    out_dir = Path(args.out_dir) if args.out_dir else ROOT / "apps" / "web" / "library"
    out_dir.mkdir(parents=True, exist_ok=True)
    for move in moves:
        doc = dance_doc.move_to_dance_doc(
            move, subject={"height_mm": args.height, "mass_kg": args.mass}
        )
        out = out_dir / _dance_doc_path(move)
        dance_doc.write_dance_doc(out, doc)
        print(f"wrote {out}")
    return 0


def cmd_validate_doc(args) -> int:
    try:
        doc = dance_doc.read_dance_doc(args.file)
    except Exception as exc:  # noqa: BLE001
        print(f"INVALID {args.file}: {exc}", file=sys.stderr)
        return 1
    errs = dance_doc.validate_dance_doc(doc)
    if errs:
        for e in errs:
            print(f"INVALID {e}", file=sys.stderr)
        return 1
    print(f"OK {args.file}: {doc['name']} dance-doc-v1")
    return 0


def cmd_web(args) -> int:
    """Solve every move plus the combo and write one bundle the viewer plays."""
    from .webexport import export_bundle

    cfg = SolveConfig(mass_kg=args.mass, speed=args.speed, friction=args.friction, mode=getattr(args,'mode','projected'), assist_pct=getattr(args,'assist',0.0), stiffness=getattr(args,'stiffness',1.0))
    entries: list[tuple[str, list[str], dict]] = []
    for move in MOVES:
        rec, _rep = solve([move], cfg)
        entries.append((move.name, list(move.tags), rec))
    combo, _rep = solve(list(MOVES), cfg)
    entries.append(("Combo — all six", ["combo", f"{len(MOVES)} moves"], combo))

    out = Path(args.out) if args.out else ROOT / "apps" / "web" / "records.json"
    export_bundle(entries, out, stride=args.stride)
    lib_dir = out.parent / "library"
    lib_dir.mkdir(parents=True, exist_ok=True)
    for move in MOVES:
        doc = dance_doc.move_to_dance_doc(move, subject={"height_mm": 1750.0, "mass_kg": args.mass})
        dance_doc.write_dance_doc(lib_dir / _dance_doc_path(move), doc)
    dance_doc.write_dance_doc(lib_dir / "blank.breakfloor.json", dance_doc.create_blank_doc())
    size = out.stat().st_size / 1024.0
    print(f"wrote {out} ({len(entries)} records, {size:.0f} KB)")
    for rid, _tags, rec in entries:
        g = rec["gates"]["gate1"]
        peak = g["numbers"].get("peak_bw", 0.0)
        print(f"  {rid:22s} {rec['force'].shape[0]:4d} frames  GATE1 {g['status']:4s}  {peak:4.2f} BW")
    return 0


def cmd_vision(args) -> int:
    """Align imported camera motion to the deck and solve it like any other trial."""
    from .vision import keypoints_to_dance_doc, retarget

    try:
        kp, meta = retarget(args.motion, args.height)
    except (ValueError, OSError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    K, R, tvec = meta.pop("_K"), meta.pop("_R"), meta.pop("_t")
    fps = float(meta.pop("fps"))
    cfg = SolveConfig(
        mass_kg=args.mass,
        height_mm=args.height or meta["capture_height_mm"],
        speed=args.speed,
        friction=args.friction,
        fps=fps,
        cross_check=not args.no_cross_check,
        mode=getattr(args,'mode','projected'),
        assist_pct=getattr(args,'assist',0.0),
        stiffness=getattr(args,'stiffness',1.0),
    )
    rec, rep = solve_keypoints(kp, cfg, source="vision", extra_meta=meta)
    rec["K"], rec["R"], rec["t"] = K, R, tvec
    if getattr(args, 'export_doc', None):
        doc = keypoints_to_dance_doc(kp, fps, cfg.height_mm, cfg.mass_kg, name=Path(args.motion).stem)
        doc["compiled"] = {"dirty": False, "summary": {"gates": rec.get("gates", {})}}
        dance_doc.write_dance_doc(args.export_doc, doc)
        print(f"wrote {args.export_doc}")

    stem = Path(args.motion).stem
    out = Path(args.out) if args.out else DATA / f"vision-{stem}-{args.mass:.0f}kg.npz"
    record.write_record(out, **rec)
    problems = record.validate_record(record.read_record(out))
    if problems:
        for p in problems:
            print(f"INVALID {p}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(rep, indent=2))
    else:
        print(f"wrote {out}")
        print(
            f"{rep['frames']} frames · {rep['duration_s']} s · "
            f"floor tilt {meta['aligned_tilt_deg']:.2f}° "
            f"(residual {meta['floor_residual_mm']:.2f} mm)"
        )
        print(
            f"Newton {rep['residual_pct']:.3f}% ({rep['cross_check']}) · "
            f"CoP {rep['cop_err_mm']:.1f} mm · mu {rep['friction_req']:.2f}"
        )
        print(gates.summarise(rep["gates"]))
    return 0 if rep["gates"]["gate1"]["status"] != "FAIL" or args.allow_fail else 1


def cmd_serve(args) -> int:
    from .serve import run as serve

    root = Path(args.dir) if args.dir else ROOT / "apps" / "web"
    return serve(host=args.host, port=args.port, directory=root)


def cmd_studio(args) -> int:
    from .studio.app import run

    return run(
        record_path=args.record,
        shot=args.shot,
        frames=args.frames,
        width=args.width,
        height=args.height,
        shot_dir=args.shot_dir,
    )


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="bf", description="Breaking workbench")
    p.add_argument("--version", action="version", version=f"bf {__version__}")
    sub = p.add_subparsers(dest="cmd", required=True)

    m = sub.add_parser("moves", help="list or play the move library")
    msub = m.add_subparsers(dest="moves_cmd", required=True)
    ml = msub.add_parser("list")
    ml.set_defaults(func=cmd_moves_list)
    mp = msub.add_parser("play")
    mp.add_argument("name")
    mp.add_argument("--mass", type=float, default=70.0)
    mp.add_argument("--speed", type=float, default=1.0)
    mp.set_defaults(func=cmd_moves_play)

    s = sub.add_parser("solve", help="solve a move/combo/.breakfloor.json into a record")
    s.add_argument("move", help="name, comma-separated names, 'all', or .breakfloor.json path")
    s.add_argument("--mass", type=float, default=70.0)
    s.add_argument("--height", type=float, default=1750.0)
    s.add_argument("--speed", type=float, default=1.0)
    s.add_argument("--friction", type=float, default=1.2)
    s.add_argument("--mode", default="projected", choices=["projected","mujoco_sim"])
    s.add_argument("--assist", type=float, default=0.0)
    s.add_argument("--stiffness", type=float, default=1.0)
    s.add_argument("--out")
    s.add_argument("--json", action="store_true")
    s.add_argument("--allow-fail", action="store_true", help="exit 0 even when Gate 1 fails")
    s.add_argument("--no-cross-check", action="store_true")
    s.set_defaults(func=cmd_solve)

    v = sub.add_parser("validate", help="check a record against the contract")
    v.add_argument("file")
    v.set_defaults(func=cmd_validate)

    r = sub.add_parser("report", help="print a record's provenance and gates")
    r.add_argument("file")
    r.set_defaults(func=cmd_report)

    e = sub.add_parser("export-web", help="write the browser-ready record")
    e.add_argument("file")
    e.add_argument("--out")
    e.add_argument("--stride", type=int, default=1)
    e.set_defaults(func=cmd_export_web)

    ed = sub.add_parser("export-doc", help="write .breakfloor.json dance-doc-v1 files")
    ed.add_argument("move", help="name, comma-separated names, or 'all'")
    ed.add_argument("--out-dir")
    ed.add_argument("--mass", type=float, default=70.0)
    ed.add_argument("--height", type=float, default=1750.0)
    ed.set_defaults(func=cmd_export_doc)

    vd = sub.add_parser("validate-doc", help="validate a .breakfloor.json dance-doc-v1 file")
    vd.add_argument("file")
    vd.set_defaults(func=cmd_validate_doc)

    w = sub.add_parser("web", help="solve every move and write the browser bundle")
    w.add_argument("--out")
    w.add_argument("--mass", type=float, default=70.0)
    w.add_argument("--speed", type=float, default=1.0)
    w.add_argument("--friction", type=float, default=1.2)
    w.add_argument("--mode", default="projected", choices=["projected","mujoco_sim"])
    w.add_argument("--assist", type=float, default=0.0)
    w.add_argument("--stiffness", type=float, default=1.0)
    w.add_argument("--stride", type=int, default=1)
    w.set_defaults(func=cmd_web)

    vv = sub.add_parser(
        "vision", help="align imported camera motion to the deck and solve it into a record"
    )
    vv.add_argument("motion", help="posed-joint JSON from the capture step (not a video)")
    vv.add_argument("--height", type=float, help="target stature in mm (default: the capture's)")
    vv.add_argument("--mass", type=float, default=70.0)
    vv.add_argument("--speed", type=float, default=1.0)
    vv.add_argument("--friction", type=float, default=1.2)
    vv.add_argument("--mode", default="projected", choices=["projected","mujoco_sim"])
    vv.add_argument("--assist", type=float, default=0.0)
    vv.add_argument("--stiffness", type=float, default=1.0)
    vv.add_argument("--export-doc")
    vv.add_argument("--out")
    vv.add_argument("--json", action="store_true")
    vv.add_argument("--allow-fail", action="store_true")
    vv.add_argument("--no-cross-check", action="store_true")
    vv.set_defaults(func=cmd_vision)

    sv = sub.add_parser("serve", help="serve the web workbench with a live solve endpoint")
    sv.add_argument("--host", default="127.0.0.1")
    sv.add_argument("--port", type=int, default=8765)
    sv.add_argument("--dir", help="directory holding index.html (default apps/web)")
    sv.set_defaults(func=cmd_serve)

    st = sub.add_parser("studio", help="open the desktop workbench")
    st.add_argument("--record")
    st.add_argument("--shot", help="render N frames, save a PNG, exit")
    st.add_argument("--frames", type=int, default=6)
    st.add_argument("--width", type=int, default=1440)
    st.add_argument("--height", type=int, default=900)
    st.add_argument("--shot-dir", default="docs/mocks/2026-11-29-break-workbench")
    st.set_defaults(func=cmd_studio)
    return p


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return int(args.func(args) or 0)
    except KeyError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
