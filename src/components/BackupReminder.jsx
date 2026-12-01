// v1.10.88 - the bell's backup reminder (utils/backupReminder.js says when).
// "Back up now" makes the same ZIP as Settings -> Data & Backups -> Create
// Backup; where that cannot run (a phone, Docker), Settings opens on the
// Backups card instead, where Export works.
import { useState } from 'react';
import { HardDriveDownload } from 'lucide-react';
import { localToday } from '../utils';
import { backupReminderText, markBackupCopied, snoozeBackupReminder } from '../utils/backupReminder';
import { toast } from './Toast';

const small = { fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' };
const btn = { fontSize: '0.78rem', padding: '0.3rem 0.65rem' };

export default function BackupReminder({ reminder, onDone, onOpenBackups }) {
  const [busy, setBusy] = useState(false);
  const backUpNow = async () => {
    setBusy(true);
    let result = null;
    try {
      const r = await fetch('/api/control-panel/backup', { method: 'POST' });
      result = await r.json();
    } catch { /* fall through to Settings */ }
    setBusy(false);
    if (result?.ok) {
      markBackupCopied(localToday());
      toast('Backup saved in Documents/FreeGSTBill Backups. Copy that ZIP to a USB stick or Google Drive.', 'success', 9000);
      onDone();
      return;
    }
    toast('The backup could not be made from here. Use Create Backup or Export on this card.', 'info', 8000);
    onOpenBackups();
  };
  const notNow = () => { snoozeBackupReminder(localToday()); onDone(); };
  return (
    <div className="notice notice-warn" style={{ alignItems: 'flex-start' }}>
      <span className="notice-icon"><HardDriveDownload size={18} aria-hidden="true" /></span>
      <div style={{ flex: 1 }}>
        <strong>{backupReminderText(reminder)}</strong>
        <div style={small}>Your books are saved on this computer every day. Keep a copy off it too: on a USB stick or Google Drive.</div>
        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" style={btn} disabled={busy} onClick={backUpNow}
            title="Make a backup ZIP of all your data now (as Settings, Create Backup)">
            {busy ? 'Backing up…' : 'Back up now'}
          </button>
          <button type="button" className="btn btn-secondary" style={btn} onClick={notNow} title="Remind me again in 7 days">
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
