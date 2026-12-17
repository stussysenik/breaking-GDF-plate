#!/usr/bin/env python3
"""Score every mechanism against a frozen baseline.

The autoresearch loop needs a benchmark that can fail and a contract that
cannot drift between a candidate's edit and its verdict. The contract
(`harness_version`, thresholds, tolerance, budget) is frozen in the baseline
JSON; the scorer refuses a run whose baseline contract differs from the code,
or whose baseline has no matching `keep` row in the append-only ledger.

Metrics with a recorded baseline already over their hard cap are carried as
`debt`: they are printed on every passing run, may only shrink, and fail as
soon as a candidate makes them worse. A clean metric fails on either the hard
cap or a regression past tolerance against the baseline.

    python3 scripts/benchmark_powermoves.py             # check (exit 1 on fail)
    python3 scripts/benchmark_powermoves.py --json      # machine result
    python3 scripts/benchmark_powermoves.py --update --note "why"
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "packages/bf/src"))

from bf import powermove, solve  # noqa: E402
from bf.moves import get_move  # noqa: E402

MECHS = ROOT / "data/mechanisms"
BASELINE = MECHS / "benchmark-baseline.json"
LEDGER = MECHS / "results.tsv"

# Bump when the scorer code, metric definitions, thresholds, tolerance or
# budget change. A bump requires `--update --note "<justification>"` and a
# re-recorded baseline; everything else is refused as contract drift.
HARNESS_VERSION = 1
BUDGET_S = 180.0

# direction: -1 means lower is better (max), +1 means higher is better (min).
METRICS: dict[str, dict] = {
    "seam_pose_mm": {"dir": -1, "max": 1.0},
    "seam_vel_mm_s": {
        "dir": -1,
        "max": 500.0,
        "by_mechanism": {"windmill": 700.0, "swipe": 800.0},
    },
    "joint_step_mm": {"dir": -1, "max": 120.0},
    "bone_dev_mm": {"dir": -1, "max": 2.0},
    "surface_min_mm": {"dir": 1, "min": -5.0},
    "trunk_min_mm": {"dir": 1, "min": 0.0},
    "reach_mm": {"dir": -1, "max": 2.0},
    "pulled_frames": {"dir": -1, "max": 0.0},
    "unsupported_frames": {"dir": -1, "max": 0.0},
    "mu_req": {"dir": -1, "max": 1.2},
}

TOLERANCE = {"abs": 0.5, "rel": 0.01}

LEDGER_COLUMNS = [
    "date",
    "harness_version",
    "editable_surface",
    "verdict",
    "mechanism",
    *METRICS.keys(),
    "failure_signature",
    "metrics_digest",
]


def contract() -> dict:
    return {
        "harness_version": HARNESS_VERSION,
        "thresholds": json.loads(json.dumps(METRICS)),
        "tolerance": dict(TOLERANCE),
        "budget_s": BUDGET_S,
    }


def score(name: str) -> dict:
    """Score one mechanism: geometric keys plus solved support metrics."""
    try:
        mech = powermove.load_mechanism(name)
    except Exception as exc:  # noqa: BLE001 - reported as a named failure
        return {"ok": False, "reason": f"load: {exc}", "frame": -1}
    out = powermove.generate_mechanism(mech)
    if not out["ok"]:
        return {"ok": False, "reason": out["reason"], "frame": out.get("frame", -1)}
    frames = int(out["frames"])
    metrics = {k: float(v) for k, v in out["metrics"].items()}
    try:
        _rec, rep = solve.solve([get_move(name)], solve.SolveConfig(cross_check=False))
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "reason": f"solve: {exc}", "frame": -1}
    metrics["pulled_frames"] = float(rep["pulled_frames"])
    metrics["unsupported_frames"] = float(rep["unsupported_frames"])
    metrics["mu_req"] = round(float(rep["friction_req"]), 3)
    frames_by_metric = {
        "seam_pose_mm": frames - 1,
        "seam_vel_mm_s": frames - 1,
        "mu_req": int(rep.get("friction_req_frame", -1)),
    }
    return {
        "ok": True,
        "frames": frames,
        "metrics": metrics,
        "frames_by_metric": frames_by_metric,
    }


def baseline_rows(now: dict) -> dict:
    out = {}
    for name, row in sorted(now.items()):
        if row.get("ok"):
            out[name] = {
                "ok": True,
                "frames": int(row.get("frames", 0)),
                "metrics": {k: row["metrics"][k] for k in METRICS if k in row.get("metrics", {})},
            }
        else:
            out[name] = {"ok": False, "reason": str(row.get("reason", ""))}
    return out


def metrics_digest(now: dict) -> str:
    canon = baseline_rows(now)
    blob = json.dumps(canon, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(blob).hexdigest()[:16]


def _cap(name: str, metric: str) -> float:
    spec = METRICS[metric]
    return float(spec.get("by_mechanism", {}).get(name, spec.get("max", spec.get("min"))))


def _worse(value: float, limit: float, direction: int) -> bool:
    return value > limit if direction < 0 else value < limit


def _allowed(name: str, metric: str, base_value: float) -> tuple[float, float, bool]:
    """(effective limit, hard cap, baseline clean?) for one metric."""
    spec = METRICS[metric]
    cap = _cap(name, metric)
    clean = not _worse(base_value, cap, spec["dir"])
    tol = TOLERANCE["abs"] + TOLERANCE["rel"] * abs(base_value)
    if spec["dir"] < 0:
        return (min(cap, base_value + tol) if clean else base_value + tol), cap, clean
    return (max(cap, base_value - tol) if clean else base_value - tol), cap, clean


def _check_contract(base: dict) -> str | None:
    current = contract()
    frozen = base.get("contract")
    if not isinstance(frozen, dict):
        return "refuse: baseline has no harness contract; record one with --update --note"
    if frozen.get("harness_version") != HARNESS_VERSION:
        return (
            f"refuse: harness_version mismatch: baseline {frozen.get('harness_version')} "
            f"!= code {HARNESS_VERSION}; bump requires --update --note"
        )
    if frozen.get("thresholds") != current["thresholds"]:
        diffs = []
        old = frozen.get("thresholds") or {}
        new = current["thresholds"]
        for key in sorted(set(old) | set(new)):
            if old.get(key) != new.get(key):
                diffs.append(
                    f"{key}: frozen {json.dumps(old.get(key), sort_keys=True)} "
                    f"proposed {json.dumps(new.get(key), sort_keys=True)}"
                )
        return "refuse: threshold changed without harness revision: " + "; ".join(diffs)
    for section in ("tolerance", "budget_s"):
        if frozen.get(section) != current[section]:
            return (
                f"refuse: {section} changed without harness revision: "
                f"frozen {frozen.get(section)!r} proposed {current[section]!r}"
            )
    return None


def load_ledger(path) -> list[tuple[int, dict]]:
    path = Path(path)
    if not path.exists():
        return []
    lines = path.read_text().splitlines()
    if not lines:
        return []
    header = lines[0].split("\t")
    rows = []
    for i, line in enumerate(lines[1:], start=2):
        if not line.strip():
            continue
        rows.append((i, dict(zip(header, line.split("\t")))))
    return rows


def _check_provenance(base: dict, ledger_path) -> str | None:
    digest = base.get("metrics_digest")
    if not digest:
        return "refuse: baseline has no metrics_digest (hand-edited without a recorded keep)"
    if digest != metrics_digest(base.get("mechanisms", {})):
        return "refuse: baseline mechanisms changed without a recorded keep in results.tsv"
    row_no = base.get("ledger_row")
    rows = load_ledger(ledger_path)
    hit = [r for i, r in rows if i == row_no]
    if not hit:
        return f"refuse: baseline ledger_row {row_no} not found in {ledger_path}"
    row = hit[0]
    if (
        row.get("verdict") != "keep"
        or row.get("harness_version") != str(HARNESS_VERSION)
        or row.get("metrics_digest") != digest
    ):
        return f"refuse: baseline has no matching keep in the ledger at row {row_no}"
    return None


def _failure(name: str, metric: str, measured, threshold, frame, signature: str) -> dict:
    return {
        "mechanism": name,
        "metric": metric,
        "measured": measured,
        "threshold": threshold,
        "frame": frame,
        "signature": signature,
    }


def evaluate(
    base: dict,
    now: dict,
    *,
    elapsed_s: float = 0.0,
    expected_names: list[str] | None = None,
) -> dict:
    """Judge a scored state against the frozen baseline (pure, deterministic)."""
    base_mechs = base.get("mechanisms", {})
    names = sorted(expected_names or base_mechs)
    failures: list[dict] = []
    debt: list[dict] = []
    improvements: list[str] = []
    debt_by: dict[str, list[str]] = {}
    scored: dict[str, dict] = {}

    for name in names:
        b = base_mechs.get(name)
        n = now.get(name)
        if b is None:
            failures.append(
                _failure(name, "baseline", None, None, -1, f"{name} missing from baseline")
            )
            if n is not None:
                scored[name] = n
            continue
        if n is None:
            failures.append(
                _failure(name, "incomplete", None, None, -1, f"{name} not scored within budget")
            )
            scored[name] = {"ok": False, "reason": "not scored within budget"}
            continue
        scored[name] = n
        if not n.get("ok"):
            reason = str(n.get("reason", "not scored"))
            frame = int(n.get("frame", -1) or -1)
            if b.get("ok") or not b.get("ok"):
                failures.append(
                    _failure(name, "generation", None, None, frame, f"{name} generation failed: {reason}")
                )
            continue
        m = n.get("metrics", {})
        bm_ = b.get("metrics", {}) if b.get("ok") else {}
        if not b.get("ok"):
            improvements.append(f"{name} recovered")
        frames_by = n.get("frames_by_metric", {})
        for metric, spec in METRICS.items():
            value = m.get(metric)
            if not isinstance(value, (int, float)) or not math.isfinite(float(value)):
                failures.append(
                    _failure(
                        name,
                        metric,
                        value,
                        None,
                        -1,
                        f"{name} {metric} non-finite ({value!r})",
                    )
                )
                continue
            value = float(value)
            direction = int(spec["dir"])
            frame = int(frames_by.get(metric, -1))
            if b.get("ok") and metric in bm_:
                base_value = float(bm_[metric])
                limit, cap, _clean = _allowed(name, metric, base_value)
                if _worse(value, limit, direction):
                    comparator = ">" if direction < 0 else "<"
                    failures.append(
                        _failure(
                            name,
                            metric,
                            value,
                            limit,
                            frame,
                            f"{name} {metric} {value:.3f} {comparator} {limit:.3f} frame {frame}",
                        )
                    )
                tol = TOLERANCE["abs"] + TOLERANCE["rel"] * abs(base_value)
                gain = (base_value - value) if direction < 0 else (value - base_value)
                if gain > tol:
                    improvements.append(f"{name} {metric} {base_value} -> {value}")
                if _worse(value, cap, direction):
                    debt.append({"mechanism": name, "metric": metric, "measured": value, "cap": cap, "frame": frame})
                    debt_by.setdefault(name, []).append(metric)
            elif b.get("ok") and metric not in bm_:
                failures.append(
                    _failure(name, metric, value, None, frame, f"{name} {metric} missing from baseline")
                )
    overdue = elapsed_s > BUDGET_S
    incomplete = overdue or any(not now.get(name) for name in names)
    reasons = []
    if overdue:
        reasons.append(f"incomplete: budget {elapsed_s:.1f}s > {BUDGET_S:.0f}s")
    elif incomplete:
        reasons.append("incomplete: not every mechanism was scored")
    if failures and not incomplete:
        reasons.append(f"{len(failures)} failure(s): {failures[0]['signature']}")
    if incomplete:
        verdict = "incomplete"
    elif failures:
        verdict = "revert"
    else:
        verdict = "keep"
        if not reasons:
            reasons.append(
                f"no regression across {len(names)} mechanisms; "
                f"{len(improvements)} improvement(s), debt {len(debt)}"
            )
    result = {
        "harness_version": HARNESS_VERSION,
        "ok": not failures and not incomplete,
        "incomplete": incomplete,
        "elapsed_s": round(float(elapsed_s), 2),
        "verdict": verdict,
        "verdict_reason": "; ".join(reasons),
        "metrics_digest": metrics_digest(scored),
        "failures": failures,
        "debt": debt,
        "debt_by_mechanism": debt_by,
        "improvements": improvements,
        "mechanisms": scored,
    }
    return result


def _print_report(result: dict) -> None:
    for name, row in sorted(result["mechanisms"].items()):
        if row.get("ok"):
            m = row["metrics"]
            debts = result.get("debt_by_mechanism", {}).get(name, [])
            sus = " DEBT:" + ",".join(debts) if debts else ""
            print(
                f"{name:10s} ok  frames={row.get('frames', 0):4d} "
                f"seam={m.get('seam_pose_mm', 0):6.2f}/{m.get('seam_vel_mm_s', 0):8.2f} "
                f"step={m.get('joint_step_mm', 0):7.2f} bone={m.get('bone_dev_mm', 0):6.2f} "
                f"surf={m.get('surface_min_mm', 0):7.2f} trunk={m.get('trunk_min_mm', 0):7.1f} "
                f"reach={m.get('reach_mm', 0):6.2f} pulled={int(m.get('pulled_frames', 0)):4d} "
                f"mu={m.get('mu_req', 0):7.3f}{sus}"
            )
        else:
            print(f"{name:10s} FAIL {row.get('reason')}")
    if result.get("debt"):
        print("\ndebt (recorded baseline above hard cap; may only shrink)")
        for d in result["debt"]:
            print(
                f"- {d['mechanism']} {d['metric']} {d['measured']:.3f} > {d['cap']:.1f} "
                f"(frame {d['frame']})"
            )
    if result.get("failures"):
        print("\nFAILURES")
        for f in result["failures"]:
            print(f"- {f['signature']}")
    if result.get("ok"):
        print(f"\nno regression across {len(result['mechanisms'])} mechanisms")
    else:
        print(f"\nFAIL — {result.get('verdict_reason')}")


def _category_row(result: dict, name: str, surface: str, verdict: str) -> list[str]:
    row = result.get("mechanisms", {}).get(name, {})
    sigs = [f["signature"] for f in result.get("failures", []) if f.get("mechanism") == name]
    if not sigs and verdict != "keep":
        sigs = [result.get("verdict_reason", "")] if result.get("verdict_reason") else []
    values = []
    metrics = row.get("metrics", {}) if row.get("ok") else {}
    for metric in METRICS:
        v = metrics.get(metric)
        values.append("" if v is None else f"{float(v):.4g}")
    return [
        date.today().isoformat(),
        str(HARNESS_VERSION),
        surface,
        verdict,
        name,
        *values,
        " | ".join(sigs),
        result.get("metrics_digest", ""),
    ]


def append_ledger(path, result: dict, surface: str, *, verdict: str | None = None) -> int:
    """Append one row per mechanism to the append-only results ledger."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    verdict = verdict or result.get("verdict", "revert")
    written = 0
    with path.open("a") as fh:
        if not (path.exists() and path.stat().st_size > 0):
            fh.write("\t".join(LEDGER_COLUMNS) + "\n")
        for name in sorted(result.get("mechanisms", {})):
            fh.write("\t".join(_category_row(result, name, surface, verdict)) + "\n")
            written += 1
    return written


