// v1.10.90 (#292) - "Update from a file": a PC with no internet is updated
// with the Setup or ZIP downloaded on another PC and brought over by USB.
// What the file must be before anything runs: the right kind for this copy,
// a version not older than the running one, a sane size. Used twice: by the
// page before uploading (it shows the version and asks), and by the server
// again before running (never trust the sender). Pure, bytes in (Uint8Array
// or Buffer), so scripts/update-file-test.mjs tests it in Node.
//
// The server imports it, so the release ZIP ships it (build-release-zip.mjs).
import { unzipSync, strFromU8 } from 'fflate';

export const UPDATE_FILE_MAX = 200 * 1024 * 1024;
const MIN_SIZE = 5 * 1024 * 1024; // the v1.10.89 Setup is 40 MB, the ZIP 26 MB
// The Setup's version resource sits in its first megabyte (about 0.9 MB in);
// the page reads only this much of the file.
export const EXE_HEAD_BYTES = 4 * 1024 * 1024;

export const FILE_NAMES = { exe: 'Free-GST-Billing-Windows-Setup.exe', zip: 'Free-GST-Billing.zip' };

// Which file this copy takes: the Setup for a copy the Windows Setup
// installed, the ZIP for a ZIP copy, none for a copy that updates by
// installing its own package (.deb, AppImage, Docker, Mac app).
export function updateFileKind({ installed, installKind } = {}) {
  if (installed) return 'exe';
  return !installKind || installKind === 'zip' ? 'zip' : null;
}

const versionOf = (s) => (/^\d+\.\d+\.\d+$/.test(String(s || '')) ? String(s) : null);

export function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i += 1) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
  return 0;
}

const indexOf = (bytes, needle, from = 0, to = bytes.length) => {
  outer: for (let i = from; i <= Math.min(to, bytes.length) - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) if (bytes[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
};
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const utf16 = (s) => [...s].flatMap((c) => [c.charCodeAt(0), 0]);
const FIXED_INFO = [0xbd, 0x04, 0xef, 0xfe]; // VS_FIXEDFILEINFO signature
const PRODUCT = utf16('Free GST Billing');

// The version Inno Setup stamps into the Setup (VersionInfoVersion in
// installer/free-gst-billing.iss, from package.json): "1.10.90", or null when
// this is not a Windows program or not our Setup.
export function exeVersion(bytes) {
  if (!bytes || bytes.length < 64 || bytes[0] !== 0x4d || bytes[1] !== 0x5a) return null; // "MZ"
  for (let i = indexOf(bytes, FIXED_INFO); i >= 0; i = indexOf(bytes, FIXED_INFO, i + 1)) {
    if (u32(bytes, i + 4) !== 0x10000) continue;
    // Our product name follows in the same version resource.
    if (indexOf(bytes, PRODUCT, i, i + 4096) < 0) continue;
    const ms = u32(bytes, i + 8);
    const ls = u32(bytes, i + 12);
    return versionOf(`${ms >>> 16}.${ms & 0xffff}.${ls >>> 16}`);
  }
  return null;
}

// The version in a release ZIP (Free-GST-Billing/_system/package.json), or
// null when it is not our release ZIP (the source-code ZIP has no _system/).
export function zipVersion(bytes) {
  let hasServer = false;
  let files;
  try {
    files = unzipSync(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), {
      filter: (f) => {
        if (/^[^/]+\/_system\/server\.js$/.test(f.name)) hasServer = true;
        return /^[^/]+\/_system\/package\.json$/.test(f.name) && f.originalSize < 1024 * 1024;
      },
    });
  } catch {
    return null;
  }
  const pkgs = Object.values(files);
  if (!hasServer || pkgs.length !== 1) return null;
  try {
    const pkg = JSON.parse(strFromU8(pkgs[0]));
    return pkg.name === 'free-gst-billing-software' ? versionOf(pkg.version) : null;
  } catch {
    return null;
  }
}

// The file's SHA-256 as 64 hex characters, to compare with the one GitHub
// shows next to each file on the Releases page. Web Crypto: the page (a
// secure context on localhost) and Node 20+ both have it; null without it.
export async function sha256Hex(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = new Uint8Array(await subtle.digest('SHA-256', bytes));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// { ok: true, version, same } or { ok: false, problem } (a sentence for the page).
// `bytes` may be only the file's start for the Setup (EXE_HEAD_BYTES); `size`
// is the whole file's. allowSame: the same version again repairs the copy
// (the Unix updater stops at "Nothing to do", so not there).
export function checkUpdateFile({ kind, bytes, size, current, allowSame = true }) {
  if (!kind) return { ok: false, problem: 'This copy is not updated from a file: it updates by installing its own new package.' };
  const want = FILE_NAMES[kind];
  if (!size || size < MIN_SIZE) return { ok: false, problem: `This file is too small to be ${want}. It may not have copied completely: copy it again.` };
  if (size > UPDATE_FILE_MAX) return { ok: false, problem: `This file is too big to be ${want}.` };
  const head = bytes && bytes.length >= 2 ? `${bytes[0]},${bytes[1]}` : '';
  const isExe = head === '77,90';
  const isZip = head === '80,75';
  if (kind === 'exe' && isZip) return { ok: false, problem: `This is a ZIP. This copy was installed with the Windows Setup: pick ${want}.` };
  if (kind === 'zip' && isExe) return { ok: false, problem: `This is a Windows program. This copy is the ZIP version: pick ${want}.` };
  const version = kind === 'exe' ? exeVersion(bytes) : zipVersion(bytes);
  if (!version) return { ok: false, problem: `This is not ${want} from the Free GST Billing release page, or it is damaged.` };
  const cmp = versionOf(current) ? compareVersions(version, current) : 1;
  if (cmp < 0) return { ok: false, problem: `This file is version ${version}, older than the version you have (${current}). Download the latest one.` };
  if (cmp === 0 && !allowSame) return { ok: false, problem: `This file is version ${version}, the version you already have. Nothing to update.` };
  return { ok: true, version, same: cmp === 0 };
}
