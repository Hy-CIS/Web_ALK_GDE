@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp002_QWEN_MODELL.ps1"
echo.
echo Kesz. Ezt az ablakot bezarhatod.
pause
