#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "============================================"
echo "  System-Probe v1.2 (Next.js) - Launching"
echo "============================================"
echo

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] Node.js / npm is not installed or not on PATH."
  echo "        Download it from https://nodejs.org/ and re-run this script."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[1/2] Installing dependencies..."
  npm install
else
  echo "[1/2] Dependencies already installed."
fi

echo "[2/2] Starting Next.js dev server at http://localhost:3000/ ..."
echo "      Press Ctrl+C to stop."
echo

(
  sleep 6
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open http://localhost:3000
  elif command -v open >/dev/null 2>&1; then
    open http://localhost:3000
  fi
) >/dev/null 2>&1 &

exec npm run dev
