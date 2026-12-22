// v1.10.90 (security review) - "Update from a file" installs only after a
// Yes in a window the SERVER opens on the PC's own desktop. The page's own
// confirm can be skipped by any program that posts to 127.0.0.1 (another
// local program, another Windows user on the same PC); this window cannot.
// Built like pickFolder.js: which programs to try, in order (the first one
// that exists is used), one window at a time, a timeout in server.js.
// The text goes in the environment (FGSB_CONFIRM_TEXT) on Windows and macOS,
// never into the script; on Linux it is one argument (no shell, no markup).
// The Windows script is ASCII-only on purpose.
//
// Standalone on purpose (no imports): server.js imports it and the release
// ZIP ships it (build-release-zip.mjs). Tested in scripts/update-file-test.mjs.

export const CONFIRM_TITLE = 'Free GST Billing - update from a file';

// The file name is the sender's: shown only, never used as a path.
const shownName = (name) => [...String(name || '')].filter((c) => c >= ' ' && c !== '\u007f').join('').trim().slice(0, 80) || '(no name)';

export function confirmText({ version, name, sha256 }) {
  return [
    `Install Free GST Billing version ${version} from the file you picked?`,
    '',
    'Only say Yes if you just chose this file in the app.',
    '',
    `File: ${shownName(name)}`,
    `SHA-256: ${String(sha256 || '').slice(0, 16)}...`,
  ].join('\n');
}

// As pickFolder.js: a hidden top-most owner window brings it in front of the
// app (the server runs in the background). No is the default button.
const WINDOWS_SCRIPT = [
  'Add-Type -AssemblyName System.Windows.Forms',
  '$owner = New-Object System.Windows.Forms.Form',
  '$owner.TopMost = $true',
  `$r = [System.Windows.Forms.MessageBox]::Show($owner, $env:FGSB_CONFIRM_TEXT, '${CONFIRM_TITLE}', 'YesNo', 'Warning', 'Button2')`,
  '$owner.Dispose()',
  "if ($r -eq 'Yes') { [Console]::Out.Write('Yes') }",
].join('; ');

// -> [{ cmd, args }] to try in order (ENOENT: try the next one).
export function confirmCommands(platform, text) {
  if (platform === 'win32') {
    return [{ cmd: 'powershell.exe', args: ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', WINDOWS_SCRIPT] }];
  }
  if (platform === 'darwin') {
    return [{ cmd: 'osascript', args: ['-e', `display dialog (system attribute "FGSB_CONFIRM_TEXT") with title "${CONFIRM_TITLE}" buttons {"No", "Yes"} default button "No" with icon caution`] }];
  }
  return [
    { cmd: 'zenity', args: ['--question', '--no-markup', `--title=${CONFIRM_TITLE}`, `--text=${text}`] },
    { cmd: 'kdialog', args: ['--title', CONFIRM_TITLE, '--yesno', text] },
  ];
}

// Did the user say Yes? Only an exact Yes counts; anything else is No.
export function saidYes(platform, exitCode, stdout) {
  if (exitCode !== 0) return false;
  const out = String(stdout || '').replace(/^\uFEFF/, '').trim();
  if (platform === 'win32') return out === 'Yes';
  if (platform === 'darwin') return /^button returned:Yes$/.test(out);
  return true; // zenity / kdialog: exit 0 is Yes, 1 is No
}
