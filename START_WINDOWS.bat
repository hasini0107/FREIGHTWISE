@echo off
setlocal EnableExtensions
title FREIGHTWISE Setup
cd /d "%~dp0"

echo ======================================
echo  FREIGHTWISE - Startup (Windows)
echo ======================================
echo Folder: %CD%
echo.

REM ---- 1. Find a working Python (ignores the Microsoft Store stub) ----
set "PY="
set "PYARGS="
python -c "import sys" >nul 2>&1
if not errorlevel 1 set "PY=python"
if defined PY goto havepython
py -3 -c "import sys" >nul 2>&1
if errorlevel 1 goto nopython
set "PY=py"
set "PYARGS=-3"
:havepython
echo [1/4] Python found:
"%PY%" %PYARGS% --version
echo.

REM ---- 2. Virtual environment (falls back to system Python) ----
echo [2/4] Preparing Python environment...
if exist "%~dp0venv\Scripts\python.exe" goto usevenv
"%PY%" %PYARGS% -m venv "%~dp0venv" >nul 2>&1
:usevenv
if not exist "%~dp0venv\Scripts\python.exe" goto novenv
set "PY=%~dp0venv\Scripts\python.exe"
set "PYARGS="
echo Using virtual environment.
goto afterenv
:novenv
echo Could not create a virtual environment - using system Python instead.
:afterenv
echo.

REM ---- 3. Install packages ----
echo [3/4] Installing Python packages (first run takes a few minutes)...
"%PY%" %PYARGS% -m pip install --upgrade pip >nul 2>&1
"%PY%" %PYARGS% -m pip install -r "%~dp0backend\requirements.txt"
if errorlevel 1 goto pipfail
echo.

REM ---- 4. Build data + train models for THIS computer ----
echo [4/4] Preparing data and training models (about 1 minute the first time)...
cd /d "%~dp0backend"
"%PY%" %PYARGS% setup.py --missing-only
if errorlevel 1 goto setupfail
echo.

echo Starting FREIGHTWISE backend (port 5000)...
start "FREIGHTWISE Backend" cmd /k call "%~dp0run_backend.bat"

REM ---- 5. Frontend dev server on port 3000 ----
where node >nul 2>&1
if errorlevel 1 goto nonode
echo Starting FREIGHTWISE frontend (port 3000)...
start "FREIGHTWISE Frontend" cmd /k call "%~dp0run_frontend.bat"
timeout /t 15 /nobreak >nul
start "" http://localhost:3000

echo.
echo ======================================
echo  FREIGHTWISE is running:
echo    Frontend : http://localhost:3000   (open this one)
echo    Backend  : http://localhost:5000   (API status)
echo    Health   : http://localhost:5000/health
echo  Two windows (Backend and Frontend) must stay open.
echo  Close them to stop the app.
echo ======================================
echo.
pause
exit /b 0

:nonode
echo ERROR: Node.js was not found, so the frontend on port 3000 cannot start.
echo Install Node.js 20.19 or newer (22 LTS recommended) from https://nodejs.org/ and run this again.
echo The backend is already running at http://localhost:5000
echo.
pause
exit /b 1

:nopython
echo ERROR: Python was not found.
echo Install Python 3.10 or newer from https://www.python.org/downloads/
echo and tick "Add python.exe to PATH" in the installer, then run this again.
echo.
pause
exit /b 1

:pipfail
echo.
echo ERROR: Installing Python packages failed. Read the messages above.
echo Common fixes: check your internet connection; use Python 3.10 - 3.13;
echo move this folder to a short path such as C:\FreightWise.
echo.
pause
exit /b 1

:setupfail
echo.
echo ERROR: Data/model setup failed. Read the messages above.
echo.
pause
exit /b 1
