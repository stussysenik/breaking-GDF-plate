#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
UV="${UV:-uv}"
PYTHON="${PYTHON:-python3}"
VENV="${VENV:-.venv}"
"$UV" venv "$VENV" --python "$PYTHON"
"$UV" pip install --python "$VENV/bin/python" -e "packages/bf[dev]"
