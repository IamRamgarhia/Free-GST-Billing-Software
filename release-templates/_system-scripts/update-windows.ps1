# Free GST Billing - Windows updater.
#
# Pulls the latest release ZIP from GitHub, extracts _system/ over
# the existing one, re-runs npm install. Data folder is preserved.
#
# Design decisions:
#   * Data folder never touched - user's invoices survive updates
#   * We fetch by tag_name from GitHub Releases so users always get
#     the latest published release, not a random dev commit
#   * Pre-update, we snapshot data/ to a timestamped backup as a
#     safety net - even though we don't touch data, hardware faults
#     during rmdir could corrupt state
#   * v1.10.75 - -InstallTo <installed app folder>: run from a newly
#     extracted ZIP, this updates THAT install from the files in this ZIP,
#     with no download. It works offline and does not depend on the older
#     copy's own updater. The launcher uses it when it finds the app already
#     installed elsewhere, instead of installing a second copy.

param([string]$InstallTo = '')

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Free GST Billing - Update'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SystemDir = $ScriptDir
$RootDir   = Split-Path -Parent $ScriptDir
$FromFolder = ''
if ($InstallTo) {
  $FromFolder = $RootDir
  $RootDir   = $InstallTo.TrimEnd('\')
  $SystemDir = Join-Path $RootDir '_system'
  if (($RootDir -eq $FromFolder.TrimEnd('\')) -or -not (Test-Path -LiteralPath (Join-Path $SystemDir 'server.js'))) {
    Write-Host "  ERROR: no installed copy of the app in $RootDir." -ForegroundColor Red
    Read-Host '  Press Enter to close'
    exit 1
  }
}

Write-Host ''
Write-Host '  ============================================================'
Write-Host '   Free GST Billing Software - Update'
Write-Host '  ============================================================'
Write-Host ''

# --- Step 1: Belt-and-braces backup of data folder BEFORE anything ---
$dataDir = Join-Path $SystemDir 'data'
if (Test-Path $dataDir) {
  # v1.10.87 (#225) - Documents can be missing or moved (OneDrive): Windows
  # then gives an empty path and New-Item failed with "Could not find file
  # 'FreeGSTBill Backups'", stopping the update. Try Documents, then the
  # user's own Documents folder, then a backups folder beside the app.
  $backupsHome = $null
  $candidates = @()
  $docs = [Environment]::GetFolderPath('MyDocuments')
  if ($docs) { $candidates += (Join-Path $docs 'FreeGSTBill Backups') }
  if ($env:USERPROFILE) { $candidates += (Join-Path (Join-Path $env:USERPROFILE 'Documents') 'FreeGSTBill Backups') }
  $candidates += (Join-Path $RootDir 'backups')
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
    Write-Host '  ERROR: no folder could be made for the backup before updating.' -ForegroundColor Red
    Write-Host '  Nothing was changed. Check that the disk is not full, then try again.'
    Read-Host '  Press Enter to close'
    exit 1
  }
  $stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
  $preUpdateBackup = Join-Path $backupsHome "pre-update-$stamp.zip"
  Write-Host "  Backing up your data to $preUpdateBackup ..."
  # v1.10.90 (ERR-121) - the books only, as backup-windows.ps1: with the 30 daily
  # copies this step could take minutes.
  $skip = @('backups', 'errors.log', 'port.txt', 'server.lock', 'phone-access', 'startup.log', 'startup-errors.log', 'startup-problem.txt')
  $books = @(Get-ChildItem -LiteralPath $dataDir -Force | Where-Object { $skip -notcontains $_.Name } | ForEach-Object { $_.FullName })
  if ($books.Count -gt 0) { Compress-Archive -LiteralPath $books -DestinationPath $preUpdateBackup -Force }
  # v1.10.90 - one ZIP per update piled up (each a full copy of the books):
  # the newest 3 stay; the daily backups cover everything older.
  if (Test-Path -LiteralPath $preUpdateBackup) {
    Get-ChildItem -LiteralPath $backupsHome -Filter 'pre-update-*.zip' -File | Sort-Object Name -Descending |
      Select-Object -Skip 3 | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue }
  }
}

$tmp = $null
if ($FromFolder) {
  Write-Host "  Updating $RootDir"
  Write-Host "  from the files in $FromFolder (no download needed)..."
  $sourceRoot = $FromFolder
  $newSystem  = Join-Path $FromFolder '_system'
} else {
$tmp = Join-Path $env:TEMP "fgstbill-update-$([Guid]::NewGuid().ToString('N').Substring(0,8))"
New-Item -ItemType Directory -Path $tmp | Out-Null
$zipPath = Join-Path $tmp 'update.zip'
# v1.10.90 (#292) - Update from a file (Settings -> App & updates): the app
# checked the ZIP the user picked (copied from another PC, no internet here)
# and names it in FGSB_UPDATE_ZIP. No download then; the rest is the same.
if ($env:FGSB_UPDATE_ZIP) {
  Write-Host "  Using the local package $($env:FGSB_UPDATE_ZIP)"
  $zipPath = $env:FGSB_UPDATE_ZIP
} else {
# --- Step 2: Find latest release ---
Write-Host '  Checking latest release from GitHub...'
$AllowedHosts = @('github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com')
$RepoApi = if ($env:FGSB_UPDATE_REPO) { "https://api.github.com/repos/$($env:FGSB_UPDATE_REPO)/releases/latest" } else { 'https://api.github.com/repos/gdc137/GST-Billing-Software/releases/latest' }
try {
  $api = Invoke-RestMethod -Uri $RepoApi -Headers @{ 'User-Agent' = 'FreeGSTBill-Updater' }
  $tag = $api.tag_name
  $zipAsset = $api.assets | Where-Object { $_.name -like '*.zip' } | Select-Object -First 1
  if (-not $zipAsset) {
    # Fall back to source-code ZIP if no release asset uploaded
    $zipUrl = $api.zipball_url
    $expectedSize = 0
    $expectedSha = ''
  } else {
    $zipUrl = $zipAsset.browser_download_url
    $expectedSize = [int64]($zipAsset.size)
    $expectedSha = if ($zipAsset.digest -match '^sha256:([0-9a-fA-F]{64})$') { $Matches[1].ToLower() } else { '' }
  }
  $uri = [Uri]$zipUrl
  if ($uri.Scheme -ne 'https' -or $AllowedHosts -notcontains $uri.Host.ToLower()) {
    throw "Refusing download from untrusted host: $zipUrl"
  }
  Write-Host "  Latest: $tag"
} catch {
  Write-Host "  ERROR: could not reach GitHub or untrusted download host. Are you online?" -ForegroundColor Red
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  Read-Host '  Press Enter to close'
  exit 1
}

# --- Step 3: Download + verify + extract to a staging folder ---
Write-Host '  Downloading update...'
Invoke-WebRequest -Uri $zipUrl -OutFile $zipPath -UseBasicParsing
if ($expectedSize -gt 0 -and (Get-Item -LiteralPath $zipPath).Length -ne $expectedSize) {
  Write-Host '  ERROR: downloaded file size does not match GitHub release metadata.' -ForegroundColor Red
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  Read-Host '  Press Enter to close'
  exit 1
}
if ($expectedSha) {
  $actualSha = (Get-FileHash -Algorithm SHA256 -LiteralPath $zipPath).Hash.ToLower()
  if ($actualSha -ne $expectedSha) {
    Write-Host '  ERROR: downloaded file SHA-256 does not match GitHub release digest. Nothing was installed.' -ForegroundColor Red
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
    Read-Host '  Press Enter to close'
    exit 1
  }
  Write-Host '  SHA-256 verified.'
}
}

Write-Host '  Extracting...'
# v1.10.83 - the ZIP now carries about 12,000 package files. Expand-Archive
# takes minutes over that many; .NET's own unzip takes seconds.
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($zipPath, $tmp)

# The extract may contain either the pretty release structure
# (root has Free GST Billing - WINDOWS.hta + _system/) or the source zipball
# (root has IamRamgarhia-Free-GST-Billing-Software-HASH/).
$extracted = Get-ChildItem -Path $tmp -Directory | Select-Object -First 1
$candidateSystem = Join-Path $extracted.FullName '_system'
if (Test-Path $candidateSystem) {
  $sourceRoot = $extracted.FullName
  $newSystem  = $candidateSystem
} else {
  # Zipball layout - treat the extracted folder itself as the "new _system"
  $sourceRoot = $extracted.FullName
  $newSystem  = $extracted.FullName
}
}

# --- Step 4: Copy everything EXCEPT data/ over the current _system/ ---
Write-Host '  Applying update (your data folder is untouched)...'
# Never replaced: the books, saved PDFs, the trash, Node.js and installed
# packages. (A folder the user extracted and opened may hold its own empty
# copies of these; they must not land on top of the real ones.)
$keep = @('data', 'node_modules', 'node', 'Saved Invoices', 'Trash')
# v1.10.83 - a release that ships its packages replaces node_modules too, and
# then nothing needs npm. Older packages (or the source zipball) still do.
$shipped = Test-Path -LiteralPath (Join-Path $newSystem 'node_modules\express\package.json')
if ($shipped) { $keep = $keep | Where-Object { $_ -ne 'node_modules' } }
Get-ChildItem -Path $newSystem -Force | Where-Object { $keep -notcontains $_.Name } | ForEach-Object {
  $dest = Join-Path $SystemDir $_.Name
  if (Test-Path $dest) { Remove-Item $dest -Recurse -Force -ErrorAction SilentlyContinue }
  Copy-Item -Path $_.FullName -Destination $dest -Recurse -Force
}
# If the new release ships new launcher/HTA files at root, refresh those too
Get-ChildItem -Path $sourceRoot -File | Where-Object { $_.Extension -match '\.(hta|command|sh)$' -or $_.Name -match '^Free GST Billing' } | ForEach-Object {
  Copy-Item -Path $_.FullName -Destination (Join-Path $RootDir $_.Name) -Force
}
# v1.10.83 - a clean update: files an older version had and this one does not
# are removed. Only for a full release package (never a source zipball, which
# has no built app), and never the books, saved PDFs, the bin or Node.js.
if ($shipped) {
  $shippedNames = @(Get-ChildItem -Path $newSystem -Force | ForEach-Object { $_.Name })
  $protected = @('data', 'Saved Invoices', 'Trash', 'node', 'node-dir.txt')
  Get-ChildItem -Path $SystemDir -Force | Where-Object {
    $shippedNames -notcontains $_.Name -and $protected -notcontains $_.Name -and -not $_.Name.StartsWith('.')
  } | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
  $rootNames = @(Get-ChildItem -Path $sourceRoot -File | ForEach-Object { $_.Name })
  Get-ChildItem -Path $RootDir -File | Where-Object {
    ($_.Name -like 'Free GST Billing - *' -or $_.Name -eq 'READ ME FIRST.txt') -and $rootNames -notcontains $_.Name
  } | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue }
}

