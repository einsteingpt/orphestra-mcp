# Orphestra Drop — Windows System Tray & Bounce Watcher (Zero Dependencies)
# https://orphestra.io/cli/windows/OrphestraDrop.ps1
# Requires: Windows 10/11 + Node.js 18+

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$OrphHome = Join-Path $env:USERPROFILE ".orphestra"
$CliPath = Join-Path $OrphHome "orphestra-drop.mjs"
$SettingsPath = Join-Path $OrphHome "windows-settings.json"

New-Item -ItemType Directory -Force -Path $OrphHome | Out-Null
if (-not (Test-Path $CliPath)) {
  Invoke-WebRequest -Uri "https://orphestra.io/cli/orphestra-drop.mjs" -OutFile $CliPath -UseBasicParsing
}

$Settings = @{
  studio = "My Studio"
  price = 350
  bouncesFolder = (Join-Path $env:USERPROFILE "Music")
  passFee = $true
}
if (Test-Path $SettingsPath) {
  try { $Settings = Get-Content $SettingsPath -Raw | ConvertFrom-Json } catch {}
}

$script:WatchProc = $null
$Notify = New-Object System.Windows.Forms.NotifyIcon
$Notify.Icon = [System.Drawing.SystemIcons]::Application
$Notify.Text = "Orphestra Drop"
$Notify.Visible = $true

$Menu = New-Object System.Windows.Forms.ContextMenuStrip
$ItemSend = $Menu.Items.Add("Send Audio File Now...")
$ItemWatch = $Menu.Items.Add("Start Watching Bounces Folder")
$ItemFolder = $Menu.Items.Add("Choose Bounces Folder...")
$ItemWeb = $Menu.Items.Add("Open orphestra.io/deliver")
$Menu.Items.Add("-") | Out-Null
$ItemQuit = $Menu.Items.Add("Quit")

$ItemSend.Add_Click({
  $dlg = New-Object System.Windows.Forms.OpenFileDialog
  $dlg.Filter = "Audio Files (*.wav;*.aif;*.aiff;*.flac;*.mp3)|*.wav;*.aif;*.aiff;*.flac;*.mp3"
  if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    $args = @($CliPath, "send", $dlg.FileName, "--studio", $Settings.studio, "--price", "$($Settings.price)", "--json")
    if ($Settings.passFee) { $args += "--pass-fee" }
    $out = & node @args 2>&1 | Out-String
    try {
      $json = $out | ConvertFrom-Json
      Set-Clipboard -Value $json.shareUrl
      $Notify.ShowBalloonTip(5000, "Orphestra Room Live", "Copied $($json.shareUrl)", [System.Windows.Forms.ToolTipIcon]::Info)
    } catch {
      $Notify.ShowBalloonTip(5000, "Orphestra Upload Error", $out.Substring(0, [Math]::Min(180, $out.Length)), [System.Windows.Forms.ToolTipIcon]::Error)
    }
  }
})

$ItemWatch.Add_Click({
  if ($script:WatchProc -and -not $script:WatchProc.HasExited) {
    $script:WatchProc.Kill()
    $script:WatchProc = $null
    $ItemWatch.Text = "Start Watching Bounces Folder"
    $Notify.ShowBalloonTip(3000, "Orphestra Drop", "Watcher paused.", [System.Windows.Forms.ToolTipIcon]::Info)
    return
  }
  $argStr = "`"$CliPath`" watch `"$($Settings.bouncesFolder)`" --studio `"$($Settings.studio)`" --price $($Settings.price)"
  if ($Settings.passFee) { $argStr += " --pass-fee" }
  $script:WatchProc = Start-Process -FilePath "node" -ArgumentList $argStr -WindowStyle Hidden -PassThru
  $ItemWatch.Text = "Pause Bounce Watcher"
  $Notify.ShowBalloonTip(3000, "Orphestra Drop", "Watching $($Settings.bouncesFolder)", [System.Windows.Forms.ToolTipIcon]::Info)
})

$ItemFolder.Add_Click({
  $fb = New-Object System.Windows.Forms.FolderBrowserDialog
  $fb.SelectedPath = $Settings.bouncesFolder
  if ($fb.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    $Settings.bouncesFolder = $fb.SelectedPath
    $Settings | ConvertTo-Json | Set-Content $SettingsPath
  }
})

$ItemWeb.Add_Click({ Start-Process "https://orphestra.io/deliver" })
$ItemQuit.Add_Click({
  if ($script:WatchProc -and -not $script:WatchProc.HasExited) { $script:WatchProc.Kill() }
  $Notify.Visible = $false
  [System.Windows.Forms.Application]::Exit()
})

$Notify.ContextMenuStrip = $Menu
[System.Windows.Forms.Application]::Run()
