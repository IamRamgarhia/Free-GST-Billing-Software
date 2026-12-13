// v1.10.90 (ERR-120) - the one backup ZIP run, shared by the bell's reminder
// and Settings -> Data & Backups. It lives here, not in a component, so closing
// the bell does not lose it; after a reload the server still knows
// (GET /api/control-panel/backup-progress).
//
// State: null (nothing yet), { running: true, pct?, folder? } or
// { running: false, result: { ok, file, sizeBytes, at, besideBooks } | { ok: false, at, error } }.
import { useEffect, useSyncExternalStore } from 'react';
import { localToday } from '../utils';
import { markBackupCopied } from './backupReminder';
import { toast } from '../components/Toast';

let state = null;
let following = false;
const listeners = new Set();
const set = (next) => { state = next; listeners.forEach((fn) => fn()); };
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const URL_PROGRESS = '/api/control-panel/backup-progress';
const ask = async () => {
  try { const r = await fetch(URL_PROGRESS, { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; }
};
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// A backup made today stops the bell's reminder (counted once a day, so again is harmless).
const madeToday = (result) => !!result?.ok && new Date(result.at).toLocaleDateString('sv-SE') === localToday();

export const openBackupsFolder = () => fetch('/api/control-panel/open-backups-folder', { method: 'POST' }).catch(() => {});

function finish(result) {
  if (madeToday(result)) markBackupCopied(localToday());
  set({ running: false, result });
  if (result.ok) toast(`Backup saved: ${result.file}`, 'success', 12000, [{ label: 'Open folder', onClick: openBackupsFolder }]);
  else toast(`The backup was not made: ${result.error}`, 'error', 10000);
}

export async function startBackup() {
  if (state?.running) return;
  set({ running: true });
  let result = null;
  fetch('/api/control-panel/backup', { method: 'POST' })
    .then((r) => r.json())
    .then((r) => { result = { at: new Date().toISOString(), ...r, error: r.ok ? undefined : r.error || 'The server did not say why.' }; })
    .catch(() => { result = { ok: false, at: new Date().toISOString(), error: 'The app did not answer. Is it still running?' }; });
  while (!result) {
    await wait(300);
    const p = result ? null : await ask();
    if (p?.running && !result) set(p);
  }
  finish(result);
}

// After a reload: pick up a run that is still going, or one that ended today.
async function lookAgain() {
  if (state || following) return;
  following = true;
  try {
    let p = await ask();
    const wasRunning = !!p?.running;
    while (p?.running && !state?.result) { set(p); await wait(500); p = await ask(); }
    if (p?.result && wasRunning) finish(p.result);
    else if (madeToday(p?.result)) { markBackupCopied(localToday()); set(p); }
    else if (wasRunning) set(null); // the app stopped meanwhile
  } finally { following = false; }
}

export function useBackupRun() {
  useEffect(() => { lookAgain(); }, []);
  const s = useSyncExternalStore(subscribe, () => state);
  // A result from an earlier day is old news (the app can stay open for weeks).
  return s?.result && new Date(s.result.at).toLocaleDateString('sv-SE') !== localToday() ? null : s;
}
