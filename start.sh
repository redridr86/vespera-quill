#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install it from https://nodejs.org and run ./start.sh again."
  exit 1
fi

mkdir -p library/characters library/personas library/images

if [ ! -d node_modules ] || [ ! -f dist/index.html ]; then
  echo "Installing dependencies and building Vespera Quill v0.0.2..."
  npm install
  npm run build
fi

echo "Starting Vespera Quill at http://127.0.0.1:4173"
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://127.0.0.1:4173" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open "http://127.0.0.1:4173" >/dev/null 2>&1 || true
fi

node scripts/server.mjs
