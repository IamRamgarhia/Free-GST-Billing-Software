// v1.10.90 - Invoice PDFs (Settings -> Print & PDF), stored per business with
// the print settings: '' (not asked yet), 'downloads' (the default: the PDF
// only goes where the browser saves downloads) or 'copy' (also kept in
// <books>\Saved Invoices\<Company>\<YYYY>\<MM Month>, utils/pdfCopies.js).
// Asked once, the first time a PDF is downloaded or shared: closing the
// window means Downloads only this time, and it asks again next time.
// Until v1.10.89 every PDF was copied; ecd3072 stopped that (disks filled up).
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { X } from 'lucide-react';
import { getPrintSettings, savePrintSettings, PRINT_SETTINGS_EVENT } from '../utils/printSettings';
import { pdfCopyQuery, copyFolderText } from '../utils/pdfCopies';
import { csrfHeaders } from '../utils/authSession';
import { getDataFolders } from '../store';
import { toast } from './Toast';

export const pdfCopiesChoice = () => getPrintSettings().pdfCopies || '';

export function setPdfCopies(choice) {
  savePrintSettings({ ...getPrintSettings(), pdfCopies: choice });
  window.dispatchEvent(new Event(PRINT_SETTINGS_EVENT)); // an open Print & PDF panel reloads
}

const isWindows = () => /Win/i.test(globalThis.navigator?.platform || '');

function PdfCopiesAsk({ onDone }) {
  const [books, setBooks] = useState('');
  useEffect(() => {
    getDataFolders().then((d) => setBooks(String(d.invoices?.path || ''))).catch(() => {});
    const onKey = (e) => { if (e.key === 'Escape') onDone(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);
  const choice = (value, title, line) => (
    <button type="button" className="btn btn-secondary" onClick={() => onDone(value)}
      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.75rem 0.9rem', marginTop: '0.6rem', whiteSpace: 'normal' }}>
      <strong style={{ display: 'block', fontSize: '0.92rem' }}>{title}</strong>
      <span style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 400, marginTop: 2, lineHeight: 1.45 }}>{line}</span>
    </button>
  );
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="pdf-copies-ask-title" style={{ zIndex: 9600 }}
      onClick={(e) => { if (e.target === e.currentTarget) onDone(null); }}>
      <div className="modal-content" style={{ maxWidth: 480, padding: '1.5rem', position: 'relative' }}>
        <button type="button" className="icon-btn" onClick={() => onDone(null)} aria-label="Close: ask me next time" title="Close: ask me next time"
          style={{ position: 'absolute', top: 12, right: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
          <X size={18} />
        </button>
        <h3 id="pdf-copies-ask-title" style={{ margin: 0, fontSize: '1.05rem', paddingRight: '1.5rem' }}>Where should your invoice PDFs go?</h3>
        {choice('downloads', 'Downloads folder only', 'Find them in your Downloads folder. Nothing extra is kept.')}
        {choice('copy', 'Also keep a copy in my books folder',
          <>Also kept in <code>{books || 'Saved Invoices'}</code>, by company, year and month, so you have them all in one place.</>)}
        <p className="field-hint" style={{ margin: '0.9rem 0 0' }}>You can change this in Settings → Print &amp; PDF.</p>
      </div>
    </div>
  );
}

// 'downloads' | 'copy', or null when the window was closed. One window at a time.
let asking = null;
export function askPdfCopies() {
  const now = pdfCopiesChoice();
  if (now) return Promise.resolve(now);
  if (typeof document === 'undefined') return Promise.resolve(null);
  asking ||= new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (choice) => {
      if (choice) setPdfCopies(choice);
      asking = null;
      resolve(choice);
      setTimeout(() => { root.unmount(); host.remove(); }, 0);
    };
    root.render(<PdfCopiesAsk onDone={done} />);
  });
  return asking;
}

// The copy of one bill's PDF -> its path under the books folder. Replaces an
// older copy of the same invoice (and any original kept for Undo of CANCELLED).
export async function savePdfCopy(blob, bill) {
  const r = await fetch(`/api/save-pdf?${pdfCopyQuery(bill)}`, {
    method: 'POST',
    credentials: 'include',
    headers: csrfHeaders('POST', { 'Content-Type': 'application/pdf' }),
    body: blob,
  });
  if (!r.ok) throw new Error(`save-pdf ${r.status}`);
  return (await r.json()).relPath || '';
}

// After a download or share: [{ blob, bill }]. Asks first if the choice was
// never made (ask: false - Print - only follows a choice already made). A
// cancelled invoice keeps its CANCELLED-stamped copy: never replaced from here.
export async function keepPdfCopies(list, { ask = true } = {}) {
  const todo = list.filter((x) => x?.blob && x.bill && x.bill.status !== 'cancelled');
  if (!todo.length) return;
  const wasAsked = !!pdfCopiesChoice();
  if ((ask ? await askPdfCopies() : pdfCopiesChoice()) !== 'copy') return;
  let last = '';
  let failed = 0;
  for (const { blob, bill } of todo) {
    try { last = await savePdfCopy(blob, bill); } catch (err) { failed++; console.warn('PDF copy not saved:', err.message); }
  }
  if (failed) {
    toast(`${failed === 1 ? 'A copy' : `${failed} copies`} in Saved Invoices could not be saved. Close the PDF if it is open, then try again.`, 'warning', 8000);
  } else if (!wasAsked && last) {
    toast(`A copy is kept in ${copyFolderText(last, isWindows())}`, 'success', 6000);
  }
}

export const keepPdfCopy = (blob, bill, opts) => keepPdfCopies([{ blob, bill }], opts);
