@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

echo Vespera Quill in-place updater
echo User data in library\, compendium-art\, public\compendium-art\, .env files, and local app storage is preserved.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org and run update.bat again.
  exit /b 1
)

set "TARGET=%CD%"
set "SOURCE=%~1"
if "%SOURCE%"=="" set "SOURCE=%TARGET%"

if exist "%TARGET%\.git" (
  echo Git checkout detected. Pulling the latest commits...
  git -C "%TARGET%" pull --ff-only
  if errorlevel 1 (
    echo git pull failed. Fix the git error, then run update.bat again.
    exit /b 1
  )
) else (
  echo No .git folder. Using zip-overlay update.
  if /I not "%SOURCE%"=="%TARGET%" (
    echo Overlaying files from "%SOURCE%" into "%TARGET%"...
    robocopy "%SOURCE%" "%TARGET%" /E /XD library compendium-art public\compendium-art node_modules dist .git /XF .env .env.local .env.production .env.development .vq-package-version >nul
    if errorlevel 8 (
      echo Overlay copy failed.
      exit /b 1
    )
  ) else (
    echo Place the new release files in this folder, or run:
    echo   update.bat C:\path\to\new-vespera-quill
    echo Existing library, art, .env files, and settings folders will be kept.
  )
)

if not exist "%TARGET%\library\characters" mkdir "%TARGET%\library\characters"
if not exist "%TARGET%\library\personas" mkdir "%TARGET%\library\personas"
if not exist "%TARGET%\library\images" mkdir "%TARGET%\library\images"
if not exist "%TARGET%\compendium-art" mkdir "%TARGET%\compendium-art"
if not exist "%TARGET%\public\compendium-art" mkdir "%TARGET%\public\compendium-art"

set "NEED_INSTALL=0"
if not exist "%TARGET%\node_modules" set "NEED_INSTALL=1"
if exist "%TARGET%\package.json" (
  node -e "const fs=require('fs'); const pkg=JSON.parse(fs.readFileSync('package.json','utf8')); const stamp='.vq-package-version'; const prev=fs.existsSync(stamp)?fs.readFileSync(stamp,'utf8').trim():''; if(prev!==pkg.version) process.exit(2); process.exit(0)"
  if errorlevel 2 set "NEED_INSTALL=1"
)

if "%NEED_INSTALL%"=="1" (
  echo package.json changed or dependencies are missing. Running npm install...
  call npm install
  if errorlevel 1 exit /b 1
)

echo Rebuilding Vespera Quill...
call npm run build
if errorlevel 1 exit /b 1

for /f "delims=" %%V in ('node -e "console.log(JSON.parse(require('fs').readFileSync('package.json','utf8')).version)"') do set "VERSION=%%V"
echo Installed version: %VERSION%
node -e "const fs=require('fs'); fs.writeFileSync('.vq-package-version', JSON.parse(fs.readFileSync('package.json','utf8')).version)"
node -e "const fs=require('fs'); const pkg=JSON.parse(fs.readFileSync('package.json','utf8')).version; const shown=fs.readFileSync('src/version.ts','utf8'); if(!shown.includes('pkg.version') && !shown.includes(pkg)) process.exit(2)"
if errorlevel 2 (
  echo Warning: in-app version source may not match package.json %VERSION%.
)
echo Update complete. Launch with start-windows.bat and confirm the header shows v%VERSION%.
endlocal
