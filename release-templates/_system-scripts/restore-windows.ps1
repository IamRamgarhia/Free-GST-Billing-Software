# Free GST Billing - Windows restore-from-backup.
#
# Prompts for a backup ZIP via a file-picker dialog. Snapshots
# CURRENT data/ first as safety net, then puts the backup in its
# place. Never destructive without a pre-restore snapshot.

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Free GST Billing - Restore'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SystemDir = $ScriptDir
# v1.10.84 - the books folder: FGSB_HOME, else home.txt, else this folder (as server.js).
$HomeDir = $SystemDir
if ($env:FGSB_HOME) { $HomeDir = $env:FGSB_HOME.Trim() }
elseif (Test-Path -LiteralPath (Join-Path $SystemDir 'home.txt')) {
  $h = [string](Get-Content -LiteralPath (Join-Path $SystemDir 'home.txt') -Encoding UTF8 -TotalCount 1)
  if ($h.Trim()) { $HomeDir = $h.Trim() }
}
$dataDir = Join-Path $HomeDir 'data'
# v1.10.90 (ERR-121) - not in a backup ZIP, so a restore leaves this PC's own in
# place: the daily copies, the paired phones, the port. As server.js NOT_BACKED_UP.
$keep = @('backups', 'errors.log', 'port.txt', 'server.lock', 'phone-access', 'startup.log', 'startup-errors.log', 'startup-problem.txt')

Add-Type -AssemblyName System.Windows.Forms

# v1.10.87 (user report) - the app's server starts this script in the
# background, so Windows opened the picker BEHIND the app window: nobody saw
# it and the page said "Restoring..." for good. A hidden top-most owner window
# brings the picker to the front.
$docs = [Environment]::GetFolderPath('MyDocuments')
# FGSB_RESTORE_ZIP skips the picker (the release tests use it).
if ($env:FGSB_RESTORE_ZIP) { $zipPath = $env:FGSB_RESTORE_ZIP }
else {
  $owner = New-Object System.Windows.Forms.Form
  $owner.TopMost = $true
  $dlg = New-Object System.Windows.Forms.OpenFileDialog
  $dlg.Title = 'Select a Free GST Billing backup ZIP'
  $dlg.Filter = 'ZIP files (*.zip)|*.zip'
  # v1.10.90 (ERR-120) - where the newest backup is (beside the books when
  # Windows does not allow Documents).
  $places = @((Join-Path $HomeDir 'backups'))
  if ($docs) { $places += (Join-Path $docs 'FreeGSTBill Backups') }
  $newest = Get-ChildItem -Path ($places | ForEach-Object { Join-Path $_ '*.zip' }) -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
  if ($newest) { $dlg.InitialDirectory = $newest.DirectoryName }
  elseif ($docs) { $dlg.InitialDirectory = Join-Path $docs 'FreeGSTBill Backups' }
  $picked = $dlg.ShowDialog($owner)
  $owner.Dispose()
  if ($picked -ne 'OK') {
    Write-Host '  Cancelled. Nothing was changed.'
    exit 0
  }
  $zipPath = $dlg.FileName
}

# --- Unpack to a temporary folder and check it BEFORE touching the books ---
# v1.10.87 (user report) - a ZIP that is not a backup (for example a Google
# Drive folder download, which is a ZIP holding the backup ZIP) used to wipe
# the books and leave only that inner ZIP behind.
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
# v1.10.90 - a name of its own: two restores in the same second shared one
# folder, and one set of books could end up in the other.
$tmp = Join-Path ([IO.Path]::GetTempPath()) "fgsb-restore-$([Guid]::NewGuid().ToString('N'))"
Write-Host "  Reading $zipPath ..."
try {
  Expand-Archive -LiteralPath $zipPath -DestinationPath $tmp -Force
} catch {
  Write-Host "  This ZIP could not be opened: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '  Nothing was changed. If it came from Google Drive or email, download it again.'
  exit 1
}

function Test-Books($dir) {
  foreach ($m in @('profile.json', 'meta.json', 'bills', 'clients', 'products', 'purchases', 'profiles')) {
    if (Test-Path -LiteralPath (Join-Path $dir $m)) { return $true }
  }
  return $false
}

