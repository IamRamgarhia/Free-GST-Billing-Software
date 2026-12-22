// Run: node --test scripts/backup-groups-test.mjs - the daily backups list in
// Settings, grouped by year and month (v1.10.90, utils/backupGroups.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { groupBackups, dayLabel } from '../src/utils/backupGroups.js';

test('newest year, month and day first, with counts', () => {
  const g = groupBackups([{ date: '2025-11-30' }, { date: '2026-12-20' }, { date: '2026-12-22' }, { date: '2026-01-05' }, { date: 'odd' }]);
  assert.deepEqual(g.map((y) => [y.year, y.count]), [['2026', 3], ['2025', 1], ['Other', 1]]);
  assert.deepEqual(g[0].months.map((m) => [m.name, m.count]), [['December', 2], ['January', 1]]);
  assert.deepEqual(g[0].months[0].days.map((d) => d.date), ['2026-12-22', '2026-12-20']);
});

test('dates the Indian way', () => {
  assert.equal(dayLabel('2026-12-22'), 'Tue 22 Dec');
  assert.equal(dayLabel('2026-01-05'), 'Mon 5 Jan');
  assert.equal(dayLabel('pre-restore-x'), 'pre-restore-x');
});

test('nothing to group', () => assert.deepEqual(groupBackups([]), []));
