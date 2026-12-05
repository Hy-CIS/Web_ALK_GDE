# Qwen3 8B letoltese az Ollamaba, a modelltar a D: meghajton (C: helyhiany miatt).
$ErrorActionPreference = 'Continue'
$log = Join-Path $PSScriptRoot '02_eredmeny.txt'
Start-Transcript -Path $log -Force | Out-Null
$modelDir = 'D:\OmegaAI_Data\ollama'
New-Item -ItemType Directory -Force -Path $modelDir | Out-Null
[Environment]::SetEnvironmentVariable('OLLAMA_MODELS', $modelDir, 'User')
$env:OLLAMA_MODELS = $modelDir
Write-Host ('OLLAMA_MODELS = ' + $modelDir)
Write-Host 'Az Ollama ujrainditasa, hogy az uj modellhelyet hasznalja...'
Get-Process -Name 'ollama app','ollama' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3
$app = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama app.exe'
if (Test-Path $app) { Start-Process -FilePath $app } else { Start-Process -FilePath 'ollama' -ArgumentList 'serve' -WindowStyle Minimized }
$ok = $false
for ($i = 0; $i -lt 30; $i++) { try { Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 2 | Out-Null; $ok = $true; break } catch { Start-Sleep -Seconds 2 } }
Write-Host ('Ollama elerheto: ' + $ok)
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
Write-Host 'qwen3:8b letoltese (kb. 5 GB, eltarthat egy ideig)...' -ForegroundColor Cyan
& ollama pull qwen3:8b
Write-Host ('pull kilepesi kod: ' + $LASTEXITCODE)
& ollama list
Write-Host 'Rovid proba:'
try { $r = Invoke-RestMethod 'http://127.0.0.1:11434/api/generate' -Method Post -ContentType 'application/json' -Body (@{model='qwen3:8b'; prompt='Valaszolj egy rovid magyar mondatban: mi a fovarosa Magyarorszagnak? /no_think'; stream=$false} | ConvertTo-Json) -TimeoutSec 300; Write-Host ('Valasz: ' + $r.response) } catch { Write-Host ('Proba hiba: ' + $_.Exception.Message) }
Get-PSDrive C,D | ForEach-Object { Write-Host ("{0}: szabad {1:N1} GB" -f $_.Name, ($_.Free/1GB)) }
Stop-Transcript | Out-Null
