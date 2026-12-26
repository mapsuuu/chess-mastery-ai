@echo off
title Chess Mastery AI
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Chess Mastery AI needs Node.js 22 or newer. Get it free from https://nodejs.org and start this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First start: getting the parts of the app. This needs the internet once.
  call npm install || (pause & exit /b 1)
)
if not exist dist\index.html (
  echo Preparing the app...
  call npm run build || (pause & exit /b 1)
)
echo.
echo Chess Mastery AI is running at http://localhost:4310
echo Keep this window open while you play. Close it to stop.
echo.
start "" http://localhost:4310
node server\index.mjs
pause
