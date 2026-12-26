@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   System-Probe - Launching Diagnostic UI
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH.
  echo         Download it from https://nodejs.org/ and re-run this file.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm is not available. Please reinstall Node.js.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/2] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    echo.
    pause
    exit /b 1
  )
) else (
  echo [1/2] Dependencies already installed.
)

echo [2/2] Starting dev server at http://localhost:4200/ ...
echo       Press Ctrl+C to stop.
echo.
call npm start -- --open
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] Dev server exited with code %EXIT_CODE%.
  pause
)
exit /b %EXIT_CODE%
