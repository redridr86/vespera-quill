@echo off
setlocal
cd /d %~dp0

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Run install.bat after installing Node.js.
  exit /b 1
)

if not exist library\characters mkdir library\characters
if not exist library\personas mkdir library\personas
if not exist library\images mkdir library\images

if not exist dist\index.html (
  echo dist\ is missing. Running install.bat first...
  call install.bat
  if errorlevel 1 exit /b 1
)

echo Starting Vespera Quill at http://127.0.0.1:4173
start "" http://127.0.0.1:4173
node scripts\server.mjs
endlocal
