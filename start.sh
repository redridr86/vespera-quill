#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install it from https://nodejs.org and run ./start.sh again."
  exit 1
fi

mkdir -p library/characters library/personas library/images library/backgrounds library/maps library/embeddings compendium-art

if [ ! -f dist/index.html ]; then
  echo "Installing dependencies and building Vespera Quill v0.1.1..."
  npm install
  echo "Checking for a prebuilt compendium art pack..."
  node scripts/download-compendium-art.mjs || echo "Optional art pack download failed. Continuing without preinstalled illustrations."
  npm run build
else
  node scripts/download-compendium-art.mjs || true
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

OPEN_BROWSER=1
if [ -f library/settings.json ]; then
  OPEN_BROWSER=$(node -e "try{const s=JSON.parse(require('fs').readFileSync('library/settings.json','utf8')); console.log(s.openBrowserOnStart===false?'0':'1')}catch{console.log('1')}")
fi
if [ "$OPEN_BROWSER" = "1" ]; then
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://127.0.0.1:4173" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "http://127.0.0.1:4173" >/dev/null 2>&1 || true
  fi
else
  echo "Browser auto-open is off. Open http://127.0.0.1:4173 yourself."
fi

echo "Vespera Quill is running. Errors are printed in this terminal."
wait "$SERVER_PID"
