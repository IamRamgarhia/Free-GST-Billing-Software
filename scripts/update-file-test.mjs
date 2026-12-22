// node --test scripts/update-file-test.mjs
// v1.10.90 (#292) - "Update from a file": what the picked file must be before
// it is run (src/utils/updateFile.js). Synthetic files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import { checkUpdateFile, exeVersion, zipVersion, updateFileKind, compareVersions, UPDATE_FILE_MAX } from '../src/utils/updateFile.js';

const MB = 1024 * 1024;

// A Windows program with the version resource Inno Setup writes.
function fakeSetup(version, product = 'Free GST Billing') {
  const [a, b, c] = version.split('.').map(Number);
  const buf = Buffer.alloc(8192);
  buf.write('MZ', 0, 'latin1');
  const at = 1000;
  buf.writeUInt32LE(0xfeef04bd, at);
  buf.writeUInt32LE(0x10000, at + 4);
  buf.writeUInt32LE(((a << 16) | b) >>> 0, at + 8);
  buf.writeUInt32LE(((c << 16) | 0) >>> 0, at + 12);
  buf.write(product, at + 400, 'utf16le');
  return buf;
}

function fakeZip(version, { root = 'Free-GST-Billing', server = true, name = 'free-gst-billing-software' } = {}) {
  const files = { [`${root}/_system/package.json`]: strToU8(JSON.stringify({ name, version })) };
  if (server) files[`${root}/_system/server.js`] = strToU8('// server');
  return Buffer.from(zipSync(files));
}

test('the right file for each kind of copy', () => {
  assert.equal(updateFileKind({ installed: true, installKind: 'zip' }), 'exe');
  assert.equal(updateFileKind({ installed: false, installKind: 'zip' }), 'zip');
  assert.equal(updateFileKind({ installed: false, installKind: '' }), 'zip');
  assert.equal(updateFileKind({}), 'zip');
  for (const k of ['deb', 'appimage', 'docker', 'macapp']) assert.equal(updateFileKind({ installKind: k }), null);
});

test('exeVersion reads the version Inno Setup stamps', () => {
  assert.equal(exeVersion(fakeSetup('1.10.90')), '1.10.90');
  assert.equal(exeVersion(fakeSetup('2.0.123')), '2.0.123');
});

test('exeVersion refuses other programs and non-programs', () => {
  assert.equal(exeVersion(fakeSetup('1.10.90', 'Other App Ltd')), null);
  const notMz = fakeSetup('1.10.90'); notMz.write('PK', 0, 'latin1');
  assert.equal(exeVersion(notMz), null);
  assert.equal(exeVersion(Buffer.from('MZ')), null);
  assert.equal(exeVersion(null), null);
  const plain = Buffer.alloc(5000); plain.write('MZ', 0, 'latin1');
  assert.equal(exeVersion(plain), null);
});

test('exeVersion skips a signature with the wrong struct version', () => {
  const buf = fakeSetup('1.10.90');
  const decoy = Buffer.alloc(16); decoy.writeUInt32LE(0xfeef04bd, 0); decoy.writeUInt32LE(0x20000, 4);
  decoy.copy(buf, 200);
  assert.equal(exeVersion(buf), '1.10.90');
});

test('zipVersion reads _system/package.json of a release ZIP', () => {
  assert.equal(zipVersion(fakeZip('1.10.90')), '1.10.90');
  assert.equal(zipVersion(new Uint8Array(fakeZip('1.10.91'))), '1.10.91');
});

test('zipVersion refuses the source-code ZIP, another app and junk', () => {
  assert.equal(zipVersion(fakeZip('1.10.90', { server: false })), null);
  assert.equal(zipVersion(fakeZip('1.10.90', { name: 'something-else' })), null);
  assert.equal(zipVersion(fakeZip('not-a-version')), null);
  assert.equal(zipVersion(Buffer.from(zipSync({ 'IamRamgarhia-Free-GST-Billing-Software-abc/package.json': strToU8('{"name":"free-gst-billing-software","version":"9.9.9"}') }))), null);
  assert.equal(zipVersion(Buffer.from('PK not really a zip')), null);
  const bad = Buffer.from(zipSync({ 'Free-GST-Billing/_system/package.json': strToU8('{oops'), 'Free-GST-Billing/_system/server.js': strToU8('') }));
  assert.equal(zipVersion(bad), null);
});

