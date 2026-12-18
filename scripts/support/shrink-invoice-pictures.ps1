# Free GST Billing - make the pictures saved inside invoices smaller.
#
# For v1.10.89 and earlier (ERR-122). Every saved invoice keeps its own copy of
# the business logo, signature and stamp. A large picture (a phone photo of a
# stamp) times many invoices made the invoice list too big to load:
# "RangeError: Invalid string length" in errors.log, and the app shows nothing.
#
# This makes each logo, signature and stamp picture of more than about 100 KB
# smaller (400 pixels on the longer side, still sharp at the size they print).
# Nothing else in the files changes. Each file is copied first to
#   <books folder>\picture-fix-backup-<date>\
# and put back by itself if the changed file does not read back correctly.
#
# How to run: close Free GST Billing (right-click its icon near the clock ->
# Quit), then right-click this file -> Run with PowerShell.
#   -BooksFolder "D:\My books"   the folder that holds "data", if not found
#   -Check                       only report, change nothing

param([string]$BooksFolder = '', [switch]$Check)

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Free GST Billing - make invoice pictures smaller'
Add-Type -AssemblyName System.Drawing

function Stop-Here([string]$msg, [int]$code = 1) {
  Write-Host ''
  Write-Host "  $msg" -ForegroundColor $(if ($code) { 'Red' } else { 'Green' })
  Write-Host ''
  if (-not $env:FGSB_NO_PAUSE) { Read-Host '  Press Enter to close' | Out-Null }
  exit $code
}

# --- Where the books are -------------------------------------------------
function Find-Books {
  $found = @()
  foreach ($app in @(Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Programs') -Directory -Filter 'Free GST Billing*' -ErrorAction SilentlyContinue)) {
    $homeTxt = Join-Path $app.FullName 'home.txt'
    if (Test-Path -LiteralPath $homeTxt) {
      $h = ([string](Get-Content -LiteralPath $homeTxt -Encoding UTF8 -TotalCount 1)).Trim()
      if ($h) { $found += $h }
    }
    $found += $app.FullName
  }
  $found += (Join-Path $env:USERPROFILE 'Free GST Billing')
  foreach ($f in $found) {
    if (Test-Path -LiteralPath (Join-Path $f 'data\bills')) { return $f }
  }
  return $null
}
if (-not $BooksFolder) { $BooksFolder = Find-Books }
if (-not $BooksFolder -or -not (Test-Path -LiteralPath (Join-Path $BooksFolder 'data\bills'))) {
  Stop-Here 'Your books were not found. Run it again with -BooksFolder "<the folder that holds the data folder>".'
}
$data = Join-Path $BooksFolder 'data'
Write-Host ''
Write-Host "  Books: $BooksFolder"

# --- The app must be closed: it writes these files too -------------------
$lockFile = Join-Path $data 'server.lock'
if (Test-Path -LiteralPath $lockFile) {
  $lockPid = 0
  try { $lockPid = [int]((Get-Content -LiteralPath $lockFile -Raw | ConvertFrom-Json).pid) } catch { }
  if ($lockPid -and (Get-Process -Id $lockPid -ErrorAction SilentlyContinue)) {
    Stop-Here 'Free GST Billing is open. Close it first (right-click its icon near the clock, then Quit), then run this again.'
  }
}

# --- Make one picture smaller (each different picture only once) ---------
$MaxChars = 100000   # pictures smaller than about 75 KB are left as they are
$MaxSide = 400
$done = @{}
$sha = [Security.Cryptography.SHA1]::Create()
$jpegCodec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }

function Get-Smaller([string]$mime, [string]$b64) {
  $key = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::ASCII.GetBytes($b64)))
  if ($done.ContainsKey($key)) { return $done[$key] }
  $result = $null
  try {
    $in = New-Object IO.MemoryStream(, [Convert]::FromBase64String($b64))
    $img = [Drawing.Image]::FromStream($in)
    try {
      $isJpeg = $mime -match 'jpe?g'
      foreach ($side in @($MaxSide, 300, 220)) {
        $scale = [Math]::Min(1.0, $side / [Math]::Max($img.Width, $img.Height))
        $w = [Math]::Max(1, [int][Math]::Round($img.Width * $scale))
        $h = [Math]::Max(1, [int][Math]::Round($img.Height * $scale))
        $bmp = New-Object Drawing.Bitmap($w, $h, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g = [Drawing.Graphics]::FromImage($bmp)
        $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        if ($isJpeg) { $g.Clear([Drawing.Color]::White) }
        $g.DrawImage($img, 0, 0, $w, $h)
        $g.Dispose()
        $out = New-Object IO.MemoryStream
        if ($isJpeg) {
          $p = New-Object Drawing.Imaging.EncoderParameters(1)
          $p.Param[0] = New-Object Drawing.Imaging.EncoderParameter([Drawing.Imaging.Encoder]::Quality, [long]85)
          $bmp.Save($out, $jpegCodec, $p)
        } else { $bmp.Save($out, [Drawing.Imaging.ImageFormat]::Png) }
        $bmp.Dispose()
        $new = 'data:' + $(if ($isJpeg) { 'image/jpeg' } else { 'image/png' }) + ';base64,' + [Convert]::ToBase64String($out.ToArray())
        if ($new.Length -lt $b64.Length) { $result = $new }
        if ($new.Length -le $MaxChars) { break }
      }
    } finally { $img.Dispose() }
  } catch { $result = $null }   # a picture Windows cannot read is left as it is
  $done[$key] = $result
  return $result
}

