#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PORT="${PORT:-8765}"
exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory apps/web
