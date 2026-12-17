#!/usr/bin/env bash
# One autoresearch run: declare the editable surface, prove the diff stays in
# it, score against the frozen baseline, record the verdict in the ledger.
#
#   scripts/autoresearch_run.sh <editable-surface> [--revert-on-fail]
#
# The surface is a path prefix (a file, a directory, or a glob-free prefix).
# --revert-on-fail discards the candidate with `git checkout -- <surface>`;
# without it the run only records the revert verdict and prints the command.
set -euo pipefail
cd "$(dirname "$0")/.."

surface=${1:?usage: scripts/autoresearch_run.sh <editable-surface> [--revert-on-fail]}
shift
revert=0
if [[ ${1:-} == --revert-on-fail ]]; then revert=1; fi

# The harness owns its baseline and ledger; they are never candidate edits.
stray=$( { git diff --name-only; git ls-files --others --exclude-standard; } | awk -v s="$surface" '
  /^data\/mechanisms\/(benchmark-baseline\.json|results\.tsv)$/ { next }
  index($0, s) == 1 { next }
  { print }' )
if [[ -n $stray ]]; then
  echo "refuse: edits outside declared surface '${surface}':" >&2
  printf '  %s\n' $stray >&2
  exit 1
fi

set +e
python3 scripts/benchmark_powermoves.py --record "$surface"
code=$?
set -e

if (( code != 0 )); then
  if (( revert )); then
    git checkout -- "$surface"
    echo "reverted: git checkout -- $surface"
  else
    echo "revert with: git checkout -- $surface"
  fi
fi
exit "$code"
