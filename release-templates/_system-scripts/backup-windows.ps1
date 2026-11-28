# Free GST Billing - Windows backup.
#
# Zips the entire data/ folder into
#   %USERPROFILE%\Documents\FreeGSTBill Backups\YYYY-MM-DD_HH-mm-ss.zip
# Opens the folder in Explorer so the user knows where it went.

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Free GST Billing - Backup'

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

if (-not (Test-Path $dataDir)) {
  Write-Host '  No data folder found - nothing to back up.' -ForegroundColor Yellow
  Read-Host '  Press Enter to close'
  exit 0
}

# v1.10.87 (#225) - Documents can be missing or moved (OneDrive), and then
# Windows gives an empty path: try Documents, the user's own Documents folder,
# then a backups folder beside the books.
$backupsHome = $null
$candidates = @()
$docs = [Environment]::GetFolderPath('MyDocuments')
if ($docs) { $candidates += (Join-Path $docs 'FreeGSTBill Backups') }
if ($env:USERPROFILE) { $candidates += (Join-Path (Join-Path $env:USERPROFILE 'Documents') 'FreeGSTBill Backups') }
$candidates += (Join-Path $HomeDir 'backups')
foreach ($c in $candidates) {
  try {
    if (-not (Test-Path -LiteralPath $c)) { New-Item -ItemType Directory -Path $c -Force -ErrorAction Stop | Out-Null }
    # v1.10.87 (review) - it must also take a file (an offline OneDrive folder
    # exists but cannot be written to).
    $probe = Join-Path $c ('.fgsb-write-test-' + [Guid]::NewGuid().ToString('N'))
    Set-Content -LiteralPath $probe -Value 'ok' -ErrorAction Stop
    Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue
    $backupsHome = $c
    break
  } catch { }
}
if (-not $backupsHome) {
  Write-Host '  No folder could be made for the backup. Check that the disk is not full.' -ForegroundColor Red
  Read-Host '  Press Enter to close'
  exit 1
}

$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$out = Join-Path $backupsHome "backup-$stamp.zip"

Write-Host ''
Write-Host "  Backing up data folder -> $out ..."
Compress-Archive -Path "$dataDir\*" -DestinationPath $out -Force

$sizeMB = [Math]::Round((Get-Item $out).Length / 1MB, 2)
Write-Host ''
Write-Host "  [OK] Backup created - $sizeMB MB" -ForegroundColor Green
Write-Host "     $out"
Write-Host ''
Write-Host '  Opening backups folder in Explorer...'
Start-Process explorer.exe "/select,`"$out`""
Start-Sleep 1
exit 0
