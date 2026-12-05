@echo off
REM Az automata tesztek futtatasa: Node-tesztek + bongeszos tesztoldal.
setlocal
where node >/dev/null 2>nul
if errorlevel 1 (
  echo [HIBA] A Node.js nincs telepitve. Telepitsd: https://nodejs.org
  pause
  exit /b 1
)
cd /d "%~dp0..\MeetingNotes_HTML5"
echo === Node-tesztek (node --test) ===
node --test
echo.
echo === Bongeszos tesztoldal megnyitasa (tests\compare.test.html) ===
start "" "%CD%\tests\compare.test.html"
pause
