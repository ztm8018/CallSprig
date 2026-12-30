@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0speech\setup.ps1"
pause
