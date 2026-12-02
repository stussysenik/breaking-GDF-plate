#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${PORT:-8765}"
HOST="${HOST:-127.0.0.1}"
PYTHONPATH_EXTRA="${PYTHONPATH_EXTRA:-/home/senik/.local/aider-venv/lib/python3.12/site-packages:$ROOT/packages/bf/src}"
export PYTHONPATH="$PYTHONPATH_EXTRA${PYTHONPATH:+:$PYTHONPATH}"

exec python3 -m bf serve --host "$HOST" --port "$PORT" --dir apps/web
