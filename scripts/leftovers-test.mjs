// v1.10.90 - leftovers.js and the pre-update backup limit. Scratch folders only.
// Run: node --test scripts/leftovers-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { tidyLeftovers, keepNewest, LEFTOVER_AGE } from '../src/utils/leftovers.js';
import { backupZip } from '../installer/setup-helper.mjs';

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'leftovers-test-'));
const put = (p, old) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, 'x');
  if (old) { const t = (Date.now() - LEFTOVER_AGE - 60_000) / 1000; fs.utimesSync(p, t, t); }
  return p;
};
const ageDir = (p) => { const t = (Date.now() - LEFTOVER_AGE - 60_000) / 1000; fs.utimesSync(p, t, t); };

test('old app leftovers go; books, backups, fresh and foreign files stay', () => {
  const root = scratch();
  const tmp = path.join(root, 'tmp'), data = path.join(root, 'data');
  put(path.join(tmp, 'fgsb-update-ab12', 'update.zip'), true); ageDir(path.join(tmp, 'fgsb-update-ab12'));
  put(path.join(tmp, 'fgsb-remove-cd34', 'x.ps1'), true); ageDir(path.join(tmp, 'fgsb-remove-cd34'));
  put(path.join(tmp, 'fgsb-update-file-new', 'f.exe'), false);
  put(path.join(tmp, 'someone-else', 'a.txt'), true); ageDir(path.join(tmp, 'someone-else'));
  const keep = [
    put(path.join(data, 'bills', 'INV-1.json'), true),
    put(path.join(data, 'meta.json'), true),
    put(path.join(data, 'bills', 'INV-2.json.tmp'), false),
    put(path.join(data, 'backups', '2026-12-01', 'x.tmp'), true),
  ];
  const gone = [put(path.join(data, 'bills', 'INV-1.json.tmp'), true), put(path.join(data, 'meta.json.tmp'), true)];
  const removed = tidyLeftovers({ tmpDir: tmp, dataDir: data });
  assert.equal(removed.length, 4, removed.join('\n'));
  for (const p of gone) assert.ok(!fs.existsSync(p), p);
  for (const p of keep) assert.ok(fs.existsSync(p), p);
  assert.ok(!fs.existsSync(path.join(tmp, 'fgsb-update-ab12')));
  assert.ok(fs.existsSync(path.join(tmp, 'fgsb-update-file-new')), 'a running update is never touched');
  assert.ok(fs.existsSync(path.join(tmp, 'someone-else')), 'other programs\' files stay');
  fs.rmSync(root, { recursive: true, force: true });
});

test('missing folders are fine', () => {
  assert.deepEqual(tidyLeftovers({ tmpDir: path.join(os.tmpdir(), 'no-such-x1'), dataDir: path.join(os.tmpdir(), 'no-such-x2') }), []);
});

test('keepNewest keeps the newest 3 pre-update backups only', () => {
  const dir = scratch();
  const names = ['2026-09-01_10-00-00', '2026-10-01_10-00-00', '2026-11-01_10-00-00', '2026-12-01_10-00-00', '2026-12-20_10-00-00'].map((d) => `pre-update-${d}.zip`);
  for (const n of names) put(path.join(dir, n));
  put(path.join(dir, 'my-own-backup.zip'));
  assert.deepEqual(keepNewest(dir, 'pre-update-', 3), names.slice(0, 2));
  assert.deepEqual(fs.readdirSync(dir).sort(), ['my-own-backup.zip', ...names.slice(2)].sort());
  fs.rmSync(dir, { recursive: true, force: true });
});

test('Setup keeps the newest 3 "books-before-setup" ZIPs', () => {
  const root = scratch();
  put(path.join(root, 'old', 'data', 'bills', 'INV-1.json'));
  const to = path.join(root, 'Setup backups');
  for (const d of ['2026-01-01', '2026-02-01', '2026-03-01']) put(path.join(to, `books-before-setup-${d}.zip`));
  put(path.join(to, 'notes.txt'));
  backupZip(path.join(root, 'old'), to, '2026-12-22-10-00-00');
  assert.deepEqual(fs.readdirSync(to).sort(), ['books-before-setup-2026-02-01.zip', 'books-before-setup-2026-03-01.zip', 'books-before-setup-2026-12-22-10-00-00.zip', 'notes.txt']);
  fs.rmSync(root, { recursive: true, force: true });
});
