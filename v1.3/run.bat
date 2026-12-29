@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   System-Probe v1.4 (Python PWA) - Launching
echo ============================================
echo.

where python >nul 2>nul
if not errorlevel 1 (
  set "PY_CMD=python"
  goto :ready
)
where py >nul 2>nul
if errorlevel 1 goto :no_python
set "PY_CMD=py -3"
goto :ready

:no_python
echo [ERROR] Python 3 is not installed or not on PATH.
echo         Download it from https://www.python.org/ and re-run this file.
echo.
pause
exit /b 1

:ready
echo [1/2] Python found.
echo [2/2] Starting local server at http://127.0.0.1:8000/ ...
echo       Press Ctrl+C to stop.
echo.
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start "" http://127.0.0.1:8000/" >nul 2>nul
%PY_CMD% app.py
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] Server exited with code %EXIT_CODE%.
  pause
)
exit /b %EXIT_CODE%