def update_baseline(now: dict, note: str, baseline_path, ledger_path) -> str | None:
    """Accept the current measurements as the baseline; requires a keep row."""
    if not note or not note.strip():
        return "refuse: --update requires --note justification"
    failed = [n for n, r in now.items() if not r.get("ok")]
    if failed:
        return f"refuse: cannot baseline failing mechanisms: {', '.join(sorted(failed))}"
    digest = metrics_digest(now)
    rows = load_ledger(ledger_path)
    if not rows:
        # First baseline: there is no keep to point at yet, so record the
        # accepted state itself as the bootstrap keep row.
        bootstrap = {
            "mechanisms": now,
            "failures": [],
            "verdict_reason": "bootstrap baseline",
            "metrics_digest": digest,
        }
        append_ledger(ledger_path, bootstrap, "bootstrap", verdict="keep")
        rows = load_ledger(ledger_path)
    tail = rows[-len(now):]
    if len(tail) < len(now):
        return "refuse: ledger does not hold a complete keep run for these measurements"
    for _i, r in tail:
        if (
            r.get("verdict") != "keep"
            or r.get("harness_version") != str(HARNESS_VERSION)
            or r.get("metrics_digest") != digest
        ):
            return "refuse: --update needs the last ledger rows to be a keep matching these measurements"
    doc = {
        "contract": contract(),
        "mechanisms": baseline_rows(now),
        "ledger_row": tail[-1][0],
        "metrics_digest": digest,
        "note": note.strip(),
        "updated": date.today().isoformat(),
    }
    Path(baseline_path).write_text(json.dumps(doc, indent=2, sort_keys=True) + "\n")
    return None


