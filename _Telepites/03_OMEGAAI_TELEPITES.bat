@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp003_OMEGAAI_TELEPITES.ps1"
echo.
echo Kesz. Ezt az ablakot bezarhatod.
pause
