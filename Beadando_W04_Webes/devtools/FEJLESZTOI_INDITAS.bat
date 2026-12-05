@echo off
REM Fejlesztoi inditas Windowson: fejlesztoi teszt-API (mock) + W04 webkliens.
REM NEM a valodi rendszer, NEM valodi AI-kimenet. Csak Node.js kell hozza.
setlocal
cd /d "%~dp0"
where node >/dev/null 2>nul
if errorlevel 1 (
  echo [HIBA] A Node.js nincs telepitve. Telepitsd: https://nodejs.org  ^(LTS valtozat^), majd inditsd ujra ezt a fajlt.
  pause
  exit /b 1
)
echo Fejlesztoi teszt-API inditasa: http://localhost:5200
start "MeetingNotes teszt-API (mock)" cmd /k node "%~dp0mock-api\server.js"
echo W04 webkliens inditasa: http://localhost:5500
start "MeetingNotes W04 weboldal" cmd /k node "%~dp0mock-api\static.js" "%~dp0..\MeetingNotes_HTML5" 5500
timeout /t 3 /nobreak >nul
start "" "http://localhost:5500/"
echo.
echo Bejelentkezes a teszt-API-ban:  teszt.a@example.com  /  Teszt1234!
echo Masodik tesztfelhasznalo:       teszt.b@example.com  /  Teszt1234!
echo A ket "MeetingNotes" ablak bezarasaval allnak le a szerverek.
pause
