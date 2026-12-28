@echo off
setlocal EnableExtensions
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Run install.bat after installing Node.js.
  exit /b 1
)

if not exist "library\characters" mkdir "library\characters"
if not exist "library\personas" mkdir "library\personas"
if not exist "library\images" mkdir "library\images"
if not exist "library\backgrounds" mkdir "library\backgrounds"
if not exist "library\maps" mkdir "library\maps"
if not exist "library\embeddings" mkdir "library\embeddings"
if not exist "compendium-art" mkdir "compendium-art"

if not exist "dist\index.html" (
  echo dist\ is missing. Running install.bat first...
  call install.bat
  if errorlevel 1 exit /b 1
)

if not exist "dist\index.html" (
  echo Build failed: dist\index.html is still missing.
  exit /b 1
)

echo Starting Vespera Quill at http://127.0.0.1:4173
echo Errors will be printed in this window. Copy any "Vespera Quill error" block when reporting issues.
start "" /b node scripts\server.mjs

set /a tries=0
:waitloop
set /a tries+=1
node -e "fetch('http://127.0.0.1:4173/api/library/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >nul 2>nul
if not errorlevel 1 goto ready
if %tries% GEQ 40 (
  echo Server did not become ready on http://127.0.0.1:4173
  exit /b 1
)
timeout /t 1 /nobreak >nul
goto waitloop

:ready
set "OPEN_BROWSER=1"
if exist "library\settings.json" (
  for /f "delims=" %%A in ('node -e "try{const s=JSON.parse(require('fs').readFileSync('library/settings.json','utf8')); console.log(s.openBrowserOnStart===false?'0':'1')}catch{console.log('1')}"') do set "OPEN_BROWSER=%%A"
)
if "%OPEN_BROWSER%"=="1" start "" http://127.0.0.1:4173
if "%OPEN_BROWSER%"=="0" echo Browser auto-open is off. Open http://127.0.0.1:4173 yourself.
echo Vespera Quill is running. Keep this window open.
pause
endlocal
