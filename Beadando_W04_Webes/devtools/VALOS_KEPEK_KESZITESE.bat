@echo off
chcp 65001 >nul
REM Kepek a VALODI rendszeren: a gepen levo Edge-et vezerli (Playwright).
setlocal
set "VENV=C:\OmegaAI_Csomag\pw_venv"
if not exist "%VENV%\Scripts\python.exe" (
  echo Elso inditas: Playwright telepitese ^(kb. 1 perc^)...
  py -3.12 -m venv "%VENV%"
  "%VENV%\Scripts\python.exe" -m pip install --quiet playwright==1.48.0
)
"%VENV%\Scripts\python.exe" "%~dp0valos_kepek.py"
echo.
echo Ezt az ablakot bezarhatod.
pause
