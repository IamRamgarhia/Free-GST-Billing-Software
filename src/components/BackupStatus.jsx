// v1.10.90 (ERR-120) - what the backup ZIP is doing: a bar and the folder while
// it runs, then the file, its size and where it is. Used by the bell's reminder
// and by Settings -> Data & Backups (`last`: the newest ZIP, when none ran today).
import { openBackupsFolder } from '../utils/backupRun';

const small = { fontSize: '0.78rem', margin: '0.35rem 0 0', lineHeight: 1.5 };
const place = { ...small, overflowWrap: 'anywhere', userSelect: 'all', fontWeight: 600 };
const size = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const btn = { fontSize: '0.78rem', padding: '0.3rem 0.65rem' };

export default function BackupStatus({ run, last = null, onDone, style }) {
  if (run?.running) {
    const pct = typeof run.pct === 'number' ? run.pct : null;
    return (
      <div style={style}>
        <div className={`update-bar${pct === null ? ' update-bar-moving' : ''}`} style={{ margin: '0.5rem 0 0' }} role="progressbar"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? undefined} aria-label="Backup progress">
          <div style={pct === null ? undefined : { width: `${pct}%` }} />
        </div>
        <p style={small}>{pct === null ? 'Making your backup…' : `Making your backup: ${pct}% done.`}{run.folder && ' Saving to:'}</p>
        {run.folder && <p style={place}>{run.folder}</p>}
        <p style={small}>You can close this and keep working. The backup carries on.</p>
      </div>
    );
  }
  const result = run?.result;
  if (result && !result.ok) {
    return <p role="alert" style={{ ...small, ...style, color: 'var(--danger)' }}>The backup was not made: {result.error}</p>;
  }
  const made = result || last;
  if (!made) return null;
  return (
    <div style={style}>
      <p style={small}>{result ? 'Saved as one ZIP file' : 'Last backup file'} ({size(made.sizeBytes)}, {when(made.at)}):</p>
      <p style={place}>{made.file}</p>
      {result?.besideBooks && <p style={small}>Windows did not allow saving in Documents, so it is in the backups folder next to your books.</p>}
      {result && <p style={small}>It holds your invoices, clients, products and settings. Copy it to a USB stick or Google Drive.{result.canRestore && ' To bring it back: Settings, Data & Backups, Choose Backup ZIP.'}</p>}
      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
        {onDone && <button type="button" className="btn btn-primary" style={btn} onClick={onDone} title="Close this message">Done</button>}
        <button type="button" className="btn btn-secondary" style={btn} onClick={openBackupsFolder} title="Open the folder with this backup file">Open folder</button>
      </div>
    </div>
  );
}
