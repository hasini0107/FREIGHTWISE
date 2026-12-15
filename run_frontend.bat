@echo off
title FREIGHTWISE Frontend
cd /d "%~dp0frontend"
if not exist node_modules (
  echo Installing frontend packages - first run only...
  call npm install
)
echo FREIGHTWISE frontend - http://localhost:3000
echo.
call npm run dev
echo.
echo The frontend stopped. Read any error above.
pause
