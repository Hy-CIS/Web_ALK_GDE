$ErrorActionPreference = 'Continue'
$out = Join-Path $PSScriptRoot 'hardver_eredmeny.txt'
$r = @()
$r += "=== Datum: $(Get-Date -Format s)"
$os = Get-CimInstance Win32_OperatingSystem
$r += "OS: $($os.Caption) $($os.Version) $($os.OSArchitecture)"
$r += "RAM_GB: $([math]::Round($os.TotalVisibleMemorySize/1MB,1))"
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$r += "CPU: $($cpu.Name) magok=$($cpu.NumberOfCores) szalak=$($cpu.NumberOfLogicalProcessors)"
Get-CimInstance Win32_VideoController | ForEach-Object { $r += "GPU: $($_.Name) driver=$($_.DriverVersion)" }
try { $n = & nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader 2>$null; if ($n) { $r += "NVIDIA-SMI: $n" } else { $r += "NVIDIA-SMI: nincs" } } catch { $r += "NVIDIA-SMI: nincs" }
Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object { $r += "LEMEZ $($_.DeviceID) szabad_GB=$([math]::Round($_.FreeSpace/1GB,1)) ossz_GB=$([math]::Round($_.Size/1GB,1))" }
foreach ($c in 'python','py','winget','dotnet','ollama','git','ffmpeg','node') { $cmd = Get-Command $c -ErrorAction SilentlyContinue; $r += "PARANCS ${c}: " + $(if ($cmd) { $cmd.Source } else { 'nincs' }) }
try { $r += "py -0: " + ((& py -0 2>&1) -join ' | ') } catch {}
try { $r += "winget: " + (& winget --version 2>&1) } catch {}
$r += "PS: $($PSVersionTable.PSVersion)"
$r += "C_OmegaAI_letezik: $(Test-Path 'C:\OmegaAI')"
$r | Out-File -FilePath $out -Encoding utf8
Write-Host "Kesz. Eredmeny: $out"
