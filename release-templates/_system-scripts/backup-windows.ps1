# Free GST Billing - Windows backup.
#
# Zips the books (the data/ folder) into
#   %USERPROFILE%\Documents\FreeGSTBill Backups\backup-YYYY-MM-DD_HH-mm-ss.zip
# Opens the folder in Explorer so the user knows where it went.
#
# v1.10.90 (ERR-120) - the app reads these lines for its progress bar and to
# show the real place (src/utils/installKind.js backupStepFromLine):
#   "Saving to: <folder>", "<n>% done", "Saved: <file>"

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Free GST Billing - Backup'
# Read by the app as UTF-8: a folder name can be in any language.
if ([Console]::IsOutputRedirected) { [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false }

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
# FGSB_BACKUP_TO: a folder to use instead (scripts/backup-script-test.mjs).
if ($env:FGSB_BACKUP_TO) { $candidates += $env:FGSB_BACKUP_TO }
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

# v1.10.90 (ERR-121) - only the books. The daily copies in data\backups made the
# ZIP up to 30 times bigger and slower, and phone-access holds this PC's private
# key, which must not travel. The same list as server.js NOT_BACKED_UP.
$skip = @('backups', 'errors.log', 'port.txt', 'server.lock', 'phone-access', 'startup.log', 'startup-errors.log', 'startup-problem.txt')
$root = (Get-Item -LiteralPath $dataDir -Force).FullName.TrimEnd('\')
$items = @(Get-ChildItem -LiteralPath $root -Force | Where-Object { $skip -notcontains $_.Name } | ForEach-Object {
  $_
  if ($_.PSIsContainer) { Get-ChildItem -LiteralPath $_.FullName -Recurse -Force }
})

Write-Host ''
Write-Host "  Saving to: $backupsHome"

# Written under a temporary name and renamed at the end, so a half-written file
# is never taken for a backup.
$partial = "$out.partial"
Add-Type -AssemblyName System.IO.Compression
$done = 0
$shown = -1
try {
  $stream = [IO.File]::Open($partial, [IO.FileMode]::Create)
  try {
    $zip = New-Object IO.Compression.ZipArchive($stream, [IO.Compression.ZipArchiveMode]::Create)
    try {
      foreach ($f in $items) {
        $name = $f.FullName.Substring($root.Length + 1).Replace('\', '/')
        if ($f.PSIsContainer) { [void]$zip.CreateEntry("$name/") }
        else {
          $in = $null
          try { $in = [IO.File]::Open($f.FullName, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]'ReadWrite, Delete') }
          catch {
            # A bill deleted in the app since the list was made is not an error.
            if (Test-Path -LiteralPath $f.FullName) { throw }
          }
          if ($in) {
            try {
              $entry = $zip.CreateEntry($name)
              if ($f.LastWriteTime.Year -ge 1980) { $entry.LastWriteTime = $f.LastWriteTime }
              $to = $entry.Open()
              try { $in.CopyTo($to) } finally { $to.Dispose() }
            } finally { $in.Dispose() }
          }
        }
        $done++
        $pct = [int][Math]::Floor(100 * $done / $items.Count)
        if ($pct -ge $shown + 5) { $shown = $pct; Write-Host "  $pct% done" }
      }
    } finally { $zip.Dispose() }
  } finally { $stream.Dispose() }
  Move-Item -LiteralPath $partial -Destination $out
} catch {
  Remove-Item -LiteralPath $partial -Force -ErrorAction SilentlyContinue
  Write-Host "  The backup could not be made: $($_.Exception.Message)" -ForegroundColor Red
  Read-Host '  Press Enter to close'
  exit 1
}

$sizeMB = [Math]::Round((Get-Item -LiteralPath $out).Length / 1MB, 2)
Write-Host ''
Write-Host "  [OK] Backup created - $sizeMB MB" -ForegroundColor Green
Write-Host "  Saved: $out"
Write-Host ''
# The app shows the place itself, with an Open folder button.
if (-not $env:FGSB_FROM_APP) {
  Write-Host '  Opening backups folder in Explorer...'
  Start-Process explorer.exe "/select,`"$out`""
  Start-Sleep 1
}
exit 0
