@echo off
chcp 65001 >nul
title G-C-G-MCP Studio (Update & Start)
cd /d "%~dp0"

echo ==================================================
echo   G-C-G-MCP Studio — 최신 업데이트 후 실행
echo ==================================================
echo.

echo [1/3] GitHub 최신 코드 받는 중 (git pull)...
git pull
if errorlevel 1 (
  echo ⚠️ git pull 중 문제가 발생했습니다. 기존 코드로 계속 진행합니다.
)

echo.
echo [2/3] 의존성 확인 및 빌드 중...
call npm install
call npm run build
if errorlevel 1 (
  echo ❌ 빌드 실패! 위 오류 메시지를 확인해 주세요.
  pause
  exit /b 1
)

echo.
echo [3/3] 웹 대시보드 실행 중...
echo 🌐 잠시 후 브라우저가 자동으로 열립니다 (http://127.0.0.1:3333)
echo 💡 사용하시는 동안 이 창을 닫지 마세요.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:3333"
node dist/cli.js web
pause
