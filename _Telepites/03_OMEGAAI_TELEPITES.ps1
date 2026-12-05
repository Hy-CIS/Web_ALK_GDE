# OmegaAI telepitese C:\OmegaAI ala. A Hugging Face tokent rejtett beirassal keri,
# csak ennek a folyamatnak a memoriajaban el, fajlba nem kerul.
$ErrorActionPreference = 'Stop'
$log = Join-Path $PSScriptRoot '03_eredmeny.txt'
Start-Transcript -Path $log -Force | Out-Null
try {
  $src = Join-Path (Split-Path $PSScriptRoot -Parent) 'New content\GDE_MeetingNotes_OmegaAI\GDE_MeetingNotes_OmegaAI\OmegaAI_Install_API'
  $pkg = 'C:\OmegaAI_Csomag\OmegaAI_Install_API'
  if (-not (Test-Path $src)) { throw ('Nem talalom a telepito forrast: ' + $src) }
  Write-Host ('Telepitocsomag masolasa ekezetmentes utvonalra: ' + $pkg) -ForegroundColor Cyan
  New-Item -ItemType Directory -Force -Path $pkg | Out-Null
  robocopy $src $pkg /E /NFL /NDL /NJH /NJS /NP | Out-Null
  $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
  $env:OLLAMA_MODELS = [Environment]::GetEnvironmentVariable('OLLAMA_MODELS','User')

  Write-Host ''
  Write-Host '=== 1. lepes: CHECK (csak ellenorzes)' -ForegroundColor Cyan
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $pkg 'setup\Install.ps1') -Mode CHECK
  if ($LASTEXITCODE -ne 0) { throw ('CHECK hiba, kod: ' + $LASTEXITCODE) }

  Write-Host ''
  Write-Host '=== 2. lepes: Hugging Face token' -ForegroundColor Cyan
  Write-Host 'Masold be a hf_... tokent, majd Enter. Beiraskor nem latszik semmi, ez igy helyes.'
  $sec = Read-Host -AsSecureString 'HF token'
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  $env:HF_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  if (-not $env:HF_TOKEN.StartsWith('hf_')) { Write-Host '[FIGYELEM] A token nem hf_ elotaggal kezdodik, ellenorizd!' -ForegroundColor Yellow }

  Write-Host ''
  Write-Host '=== 3. lepes: INSTALL (Python csomagok, Whisper es pyannote modellek, tobb GB, sokaig tarthat)' -ForegroundColor Cyan
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $pkg 'setup\Install.ps1') -Mode INSTALL
  $rc = $LASTEXITCODE
  Remove-Item Env:HF_TOKEN -ErrorAction SilentlyContinue
  if ($rc -ne 0) { throw ('INSTALL hiba, kod: ' + $rc) }
  Write-Host '[OK] OmegaAI telepites kesz.' -ForegroundColor Green
  Get-PSDrive C | ForEach-Object { Write-Host ("C: szabad {0:N1} GB" -f ($_.Free/1GB)) }
} catch {
  Remove-Item Env:HF_TOKEN -ErrorAction SilentlyContinue
  Write-Host ('[HIBA] ' + $_.Exception.Message) -ForegroundColor Red
} finally { Stop-Transcript | Out-Null }
