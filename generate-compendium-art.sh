#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install it from https://nodejs.org and run ./start.sh first."
  exit 1
fi

if [ ! -d node_modules/sharp ]; then
  echo "Installing dependencies so WebP conversion works..."
  npm install
fi

if [ ! -f src/data/compendium-prompts.json ]; then
  echo "Prompt pack missing. Building src/data/compendium-prompts.json..."
  node scripts/build-compendium-prompts.mjs
fi

mkdir -p compendium-art

echo
echo "Vespera Quill NovelAI compendium art generator"
echo "Edit src/data/compendium-prompts.json first if you want to change any prompt or style."
echo "Existing WebP files are skipped unless you pass --overwrite."
echo

node scripts/generate-compendium-art.mjs "$@"
