# Install "Send via Orphestra" in Windows Explorer Right-Click -> Send to
# https://orphestra.io/cli/windows/install-windows-sendto.ps1
param(
  [string]$Studio = "My Studio",
  [int]$Price = 350
)

$OrphHome = Join-Path $env:USERPROFILE ".orphestra"
$CliPath = Join-Path $OrphHome "orphestra-drop.mjs"
$Launcher = Join-Path $OrphHome "send-via-orphestra.cmd"
$SendToDir = [Environment]::GetFolderPath("SendTo")
$ShortcutPath = Join-Path $SendToDir "Send via Orphestra.lnk"

New-Item -ItemType Directory -Force -Path $OrphHome | Out-Null
Invoke-WebRequest -Uri "https://orphestra.io/cli/orphestra-drop.mjs" -OutFile $CliPath -UseBasicParsing

@"
@echo off
node "$CliPath" send "%~1" --studio "$Studio" --price $Price --pass-fee
pause
"@ | Set-Content -Path $Launcher -Encoding ASCII

$Wsh = New-Object -ComObject WScript.Shell
$Sc = $Wsh.CreateShortcut($ShortcutPath)
$Sc.TargetPath = $Launcher
$Sc.Description = "Upload audio file to Orphestra watermarked paywall room"
$Sc.Save()

Write-Host "Installed Windows Explorer Send To shortcut -> $ShortcutPath"
