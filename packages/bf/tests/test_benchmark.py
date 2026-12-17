"""The benchmark contract must be able to fail.

Each test injects one defect into a copy of the recorded baseline and proves
the evaluator names it. A check that cannot fail certifies nothing.
"""

from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))

import benchmark_powermoves as bench  # noqa: E402

BASELINE_PATH = ROOT / "data/mechanisms/benchmark-baseline.json"
LEDGER_PATH = ROOT / "data/mechanisms/results.tsv"
BASE = json.loads(BASELINE_PATH.read_text())


def _now() -> dict:
    return copy.deepcopy(BASE["mechanisms"])


def _signatures(result: dict) -> str:
    return " | ".join(f["signature"] for f in result["failures"])


def test_the_recorded_baseline_passes_its_own_contract():
    assert bench._check_contract(BASE) is None
    assert bench._check_provenance(BASE, LEDGER_PATH) is None
    result = bench.evaluate(BASE, _now())
    assert result["ok"], result["failures"]
    assert result["verdict"] == "keep"
    # Real debt is carried, never hidden: over-cap metrics stay listed.
    assert result["debt"], "baseline debt vanished without a re-baseline"


def test_a_seam_regression_fails_naming_mechanism_and_frame():
    now = _now()
    row = now["windmill"]
    row["metrics"]["seam_vel_mm_s"] += 10.0
    row["frames_by_metric"] = {"seam_vel_mm_s": 12}
    result = bench.evaluate(BASE, now)
    assert not result["ok"]
    assert result["verdict"] == "revert"
    sig = _signatures(result)
    assert "windmill" in sig and "seam_vel_mm_s" in sig and "frame 12" in sig


def test_a_friction_regression_fails():
    now = _now()
    row = now["windmill"]
    row["metrics"]["mu_req"] = float(row["metrics"]["mu_req"]) + 5.0
    row["frames_by_metric"] = {"mu_req": 106}
    result = bench.evaluate(BASE, now)
    assert not result["ok"]
    assert "mu_req" in _signatures(result)


def test_a_nan_metric_fails():
    now = _now()
    now["flare"]["metrics"]["surface_min_mm"] = float("nan")
    result = bench.evaluate(BASE, now)
    assert not result["ok"]
    assert "non-finite" in _signatures(result)


def test_a_missing_mechanism_fails():
    now = _now()
    del now["halo"]
    result = bench.evaluate(BASE, now, expected_names=sorted(BASE["mechanisms"]))
    assert not result["ok"]
    assert "halo" in _signatures(result)


def test_weakening_a_threshold_without_a_harness_revision_is_refused():
    base = copy.deepcopy(BASE)
    base["contract"]["thresholds"]["joint_step_mm"]["max"] = 999.0
    err = bench._check_contract(base)
    assert err and err.startswith("refuse: threshold changed")


def test_a_hand_edited_baseline_is_refused():
    base = copy.deepcopy(BASE)
    base["mechanisms"]["windmill"]["metrics"]["mu_req"] = 1.0
    err = bench._check_provenance(base, LEDGER_PATH)
    assert err and "without a recorded keep" in err


def test_a_budget_overrun_is_incomplete_not_keep():
    result = bench.evaluate(BASE, _now(), elapsed_s=bench.BUDGET_S + 1.0)
    assert result["incomplete"]
    assert result["verdict"] == "incomplete"
    assert not result["ok"]
