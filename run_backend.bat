@echo off
title FREIGHTWISE Backend
if not defined PY (
  if exist "%~dp0venv\Scripts\python.exe" (
    set "PY=%~dp0venv\Scripts\python.exe"
    set "PYARGS="
  ) else (
    python -c "import sys" >nul 2>&1
    if not errorlevel 1 (
      set "PY=python"
      set "PYARGS="
    ) else (
      set "PY=py"
      set "PYARGS=-3"
    )
  )
)
cd /d "%~dp0backend"
set "SERVE_FRONTEND=0"
echo FREIGHTWISE backend API - http://localhost:5000
echo Health check           - http://localhost:5000/health
echo.
"%PY%" %PYARGS% app.py
echo.
echo The backend stopped. Read any error above.
pause
