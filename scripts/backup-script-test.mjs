// v1.10.90 (ERR-120, ERR-121) - the Windows backup script: what goes in the ZIP,
// what the app reads from it, and that a restore keeps this PC's own files.
// Runs the real scripts on throwaway books. Run: node --test scripts/backup-script-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { backupStepFromLine, isOwnBackupZip } from '../src/utils/installKind.js';
import { unzipSync } from 'fflate';

test('the lines the app reads', () => {
  assert.deepEqual(backupStepFromLine('  Saving to: C:\\Users\\x\\My Files'), { folder: 'C:\\Users\\x\\My Files' });
  assert.deepEqual(backupStepFromLine('  45% done'), { pct: 45 });
  assert.deepEqual(backupStepFromLine('  Saved: /home/x/b.zip'), { file: '/home/x/b.zip' });
  assert.equal(backupStepFromLine('  [OK] Backup created - 1 MB'), null);
});

test('only a backup ZIP on this computer is ever opened', () => {
  const name = 'backup-2026-12-13_17-31-07.zip';
  for (const ok of [`C:\\My Files\\${name}`, `/home/x/Documents/${name}`]) assert.ok(isOwnBackupZip(ok), ok);
  for (const bad of [`\\\\evil\\s\\${name}`, `//evil/s/${name}`, `C:\\\\x\\${name}`, `\\\\?\\C:\\${name}`, `x\\${name}`, `C:\\a" /root,\\${name}`, 'C:\\calc.exe', `C:\\${name}\n`, null, {}]) {
    assert.equal(isOwnBackupZip(bad), false, String(bad));
  }
});

const skip = process.platform !== 'win32' && 'Windows only';
const scripts = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'release-templates', '_system-scripts');
const run = (name, env) => spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(scripts, name)],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FGSB_FROM_APP: '1', ...env }, timeout: 120000 });

test('the ZIP holds the books only, says where it is, and restores', { skip }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-backup-test-'));
  try {
    const home = path.join(root, 'home');
    const data = path.join(home, 'data');
    const to = path.join(root, 'मेरी फ़ाइलें [1]'); // any language, and brackets
    const put = (rel, body) => { const f = path.join(data, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };
    put('profile.json', '{"name":"BOOKS"}');
    put('bills/INV [1].json', '{"n":1}');
    fs.mkdirSync(path.join(data, 'clients'));
    put('backups/2026-12-01/profile.json', 'daily');
    put('phone-access/key.pem', 'PRIVATE');
    put('port.txt', '47000');
    put('server.lock', '{}');

    const b = run('backup-windows.ps1', { FGSB_HOME: home, FGSB_BACKUP_TO: to });
    assert.equal(b.status, 0, b.stdout + b.stderr);
    const steps = Object.assign({}, ...b.stdout.split(/\r?\n/).map(backupStepFromLine).filter(Boolean));
    assert.equal(steps.folder, to);
    assert.equal(steps.pct, 100);
    assert.ok(fs.existsSync(steps.file), steps.file);
    assert.deepEqual(fs.readdirSync(to), [path.basename(steps.file)], 'no .partial left');
    assert.deepEqual(Object.keys(unzipSync(fs.readFileSync(steps.file))).filter((n) => !n.endsWith('/')).sort(), ['bills/INV [1].json', 'profile.json']);

    put('profile.json', '{"name":"CHANGED"}');
    put('bills/later.json', '{}');
    const r = run('restore-windows.ps1', { FGSB_HOME: home, FGSB_RESTORE_ZIP: steps.file });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const read = (rel) => fs.readFileSync(path.join(data, rel), 'utf8');
    assert.equal(read('profile.json'), '{"name":"BOOKS"}');
    assert.deepEqual(fs.readdirSync(path.join(data, 'bills')), ['INV [1].json']);
    assert.ok(fs.existsSync(path.join(data, 'clients')), 'an empty folder comes back too');
    assert.equal(read('backups/2026-12-01/profile.json'), 'daily', 'the daily copies stay');
    assert.equal(read('phone-access/key.pem'), 'PRIVATE', 'the paired phones stay');
    assert.equal(read('port.txt'), '47000');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