# --- Step 5: Reinstall dependencies (safest - new package.json may add packages) ---
if (-not $shipped) { Write-Host '  Re-installing dependencies...' }
Push-Location $SystemDir
# v1.10.69 - Node.js may live inside the app folder (see install-windows.ps1).
# v1.10.81 (#109) - and it must be new enough: an old Node.js on PATH (6.10)
# brought npm 3, which broke the install, and this still said "complete".
. (Join-Path $SystemDir 'ensure-node.ps1')
$npmOk = $false
if ($shipped) {
  # Only Node.js itself may still be needed (fetched once if this PC has none).
  $npmOk = [bool](Use-GoodNode)
} elseif ((Use-GoodNode) -and (Test-InstallReady)) {
  if ($script:NodeWasFetched -or (Test-PackagesBroken)) { Reset-Packages }
  npm install --omit=dev --no-audit --no-fund --loglevel=error
  $npmOk = ($LASTEXITCODE -eq 0)
  if (-not $npmOk) { Show-InstallHelp }
}
Pop-Location
if (-not $npmOk) {
  if ($tmp) { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
  Write-Host ''
  Write-Host '  The new version is in place, but it is not ready to run yet (see above).' -ForegroundColor Red
  Write-Host '  Your data is safe (a backup was made above). Fix the problem shown,'
  Write-Host '  then open the app from its icon: it finishes the install by itself.'
  Read-Host '  Press Enter to close'
  exit 1
}

# --- Cleanup ---
if ($tmp) { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }

Write-Host ''
Write-Host '  [OK] Update complete!' -ForegroundColor Green
Write-Host '  Restart the app (Stop Server -> Open App) to run the new version.'
Write-Host ''
Read-Host '  Press Enter to close'
