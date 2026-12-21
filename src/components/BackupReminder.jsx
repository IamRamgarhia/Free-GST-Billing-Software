// v1.10.88 - the bell's backup reminder (utils/backupReminder.js says when).
// "Back up now" makes the same ZIP as Settings -> Data & Backups -> Create
// Backup; where that cannot run (Docker), the Backups card has Export.
// v1.10.90 (ERR-120) - the run is kept in utils/backupRun.js, so closing and
// opening the bell shows the same backup, its progress and where it was saved.
import { HardDriveDownload } from 'lucide-react';
import { localToday } from '../utils';
import { backupReminderText, snoozeBackupReminder } from '../utils/backupReminder';
import { startBackup, useBackupRun } from '../utils/backupRun';
import BackupStatus from './BackupStatus';

const small = { fontSize: '0.72rem', opacity: 0.85, marginTop: '0.2rem' };
const btn = { fontSize: '0.78rem', padding: '0.3rem 0.65rem' };

export default function BackupReminder({ reminder, onDone, onOpenBackups }) {
  const run = useBackupRun();
  const saved = !!run?.result?.ok;
  const failed = !!run?.result && !saved;
  const notNow = () => { snoozeBackupReminder(localToday()); onDone(); };
  return (
    <div className={`notice ${saved ? 'notice-info' : 'notice-warn'}`} style={{ alignItems: 'flex-start' }}>
      <span className="notice-icon"><HardDriveDownload size={18} aria-hidden="true" /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong>{run?.running ? 'Backing up your books' : saved ? 'Backup saved' : backupReminderText(reminder)}</strong>
        {!run && (
          <div style={small}>Your books are saved on this computer every day. Keep a copy off it too: on a USB stick or Google Drive. This makes one ZIP file and shows you where it is.</div>
        )}
        <BackupStatus run={run} onDone={onDone} />
        {!run?.running && !saved && (
          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" style={btn} onClick={startBackup}
              title="Make a backup ZIP of all your data now (as Settings, Create Backup)">
              {failed ? 'Try again' : 'Back up now'}
            </button>
            {failed && <button type="button" className="btn btn-secondary" style={btn} onClick={onOpenBackups} title="Open the Backups card in Settings, where Export works too">Other ways to back up</button>}
            <button type="button" className="btn btn-secondary" style={btn} onClick={notNow} title="Remind me again in 7 days">Not now</button>
          </div>
        )}
      </div>
    </div>
  );
}
