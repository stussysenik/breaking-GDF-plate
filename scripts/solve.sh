#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PYTHONPATH_EXTRA="${PYTHONPATH_EXTRA:-$ROOT/packages/bf/src}"
export PYTHONPATH="$PYTHONPATH_EXTRA${PYTHONPATH:+:$PYTHONPATH}"
exec "${PYTHON:-python3}" -m bf web --out apps/web/records.json "$@"
