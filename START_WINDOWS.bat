@echo off
setlocal enabledelayedexpansion
REM FREIGHTWISE Startup Script for Windows
REM Python 3.12+ Compatible
REM Automatically sets up and runs the entire system

REM Always operate from the folder this script lives in, no matter
REM where it was double-clicked from (fixes "cd backend" / requirements.txt
REM not found errors when invoked from a different working directory).
cd /d "%~dp0"

echo ======================================
echo FREIGHTWISE - Startup Script (Windows)
echo Python 3.12+ Compatible
echo ======================================
echo.

REM --- Path length guard ---------------------------------------------
REM Python's venv/pip use internal APIs limited to ~260 characters on
REM most Windows installs. Folders opened straight out of a chat app's
REM download/transfer cache (WhatsApp, Telegram, Outlook, etc.) are
REM often nested 150-200+ characters deep before this project's own
REM folders are even added, which silently breaks "python -m venv" and
REM "pip install". Warn early instead of failing deep inside step 3/4
REM with a confusing ensurepip/activate.bat error.
set "HEREPATH=%~dp0"
set "PLEN=0"
for /l %%A in (0,1,300) do (
    if not "!HEREPATH:~%%A,1!"=="" set /a PLEN=%%A+1
)
if !PLEN! GTR 100 (
    echo WARNING: This folder's path is !PLEN! characters long:
    echo   %HEREPATH%
    echo.
    echo Windows/Python often fail silently ^(venv/pip errors^) once the
    echo full path to a file goes past ~200-260 characters. If setup
    echo fails below, close this window, COPY the FREIGHTWISE_FINAL_READY
    echo folder to a short path like C:\FreightWise, and run this script
    echo from there instead.
    echo.
)

REM Check Python
echo [1/5] Checking Python installation...
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python not found!
    echo Please download from: https://www.python.org/downloads/
    echo Make sure to check "Add Python to PATH"
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('python --version') do set PYTHON_VERSION=%%i
echo Found: %PYTHON_VERSION%
echo.

REM Check Node
echo [2/5] Checking Node.js installation...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found!
    echo Please download from: https://nodejs.org/
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
echo Found: Node %NODE_VERSION%
echo.

REM Create virtual environment
echo [3/5] Setting up Python environment...
if exist venv (
    if not exist venv\Scripts\python.exe (
        echo Previous venv is incomplete/broken - removing it...
        rmdir /s /q venv
    )
)
if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

set "USE_VENV=1"
if not exist venv\Scripts\activate.bat (
    set "USE_VENV=0"
)
if not exist venv\Scripts\python.exe (
    set "USE_VENV=0"
)

if "!USE_VENV!"=="1" (
    call venv\Scripts\activate.bat
    if !errorlevel! neq 0 (
        echo WARNING: Could not activate the virtual environment - continuing with the system Python instead.
        set "USE_VENV=0"
    ) else (
        echo Virtual environment activated
    )
) else (
    echo WARNING: Virtual environment setup failed ^(commonly caused by the long-path
    echo issue noted above^). Continuing with the system Python/pip instead - this
    echo still works, it just installs packages globally rather than in a venv.
)
echo.

REM Install dependencies
echo [4/5] Installing dependencies...
if not exist backend\requirements.txt (
    echo ERROR: backend\requirements.txt not found next to this script.
    echo Make sure you kept the full FREIGHTWISE_FINAL_READY folder structure intact.
    pause
    exit /b 1
)
cd backend
python -m pip install --upgrade pip >nul 2>&1
python -m pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo ERROR: Failed to install Python dependencies!
    if !PLEN! GTR 100 (
        echo This is very likely the long-path issue flagged above - copy the
        echo project folder to a short path such as C:\FreightWise and re-run.
    )
    pause
    exit /b 1
)
echo Python dependencies installed
echo.

REM Generate data and train models
echo [5/5] Generating data and training models...
python setup.py --missing-only
if %errorlevel% neq 0 (
    echo ERROR: Failed to setup models!
    pause
    exit /b 1
)
echo Models trained and ready
echo.

REM Start backend
echo Starting FREIGHTWISE backend server...
start "FREIGHTWISE Backend" cmd /k python app.py
timeout /t 3 /nobreak >nul

REM Setup frontend
echo Setting up frontend...
cd /d "%~dp0frontend"
call npm install --silent
echo Frontend dependencies installed

REM Start frontend
echo Starting FREIGHTWISE frontend (React)...
start "FREIGHTWISE Frontend" cmd /k npm run dev

echo.
echo ======================================
echo FREIGHTWISE is starting!
echo.
echo Backend: http://localhost:5000
echo Frontend: http://localhost:3000
echo.
echo Two new windows should have opened for the backend and frontend.
echo Press any key to close this window
echo ======================================
echo.
pause
