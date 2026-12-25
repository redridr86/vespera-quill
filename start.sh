#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install it from https://nodejs.org and run ./start.sh again."
  exit 1
fi

mkdir -p library/characters library/personas library/images

if [ ! -f dist/index.html ]; then
  echo "Installing dependencies and building Vespera Quill v0.0.2..."
  npm install
  npm run build
fi

echo "Starting Vespera Quill at http://127.0.0.1:4173"
node scripts/server.mjs &
SERVER_PID=$!

i=0
while [ "$i" -lt 40 ]; do
  if node -e "fetch('http://127.0.0.1:4173/api/library/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
    break
  fi
  i=$((i + 1))
  sleep 0.25
done

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://127.0.0.1:4173" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open "http://127.0.0.1:4173" >/dev/null 2>&1 || true
fi

echo "Vespera Quill is running. Errors are printed in this terminal."
wait "$SERVER_PID"
