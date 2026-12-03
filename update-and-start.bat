@echo off
title G-C-G-MCP Studio (Update and Start)
cd /d "%~dp0"

echo ==================================================
echo   G-C-G-MCP Studio - Update and Start
echo ==================================================
echo.

echo [1/3] Pulling latest code from GitHub...
git pull

echo [2/3] Installing dependencies and building...
call npm install
call npm run build
if errorlevel 1 (
  echo [ERROR] Build failed. Check the message above.
  pause
  exit /b 1
)

echo [3/3] Starting web server at http://127.0.0.1:3333 ...
echo Keep this window open while using the dashboard.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:3333"
node dist/cli.js web
pause
