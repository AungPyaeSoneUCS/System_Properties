#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "============================================"
echo "  System-Probe v1.4 (Python) - Launching"
echo "============================================"
echo

if command -v python3 >/dev/null 2>&1; then
  PY_CMD="python3"
elif command -v python >/dev/null 2>&1; then
  PY_CMD="python"
else
  echo "[ERROR] Python 3 is not installed or not on PATH."
  echo "        Download it from https://www.python.org/ and re-run this script."
  exit 1
fi

echo "[1/2] Python found."
echo "[2/2] Starting local server at http://127.0.0.1:8000/ ..."
echo "      Press Ctrl+C to stop."
echo

(
  sleep 2
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open http://127.0.0.1:8000/
  elif command -v open >/dev/null 2>&1; then
    open http://127.0.0.1:8000/
  fi
) >/dev/null 2>&1 &

exec "$PY_CMD" app.py
