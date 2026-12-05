# Egy kattintasos inditas: Ollama -> OmegaAI -> MeetingNotesAPI -> W04 weboldal -> Edge.
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
$web  = Join-Path $root 'Beadando_W04_Webes\MeetingNotes_HTML5'
function Wait-Url($url, $name, $sec) {
  Write-Host ("Varakozas: {0} ..." -f $name) -NoNewline
  for ($i = 0; $i -lt $sec; $i += 2) {
    try { Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2 | Out-Null; Write-Host ' [OK]' -ForegroundColor Green; return $true }
    catch { if ($_.Exception.Response) { Write-Host ' [OK]' -ForegroundColor Green; return $true } }
    Start-Sleep -Seconds 2; Write-Host '.' -NoNewline
  }
  Write-Host ' [NEM VALASZOL]' -ForegroundColor Red; return $false
}
function Test-Port($port) { [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) }

Write-Host '=== 1/4 Ollama' -ForegroundColor Cyan
if (-not (Test-Port 11434)) {
  $app = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama app.exe'
  if (Test-Path $app) { Start-Process $app } else { Write-Host 'Ollama nem talalhato!' -ForegroundColor Red }
}
Wait-Url 'http://127.0.0.1:11434/api/tags' 'Ollama' 60 | Out-Null

Write-Host '=== 2/4 OmegaAI (kulon ablak)' -ForegroundColor Cyan
if (-not (Test-Port 8768)) { Start-Process cmd.exe -ArgumentList '/k', ('"' + (Join-Path $PSScriptRoot '04_OMEGAAI_INDITAS.bat') + '"') }
Wait-Url 'http://127.0.0.1:8768/health/live' 'OmegaAI' 180 | Out-Null

Write-Host '=== 3/4 MeetingNotesAPI (kulon ablak)' -ForegroundColor Cyan
if (-not (Test-Port 5200)) { Start-Process cmd.exe -ArgumentList '/k', ('"' + (Join-Path $PSScriptRoot '06_API_INDITAS.bat') + '"') }
Wait-Url 'http://localhost:5200/api/health/live' 'MeetingNotesAPI' 180 | Out-Null

Write-Host '=== 4/4 W04 weboldal (kulon ablak)' -ForegroundColor Cyan
if (Test-Port 5500) { Write-Host 'Az 5500-as porton mar fut egy weboldal. Ha az az EREDETI, zard be azt az ablakot, es inditsd ujra ezt a fajlt.' -ForegroundColor Yellow }
else { Start-Process cmd.exe -ArgumentList '/k', ('"' + (Join-Path $web 'START_HTML5.bat') + '"') }
Wait-Url 'http://localhost:5500/' 'Weboldal' 30 | Out-Null

Write-Host ''
Write-Host 'Edge megnyitasa: http://localhost:5500  (ha regi kepet latsz: Ctrl+F5)' -ForegroundColor Green
Start-Process 'msedge.exe' 'http://localhost:5500/'
Write-Host 'A harom kulon ablakot hagyd nyitva, amig a rendszert hasznalod.'
