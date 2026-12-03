@echo off
title G-C-G-MCP Studio
cd /d "%~dp0"

echo ==================================================
echo   G-C-G-MCP Studio (Gemini / Claude / GPT)
echo ==================================================
echo.

if not exist "node_modules" call npm install
call npm run build
if errorlevel 1 (
  echo [ERROR] Build failed. Check the message above.
  pause
  exit /b 1
)

echo Starting web server at http://127.0.0.1:3333 ...
echo Keep this window open while using the dashboard.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:3333"
node dist/cli.js web
pause
