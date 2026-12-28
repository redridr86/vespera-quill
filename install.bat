@echo off
setlocal
cd /d %~dp0

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org and run install.bat again.
  exit /b 1
)

echo Installing Vespera Quill dependencies...
call npm install
if errorlevel 1 exit /b 1

if not exist library\characters mkdir library\characters
if not exist library\personas mkdir library\personas
if not exist library\images mkdir library\images
if not exist library\backgrounds mkdir library\backgrounds
if not exist library\maps mkdir library\maps
if not exist library\embeddings mkdir library\embeddings
if not exist compendium-art mkdir compendium-art

echo Checking for a prebuilt compendium art pack...
node scripts\download-compendium-art.mjs
if errorlevel 1 (
  echo Optional art pack download failed. Continuing without preinstalled illustrations.
)

echo Building Vespera Quill v0.1.1...
call npm run build
if errorlevel 1 exit /b 1

echo.
echo Install complete. Launch with start-windows.bat
echo To generate NovelAI art later, run generate-compendium-art.bat
endlocal
