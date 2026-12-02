#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PYTHONPATH_EXTRA="${PYTHONPATH_EXTRA:-/home/senik/.local/aider-venv/lib/python3.12/site-packages:$ROOT/packages/bf/src}"
export PYTHONPATH="$PYTHONPATH_EXTRA${PYTHONPATH:+:$PYTHONPATH}"
if [ -x /home/senik/.local/aider-venv/bin/python ]; then
  exec /home/senik/.local/aider-venv/bin/python -m pytest packages/bf/tests -q "$@"
fi
exec python3 -m pytest packages/bf/tests -q "$@"
