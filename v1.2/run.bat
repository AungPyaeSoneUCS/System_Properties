@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   System-Probe v1.2 (Next.js) - Launching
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

echo [2/2] Starting Next.js dev server at http://localhost:3000/ ...
echo       Press Ctrl+C to stop.
echo.
start "" /b cmd /c "timeout /t 6 /nobreak >nul && start "" http://localhost:3000" >nul 2>nul
call npm run dev
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] Dev server exited with code %EXIT_CODE%.
  pause
)
exit /b %EXIT_CODE%
