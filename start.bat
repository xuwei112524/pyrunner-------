@echo off
title PyRunner AI Studio

echo ============================================
echo      PyRunner AI Studio Launcher
echo ============================================
echo.

REM Check Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Please install Node.js first.
    pause
    exit /b 1
)

REM Start dev server and open browser
echo [INFO] Starting PyRunner AI Studio...
echo.

REM Use cmd /c to run the command and exit
cmd /c "cd /d %~dp0 && npm run dev -- --open"
