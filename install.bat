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

echo Building Vespera Quill v0.0.2...
call npm run build
if errorlevel 1 exit /b 1

echo.
echo Install complete. Launch with start-windows.bat
endlocal