test('a newer Setup passes; the same version passes as a repair', () => {
  assert.deepEqual(checkUpdateFile({ kind: 'exe', bytes: fakeSetup('1.10.91'), size: 40 * MB, current: '1.10.90' }), { ok: true, version: '1.10.91', same: false });
  assert.deepEqual(checkUpdateFile({ kind: 'exe', bytes: fakeSetup('1.10.90'), size: 40 * MB, current: '1.10.90' }), { ok: true, version: '1.10.90', same: true });
});

test('a newer ZIP passes; the same version only where a repair works', () => {
  assert.equal(checkUpdateFile({ kind: 'zip', bytes: fakeZip('1.11.0'), size: 26 * MB, current: '1.10.90' }).ok, true);
  const same = checkUpdateFile({ kind: 'zip', bytes: fakeZip('1.10.90'), size: 26 * MB, current: '1.10.90', allowSame: false });
  assert.equal(same.ok, false);
  assert.match(same.problem, /already have/);
});

test('an older file is refused', () => {
  const r = checkUpdateFile({ kind: 'exe', bytes: fakeSetup('1.10.89'), size: 40 * MB, current: '1.10.90' });
  assert.equal(r.ok, false);
  assert.match(r.problem, /older than the version you have \(1\.10\.90\)/);
  assert.equal(checkUpdateFile({ kind: 'zip', bytes: fakeZip('1.9.99'), size: 26 * MB, current: '1.10.0' }).ok, false);
});

test('the wrong kind of file says which one to pick', () => {
  const a = checkUpdateFile({ kind: 'exe', bytes: fakeZip('1.10.91'), size: 26 * MB, current: '1.10.90' });
  assert.match(a.problem, /This is a ZIP.*Free-GST-Billing-Windows-Setup\.exe/);
  const b = checkUpdateFile({ kind: 'zip', bytes: fakeSetup('1.10.91'), size: 40 * MB, current: '1.10.90' });
  assert.match(b.problem, /Windows program.*Free-GST-Billing\.zip/);
});

test('sizes that cannot be a release are refused', () => {
  assert.match(checkUpdateFile({ kind: 'exe', bytes: fakeSetup('1.10.91'), size: MB, current: '1.10.90' }).problem, /too small/);
  assert.match(checkUpdateFile({ kind: 'exe', bytes: fakeSetup('1.10.91'), size: 0, current: '1.10.90' }).problem, /too small/);
  assert.match(checkUpdateFile({ kind: 'zip', bytes: fakeZip('1.10.91'), size: UPDATE_FILE_MAX + 1, current: '1.10.90' }).problem, /too big/);
});

test('a damaged or foreign file is refused', () => {
  assert.match(checkUpdateFile({ kind: 'exe', bytes: fakeSetup('1.10.91', 'Not Ours'), size: 40 * MB, current: '1.10.90' }).problem, /not Free-GST-Billing-Windows-Setup\.exe/);
  assert.match(checkUpdateFile({ kind: 'zip', bytes: Buffer.from('hello'), size: 26 * MB, current: '1.10.90' }).problem, /not Free-GST-Billing\.zip/);
  assert.equal(checkUpdateFile({ kind: 'zip', bytes: null, size: 26 * MB, current: '1.10.90' }).ok, false);
});

test('a copy that updates by its own package takes no file', () => {
  assert.match(checkUpdateFile({ kind: null, bytes: fakeZip('2.0.0'), size: 26 * MB, current: '1.0.0' }).problem, /own new package/);
});

test('an unknown running version does not block the update', () => {
  assert.equal(checkUpdateFile({ kind: 'zip', bytes: fakeZip('1.10.91'), size: 26 * MB, current: 'unknown' }).ok, true);
});

test('compareVersions compares numbers, not text', () => {
  assert.equal(compareVersions('1.10.10', '1.10.9'), 1);
  assert.equal(compareVersions('1.9.0', '1.10.0'), -1);
  assert.equal(compareVersions('1.10.90', '1.10.90'), 0);
});

// v1.10.90 (security review) - the Yes window the server opens on the PC.
import { confirmText, confirmCommands, saidYes, CONFIRM_TITLE } from '../src/utils/confirmDialog.js';
import { sha256Hex } from '../src/utils/updateFile.js';

const SHA = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

