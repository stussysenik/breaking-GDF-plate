#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PY="${PY:-$ROOT/.venv/bin/python}"
export PYTHONPATH="$ROOT/packages/bf/src${PYTHONPATH:+:$PYTHONPATH}"
"$PY" -m bf web --out apps/web/records.json
exec "$PY" -m bf serve --host "${HOST:-127.0.0.1}" --port "${PORT:-8765}" --dir apps/web
