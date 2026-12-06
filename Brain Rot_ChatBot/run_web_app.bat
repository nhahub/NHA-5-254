@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ==================================================
echo   BrainRot AI Web App - Windows Launcher
echo ==================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js 20+ was not found on PATH.
    echo Install Node.js LTS from https://nodejs.org/ and restart your terminal.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/3] Installing npm packages...
    call npm install --legacy-peer-deps
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
    ) else (
        > ".env" echo GEMINI_API_KEY="MY_GEMINI_API_KEY"
    )
    echo [ACTION REQUIRED] A ".env" file was created.
    echo Replace MY_GEMINI_API_KEY with your Google AI Studio API key ^(AIza...^), save, and close Notepad.
    notepad ".env"
)

findstr /C:"MY_GEMINI_API_KEY" ".env" >nul 2>&1
if %errorlevel%==0 (
    echo [ACTION REQUIRED] Please put your real Gemini API key inside ".env", save, and close Notepad.
    notepad ".env"
)

echo [2/3] Starting BrainRot AI Web App on http://localhost:3000 ...
start "" http://localhost:3000
call npm run dev
if errorlevel 1 (
    echo.
    echo [ERROR] Server stopped with an error.
    pause
)
