@echo off
setlocal EnableExtensions
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org and run install.bat first.
  exit /b 1
)

if not exist "node_modules\sharp" (
  echo Installing dependencies so WebP conversion works...
  call npm install
  if errorlevel 1 exit /b 1
)

if not exist "src\data\compendium-prompts.json" (
  echo Prompt pack missing. Building src\data\compendium-prompts.json...
  node scripts\build-compendium-prompts.mjs
  if errorlevel 1 exit /b 1
)

if not exist "compendium-art" mkdir "compendium-art"

echo.
echo Vespera Quill NovelAI compendium art generator
echo Edit src\data\compendium-prompts.json first if you want to change any prompt or style.
echo Existing WebP files are skipped unless you pass --overwrite.
echo.

node scripts\generate-compendium-art.mjs %*
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% NEQ 0 (
  echo Generation finished with errors. Existing images were kept so you can resume.
) else (
  echo Generation finished. Images are in compendium-art\
)
exit /b %EXITCODE%
