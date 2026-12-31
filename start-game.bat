@echo off
chcp 65001 >nul
title CARO GAME - Gomoku
cd /d "%~dp0"

set "PORTABLE_NODE=%LOCALAPPDATA%\Programs\nodejs\node-v26.15.1-win-x64"
if exist "%PORTABLE_NODE%\node.exe" set "PATH=%PORTABLE_NODE%;%PATH%"

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] Khong tim thay Node.js tren may.
  echo Vui long cai dat Node.js LTS tu https://nodejs.org/
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Dang cai dat thu vien...
  call npm.cmd install
  if errorlevel 1 (
    echo [LOI] Cai dat thu vien that bai.
    echo.
    pause
    exit /b 1
  )
)

echo [2/3] Dang build CARO GAME...
call npm.cmd run build
if errorlevel 1 (
  echo [LOI] Build that bai. Vui long kiem tra thong bao o tren.
  echo.
  pause
  exit /b 1
)

echo [3/3] Dang mo server va trinh duyet tai http://127.0.0.1:4173/ ...
echo.
echo ========================================================
echo   GIU CUA SO NAY MO TRONG KHI CHOI GAME.
echo   Dong cua so nay (hoac nhan Ctrl + C) de dung server.
echo ========================================================
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:4173/"
call npm.cmd run preview -- --port 4173 --strictPort --host 127.0.0.1

echo.
pause
