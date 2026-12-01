// v1.10.88 - the bell's backup reminder (src/utils/backupReminder.js).
// Run: node --test scripts/backup-reminder-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupReminder, backupReminderText, daysBetween, addDays, BACKUP_EVERY_DAYS } from '../src/utils/backupReminder.js';

test('days between two dates, across months and a leap day', () => {
  assert.equal(daysBetween('2026-11-28', '2026-12-05'), 7);
  assert.equal(daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.equal(addDays('2026-12-28', 7), '2027-01-04');
  assert.equal(BACKUP_EVERY_DAYS, 7);
});

test('reminds 7 days after the last backup copy, not before', () => {
  assert.equal(backupReminder({ last: '2026-11-29' }, '2026-12-05'), null, '6 days: quiet');
  assert.deepEqual(backupReminder({ last: '2026-11-28' }, '2026-12-05'), { days: 7, never: false });
  assert.deepEqual(backupReminder({ last: '2026-11-01', since: '2026-12-04' }, '2026-12-05'), { days: 34, never: false }, 'the last copy counts, not the first look');
});

test('never made a copy: counts from the first look, so day one is quiet', () => {
  assert.equal(backupReminder({ since: '2026-12-05' }, '2026-12-05'), null);
  assert.deepEqual(backupReminder({ since: '2026-11-20' }, '2026-12-05'), { days: 15, never: true });
  assert.equal(backupReminder({}, '2026-12-05'), null, 'nothing saved yet');
  assert.equal(backupReminder(null, '2026-12-05'), null);
  assert.equal(backupReminder({ last: 'yesterday' }, '2026-12-05'), null, 'a bad saved date is ignored');
});

test('Not now quiets it for 7 days', () => {
  const saved = { last: '2026-11-01', snoozed: addDays('2026-12-05', 7) };
  assert.equal(backupReminder(saved, '2026-12-11'), null);
  assert.deepEqual(backupReminder(saved, '2026-12-12'), { days: 41, never: false });
});

test('the words in the bell', () => {
  assert.equal(backupReminderText({ days: 9, never: false }), 'Your last backup was 9 days ago');
  assert.equal(backupReminderText({ days: 9, never: true }), 'No backup copy off this computer yet');
  assert.equal(backupReminderText(null), '');
});
