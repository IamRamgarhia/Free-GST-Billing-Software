// v1.10.87 (user report, ERR-102) - the Windows restore script checks the ZIP
// before it touches the books. Runs the real script with FGSB_RESTORE_ZIP
// (no file picker) against throwaway books. Windows only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '..', 'release-templates', '_system-scripts', 'restore-windows.ps1');
const skip = process.platform !== 'win32' && 'Windows only';
const ps = (args, env = {}) => spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...args],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env }, timeout: 120000 });

const root = skip ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-restore-test-'));
const zip = (name, files) => {
  const dir = path.join(root, 'src-' + name);
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), body);
  }
  const out = path.join(root, name + '.zip');
  const r = ps(['-Command', `Compress-Archive -Path '${dir}\\*' -DestinationPath '${out}' -Force`]);
  assert.equal(r.status, 0, r.stderr);
  return out;
};
const restore = (name, zipPath) => {
  const home = path.join(root, 'home-' + name);
  fs.mkdirSync(path.join(home, 'data', 'bills'), { recursive: true });
  fs.writeFileSync(path.join(home, 'data', 'profile.json'), '{"name":"OLD"}');
  fs.writeFileSync(path.join(home, 'data', 'bills', 'a.json'), '{}');
  const r = ps(['-File', script], { FGSB_HOME: home, FGSB_RESTORE_ZIP: zipPath });
  const data = path.join(home, 'data');
  return { ...r, profile: fs.readFileSync(path.join(data, 'profile.json'), 'utf8').trim(), bills: fs.readdirSync(path.join(data, 'bills')) };
};

test('a backup ZIP replaces the books and keeps a pre-restore copy', { skip }, () => {
  const r = restore('good', zip('good', { 'profile.json': '{"name":"NEW"}', 'bills/b.json': '{}' }));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.profile, '{"name":"NEW"}');
  assert.deepEqual(r.bills, ['b.json']);
  assert.match(r.stdout, /pre-restore-/);
});

test('books inside one folder still restore', { skip }, () => {
  const r = restore('nested', zip('nested', { 'data/profile.json': '{"name":"NESTED"}', 'data/bills/n.json': '{}' }));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.profile, '{"name":"NESTED"}');
});

test('a ZIP holding a ZIP (Google Drive folder download) changes nothing', { skip }, () => {
  const inner = zip('inner-src', { 'profile.json': '{"name":"NEW"}' });
  const outer = path.join(root, 'outer.zip');
  assert.equal(ps(['-Command', `Compress-Archive -Path '${inner}' -DestinationPath '${outer}' -Force`]).status, 0);
  const r = restore('outer', outer);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /another ZIP inside/);
  assert.equal(r.profile, '{"name":"OLD"}');
  assert.deepEqual(r.bills, ['a.json']);
});

test('a ZIP that is not a backup changes nothing', { skip }, () => {
  const r = restore('junk', zip('junk', { 'readme.txt': 'x' }));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /does not look like a Free GST Billing backup/);
  assert.equal(r.profile, '{"name":"OLD"}');
});

test.after(() => { if (root) fs.rmSync(root, { recursive: true, force: true }); });