$source = $null
if (Test-Books $tmp) { $source = $tmp }
else {
  # The books inside one folder (a data folder zipped by hand, or re-zipped).
  $dirs = @(Get-ChildItem -LiteralPath $tmp -Directory)
  $files = @(Get-ChildItem -LiteralPath $tmp -File)
  if ($dirs.Count -eq 1 -and $files.Count -eq 0 -and (Test-Books $dirs[0].FullName)) { $source = $dirs[0].FullName }
}
if (-not $source) {
  $inner = @(Get-ChildItem -LiteralPath $tmp -Recurse -File -Filter '*.zip' | Select-Object -First 3)
  if ($inner.Count -gt 0) {
    Write-Host '  This ZIP has another ZIP inside it, not the books.' -ForegroundColor Red
    Write-Host '  (Google Drive packs a folder download this way.) Unzip it first, then'
    Write-Host '  choose the backup ZIP that was inside:'
    $inner | ForEach-Object { Write-Host "    $($_.Name)" }
  } else {
    Write-Host '  This ZIP does not look like a Free GST Billing backup.' -ForegroundColor Red
    Write-Host '  A backup ZIP holds profile.json and folders such as bills and clients.'
  }
  Write-Host '  Nothing was changed.'
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
  exit 1
}

# --- Safety snapshot of current data folder ---
# v1.10.87 - the same folders as Backup (#225): Documents can be missing or
# moved, and then Windows gives an empty path.
$current = @()
if (Test-Path -LiteralPath $dataDir) { $current = @(Get-ChildItem -LiteralPath $dataDir -Force | Where-Object { $keep -notcontains $_.Name }) }
if ($current.Count -gt 0) {
  $backupsHome = $null
  $candidates = @()
  if ($docs) { $candidates += (Join-Path $docs 'FreeGSTBill Backups') }
  if ($env:USERPROFILE) { $candidates += (Join-Path (Join-Path $env:USERPROFILE 'Documents') 'FreeGSTBill Backups') }
  $candidates += (Join-Path $HomeDir 'backups')
  foreach ($c in $candidates) {
    try {
      if (-not (Test-Path -LiteralPath $c)) { New-Item -ItemType Directory -Path $c -Force -ErrorAction Stop | Out-Null }
      $probe = Join-Path $c ('.fgsb-write-test-' + [Guid]::NewGuid().ToString('N'))
      Set-Content -LiteralPath $probe -Value 'ok' -ErrorAction Stop
      Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue
      $backupsHome = $c
      break
    } catch { }
  }
  if (-not $backupsHome) {
    Write-Host '  No folder could be made for the safety copy of your current data. Check that the disk is not full.' -ForegroundColor Red
    Write-Host '  Nothing was changed.'
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    exit 1
  }
  $preRestore = Join-Path $backupsHome "pre-restore-$stamp.zip"
  Write-Host "  Saving a copy of your current data -> $preRestore ..."
  Compress-Archive -LiteralPath @($current | ForEach-Object { $_.FullName }) -DestinationPath $preRestore -Force
}

# --- Replace the books with the backup ---
Write-Host '  Putting the backup in place...'
if (Test-Path -LiteralPath $dataDir) { $current | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force } }
else { New-Item -ItemType Directory -Path $dataDir | Out-Null }
Get-ChildItem -LiteralPath $source -Force | Where-Object { $keep -notcontains $_.Name } |
  ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $dataDir -Recurse -Force }
# A ZIP made before v1.10.90 also holds its daily copies: the dated folders this
# PC does not have are brought in, nothing else from there.
$oldDaily = Join-Path $source 'backups'
if (Test-Path -LiteralPath $oldDaily) {
  $daily = Join-Path $dataDir 'backups'
  if (-not (Test-Path -LiteralPath $daily)) { New-Item -ItemType Directory -Path $daily | Out-Null }
  Get-ChildItem -LiteralPath $oldDaily -Directory | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}$' -and -not (Test-Path -LiteralPath (Join-Path $daily $_.Name)) } |
    ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $daily -Recurse -Force }
}
Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue

Write-Host ''
Write-Host '  [OK] Restore complete!' -ForegroundColor Green
Write-Host '  Restart the app to see the restored data.'
Read-Host '  Press Enter to close'
