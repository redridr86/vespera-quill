@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

set "NO_PAUSE=0"
if /I "%~1"=="--no-pause" set "NO_PAUSE=1"
if /I "%~2"=="--no-pause" set "NO_PAUSE=1"

echo ==================================================
echo   Vespera Quill In-Place Updater
echo ==================================================
echo Preserves: library\, compendium-art\, public\compendium-art\, .env files, and local settings.
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is required. Install it from https://nodejs.org and run update.bat again.
  goto :fail
)

set "TARGET=%CD%"
set "OLD_VERSION=unknown"
if exist "%TARGET%\package.json" (
  for /f "delims=" %%V in ('node -e "try{console.log(JSON.parse(require('fs').readFileSync('package.json','utf8')).version)}catch{console.log('unknown')}"') do set "OLD_VERSION=%%V"
)
echo Current installed version: v%OLD_VERSION%
echo.

set "SOURCE=%~1"
if /I "%SOURCE%"=="--no-pause" set "SOURCE="

if exist "%TARGET%\.git" (
  echo [1/4] Git checkout detected. Fetching latest main from GitHub...
  git -C "%TARGET%" fetch origin main
  if errorlevel 1 (
    echo [ERROR] git fetch failed. Check your internet connection or git error above.
    goto :fail
  )
  for /f "delims=" %%B in ('git -C "%TARGET%" rev-parse --abbrev-ref HEAD') do set "CUR_BRANCH=%%B"
  if /I not "!CUR_BRANCH!"=="main" (
    echo Switching branch from !CUR_BRANCH! to main...
    git -C "%TARGET%" checkout main
    if errorlevel 1 (
      echo [ERROR] Could not switch to branch main. Commit or stash local changes first.
      goto :fail
    )
  )
  git -C "%TARGET%" pull --ff-only origin main
  if errorlevel 1 (
    echo [ERROR] git pull --ff-only failed. Fix the git error above, then run update.bat again.
    goto :fail
  )
) else (
  if "%SOURCE%"=="" (
    echo [1/4] Downloading latest Vespera Quill from GitHub main...
    set "TMP_DIR=%TEMP%\vespera-quill-update-%RANDOM%"
    set "TMP_ZIP=!TMP_DIR!\main.zip"
    mkdir "!TMP_DIR!" >nul 2>nul
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/redridr86/vespera-quill/archive/refs/heads/main.zip' -OutFile '!TMP_ZIP!'; Expand-Archive -Path '!TMP_ZIP!' -DestinationPath '!TMP_DIR!\extracted' -Force"
    if errorlevel 1 (
      echo [ERROR] Failed to download or extract the latest release from GitHub.
      echo You can also download the zip manually, unzip it, and drag the folder onto update.bat
      echo or run: update.bat C:\path\to\vespera-quill-0.0.5
      if exist "!TMP_DIR!" rmdir /s /q "!TMP_DIR!" >nul 2>nul
      goto :fail
    )
    set "EXTRACTED="
    for /d %%D in ("!TMP_DIR!\extracted\*") do set "EXTRACTED=%%~fD"
    if "!EXTRACTED!"=="" (
      echo [ERROR] Downloaded zip did not contain a project folder.
      if exist "!TMP_DIR!" rmdir /s /q "!TMP_DIR!" >nul 2>nul
      goto :fail
    )
    echo Overlaying updated files into "%TARGET%"...
    robocopy "!EXTRACTED!" "%TARGET%" /E /NFL /NDL /NJH /NJS /NP /XD library compendium-art public\compendium-art node_modules dist .git /XF .env .env.local .env.production .env.development .vq-package-version
    if errorlevel 8 (
      echo [ERROR] File copy failed during update.
      if exist "!TMP_DIR!" rmdir /s /q "!TMP_DIR!" >nul 2>nul
      goto :fail
    )
    rmdir /s /q "!TMP_DIR!" >nul 2>nul
  ) else (
    if not exist "%SOURCE%\package.json" (
      echo [ERROR] "%SOURCE%" does not look like a Vespera Quill folder (missing package.json).
      goto :fail
    )
    echo [1/4] Overlaying files from "%SOURCE%" into "%TARGET%"...
    robocopy "%SOURCE%" "%TARGET%" /E /NFL /NDL /NJH /NJS /NP /XD library compendium-art public\compendium-art node_modules dist .git /XF .env .env.local .env.production .env.development .vq-package-version
    if errorlevel 8 (
      echo [ERROR] File copy failed during update.
      goto :fail
    )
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
  echo [2/4] Dependencies changed or missing. Running npm install...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. See output above.
    goto :fail
  )
) else (
  echo [2/4] Dependencies up to date.
)

echo [3/4] Rebuilding Vespera Quill...
call npm run build
if errorlevel 1 (
  echo [ERROR] npm run build failed. See output above.
  goto :fail
)

echo [4/4] Verifying installed version...
for /f "delims=" %%V in ('node -e "console.log(JSON.parse(require('fs').readFileSync('package.json','utf8')).version)"') do set "VERSION=%%V"
node -e "const fs=require('fs'); fs.writeFileSync('.vq-package-version', JSON.parse(require('fs').readFileSync('package.json','utf8')).version)"

echo.
echo ==================================================
echo   Update complete: v%OLD_VERSION% -^> v%VERSION%
echo   Launch with start-windows.bat to run v%VERSION%.
echo ==================================================
echo.
if "%NO_PAUSE%"=="0" pause
endlocal
exit /b 0

:fail
echo.
echo ==================================================
echo   Update did NOT complete. See the error above.
echo ==================================================
echo.
if "%NO_PAUSE%"=="0" pause
endlocal
exit /b 1
