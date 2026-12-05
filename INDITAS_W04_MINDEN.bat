@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0_Telepites\MINDENT_INDIT.ps1"
echo.
echo Ezt az ablakot bezarhatod.
pause
