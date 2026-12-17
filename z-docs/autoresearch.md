# Autoresearch loop

One candidate at a time against a frozen baseline. The loop can only accept a
change the benchmark proves better or equal; it can never accept one by
weakening the benchmark.

## The run

```sh
scripts/autoresearch_run.sh <editable-surface> [--revert-on-fail]
python3 scripts/benchmark_powermoves.py            # bare check, no ledger row
python3 scripts/benchmark_powermoves.py --update --note "<why>"   # after a keep
```

- The declared surface is the only path the candidate may edit. The wrapper
  refuses a run when `git diff --name-only` or untracked files fall outside it,
  naming each stray file. `data/mechanisms/benchmark-baseline.json` and
  `data/mechanisms/results.tsv` belong to the harness, never to a candidate.
- Budget: 180 s for the full seven-mechanism suite (measured ~44 s). A run past
  the budget is `incomplete`, never `keep`.
- Every run appends one ledger row per mechanism to
  `data/mechanisms/results.tsv` (append-only; the wrapper does this via
  `--record`).

## Harness version

`harness_version` (in `data/mechanisms/benchmark-baseline.json` under
`contract`) covers the scorer code, the metric definitions, the threshold
table, the tolerance and the budget. Bump it only with
`--update --note "<justification>"` and a re-recorded baseline. The scorer
refuses any run whose frozen contract differs from the code: a threshold
change without a version bump is contract drift, not a candidate result.

Thresholds live in `METRICS` in `scripts/benchmark_powermoves.py`: seam pose
1 mm, seam velocity 500 mm/s (windmill 700, swipe 800), joint step 120 mm,
bone 2 mm, surface -5 mm, trunk 0 mm, reach 2 mm, pulled frames 0, unsupported
frames 0, friction 1.2.

## Verdicts

- `keep` only when all seven mechanisms pass with no regression beyond
  tolerance (abs 0.5 + 1 % of baseline) and the run is complete.
- `revert` on any failure: threshold breach, regression past tolerance,
  generation refusal, `NaN`/infinite metric, or a mechanism not scored.
- The baseline JSON is rewritten only on `keep`; a `revert` leaves it
  untouched. The wrapper records the row, and `--revert-on-fail` discards the
  candidate with `git checkout -- <surface>` (opt-in: it destroys the edit).
- Debt: a metric already over its hard cap in the baseline is carried in the
  `debt` list on every run and may only shrink. A candidate that hides debt
  fails. Never loosen a gate threshold to make a test pass; fix the motion.

## Findings obligation

Every run writes its evidence to disk before its verdict is trusted:

- `JOURNAL.md`: harness version, editable surface, per-mechanism numbers,
  verdict. Append-only; stage only your own lines (`git add -p`), check
  `git status` first, verify with `git show HEAD -- JOURNAL.md`.
- `LEARNING.md`: open questions and settled facts as an append-only block
  (date, topic, holes, evidence, foundations).

## Baseline (harness v1, ledger row 8, digest `f9569238d238b039`)

| mechanism | seam_pose_mm | seam_vel_mm_s | joint_step_mm | bone_dev_mm | surface_min_mm | trunk_min_mm | reach_mm | pulled_frames | unsupported_frames | mu_req |
|---|---|---|---|---|---|---|---|---|---|---|
| airflare | 0.0 | 144.78 | 86.58 | 0.0 | 0.0 | 17.9 | 0.0 | 0.0 | 37.0 | 1.054 |
| backspin | 0.0 | 84.11 | 91.13 | 0.0 | 4.0 | 129.2 | 0.0 | 0.0 | 0.0 | 0.95 |
| flare | 0.0 | 193.07 | 92.86 | 0.0 | 0.0 | 27.1 | 0.0 | 0.0 | 0.0 | 1.361 |
| halo | 0.0 | 18.47 | 105.98 | 0.0 | 0.0 | 120.4 | 0.0 | 0.0 | 60.0 | 0.969 |
| headspin | 0.0 | 120.17 | 89.2 | 0.0 | 0.0 | 96.8 | 0.0 | 0.0 | 80.0 | 0.37 |
| swipe | 0.0 | 763.17 | 118.47 | 0.0 | 0.0 | 208.5 | 0.0 | 0.0 | 52.0 | 1.703 |
| windmill | 0.0 | 680.16 | 97.67 | 0.0 | -0.0 | 17.4 | 0.0 | 112.0 | 24.0 | 57.521 |

Debt carried by this baseline (9 rows): unsupported frames on airflare 37,
halo 60, headspin 80, swipe 52, windmill 24; mu over 1.2 on flare 1.361,
swipe 1.703, windmill 57.521; windmill pulled frames 112. Gate 1 fails on all
seven mechanisms; the baseline records that honestly instead of passing it.

## Candidate queue

1. Windmill support defects: `fz` min -943.8 N frame 134, `mu` 57.5 on 7.1 N
   frame 106, 112 pulled frames (`powermove-support-dynamics`).
2. Unsupported frames: airflare 37, halo 60, headspin 80, swipe 52.
3. 16 keys/rev cadence (32 was rejected: seam 680 -> 2504 mm/s).
4. Seam equalisation `TAU` (25 kept; 40 overshoots to 2554.8).
5. Reference retarget and mechanism signature match
   (`powermove-retarget-mechanism-match`).

Each candidate starts from a named number in this table and ends with the
ledger row that proves its verdict.