# Only these three, by name: a letterhead or anything else keeps its quality.
$rx = New-Object Text.RegularExpressions.Regex('("(?:logo|signature|stamp)"\s*:\s*")data:(image/(?:png|jpe?g|webp|gif|bmp));base64,([A-Za-z0-9+/=]{' + $MaxChars + ',})"')
$script:changedPictures = 0
$evaluator = [Text.RegularExpressions.MatchEvaluator] {
  param($m)
  $smaller = Get-Smaller $m.Groups[2].Value $m.Groups[3].Value
  if (-not $smaller) { return $m.Value }
  $script:changedPictures++
  return $m.Groups[1].Value + $smaller + '"'
}

# --- Each file -------------------------------------------------------------
$utf8 = New-Object Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$backup = Join-Path $BooksFolder "picture-fix-backup-$stamp"
$files = @(Get-ChildItem -LiteralPath $data -Recurse -File -Filter '*.json' |
  Where-Object { $_.FullName.Substring($data.Length + 1) -notmatch '^(backups|edit-history)\\' })
# The copies need room: at most the size of all these files.
$need = ($files | Measure-Object Length -Sum).Sum
$free = (New-Object IO.DriveInfo([IO.Path]::GetPathRoot((Resolve-Path -LiteralPath $BooksFolder).Path))).AvailableFreeSpace
if (-not $Check -and $free -lt $need + 200MB) {
  Stop-Here "Not enough free disk space for the safety copies: free up $([Math]::Ceiling(($need + 200MB - $free) / 1MB)) MB on that drive, then run this again."
}
$before = 0; $after = 0; $changedFiles = 0; $putBack = 0; $i = 0
Write-Host "  Checking $($files.Count) files..."
foreach ($f in $files) {
  $i++
  if ($i % 100 -eq 0) { Write-Host "  $i of $($files.Count)..." }
  $text = [IO.File]::ReadAllText($f.FullName, $utf8)
  $before += $text.Length
  if (-not $rx.IsMatch($text)) { $after += $text.Length; continue }
  $new = $rx.Replace($text, $evaluator)
  if ($new.Length -ge $text.Length) { $after += $text.Length; continue }
  $after += $new.Length
  $changedFiles++
  if ($Check) { continue }
  $rel = $f.FullName.Substring($BooksFolder.Length + 1)
  $copy = Join-Path $backup $rel
  New-Item -ItemType Directory -Path (Split-Path -Parent $copy) -Force | Out-Null
  Copy-Item -LiteralPath $f.FullName -Destination $copy
  $tmp = "$($f.FullName).fixing"
  [IO.File]::WriteAllText($tmp, $new, $utf8)
  Move-Item -LiteralPath $tmp -Destination $f.FullName -Force
  # Read back: it must still be the same record, only with smaller pictures.
  try {
    $o = [IO.File]::ReadAllText($f.FullName, $utf8) | ConvertFrom-Json
    if ($null -eq $o) { throw 'empty' }
  } catch {
    Copy-Item -LiteralPath $copy -Destination $f.FullName -Force
    $putBack++
  }
}

$mb = { param($n) [Math]::Round($n / 1MB, 1) }
Write-Host ''
Write-Host "  Pictures made smaller: $script:changedPictures, in $changedFiles files."
Write-Host "  Your data: $(& $mb $before) MB before, $(& $mb $after) MB after."
if ($putBack) { Write-Host "  $putBack files were put back as they were (they did not read back correctly)." -ForegroundColor Yellow }
if ($Check) { Stop-Here 'Only checked: nothing was changed.' 0 }
if ($changedFiles) { Write-Host "  A copy of every changed file is in: $backup" }
Stop-Here $(if ($changedFiles) { 'Done. Open Free GST Billing again.' } else { 'Nothing needed changing.' }) 0
