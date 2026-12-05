@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp005_API_BEALLITAS.ps1"
echo.
echo Ezt az ablakot bezarhatod.
pause
