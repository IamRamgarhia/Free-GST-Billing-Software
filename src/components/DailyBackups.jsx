// v1.9.5 - Backup Management + Trash Bin (in SettingsView.jsx until v1.10.88).
// v1.10.88 - the first row of the one Backups card in Settings -> Data &
// Backups: the automatic daily backups, Backup now, the second backup folder.
// The trash list went: deleted invoices are in the Trash tab of the Invoices
// screen (since v1.10.84), and this row says so with a button to open it.
import { useEffect, useState } from 'react';
import { Save as SaveIcon, Trash2 } from 'lucide-react';
import { getBackupsList, restoreBackup, triggerBackup, deleteBackup, getBackupFolder, setBackupFolder, FOLDERS_CHANGED } from '../store';
import { toast } from './Toast';
import { record as recordHappyMoment } from '../utils/happyMoments';
import { confirmAction } from './ConfirmModal';
import HelpButton from './HelpButton';
import BrowseButton from './FolderBrowse';

export default function DailyBackups({ onOpenTrash }) {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  // v1.10.80 (#99) - extra backup folder (another drive).
  const [backupFolder, setBackupFolderState] = useState({ path: '', error: '' });
  const [folderInput, setFolderInput] = useState('');
  const [folderBusy, setFolderBusy] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [b, f] = await Promise.all([
        getBackupsList().catch(() => []),
        getBackupFolder().catch(() => null),
      ]);
      setBackups(b);
      if (f) { setBackupFolderState(f); setFolderInput(f.path || ''); }
    } catch { /* ignore */ }
    setLoading(false);
  };

  const saveBackupFolder = async (value) => {
    setFolderBusy(true);
    try {
      const res = await setBackupFolder(value);
      if (!value) toast('Backups are kept in the app folder only.', 'info');
      else if (res?.error) toast(`Folder saved, but copying today's backup failed: ${res.error}`, 'warning', 9000);
      else toast(`Daily backups are now also copied to ${res.copiesIn}`, 'success', 8000);
      window.dispatchEvent(new Event(FOLDERS_CHANGED)); // v1.10.90 - the temp folder banner
      loadAll();
    } catch (err) {
      toast(err.body?.error || err.message || 'Could not use that folder', 'error', 9000);
    } finally {
      setFolderBusy(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const handleRestoreBackup = async (date) => {
    if (!await confirmAction({
      title: `Restore all data from backup ${date}?`,
      message: 'This OVERWRITES your current data. A copy of your data as it is now is kept first, in data/backups/pre-restore-…, so you can go back to it if the restore looks wrong.',
      confirmLabel: 'Restore backup',
      tone: 'warning',
    })) return;
    try {
      await triggerBackup().catch(() => {}); // today's daily backup, if not made yet
      const res = await restoreBackup(date);
      toast(`Backup restored — please reload the page to see the data.${res?.snapshot ? ` Your data from before is in data/backups/${res.snapshot}.` : ''}`, 'success', 10000);
      recordHappyMoment('restore'); // v1.10.88 - the server said the restore worked
    } catch (err) {
      toast('Restore failed: ' + err.message, 'error');
    }
  };

  // v1.10.22 — reported: "add here delete option i know u added 30 days
  // auto delete but manual delete also u add". Individual backup delete.
  const handleDeleteBackup = async (date) => {
    if (!await confirmAction({
      title: `Delete backup ${date}?`,
      message: 'Auto-backups still run daily, so future data will be safe. This just removes the archived snapshot.',
      confirmLabel: 'Delete backup',
      tone: 'danger',
    })) return;
    try {
      await deleteBackup(date);
      toast(`Backup ${date} deleted`, 'info');
      loadAll();
    } catch (err) {
      toast('Delete failed: ' + err.message, 'error');
    }
  };

  return (
    <div className="settings-row">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h4 className="settings-row-title">Daily automatic backups <HelpButton title="Daily automatic backups" doc="backup#automatic-backups" size={16} style={{ marginLeft: 6 }} /></h4>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
            A copy of all your data every day: the last 14 days are kept, and one a month for a year. Make one now, or restore a day.
          </p>
        </div>
        <button title="Make a backup of all your data right now" className="btn btn-secondary" style={{ fontSize: '0.82rem' }}
          onClick={async () => {
            // v1.10.74 - show an error instead of failing silently
            try {
              await triggerBackup();
              toast("Today's daily backup is kept inside the app's data folder. For a file to copy elsewhere, use Create Backup below.", 'success', 8000);
              loadAll();
            } catch (err) {
              toast('Backup failed: ' + (err.message || 'unknown error'), 'error');
            }
          }}>
          <SaveIcon size={14} /> Backup now
        </button>
      </div>

      {/* v1.10.80 (#99) - requested: backups only on C: are lost when Windows fails. */}
      <div style={{ padding: '0.85rem', background: 'var(--bg-secondary)', borderRadius: 8, marginTop: '0.75rem' }}>
        <label className="form-label" htmlFor="backup-folder">Also keep a copy of every daily backup in this folder <HelpButton title="Backup copy in another folder" doc="backup#backup-copy" size={16} style={{ marginLeft: 6 }} /></label>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input id="backup-folder" type="text" className="form-input" style={{ flex: 1, minWidth: 220 }}
            placeholder={'e.g. D:\\FreeGSTBill or E:\\ (a second drive or USB disk)'}
            value={folderInput} onChange={(e) => setFolderInput(e.target.value)} />
          {/* v1.10.90 - the system's folder window, on the PC. */}
          <BrowseButton start={folderInput.trim()} onPicked={setFolderInput} disabled={folderBusy} />
          <button title="Copy every daily backup to this folder too" type="button" className="btn btn-primary" disabled={folderBusy || folderInput.trim() === (backupFolder.path || '')}
            onClick={() => saveBackupFolder(folderInput.trim())}>Save folder</button>
          {backupFolder.path && (
            <button title="Stop copying backups to the other folder" type="button" className="btn btn-secondary" disabled={folderBusy} onClick={() => saveBackupFolder('')}>Stop copying</button>
          )}
        </div>
        <p className="field-hint" style={{ marginBottom: 0 }}>
          {backupFolder.path
            ? <>Copies go to <strong>{backupFolder.copiesIn}</strong> (the last 14 days and one a month for a year are kept). If this PC fails, install the app again, set the same folder here, and its backups appear in the list below to restore.</>
            : 'Backups are kept in the app folder on this drive. Choose a folder on another drive (D:, a USB disk) so they survive if this drive fails.'}
        </p>
        {backupFolder.error && <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.8rem', margin: '0.35rem 0 0' }}>{backupFolder.error}</p>}
      </div>

      {/* Backups list */}
      <div style={{ padding: '0.85rem', background: 'var(--bg-secondary)', borderRadius: 8, marginTop: '0.75rem' }}>
        <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>📅 Daily backups ({backups.length}) <HelpButton title="Daily backups" doc="backup#restore-daily-backup" size={16} style={{ marginLeft: 6 }} /></h4>
        {loading && backups.length === 0 && <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Loading…</p>}
        {!loading && backups.length === 0 && <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>No backups yet — the first will be created at midnight or click "Backup now" above.</p>}
        <div style={{ maxHeight: 260, overflowY: 'auto' }}>
          {backups.map(b => (
            <div key={b.date} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '0.4rem 0.6rem', marginBottom: '0.25rem',
              background: 'var(--card)', borderRadius: 4, fontSize: '0.82rem',
            }}>
              <div>
                <strong>{b.date}</strong>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {b.createdAt ? new Date(b.createdAt).toLocaleTimeString('en-IN') : ''}
                  {b.onlyInBackupFolder ? ' · in your backup folder only' : (b.inBackupFolder ? ' · also in your backup folder' : '')}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button title={`Replace your current data with the backup of ${b.date}`} className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                  onClick={() => handleRestoreBackup(b.date)}>
                  Restore
                </button>
                {!b.onlyInBackupFolder && (
                  <button className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', color: '#dc2626', borderColor: '#fca5a5' }}
                    onClick={() => handleDeleteBackup(b.date)} title="Delete this backup (the copy in your backup folder stays)">
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* v1.10.88 - the trash list was here; the Invoices screen has it now. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
        <span style={{ flex: '1 1 260px' }}>Deleted invoices stay in the Trash for 30 days. Restore them, or delete them for good, from the Trash tab on the Invoices screen.</span>
        {onOpenTrash && (
          <button title="Go to the invoice list on the Dashboard and open its Trash tab" type="button" className="btn btn-secondary" style={{ fontSize: '0.82rem' }} onClick={onOpenTrash}>
            <Trash2 size={14} /> Open the Trash on the Invoices screen
          </button>
        )}
      </div>
    </div>
  );
}
