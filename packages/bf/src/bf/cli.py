"""bf command line: one concern per command, every phase runnable on its own."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

from . import __version__, gates, record
from .moves import COMBO, MOVES, get_move
from .powermove import (
    generate_mechanism,
    list_mechanisms,
    load_mechanism,
    mechanism_to_move,
)
from .ps2set import clips_to_motion1, decode_set, decode_set_animation, extract_library, inspect_set, parse_movebook
from .solve import SolveConfig, solve, solve_keypoints

ROOT = Path(__file__).resolve().parents[4]
DATA = ROOT / "data" / "records"


def _slug(moves) -> str:
    return "-".join(m.name.lower().replace(" ", "-") for m in moves)


def _all_moves():
    return list(MOVES) + [mechanism_to_move(m) for m in list_mechanisms()]


def _parse_moves(spec: str):
    if spec.strip().lower() == "all":
        return _all_moves()
    return [get_move(part) for part in spec.split(",") if part.strip()]


def cmd_moves_list(_args) -> int:
    print(f"{'move':14s} {'dur':>5s} {'frames':>6s}  tags")
    for m in _all_moves():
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
    moves = _parse_moves(args.move)
    cfg = SolveConfig(
        mass_kg=args.mass,
        height_mm=args.height,
        speed=args.speed,
        friction=args.friction,
        cross_check=not args.no_cross_check,
    )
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


def cmd_web(args) -> int:
    """Solve every move plus the combo and write one bundle the viewer plays."""
    from .webexport import export_bundle

    cfg_kwargs = dict(mass_kg=args.mass, speed=args.speed, friction=args.friction)
    entries: list[tuple[str, list[str], dict]] = []
    for move in _all_moves():
        rec, _rep = solve([move], SolveConfig(**cfg_kwargs))
        entries.append((move.name, list(move.tags), rec))
    order = [get_move(name) for name in COMBO]
    combo, _rep = solve(order, SolveConfig(**cfg_kwargs))
    entries.append(("Combo", ["combo", f"{len(order)} moves"], combo))

    out = Path(args.out) if args.out else ROOT / "apps" / "web" / "records.json"
    export_bundle(entries, out, stride=args.stride)
    size = out.stat().st_size / 1024.0
    print(f"wrote {out} ({len(entries)} records, {size:.0f} KB)")
    for rid, _tags, rec in entries:
        g = rec["gates"]["gate1"]
        peak = g["numbers"].get("peak_bw", 0.0)
        print(f"  {rid:22s} {rec['force'].shape[0]:4d} frames  GATE1 {g['status']:4s}  {peak:4.2f} BW")
    return 0


def cmd_motion(args) -> int:
    """Inspect a motion file, or write one from a solved record."""
    from . import motion as motion_file

    if args.motion_cmd == "export":
        rec = record.read_record(args.record)
        m = motion_file.motion_from_record(rec, id=args.id)
        out = Path(args.out) if args.out else Path(args.record).with_suffix(".motion.json")
        m.write(out)
        print(f"wrote {out} ({m.frames} frames, {out.stat().st_size / 1024.0:.0f} KB)")
        return 0
    if args.motion_cmd == "aist":
        from . import aist

        try:
            m = aist.load_pkl(args.file)
        except (ValueError, OSError) as exc:  # noqa: BLE001 - report, never traceback
            print(f"error: {exc}", file=sys.stderr)
            return 2
        out = Path(args.out) if args.out else Path(args.file).with_suffix(".motion.json")
        m.write(out)
        print(
            f"wrote {out} ({m.frames} frames · {m.fps:g} fps · {out.stat().st_size / 1024.0:.0f} KB)"
        )
        print(f"source {m.source} · license {m.license}")
        return 0
    try:
        m = motion_file.read(args.file)
    except (ValueError, OSError) as exc:  # noqa: BLE001 - report, never traceback
        print(f"error: {exc}", file=sys.stderr)
        return 2
    if args.json:
        payload = m.payload()
        payload["keypoints"] = f"<{m.frames}x{len(payload['joints'])}x3>"
        print(json.dumps(payload, indent=2))
    else:
        print(f"{m.id} · {m.frames} frames · {m.duration_s:.2f} s · {m.fps:g} fps")
        print(
            f"source {m.source} · frame {m.frame} · height {m.subject_height_mm:.0f} mm"
            f" · license {m.license or '-'}"
        )
    return 0


def cmd_vision(args) -> int:
    """Align imported camera motion to the deck and solve it like any other trial."""
    from .vision import retarget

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
    )
    rec, rep = solve_keypoints(kp, cfg, source="vision", extra_meta=meta)
    rec["K"], rec["R"], rec["t"] = K, R, tvec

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


def cmd_brace(args) -> int:
    from .bench import row, run, score, select
    from .brace import load

    segs = load(args.parquet, move=args.move)
    if not segs:
        print("no segments", file=sys.stderr)
        return 2
    if args.brace_cmd == "list":
        for s in segs[: args.limit]:
            print(s)
        print(f"{len(segs)} segments")
        return 0
    if args.brace_cmd == "motion":
        from . import motion as motion_file

        seg = next((s for s in segs if s.segment == args.segment), None) if args.segment else max(segs, key=lambda s: s.frames)
        if seg is None:
            print("no segment matched", file=sys.stderr)
            return 2
        if args.space == "2d":
            from .brace import COCO17, to_2d

            pts, scale = to_2d(seg)
            m = motion_file.motion_from_2d_keypoints(
                pts,
                fps=args.fps,
                joints=COCO17,
                torso_scale=scale,
                box=seg.box,
                id=seg.segment,
                name=f"{seg.move} {seg.segment}",
                source="brace",
                license="S-Lab-1.0 (non-commercial)",
                meta={
                    "brace_move": seg.move,
                    "brace_video": seg.video_id,
                    "brace_year": seg.year,
                    "note": "2D BRACE keypoints in pixels; no depth, no lift",
                },
            )
            out = Path(args.out) if args.out else ROOT / "data" / "motions" / f"{seg.segment}.2d.motion.json"
            m.write(out)
            print(f"wrote {out} ({m.frames} frames, {m.fps:g} fps, license {m.license})")
            return 0
        from .brace import to_bf
        from .lift import lift

        res = lift(to_bf(seg)[0], height_mm=args.height, quantile=args.q, spike_window=args.spike)
        m = motion_file.motion_from_keypoints(
            res.keypoints,
            fps=args.fps,
            subject_height_mm=args.height,
            id=seg.segment,
            name=f"{seg.move} {seg.segment}",
            source="brace",
            license="S-Lab-1.0 (non-commercial)",
            meta={"brace_move": seg.move, "note": "lifted from 2D BRACE keypoints; development oracle"},
        )
        out = Path(args.out) if args.out else ROOT / "data" / "motions" / f"{seg.segment}.motion.json"
        m.write(out)
        print(f"wrote {out} ({m.frames} frames, {m.fps:g} fps, license {m.license})")
        return 0
    chosen = select(segs) if not args.segment else [s for s in segs if s.segment == args.segment]
    if not chosen:
        print("no segment matched", file=sys.stderr)
        return 2
    cfg = SolveConfig(mass_kg=args.mass, height_mm=args.height, fps=args.fps, cross_check=False)
    trials = run(chosen, cfg, quantile=args.q, spike_window=args.spike)
    for t in trials:
        print(t.line())
    print(f"J {score(trials):.6f}")
    print(row("local", trials, "baseline", f"q {args.q} spike {args.spike}"))
    return 0


def cmd_analyze2d(args) -> int:
    """Gate coverage and scale-free metrics for a space='2d' motion file."""
    from . import motion as motion_file
    from .analyze2d import analyze, write_sidecar

    m = motion_file.read(args.motion)
    ref = motion_file.read(args.reference) if args.reference else None
    if args.out:
        write_sidecar(m, args.out, ref)
        print(f"wrote {args.out}")
    else:
        print(json.dumps(analyze(m, ref), indent=2))
    return 0


def cmd_liftbench(args) -> int:
    """Score the lift against 3D it can be compared with, not against itself."""
    import json

    from .liftbench import CameraSpec, trial
    from .moves import build_move_keypoints, get_move

    if args.motion:
        from . import motion as motion_file

        m = motion_file.read(args.motion)
        truths = [(m.id, m.keypoints, float(m.subject_height_mm))]
    else:
        names = [s.strip() for s in args.moves.split(",") if s.strip()]
        truths = [
            (name, build_move_keypoints(get_move(name), args.height)[0], args.height)
            for name in names
        ]

    elevations = [float(v) for v in args.elevation.split(",") if v.strip()]
    trials = []
    for elevation in elevations:
        cam = CameraSpec(
            elevation_deg=elevation,
            azimuth_deg=args.azimuth,
            distance_mm=args.distance,
            f_px=args.focal,
            width=args.width,
            height=args.height_px,
        )
        for name, kp, height_mm in truths:
            trials.append(
                trial(
                    kp,
                    name,
                    cam,
                    height_mm=height_mm,
                    noise_px=args.noise,
                    dropout=args.dropout,
                    seed=args.seed,
                    lift_kwargs={"quantile": args.q, "spike_window": args.spike},
                    solver=args.solver,
                )
            )
    if args.json:
        payload = [
            {
                "move": t.name,
                "camera": t.camera.__dict__,
                "numbers": t.numbers,
            }
            for t in trials
        ]
        print(json.dumps(payload, indent=2))
        return 0
    print(f"{'move':<12} {'camera':<14} {'3D error':>18} {'depth':>12} {'coherence':>22}")
    for t in trials:
        print(t.line())
    mean = float(np.mean([t.numbers["mpjpe_pct"] for t in trials]))
    print(f"mean MPJPE {mean:.2f}% of stature over {len(trials)} trials")
    return 0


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


def cmd_powermove(args) -> int:
    if args.pm_cmd == "list":
        for m in list_mechanisms():
            print(
                f"{m.slug:12s} {m.name:14s} {m.revolutions}x{m.seconds_per_rev:.2f}s "
                f"[{m.tempo_range[0]:.2f}..{m.tempo_range[1]:.2f}] plant={m.plant_side}"
            )
        return 0
    if args.pm_cmd == "generate":
        if args.file:
            from .powermove import read_mechanism

            mech = read_mechanism(args.file)
        else:
            mech = load_mechanism(args.move)
        if args.revs is not None:
            mech.revolutions = args.revs
        if args.sec is not None:
            mech.seconds_per_rev = args.sec
        if args.plant is not None:
            mech.plant_side = args.plant
        if args.step is not None:
            mech.key_step = args.step
        res = generate_mechanism(mech, height_mm=args.height)
        if args.json:
            print(json.dumps(res, separators=(",", ":")))
        elif res.get("ok"):
            m = res["metrics"]
            print(
                f"{mech.name}: {res['frames']}f · {len(res['pose_keys'])} keys · "
                f"bone {m['bone_dev_mm']}mm · floor {m['surface_min_mm']}mm · "
                f"seam {m['seam_pose_mm']}mm / {m['seam_vel_mm_s']}mm/s · "
                f"step {m['joint_step_mm']}mm · trunk {m['trunk_min_mm']}mm"
            )
        else:
            print(f"REFUSED: {res.get('reason')}", file=sys.stderr)
        return 0 if res.get("ok") else 1
    if args.pm_cmd == "analyze":
        from .analyze_pm import analyze_powermove

        move = get_move(args.move)
        rec, rep = solve([move], SolveConfig(mass_kg=args.mass, height_mm=args.height))
        ana = rep.get("analysis") or analyze_powermove(rec["keypoints"], mass_kg=args.mass)
        print(json.dumps(ana, indent=2))
        return 0
    return 2


def cmd_ps2set(args) -> int:
    """Decode PS2 .SET movesets into clip-1 JSON or a compact clip library."""
    cmd = args.ps2_cmd
    if cmd == "library":
        only = [s.strip() for s in args.sets.split(",") if s.strip()] if args.sets else None
        try:
            res = extract_library(
                Path(args.movesets), Path(args.chars), Path(args.out),
                fps=args.fps, only=only, max_clips=args.limit,
            )
        except ValueError as e:
            print(f"error: {e}", file=sys.stderr)
            return 1
        print(f"extracted {res['clips']} clip(s) from {res['chars']} moveset(s) to {res['out']}")
        return 0
    if cmd == "movebook":
        try:
            book = parse_movebook(Path(args.global_dff), Path(args.chars) if args.chars else None)
        except (OSError, ValueError) as e:
            print(f"error: {e}", file=sys.stderr)
            return 1
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(book, separators=(",", ":")))
        print(f"wrote movebook · {len(book['moves'])} moves · {len(book['categories'])} categories to {out}")
        return 0
    path = Path(args.file)
    if not path.exists():
        print(f"error: file not found: {path}", file=sys.stderr)
        return 1

    if cmd == "inspect":
        result = inspect_set(path)
        print(json.dumps(result, indent=2))
    elif cmd == "decode":
        if args.char:
            result = decode_set_animation(
                path, Path(args.char), clip_index=args.clip, fps=args.fps
            )
        else:
            result = decode_set(path)
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(result, indent=2))
        print(f"wrote clip-1 to {out_path}")
    elif cmd == "clips":
        if not args.char:
            print("error: --char <DFF> is required for animation clip decode", file=sys.stderr)
            return 2
        out_dir = Path(args.out_dir)
        manifest = Path(args.manifest) if args.manifest else out_dir / "index.json"
        written = clips_to_motion1(
            path, Path(args.char), out_dir, fps=args.fps,
            max_clips=args.limit, manifest=manifest,
        )
        print(f"wrote {len(written)} motion-1 clip(s) to {out_dir} (manifest {manifest})")
    else:
        print(f"error: unknown ps2set cmd '{cmd}'", file=sys.stderr)
        return 2
    return 0


def cmd_multiview(args) -> int:
    if args.mv_cmd == "bundle":
        from .multiview.bundle import build_bundle, read_take, write_bundle

        bundle = build_bundle(read_take(args.take))
        write_bundle(bundle, args.out)
        paired = sum(r is not None for inst in bundle["instants"] for r in inst["residuals_px"])
        print(f"{args.out}: {len(bundle['instants'])} instants, {paired} paired joints")
        return 0
    return 2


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

    s = sub.add_parser("solve", help="solve a move or combo into a record")
    s.add_argument("move", help="name, comma-separated names, or 'all'")
    s.add_argument("--mass", type=float, default=70.0)
    s.add_argument("--height", type=float, default=1750.0)
    s.add_argument("--speed", type=float, default=1.0)
    s.add_argument("--friction", type=float, default=1.2)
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

    w = sub.add_parser("web", help="solve every move and write the browser bundle")
    w.add_argument("--out")
    w.add_argument("--mass", type=float, default=70.0)
    w.add_argument("--speed", type=float, default=1.0)
    w.add_argument("--friction", type=float, default=1.2)
    w.add_argument("--stride", type=int, default=1)
    w.set_defaults(func=cmd_web)

    mo = sub.add_parser("motion", help="inspect a motion file or export one")
    mosub = mo.add_subparsers(dest="motion_cmd", required=True)
    moi = mosub.add_parser("inspect", help="summarise a motion file")
    moi.add_argument("file")
    moi.add_argument("--json", action="store_true")
    moi.set_defaults(func=cmd_motion)
    moe = mosub.add_parser("export", help="write a record's animation as a motion file")
    moe.add_argument("record")
    moe.add_argument("--out")
    moe.add_argument("--id")
    moe.set_defaults(func=cmd_motion)
    moa = mosub.add_parser("aist", help="convert an AIST++ .pkl capture to a motion file")
    moa.add_argument("file")
    moa.add_argument("--out")
    moa.set_defaults(func=cmd_motion)

    vv = sub.add_parser(
        "vision", help="align imported camera motion to the deck and solve it into a record"
    )
    vv.add_argument("motion", help="posed-joint JSON from the capture step (not a video)")
    vv.add_argument("--height", type=float, help="target stature in mm (default: the capture's)")
    vv.add_argument("--mass", type=float, default=70.0)
    vv.add_argument("--speed", type=float, default=1.0)
    vv.add_argument("--friction", type=float, default=1.2)
    vv.add_argument("--out")
    vv.add_argument("--json", action="store_true")
    vv.add_argument("--allow-fail", action="store_true")
    vv.add_argument("--no-cross-check", action="store_true")
    vv.set_defaults(func=cmd_vision)

    br = sub.add_parser("brace", help="read BRACE reference motion (development oracle)")
    brsub = br.add_subparsers(dest="brace_cmd", required=True)
    brl = brsub.add_parser("list")
    brl.add_argument("parquet")
    brl.add_argument("--move")
    brl.add_argument("--limit", type=int, default=20)
    brl.set_defaults(func=cmd_brace)
    brb = brsub.add_parser("bench", help="score the lift+solve on the fixed BRACE bench set")
    brb.add_argument("parquet")
    brb.add_argument("--move")
    brb.add_argument("--segment")
    brb.add_argument("--q", type=float, default=0.9, help="scale quantile (mm per px fit)")
    brb.add_argument("--spike", type=int, default=0, help="Hampel window, 0 = off")
    brb.add_argument("--fps", type=float, default=30.0)
    brb.add_argument("--mass", type=float, default=70.0)
    brb.add_argument("--height", type=float, default=1750.0)
    brb.set_defaults(func=cmd_brace)
    brm = brsub.add_parser("motion", help="lift a segment into a motion file the web app plays")
    brm.add_argument("parquet")
    brm.add_argument("--segment")
    brm.add_argument("--move")
    brm.add_argument("--out")
    brm.add_argument("--q", type=float, default=0.9)
    brm.add_argument("--spike", type=int, default=5)
    brm.add_argument("--fps", type=float, default=30.0)
    brm.add_argument("--height", type=float, default=1750.0)
    brm.add_argument(
        "--space",
        choices=["3d", "2d"],
        default="3d",
        help="2d keeps the source pixels and torso scale, no lift",
    )
    brm.set_defaults(func=cmd_brace)

    lb = sub.add_parser(
        "liftbench", help="score the 2D->3D lift against known 3D at stated cameras"
    )
    lb.add_argument("--moves", default="Windmill,Flare,Airflare,Toprock")
    lb.add_argument("--motion", help="motion-1 file to use as ground truth instead")
    lb.add_argument("--elevation", default="0,10,20,30", help="comma-separated degrees")
    lb.add_argument("--azimuth", type=float, default=0.0)
    lb.add_argument("--distance", type=float, default=9000.0)
    lb.add_argument("--focal", type=float, default=1400.0)
    lb.add_argument("--width", type=int, default=1920)
    lb.add_argument("--height-px", type=int, default=1080)
    lb.add_argument("--noise", type=float, default=0.0, help="pixel noise sigma")
    lb.add_argument("--dropout", type=float, default=0.0, help="per-joint dropout rate")
    lb.add_argument("--seed", type=int, default=0)
    lb.add_argument("--q", type=float, default=0.9)
    lb.add_argument("--spike", type=int, default=0)
    lb.add_argument("--height", type=float, default=1750.0)
    lb.add_argument(
        "--solver",
        default="tree",
        choices=("tree", "trajectory"),
        help="which lifter to score: the shipped tree pass or bf.lift3d",
    )
    lb.add_argument("--json", action="store_true")
    lb.set_defaults(func=cmd_liftbench)

    an = sub.add_parser("analyze2d", help="analyze a 2D motion: gate coverage and scale-free metrics")
    an.add_argument("motion")
    an.add_argument("--out", help="write the sidecar JSON here instead of stdout")
    an.add_argument("--reference", help="another 2D motion to DTW against")
    an.set_defaults(func=cmd_analyze2d)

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

    pm = sub.add_parser("powermove", help="list, generate, and analyze data-driven powermoves")
    pmsub = pm.add_subparsers(dest="pm_cmd", required=True)
    pml = pmsub.add_parser("list", help="list available mechanism JSON sources")
    pml.set_defaults(func=cmd_powermove)
    pmg = pmsub.add_parser("generate", help="expand a powermove mechanism into Pose and IK keys")
    pmg.add_argument("move", nargs="?", default="windmill")
    pmg.add_argument("--file", help="path to mechanism JSON")
    pmg.add_argument("--revs", type=int)
    pmg.add_argument("--sec", type=float)
    pmg.add_argument("--plant", choices=("left", "right"))
    pmg.add_argument("--step", type=int)
    pmg.add_argument("--height", type=float, default=1750.0)
    pmg.add_argument("--json", action="store_true")
    pmg.set_defaults(func=cmd_powermove)
    pma = pmsub.add_parser("analyze", help="run momentum/flow/symmetry analysis on a powermove")
    pma.add_argument("move", default="windmill")
    pma.add_argument("--mass", type=float, default=70.0)
    pma.add_argument("--height", type=float, default=1750.0)
    pma.set_defaults(func=cmd_powermove)

    mv = sub.add_parser("multiview", help="write an mv-bundle-1 from paired views")
    mvsub = mv.add_subparsers(dest="mv_cmd", required=True)
    mvb = mvsub.add_parser("bundle", help="take npz -> mv-bundle-1 JSON with recomputed residuals")
    mvb.add_argument("take", help="take npz: paired joints, K per view, T_AB per instant")
    mvb.add_argument("--out", required=True, help="output bundle JSON")
    mvb.set_defaults(func=cmd_multiview)

    # --- ps2set ---
    ps2 = sub.add_parser("ps2set", help="decode PS2 .SET moveset files into clip-1")
    ps2sub = ps2.add_subparsers(dest="ps2_cmd", required=True)

    psi = ps2sub.add_parser("inspect", help="inspect a .SET file's header and offset table")
    psi.add_argument("file", help="path to .SET file")

    psd = ps2sub.add_parser("decode", help="decode a .SET file into clip-1 JSON")
    psd.add_argument("file", help="path to .SET file")
    psd.add_argument("--out", required=True, help="output clip-1 JSON file")
    psd.add_argument("--char", help="character .DFF skeleton (enables full rotation replay)")
    psd.add_argument("--clip", type=int, default=0, help="clip index in the .SET file (default 0)")
    psd.add_argument("--fps", type=int, default=30, help="replay sampling rate (default 30)")

    psc = ps2sub.add_parser("clips", help="decode every animation clip to motion-1 JSON files")
    psc.add_argument("file", help="path to .SET file")
    psc.add_argument("--char", required=True, help="character .DFF skeleton")
    psc.add_argument("--out-dir", required=True, help="output folder")
    psc.add_argument("--manifest", help="index.json path (default <out-dir>/index.json)")
    psc.add_argument("--fps", type=int, default=30, help="replay sampling rate (default 30)")
    psc.add_argument("--limit", type=int, default=None, help="maximum clips to write")

    psl = ps2sub.add_parser("library", help="extract every .SET into compact binary clips + manifest")
    psl.add_argument("movesets", help="folder of .SET files")
    psl.add_argument("--chars", required=True, help="folder of character .DFF skeletons")
    psl.add_argument("--out", required=True, help="output folder (manifest.json + one .bin per set)")
    psl.add_argument("--fps", type=int, default=30, help="replay sampling rate (default 30)")
    psl.add_argument("--sets", help="comma-separated .SET stems (default: every set)")
    psl.add_argument("--limit", type=int, default=None, help="maximum clips per set")

    psm = ps2sub.add_parser("movebook", help="extract the creators' movebook (categories + move ids) from GLOBAL.DFF")
    psm.add_argument("global_dff", help="path to GLOBAL.DFF")
    psm.add_argument("--chars", help="folder of character .DFF files for move availability and input slots")
    psm.add_argument("--out", required=True, help="output movebook JSON")

    ps2.set_defaults(func=cmd_ps2set)
    return p


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return int(args.func(args) or 0)
    except KeyError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
