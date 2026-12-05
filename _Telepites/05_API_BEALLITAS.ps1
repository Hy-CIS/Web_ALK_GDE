# MeetingNotesAPI elokeszitese: tiszta masolat (a kiadott csomag private mappaja NELKUL),
# sajat kulcs osszehangolas a helyi OmegaAI-val, forditas, sajat tesztfelhasznalo.
$ErrorActionPreference = 'Stop'
$log = Join-Path $PSScriptRoot '05_eredmeny.txt'
Start-Transcript -Path $log -Force | Out-Null
try {
  $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
  $src = Join-Path (Split-Path $PSScriptRoot -Parent) 'New content\GDE_MeetingNotes_OmegaAI\GDE_MeetingNotes_OmegaAI\MeetingNotesAPI_NET10\MeetingNotesAPI'
  $dst = 'C:\OmegaAI_Csomag\MeetingNotesAPI'
  Write-Host ('API masolasa: ' + $dst) -ForegroundColor Cyan
  robocopy $src $dst /E /NFL /NDL /NJH /NJS /NP /XD private publish bin obj .vs | Out-Null
  $keyFile = 'C:\OmegaAI\config\api-key.txt'
  if (-not (Test-Path $keyFile)) { throw 'Nincs C:\OmegaAI\config\api-key.txt. Elobb az OmegaAI telepitese kell.' }
  $key = [IO.File]::ReadAllText($keyFile).Trim()
  if ($key.Length -lt 40) { throw 'Az OmegaAI kulcs tul rovid.' }
  $priv = Join-Path $dst 'private'
  New-Item -ItemType Directory -Force -Path $priv | Out-Null
  $secret = Join-Path $priv 'meetingnotes.secrets.json'
  $obj = @{ MeetingNotes = @{ OmegaAi = @{ BaseUrl = 'http://127.0.0.1:8768'; ApiKey = $key } } }
  [IO.File]::WriteAllText($secret, ($obj | ConvertTo-Json -Depth 5), (New-Object Text.UTF8Encoding($false)))
  Write-Host '[OK] Az API ugyanazt a kulcsot kapta, mint a helyi OmegaAI (a kulcsot nem irjuk ki).' -ForegroundColor Green
  Write-Host '.NET forditas (elso alkalommal NuGet csomagokat tolt le)...' -ForegroundColor Cyan
  Push-Location $dst
  & dotnet build 'MeetingNotesAPI.csproj' -c Debug --nologo
  $rc = $LASTEXITCODE
  Pop-Location
  if ($rc -ne 0) { throw ('dotnet build hiba: ' + $rc) }
  Write-Host '[OK] Forditas sikeres.' -ForegroundColor Green
  Write-Host ''
  Write-Host '=== Sajat tesztfelhasznalo letrehozasa' -ForegroundColor Cyan
  Write-Host 'Adj meg egy e-mail cimet es egy jelszot (min. 10 karakter, kis- es nagybetu, szam, specialis jel).'
  Write-Host 'Ezzel fogsz a weboldalon bejelentkezni. A jelszot jegyezd fel magadnak.'
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $dst 'scripts\09_UJ_FELHASZNALO.ps1') -ApiDirectory $dst
  if ($LASTEXITCODE -ne 0) { throw ('Felhasznalo letrehozasa sikertelen: ' + $LASTEXITCODE) }
  Write-Host '[OK] Kesz. Kovetkezo: 06_API_INDITAS.bat' -ForegroundColor Green
} catch { Write-Host ('[HIBA] ' + $_.Exception.Message) -ForegroundColor Red }
finally { Stop-Transcript | Out-Null }
