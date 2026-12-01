// v1.10.88 - the bell's backup reminder.
//
// The server already saves a dated copy of the books every day
// (data/backups, server.js runDailyBackup), but on the SAME computer: a dead
// disk or a stolen PC takes those too. So the reminder is about a copy OFF
// this computer. The app cannot see a pen drive, so it counts the things that
// make such a copy: a backup ZIP (Settings -> Data & Backups -> Create Backup,
// or "Back up now" in the bell) and an Export (with or without Google Drive).
// Seven days after the last one the bell says so; "Not now" (or Mark all as
// read) quiets it for seven days.
//
// Saved in this browser as { last, since, snoozed } (YYYY-MM-DD each), and
// mirrored to the data folder (utils/prefsMirror.js) like other reminders.
// `since` is the first day this version looked, so a new install (or an
// update) is not reminded on day one.
// Pure except the three storage helpers at the end
// (tested in scripts/backup-reminder-test.mjs).

export const BACKUP_EVERY_DAYS = 7;
export const BACKUP_COPY_KEY = 'freegstbill_backupCopy';

const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const utc = (d) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));

// Whole days from date a to date b (both YYYY-MM-DD).
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);

export const addDays = (d, n) => new Date(utc(d) + n * 86400000).toISOString().slice(0, 10);

// null, or { days, never } when the bell should remind today.
export function backupReminder(saved, today) {
  const s = saved || {};
  const base = isDate(s.last) ? s.last : isDate(s.since) ? s.since : '';
  if (!base || !isDate(today)) return null;
  const days = daysBetween(base, today);
  if (days < BACKUP_EVERY_DAYS) return null;
  if (isDate(s.snoozed) && today < s.snoozed) return null;
  return { days, never: !isDate(s.last) };
}

// The words in the bell.
export function backupReminderText(r) {
  if (!r) return '';
  return r.never ? 'No backup copy off this computer yet' : `Your last backup was ${r.days} days ago`;
}

// ---- storage (this browser; mirrored to the data folder) ----
const read = () => {
  try { return JSON.parse(localStorage.getItem(BACKUP_COPY_KEY) || '{}') || {}; } catch { return {}; }
};
const write = (v) => {
  try { localStorage.setItem(BACKUP_COPY_KEY, JSON.stringify(v)); } catch { /* storage blocked */ }
  return v;
};

// What is saved; the first look starts the count.
export const readBackupCopy = (today) => {
  const s = read();
  return isDate(s.since) || isDate(s.last) ? s : write({ ...s, since: today });
};
// A backup ZIP or an export was just made.
export const markBackupCopied = (today) => write({ ...read(), last: today, snoozed: '' });
// "Not now": quiet for seven days.
export const snoozeBackupReminder = (today) => write({ ...read(), snoozed: addDays(today, BACKUP_EVERY_DAYS) });
