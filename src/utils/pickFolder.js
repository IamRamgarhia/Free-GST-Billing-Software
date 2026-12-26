// v1.10.90 - the "Browse" button next to a folder box: the system's own folder
// window, opened on the PC by the server (a web page can not ask for a folder
// path). Which programs to try, in order: the first one that exists is used.
// A folder to start in goes in the environment (FGSB_PICK_START), never into
// the command text. The Windows script is ASCII-only on purpose.
//
// Standalone on purpose (Node built-ins only): server.js imports it and the
// release ZIP ships it (build-release-zip.mjs). Tested in scripts/safe-folder-test.mjs.

export const PICK_TITLE = 'Choose a folder for Free GST Billing';

// As restore-windows.ps1: a hidden top-most owner window brings the folder
// window in front of the app (the server runs in the background).
const WINDOWS_SCRIPT = [
  'Add-Type -AssemblyName System.Windows.Forms',
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  '$owner = New-Object System.Windows.Forms.Form',
  '$owner.TopMost = $true',
  '$d = New-Object System.Windows.Forms.FolderBrowserDialog',
  `$d.Description = '${PICK_TITLE}'`,
  '$d.ShowNewFolderButton = $true',
  'if ($env:FGSB_PICK_START -and (Test-Path -LiteralPath $env:FGSB_PICK_START)) { $d.SelectedPath = $env:FGSB_PICK_START }',
  '$r = $d.ShowDialog($owner)',
  '$owner.Dispose()',
  "if ($r -eq 'OK') { [Console]::Out.Write($d.SelectedPath) }",
].join('; ');

// -> [{ cmd, args }] to try in order. Each prints the chosen folder; a
// non-zero exit (zenity, kdialog, osascript) or nothing printed is Cancel.
export function folderPickerCommands(platform, home = '') {
  if (platform === 'win32') {
    return [{ cmd: 'powershell.exe', args: ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', WINDOWS_SCRIPT] }];
  }
  if (platform === 'darwin') {
    return [{ cmd: 'osascript', args: ['-e', `POSIX path of (choose folder with prompt "${PICK_TITLE}")`] }];
  }
  return [
    { cmd: 'zenity', args: ['--file-selection', '--directory', `--title=${PICK_TITLE}`] },
    { cmd: 'kdialog', args: ['--getexistingdirectory', home || '.', '--title', PICK_TITLE] },
  ];
}

// What the program printed -> the folder ('' = cancelled). macOS ends it with "/".
export function pickedFolder(stdout) {
  const line = String(stdout || '').replace(/^\uFEFF/, '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)[0] || '';
  const trimmed = line.replace(/[\\/]+$/, '');
  return !trimmed || trimmed.endsWith(':') ? line : trimmed; // "C:\" and "/" stay
}
