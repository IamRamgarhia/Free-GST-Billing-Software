// v1.10.90 - the data folders: is a folder a temporary one that Windows (or
// the system) can empty? The books or a backup kept there can vanish with the
// next clean-up. Asked: "data is not saved in a temp folder".
//
// Standalone on purpose (Node built-ins only): server.js imports it and the
// release ZIP ships it (build-release-zip.mjs). Pure apart from the defaults.
// Tested in scripts/safe-folder-test.mjs.
import os from 'os';
import path from 'path';

// The reason codes -> what the folder is, for a sentence "... is <text>".
export const UNSAFE_TEXT = {
  zip: 'inside a ZIP that was opened without extracting it',
  recycle: 'in the Recycle Bin',
  cache: "in the browser's temporary files",
  temp: 'in a temporary folder',
};

// A segment of the path that says what the folder is.
const ZIP_SEGMENT = [
  /^temp\d+_.*\.zip$/i, // Windows File Explorer: %TEMP%\Temp1_<name>.zip
  /\.zip$/i,            // any other "<name>.zip" folder
  /^rar\$ex/i,          // WinRAR: Rar$EXa1234.5678
  /^7zo/i,              // 7-Zip: 7zO1A2B3C4D
  /^wz[0-9a-f]+$/i,     // WinZip: wz1a2b
];
const RECYCLE_SEGMENT = new Set(['$recycle.bin', 'recycler', '.trash', '.trashes']);
const CACHE_SEGMENT = new Set(['inetcache', 'temporary internet files']);
const POSIX_TEMP = ['/tmp', '/var/tmp', '/private/tmp', '/private/var/folders', '/var/folders', '/dev/shm'];

const inside = (child, parent, p, fold) => {
  if (!parent) return false;
  const rel = p.relative(fold(p.resolve(parent)), fold(p.resolve(child)));
  return rel === '' || (!!rel && !rel.startsWith('..') && !p.isAbsolute(rel));
};

// folder: a full path. -> '' (fine) or a key of UNSAFE_TEXT.
// opts (for the tests): platform, env, tmpdir.
export function unsafeReason(folder, { platform = process.platform, env = process.env, tmpdir = os.tmpdir() } = {}) {
  const raw = String(folder || '').trim();
  if (!raw) return '';
  const win = platform === 'win32';
  const p = win ? path.win32 : path.posix;
  const fold = win ? (s) => s.toLowerCase() : (s) => s;
  const parts = raw.split(win ? /[\\/]+/ : /\/+/).map((s) => s.toLowerCase()).filter(Boolean);
  if (parts.some((s) => ZIP_SEGMENT.some((re) => re.test(s)))) return 'zip';
  const linuxTrash = parts.some((s, i) => s === '.local' && parts[i + 1] === 'share' && parts[i + 2] === 'trash');
  if (linuxTrash || parts.some((s) => RECYCLE_SEGMENT.has(s))) return 'recycle';
  if (parts.some((s) => CACHE_SEGMENT.has(s))) return 'cache';
  // ...\AppData\Local\Temp\..., also when TEMP is written another way (8.3 names).
  const local = parts.findIndex((s, i) => s === 'appdata' && parts[i + 1] === 'local' && parts[i + 2] === 'temp');
  if (local !== -1) return 'temp';
  const roots = win
    ? [tmpdir, env.TEMP, env.TMP, env.LOCALAPPDATA && p.join(env.LOCALAPPDATA, 'Temp'), env.SystemRoot && p.join(env.SystemRoot, 'Temp')]
    : [tmpdir, env.TMPDIR, ...POSIX_TEMP];
  return roots.some((r) => r && p.isAbsolute(r) && inside(raw, r, p, fold)) ? 'temp' : '';
}