def _mechanism_names() -> list[str]:
    return sorted(p.stem for p in MECHS.glob("*.json") if p.stem != BASELINE.stem)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", default=str(BASELINE))
    parser.add_argument("--ledger", default=str(LEDGER))
    parser.add_argument("--json", action="store_true", help="emit the result as JSON")
    parser.add_argument("--update", action="store_true", help="accept current state as baseline")
    parser.add_argument("--note", default="", help="why the baseline changed (required for --update)")
    parser.add_argument(
        "--record",
        default="",
        help="append this run's verdict rows to the ledger under the named editable surface",
    )
    args = parser.parse_args(argv)

    if args.update:
        names = _mechanism_names()
        now = {name: score(name) for name in names}
        err = update_baseline(now, args.note, args.baseline, args.ledger)
        if err:
            print(err)
            return 1
        print(f"baseline written: {args.baseline} ({len(names)} mechanisms)")
        return 0

    base_path = Path(args.baseline)
    if not base_path.exists():
        err = f"refuse: no baseline at {args.baseline}; record one with --update --note after a keep"
        if args.json:
            print(json.dumps({"ok": False, "error": err, "verdict": "revert",
                              "verdict_reason": err, "failures": [], "mechanisms": {},
                              "debt": [], "improvements": [], "metrics_digest": ""}))
        else:
            print(err)
        return 1
    try:
        base = json.loads(base_path.read_text())
    except Exception as exc:  # noqa: BLE001
        print(f"refuse: baseline unreadable: {exc}")
        return 1
    err = _check_contract(base) or _check_provenance(base, args.ledger)
    if err:
        if args.json:
            print(json.dumps({"ok": False, "error": err, "verdict": "revert",
                              "verdict_reason": err, "failures": [], "mechanisms": {},
                              "debt": [], "improvements": [], "metrics_digest": ""}))
        else:
            print(err)
        return 1

    names = sorted(base["mechanisms"])
    start = time.monotonic()
    now: dict[str, dict] = {}
    for name in names:
        if time.monotonic() - start > BUDGET_S:
            break
        now[name] = score(name)
    elapsed = time.monotonic() - start
    result = evaluate(base, now, elapsed_s=elapsed, expected_names=names)
    if args.record:
        append_ledger(args.ledger, result, args.record)
    if args.json:
        print(json.dumps(result, indent=2, sort_keys=True))
    else:
        _print_report(result)
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
