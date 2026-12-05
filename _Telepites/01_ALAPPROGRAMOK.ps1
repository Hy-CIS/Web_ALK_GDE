# Python 3.12, Ollama, .NET 10 SDK es Git telepitese winget-tel.
$ErrorActionPreference = 'Continue'
$log = Join-Path $PSScriptRoot '01_eredmeny.txt'
Start-Transcript -Path $log -Force | Out-Null
$pkgs = @(
  @{ id='Python.Python.3.12';      nev='Python 3.12' },
  @{ id='Ollama.Ollama';           nev='Ollama' },
  @{ id='Microsoft.DotNet.SDK.10'; nev='.NET 10 SDK' },
  @{ id='Git.Git';                 nev='Git' }
)
foreach ($p in $pkgs) {
  Write-Host ''
  Write-Host ('==== ' + $p.nev + ' (' + $p.id + ')') -ForegroundColor Cyan
  $listed = winget list --id $p.id -e --accept-source-agreements 2>$null | Out-String
  if ($listed -match [regex]::Escape($p.id)) { Write-Host '[OK] Mar telepitve.'; continue }
  winget install --id $p.id -e --silent --accept-package-agreements --accept-source-agreements
  Write-Host ('winget kilepesi kod: ' + $LASTEXITCODE)
}
Write-Host ''
Write-Host '==== Ellenorzes (uj ablakban a PATH frissul, ezert itt kozvetlen utvonalakat is nezunk)'
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
foreach ($c in 'py','python','ollama','dotnet','git') { $cmd = Get-Command $c -ErrorAction SilentlyContinue; Write-Host ("{0,-8} {1}" -f $c, $(if ($cmd) { $cmd.Source } else { 'NINCS' })) }
try { Write-Host ('py -3.12: ' + (& py -3.12 --version 2>&1)) } catch {}
try { Write-Host ('dotnet SDK-k: ' + ((& dotnet --list-sdks 2>&1) -join ' | ')) } catch {}
try { Write-Host ('ollama: ' + (& ollama --version 2>&1)) } catch {}
Stop-Transcript | Out-Null
