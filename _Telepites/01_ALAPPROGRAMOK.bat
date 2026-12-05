@echo off
chcp 65001 >nul
echo Alapprogramok telepitese. Ha a Windows engedelyt ker (UAC), kattints az Igen gombra.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp001_ALAPPROGRAMOK.ps1"
echo.
echo Kesz. Ezt az ablakot bezarhatod.
pause