test('sha256Hex gives the standard SHA-256 in hex', async () => {
  assert.equal(await sha256Hex(new TextEncoder().encode('abc')), SHA);
  assert.equal(await sha256Hex(Buffer.from('abc')), SHA);
  assert.equal((await sha256Hex(new Uint8Array(0))).length, 64);
});

test('the Yes window says what, asks for a fresh choice, and shows the name and 16 hex', () => {
  const t = confirmText({ version: '1.10.91', name: 'Free-GST-Billing-Windows-Setup.exe', sha256: SHA });
  assert.match(t, /^Install Free GST Billing version 1\.10\.91 from the file you picked\?/);
  assert.match(t, /Only say Yes if you just chose this file in the app\./);
  assert.match(t, /File: Free-GST-Billing-Windows-Setup\.exe/);
  assert.match(t, /SHA-256: ba7816bf8f01cfea\.\.\./);
  assert.ok(!t.includes(SHA.slice(16, 20)), 'only the first 16 hex');
});

test('the sender\'s file name is cleaned: no control characters, at most 80, never empty', () => {
  assert.match(confirmText({ version: '1', name: 'a\r\nYes\u0007b', sha256: SHA }), /File: aYesb\n/);
  assert.match(confirmText({ version: '1', name: 'x'.repeat(500), sha256: SHA }), new RegExp(`File: x{80}\\n`));
  assert.match(confirmText({ version: '1', name: '', sha256: SHA }), /File: \(no name\)/);
  // markup, escapes and odd versions never reach the question
  const t = confirmText({ version: '1.10.91<b>Yes</b>', name: '<a href=x>ok</a>\\n&amp;.exe', sha256: SHA });
  assert.ok(!/[<>&\\]/.test(t), t);
  assert.match(t, /version \(unknown\)/);
  assert.match(t, /Only say Yes if you just chose this file in the app\.$/, 'the warning is last');
});

test('Windows and macOS read the text from the environment, never from the script', () => {
  const text = "evil'; Remove-Item C:\\ -Recurse; '\" & do shell script \"x";
  for (const p of ['win32', 'darwin']) {
    const all = JSON.stringify(confirmCommands(p, text));
    assert.ok(!all.includes('evil'), `${p} put the text in the command`);
    assert.ok(all.includes('FGSB_CONFIRM_TEXT'), `${p} reads FGSB_CONFIRM_TEXT`);
  }
  const [win] = confirmCommands('win32', text);
  assert.equal(win.cmd, 'powershell.exe');
  assert.ok(win.args.includes('-STA'));
  assert.ok(/^[\x20-\x7e]*$/.test(win.args.join(' ')), 'the Windows script is ASCII-only');
  assert.match(win.args.at(-1), /MessageBox\]::Show\(\$owner, \$env:FGSB_CONFIRM_TEXT, .*'YesNo', 'Warning', 'Button2'\)/);
  assert.match(win.args.at(-1), /\$owner\.TopMost = \$true/);
  assert.match(confirmCommands('darwin', text)[0].args[1], /default button "No"/);
});

test('Linux tries zenity then kdialog, with the text as one argument and no markup', () => {
  const [z, k] = confirmCommands('linux', 'Install <b>x</b>?');
  assert.equal(z.cmd, 'zenity');
  assert.ok(z.args.includes('--question') && z.args.includes('--no-markup'));
  assert.ok(z.args.includes('--text=Install <b>x</b>?'));
  assert.equal(k.cmd, 'kdialog');
  assert.deepEqual(k.args, ['--title', CONFIRM_TITLE, '--yesno', 'Install <b>x</b>?']);
});

test('only an exact Yes installs', () => {
  assert.equal(saidYes('win32', 0, 'Yes'), true);
  assert.equal(saidYes('win32', 0, '\uFEFFYes\r\n'), true);
  assert.equal(saidYes('win32', 0, ''), false);
  assert.equal(saidYes('win32', 0, 'No'), false);
  assert.equal(saidYes('win32', 1, 'Yes'), false);
  assert.equal(saidYes('win32', null, 'Yes'), false); // killed by the timeout
  assert.equal(saidYes('darwin', 0, 'button returned:Yes\n'), true);
  assert.equal(saidYes('darwin', 0, 'button returned:No'), false);
  assert.equal(saidYes('darwin', 1, ''), false);
  assert.equal(saidYes('linux', 0, ''), true);
  assert.equal(saidYes('linux', 1, ''), false);
  assert.equal(saidYes('linux', 5, ''), false); // zenity timeout
});
