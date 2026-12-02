#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
./scripts/setup.sh >/dev/null
PYTHONPATH_EXTRA="${PYTHONPATH_EXTRA:-$ROOT/packages/bf/src}"
export PYTHONPATH="$PYTHONPATH_EXTRA${PYTHONPATH:+:$PYTHONPATH}"
exec "$ROOT/.venv/bin/python" -m bf web --out apps/web/records.json "$@"
