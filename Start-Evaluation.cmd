@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.13 or later from https://nodejs.org/
  pause
  exit /b 1
)
node.exe src/launch.mjs --evaluation
if errorlevel 1 pause
