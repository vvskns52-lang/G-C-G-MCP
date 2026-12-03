@echo off
chcp 65001 >nul
title G-C-G-MCP Studio
cd /d "%~dp0"

echo ==================================================
echo   G-C-G-MCP Studio (Gemini · Claude · GPT)
echo ==================================================
echo.

if not exist "node_modules" (
  echo [1/2] 의존성 설치 중...
  call npm install
  if errorlevel 1 (
    echo ❌ npm install 실패! Node.js가 설치되어 있는지 확인해 주세요.
    pause
    exit /b 1
  )
)

if not exist "dist\cli.js" (
  echo [2/2] 프로젝트 빌드 중...
  call npm run build
  if errorlevel 1 (
    echo ❌ 빌드 실패!
    pause
    exit /b 1
  )
)

echo 🌐 잠시 후 브라우저가 자동으로 열립니다 (http://127.0.0.1:3333)
echo 💡 사용하시는 동안 이 창을 닫지 마세요. 종료하려면 이 창을 닫거나 Ctrl+C를 누르세요.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:3333"
node dist/cli.js web
pause
