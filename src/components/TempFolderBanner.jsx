// v1.10.90 - a red banner on every screen while the books (or a backup
// folder) are in a folder Windows can empty: Temp, a ZIP opened without
// extracting it, the Recycle Bin. Says how to move them. "Remind me later"
// hides it for this session only. Server: GET /api/folder-safety.
import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getFolderSafety, FOLDERS_CHANGED } from '../store';
import { docsLink } from '../utils';

const LATER_KEY = 'fgsb_tempFolderLater';

function BooksSteps({ books, installed, windows }) {
  if (installed) {
    return (
      <ol>
        <li>Make a backup: Settings, Data &amp; Backups, Backup file (ZIP), <b>Create Backup</b>. It goes to Documents\FreeGSTBill Backups.</li>
        <li>Run Free-GST-Billing-Windows-Setup.exe again. When it asks where your books are, choose to copy them to Documents\Free GST Billing, or pick another folder that is not Temp.</li>
        <li>If your invoices are not there after that, use <b>Choose Backup ZIP</b> in the same place and pick the backup from step 1.</li>
      </ol>
    );
  }
  return (
    <ol>
      <li>Make a backup now: Settings, Data &amp; Backups, Backup file (ZIP), <b>Create Backup</b>{windows ? ' (it goes to Documents\\FreeGSTBill Backups)' : ''}. Or use <b>Export Backup…</b> in the same tab.</li>
      <li>Close the app. {books.reason === 'zip' ? 'The app was started from inside the ZIP. ' : ''}Right-click the downloaded ZIP, choose <b>Extract All…</b> and extract the whole ZIP to a folder such as Documents. Open the app from the launcher in that folder.</li>
      <li>In the new copy, bring your data back: Settings, Data &amp; Backups, <b>Choose Backup ZIP</b> (or <b>Import Backup…</b> for the exported file).</li>
    </ol>
  );
}

export default function TempFolderBanner({ onOpenSettings }) {
  const [safety, setSafety] = useState(null);
  const [later, setLater] = useState(() => { try { return sessionStorage.getItem(LATER_KEY) === '1'; } catch { return false; } });
  useEffect(() => {
    const load = () => getFolderSafety().then(setSafety).catch(() => {});
    load();
    window.addEventListener(FOLDERS_CHANGED, load);
    return () => window.removeEventListener(FOLDERS_CHANGED, load);
  }, []);
  if (later || !safety || (!safety.books && !safety.backups?.length)) return null;
  const remindLater = () => {
    try { sessionStorage.setItem(LATER_KEY, '1'); } catch { /* storage blocked */ }
    setLater(true);
  };
  const { books, backups = [] } = safety;
  return (
    <div className="notice notice-danger temp-folder-banner" role="alert">
      <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ minWidth: 0 }}>
        {books ? (
          <>
            <strong>Your books are {books.problem}, which Windows can empty</strong>
            <p>Windows clears temporary folders by itself, and every invoice in there would be gone. Move the books to a normal folder now.{books.path ? <> They are in <code>{books.path}</code>.</> : null}</p>
            <BooksSteps books={books} installed={safety.installed} windows={safety.platform === 'win32'} />
          </>
        ) : (
          <>
            <strong>A backup folder is in a folder that Windows can empty</strong>
            <ul>
              {backups.map((b) => <li key={b.name + (b.path || '')}>{b.name} is {b.problem}{b.path ? <>: <code>{b.path}</code></> : null}.</li>)}
            </ul>
            <p>Choose another folder, in Documents or on another drive.</p>
          </>
        )}
        <div className="temp-folder-actions">
          {onOpenSettings && <button type="button" className="btn btn-primary" onClick={() => onOpenSettings(books ? 'section-backupzip' : 'section-datafolders')} title="Open Settings, Data & Backups">Open Data &amp; Backups</button>}
          <a className="btn btn-secondary" href={docsLink('troubleshooting#temp-folder')} target="_blank" rel="noopener noreferrer" title="Open the guide in your browser">How to fix it</a>
          <button type="button" className="btn btn-secondary" onClick={remindLater} title="Hide this until the app is opened again">Remind me later</button>
        </div>
      </div>
    </div>
  );
}
