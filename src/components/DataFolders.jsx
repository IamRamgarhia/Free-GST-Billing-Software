// v1.10.90 - Settings -> Data & Backups -> Where your data is: the books
// folder and its size, the daily backups, the backup copy folder, and a backup
// folder for each company (each day a one-company backup file there, as
// "Back up this company" makes), each with Open folder. A folder Windows can
// empty (Temp, a ZIP opened without extracting) gets a red badge.
// Also CompanyFolderAsk: the same question when a business is added.
// Server: GET /api/control-panel/data-folders and the routes next to it.
import { useEffect, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { getDataFolders, setCompanyBackupFolder, openKnownFolder, FOLDERS_CHANGED } from '../store';
import { companySafeName } from '../utils/companyBackup';
import { businessKeyOf } from '../utils';
import { toast } from './Toast';
import HelpButton from './HelpButton';
import BrowseButton from './FolderBrowse';
import { pdfCopiesChoice } from './PdfCopies';
import { PRINT_SETTINGS_EVENT } from '../utils/printSettings';

const formatSize = (bytes) => {
  if (bytes == null) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
};
const open = (which, key) => openKnownFolder(which, key)
  .then((r) => { if (!r.ok) toast(r.error || 'Could not open the folder.', 'error', 8000); })
  .catch((err) => toast(err.message || 'Could not open the folder.', 'error'));
const changed = () => window.dispatchEvent(new Event(FOLDERS_CHANGED));
// "D:\Backups" + DiceCodes -> "D:\Backups\DiceCodes", as the server names it.
const companyFolderIn = (folder, name) => {
  const f = String(folder || '').trim().replace(/[\\/]+$/, '');
  return f ? `${f}${f.includes('/') && !f.includes('\\') ? '/' : '\\'}${companySafeName(name)}` : '';
};

// A folder box with Browse (the system's folder window, on the PC).
export function FolderBox({ id, value, onChange, disabled }) {
  return (
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
      <input id={id} type="text" className="form-input" style={{ flex: 1, minWidth: 220 }} value={value}
        placeholder={'e.g. D:\\Backups'} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
      <BrowseButton start={value.trim()} onPicked={onChange} disabled={disabled} />
    </div>
  );
}

const saveFolder = async (key, name, folder) => {
  const r = await setCompanyBackupFolder(key, folder);
  if (!folder) toast(`${name} is no longer backed up to a folder. The files already there stay.`, 'info');
  else if (r.error) toast(`Folder saved, but today's backup failed: ${r.error}`, 'warning', 9000);
  else toast(`${name} is now backed up every day to ${r.copiesIn}`, 'success', 8000);
  changed();
};
const keepHint = (folder, name) => (
  <p className="field-hint" style={{ marginBottom: 0 }}>
    {folder.trim() ? <>Each day a backup file of {name} goes in <strong>{companyFolderIn(folder, name)}</strong>, in a folder for each year and month. </> : null}
    The last 14 days and one a month for a year are kept. Restore one with Restore one company.
  </p>
);

function FolderLine({ title, path, detail, error, problem, onOpen, children }) {
  return (
    <div className="settings-row">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <h4 className="settings-row-title">
            {title}
            {problem && <span className="folder-badge-warn" title={`This folder is ${problem}. Windows can empty it.`}>Temporary folder</span>}
          </h4>
          {path && <code className="folder-path">{path}</code>}
          {detail && <div className="field-hint" style={{ marginBottom: 0 }}>{detail}</div>}
          {problem && <p role="alert" className="folder-problem">This folder is {problem}. Windows can empty it without asking, and what is in it is gone.</p>}
          {error && <p role="alert" className="folder-problem">{error}</p>}
        </div>
        {onOpen && (
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.82rem' }} onClick={onOpen} title="Open this folder in File Explorer">
            <FolderOpen size={14} /> Open folder
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function CompanyLine({ c, suggested }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (folder) => {
    setBusy(true);
    try {
      await saveFolder(c.key, c.name, folder);
      setEditing(false);
    } catch (err) {
      toast(err.body?.error || err.message || 'Could not use that folder', 'error', 9000);
    }
    setBusy(false);
  };
  const detail = !c.path ? 'Not backed up to a folder of its own.'
    : c.lastDate ? `Backed up every day. Last backup: ${c.lastDate}.` : 'Backed up every day. No backup file there yet.';
  return (
    <FolderLine title={`${c.name}${c.hidden ? ' (hidden)' : ''}`} path={c.copiesIn} detail={detail} error={c.error} problem={c.problem}
      onOpen={c.path ? () => open('company', c.key) : null}>
      {editing ? (
        <div style={{ marginTop: '0.6rem' }}>
          <label className="form-label" htmlFor={`company-folder-${c.key}`}>Back up {c.name} to this folder every day</label>
          <FolderBox id={`company-folder-${c.key}`} value={value} onChange={setValue} disabled={busy} />
          {keepHint(value, c.name)}
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
            <button type="button" className="btn btn-primary" disabled={busy || !value.trim()} onClick={() => save(value.trim())} title="Check the folder and back up this company there every day">
              {busy ? 'Saving…' : 'Save folder'}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setEditing(false)} title="Leave the folder as it is">Cancel</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" style={{ fontSize: '0.82rem' }} disabled={busy}
            onClick={() => { setValue(c.path || suggested || ''); setEditing(true); }}
            title={c.path ? 'Choose another folder for this company' : 'Back up this company to a folder every day'}>
            {c.path ? 'Change folder' : 'Back up to a folder'}
          </button>
          {c.path && (
            <button type="button" className="btn btn-secondary" style={{ fontSize: '0.82rem' }} disabled={busy} onClick={() => save('')}
              title="Stop the daily backup of this company to its folder (the files there stay)">
              Stop
            </button>
          )}
        </div>
      )}
    </FolderLine>
  );
}

export default function DataFolders() {
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState('');
  // v1.10.90 - Settings -> Print & PDF -> Invoice PDFs: copies in Saved Invoices.
  const [copiesOn, setCopiesOn] = useState(() => pdfCopiesChoice() === 'copy');
  useEffect(() => {
    const take = () => setCopiesOn(pdfCopiesChoice() === 'copy');
    window.addEventListener(PRINT_SETTINGS_EVENT, take);
    return () => window.removeEventListener(PRINT_SETTINGS_EVENT, take);
  }, []);
  useEffect(() => {
    const load = () => getDataFolders().then((d) => { setInfo(d); setFailed(''); })
      .catch((err) => setFailed(err.body?.code === 'pc-only' ? 'pc-only' : (err.message || 'Could not load the folders.')));
    load();
    window.addEventListener(FOLDERS_CHANGED, load);
    return () => window.removeEventListener(FOLDERS_CHANGED, load);
  }, []);

  return (
    <div id="section-datafolders" className="glass-panel p-6 mb-6" style={{ order: 8 }}>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>Where your data is <HelpButton title="Where your data is" doc="backup#where-data-lives" size={16} style={{ marginLeft: 6 }} /></h3>
      <p className="settings-lead" style={{ marginBottom: '0.35rem' }}>Where your books and backups are on this computer, and how big they are. Open any folder from here.</p>
      <p className="save-note">Nothing to save here: each button works when you click it.</p>
      {failed === 'pc-only' && <p className="page-subtitle" style={{ margin: 0 }}>Open this on the computer the app runs on: the folders are not shown on a phone or tablet.</p>}
      {failed && failed !== 'pc-only' && <p role="alert" className="folder-problem">{failed}</p>}
      {!failed && !info && <p className="page-subtitle" style={{ margin: 0 }}>Loading…</p>}
      {info && (
        <>
          <FolderLine title="Your books" path={info.books.path} problem={info.books.problem} onOpen={() => open('books')}
            detail={`Invoices, clients, products and settings${info.books.sizeBytes != null ? `: ${formatSize(info.books.sizeBytes)}` : ''}.`} />
          <FolderLine title="Daily backups" path={info.daily.path} onOpen={() => open('daily')}
            detail={`${info.daily.count} ${info.daily.count === 1 ? 'day' : 'days'} kept${info.daily.sizeBytes ? `, ${formatSize(info.daily.sizeBytes)}` : ''}. On the same drive as your books.`} />
          <FolderLine title="Backup copy folder" path={info.extra?.copiesIn || info.extra?.path} error={info.extra?.error} problem={info.extra?.problem}
            onOpen={info.extra ? () => open('extra') : null}
            detail={info.extra ? 'A copy of every daily backup. Change it under Backups.' : 'Not set. Choose a folder on another drive under Backups, so the backups survive if this drive fails.'} />
          {copiesOn && info.invoices && (
            <FolderLine title="Saved Invoices" path={info.invoices.path} onOpen={() => open('invoices')}
              detail={<>A copy of each invoice PDF, by company, year and month. Daily backups leave this folder out. To download a month's PDFs as one ZIP: on Invoices, set the dates, tick all, then Separate PDFs (ZIP). <HelpButton title="Ticking several invoices" doc="dashboard#bulk" size={16} style={{ marginLeft: 4 }} /></>} />
          )}
          <div className="settings-row">
            <h4 className="settings-row-title">Each company's own backup folder <HelpButton title="A backup folder for each company" doc="backup#company-folder" size={16} style={{ marginLeft: 6 }} /></h4>
            <p className="field-hint" style={{ marginBottom: 0 }}>Each day, a backup file of the company alone goes in its folder, as Back up this company makes. Optional.</p>
          </div>
          {info.companies.length === 0 && <p className="field-hint">Save your business details first.</p>}
          {info.companies.map((c) => <CompanyLine key={c.key} c={c} suggested={info.suggested} />)}
        </>
      )}
    </div>
  );
}

// When a business is added: back it up to a folder of its own? Optional; on
// a phone (the folders are PC-only) it closes by itself.
export function CompanyFolderAsk({ company, onClose }) {
  const name = company?.businessName || company?.gstin || 'this business';
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getDataFolders().then((d) => setValue(d.suggested || '')).catch(() => onClose());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (value === null) return null;
  const save = async () => {
    setBusy(true);
    try {
      await saveFolder(businessKeyOf(company), name, value.trim());
      onClose();
    } catch (err) {
      toast(err.body?.error || err.message || 'Could not use that folder', 'error', 9000);
      setBusy(false);
    }
  };
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="company-folder-ask-title" style={{ zIndex: 9500 }}>
      <div className="modal-content" style={{ maxWidth: 520, padding: '1.5rem' }}>
        <h3 id="company-folder-ask-title" style={{ margin: 0, fontSize: '1.05rem' }}>Back up {name} to a folder?</h3>
        <p style={{ margin: '0.4rem 0 0.9rem', fontSize: '0.87rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Optional. Each day a backup file of {name} alone is saved in this folder, besides the daily backup of all your data. A folder on another drive or a synced folder is safest.
        </p>
        <FolderBox id="company-folder-ask" value={value} onChange={setValue} disabled={busy} />
        {keepHint(value, name)}
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1.1rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy} title="Skip: set it later in Settings, Data & Backups, Where your data is">Not now</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !value.trim()} title="Check the folder and back up this business there every day">
            {busy ? 'Saving…' : 'Back up here'}
          </button>
        </div>
      </div>
    </div>
  );
}
